import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  RECEIPT_SCHEMA, ALLOWED_EXTRACTORS, MAX_SUMMARY_FINDINGS,
  evaluateEligibility, inspectDefinitions, inspectComparison,
  deriveDisposition, buildReceipt, renderSummary, runCli,
} from './projections-review.mjs';

const workflowPath = new URL('../../.github/workflows/planet-feature-projections-review.yml', import.meta.url);
const workflow = readFileSync(workflowPath, 'utf8');

function comparisonDoc({ entities = 2, changes = [] } = {}) {
  return {
    version: 0,
    format: 'projections.comparison',
    comparator: { digest: 'sha256:test', id: 'default' },
    notices: [],
    before: { digest: 'sha256:base', extraction: { entities: [], relationships: [] } },
    after: {
      digest: 'sha256:head',
      extraction: {
        entities: Array.from({ length: entities }, (_, i) => ({ id: `entity:${i}`, kind: 'job', label: `job ${i}` })),
        relationships: [],
      },
    },
    comparison: {
      protocolVersion: 0,
      order: { reverse: 'mirror' },
      changes: changes.map((change) => ({ collection: 'entities', correspondence: 'exact', status: 'modified', id: change.id, before: [], after: [] })),
      steps: [],
    },
  };
}

function tempRepoFixture({ definitions = null, comparison = null, bindingOk = 'true' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'projections-review-'));
  const definitionsDir = join(dir, 'definitions');
  const compareDir = join(dir, 'compare');
  mkdirSync(definitionsDir);
  mkdirSync(compareDir);
  if (definitions) {
    for (const [id, spec] of Object.entries(definitions)) {
      writeFileSync(join(definitionsDir, `${id}.json`), JSON.stringify(spec));
      writeFileSync(join(compareDir, `${id}.json`), JSON.stringify(comparison ?? comparisonDoc()));
    }
  }
  return { dir, definitionsDir, compareDir, bindingOk };
}

function runFixtureCli(fixture, overrides = []) {
  const overrideArgs = Array.isArray(overrides) ? overrides : Object.entries(overrides).flat();
  const receiptOut = join(fixture.dir, 'receipt.json');
  const summaryOut = join(fixture.dir, 'summary.md');
  const receipt = runCli([
    '--repo', 'davidop/academyverso-2026',
    '--pr', '214',
    '--base-sha', 'a'.repeat(40),
    '--head-sha', 'b'.repeat(40),
    '--binding-ok', fixture.bindingOk,
    '--cli-version', '0.6.0',
    '--run-id', '1',
    '--run-attempt', '1',
    '--definitions-dir', fixture.definitionsDir,
    '--compare-dir', fixture.compareDir,
    '--receipt-out', receiptOut,
    '--summary-out', summaryOut,
    ...overrideArgs,
  ], { log: () => {} });
  return { receipt, receiptOut, summaryOut };
}

const trustedDefinition = { extractor: 'repository-map', id: 'repository-map', renderer: 'file-packing', title: 'Repository map' };

test('eligibility mirrors the workflow gate: flag, draft, label and same-repository only', () => {
  assert.deepEqual(evaluateEligibility({ enabled: true, isDraft: false, labels: ['agent-proposed'], sameRepository: true }), { eligible: true, reasons: [] });
  assert.equal(evaluateEligibility({ enabled: false, isDraft: false, labels: ['agent-proposed'], sameRepository: true }).eligible, false);
  const draft = evaluateEligibility({ enabled: true, isDraft: true, labels: ['agent-proposed'], sameRepository: true });
  assert.equal(draft.eligible, false);
  assert.match(draft.reasons.join(' '), /draft/);
  const unlabeled = evaluateEligibility({ enabled: true, isDraft: false, labels: [], sameRepository: true });
  assert.equal(unlabeled.eligible, false);
  assert.match(unlabeled.reasons.join(' '), /agent-proposed/);
  const fork = evaluateEligibility({ enabled: true, isDraft: false, labels: ['agent-proposed'], sameRepository: false });
  assert.equal(fork.eligible, false);
  assert.match(fork.reasons.join(' '), /head repository/);
});

test('untrusted extractors are rejected even when definitions come from the base branch', () => {
  const fixture = tempRepoFixture({
    definitions: { 'evil-map': { extractor: 'shell-exec', id: 'evil-map' } },
  });
  const { receipt } = runFixtureCli(fixture);
  assert.equal(receipt.disposition, 'incomplete');
  assert.match(receipt.reasons.join(' '), /allowlist/);
  assert.deepEqual(receipt.definitions, []);
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('missing trusted definitions make the review incomplete, never clear', () => {
  const fixture = tempRepoFixture({});
  const { receipt } = runFixtureCli(fixture);
  assert.equal(receipt.disposition, 'incomplete');
  assert.match(receipt.reasons.join(' '), /no trusted projection definitions/);
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('stale or unreachable base/head SHAs produce an incomplete receipt', () => {
  const fixture = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition } });
  const { receipt } = runFixtureCli(fixture, { '--binding-ok': 'false' });
  assert.equal(receipt.disposition, 'incomplete');
  assert.equal(receipt.bindingVerified, false);
  assert.match(receipt.reasons.join(' '), /not bound/);
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('spoofed or failed artifacts are rejected instead of being read as clean evidence', () => {
  const spoofed = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition } });
  writeFileSync(join(spoofed.compareDir, 'repository-map.json'), JSON.stringify({ format: 'projections.receipt', disposition: 'clear' }));
  const spoofedReceipt = runFixtureCli(spoofed).receipt;
  assert.equal(spoofedReceipt.disposition, 'incomplete');
  assert.match(spoofedReceipt.reasons.join(' '), /spoofed/);
  rmSync(spoofed.dir, { recursive: true, force: true });

  const failed = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition } });
  writeFileSync(join(failed.compareDir, 'repository-map.json'), JSON.stringify({ error: 'compare failed for repository-map' }));
  const failedReceipt = runFixtureCli(failed).receipt;
  assert.equal(failedReceipt.disposition, 'incomplete');
  rmSync(failed.dir, { recursive: true, force: true });

  const missing = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition } });
  rmSync(join(missing.compareDir, 'repository-map.json'));
  const missingReceipt = runFixtureCli(missing).receipt;
  assert.equal(missingReceipt.disposition, 'incomplete');
  rmSync(missing.dir, { recursive: true, force: true });
});

test('disposition rules: clear only with evidence, findings for changes, incomplete on failures', () => {
  const clean = deriveDisposition(
    [{ projection: 'repository-map', status: 'extracted', findingIds: [] }],
    { bindingVerified: true, definitionProblems: [] },
  );
  assert.equal(clean.disposition, 'clear');

  const findings = deriveDisposition(
    [{ projection: 'repository-map', status: 'extracted', findingIds: ['repository-map:entities:file:a.mjs:modified'] }],
    { bindingVerified: true, definitionProblems: [] },
  );
  assert.equal(findings.disposition, 'findings');

  const empty = deriveDisposition(
    [{ projection: 'agentic-workflows', status: 'empty', findingIds: [] }],
    { bindingVerified: true, definitionProblems: [] },
  );
  assert.equal(empty.disposition, 'incomplete');
  assert.match(empty.reasons.join(' '), /no entities/);

  const errored = deriveDisposition(
    [{ projection: 'ci-workflows', status: 'error', findingIds: [] }],
    { bindingVerified: true, definitionProblems: [] },
  );
  assert.equal(errored.disposition, 'incomplete');

  const unbound = deriveDisposition(
    [{ projection: 'repository-map', status: 'extracted', findingIds: [] }],
    { bindingVerified: false, definitionProblems: [] },
  );
  assert.equal(unbound.disposition, 'incomplete');
});

test('receipt v1 carries repo, PR, SHAs, CLI version, run, definition digests, coverage, disposition and artifact digests', () => {
  const doc = comparisonDoc({ changes: [{ id: 'file:web/app.js' }] });
  const fixture = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition }, comparison: doc });
  const { receipt } = runFixtureCli(fixture);
  assert.equal(receipt.schema, RECEIPT_SCHEMA);
  assert.equal(receipt.advisoryOnly, true);
  assert.equal(receipt.repository, 'davidop/academyverso-2026');
  assert.equal(receipt.pullRequest, 214);
  assert.equal(receipt.baseSha, 'a'.repeat(40));
  assert.equal(receipt.headSha, 'b'.repeat(40));
  assert.equal(receipt.cliVersion, '0.6.0');
  assert.equal(receipt.runId, '1');
  assert.match(receipt.definitions[0].digest, /^sha256:[0-9a-f]{64}$/);
  assert.equal(receipt.coverage[0].status, 'extracted');
  assert.equal(receipt.coverage[0].changeCount, 1);
  assert.match(receipt.artifactDigests[0].digest, /^sha256:[0-9a-f]{64}$/);
  assert.equal(receipt.disposition, 'findings');
  assert.deepEqual(receipt.findingIds, ['repository-map:entities:file:web/app.js:modified']);
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('job summary is bounded: excess findings are counted and omitted', () => {
  const changes = Array.from({ length: 200 }, (_, i) => ({ id: `file:src/module-${i}.js` }));
  const fixture = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition }, comparison: comparisonDoc({ changes }) });
  const { receipt, summaryOut } = runFixtureCli(fixture);
  const summary = readFileSync(summaryOut, 'utf8');
  assert.equal(receipt.findingIds.length, 200);
  assert.ok(summary.includes(`Finding IDs (200 total)`));
  const listed = (summary.match(/^- `/gm) ?? []).length;
  assert.ok(listed <= MAX_SUMMARY_FINDINGS + 5, `summary lists too many findings: ${listed}`);
  assert.match(summary, /more omitted/);
  assert.ok(summary.length < 20000, 'summary must stay bounded');
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('summary never reports clear when evidence is missing', () => {
  const fixture = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition } });
  const { summaryOut } = runFixtureCli(fixture);
  rmSync(join(fixture.compareDir, 'repository-map.json'));
  const receipt = buildReceipt({
    repository: 'x', pullRequest: 1, baseSha: 'a', headSha: 'b', bindingVerified: true,
    cliVersion: '0.6.0', runId: '1', runAttempt: '1',
    definitions: [{ id: 'repository-map', extractor: 'repository-map', digest: 'sha256:x' }],
    coverage: [{ projection: 'repository-map', status: 'error', digest: null, entityCount: 0, relationshipCount: 0, changeCount: 0, findingIds: [], problems: ['x'] }],
    definitionProblems: [],
  });
  assert.equal(receipt.disposition, 'incomplete');
  const summary = renderSummary(receipt);
  assert.match(summary, /incomplete/);
  assert.doesNotMatch(summary, /\*\*Disposition:\*\* clear\b/);
  rmSync(fixture.dir, { recursive: true, force: true });
});

test('the workflow is a conventional read-only pull_request review, not gh-aw or pull_request_target', () => {
  assert.match(workflow, /^name: Planet Feature Projections review \(advisory\)/m);
  assert.match(workflow, /on:\s*\n\s{2}pull_request:\s*\n\s{4}types: \[opened, synchronize, reopened, ready_for_review, labeled\]/);
  assert.doesNotMatch(workflow, /pull_request_target/);
  assert.doesNotMatch(workflow, /gh-aw|safe-outputs:|engines:/);
});

test('the workflow gate matches the feature-factory flag, label and draft rules and rejects forks', () => {
  assert.match(workflow, /vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'/);
  assert.match(workflow, /github\.event\.pull_request\.draft == false/);
  assert.match(workflow, /contains\(github\.event\.pull_request\.labels\.\*\.name, 'agent-proposed'\)/);
  assert.match(workflow, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
});

test('the workflow keeps read-only permissions, no secrets and no OIDC token', () => {
  assert.match(workflow, /permissions:\s*\n\s{2}contents: read\s*\n\s{2}pull-requests: read\s*\n\s{2}id-token: none/);
  assert.doesNotMatch(workflow, /contents: write|pull-requests: write|checks: write|actions: write/);
  assert.doesNotMatch(workflow, /secrets\./);
  assert.doesNotMatch(workflow, /GH_TOKEN|github\.token/);
  assert.match(workflow, /persist-credentials: false/);
});

test('the workflow cancels superseded runs per pull request', () => {
  assert.match(workflow, /concurrency:\s*\n\s{2}group: planet-feature-projections-review-\$\{\{ github\.event\.pull_request\.number \}\}\s*\n\s{2}cancel-in-progress: true/);
});

test('the CLI is pinned to the immutable v0.6.0 release and verified by digest before use', () => {
  assert.match(workflow, /PROJECTIONS_CLI_RELEASE: v0\.6\.0/);
  assert.match(workflow, /PROJECTIONS_CLI_SHA256: d8a3851cb7ff8b106fac393927069941a19ce929943702f913945c7682e7fc97/);
  assert.match(workflow, /echo "\$\{PROJECTIONS_CLI_SHA256\}\s+gh-projections" \| sha256sum -c -/);
  assert.match(workflow, /releases\/download\/\$\{PROJECTIONS_CLI_RELEASE\}\/gh-projections-linux-amd64/);
  assert.match(workflow, /\.\/gh-projections --version/);
});

test('the exact event base is checked out before staging trusted helper and definitions', () => {
  assert.ok(workflow.includes('ref: ${{ github.event.pull_request.base.sha }}'));
  assert.ok(workflow.includes('test "$(git rev-parse HEAD)" = "$BASE_SHA"'));
  assert.ok(workflow.includes('test ! -e trusted && test ! -L trusted'));
  assert.ok(workflow.includes('git show "${BASE_SHA}:experiments/planet-feature-factory/projections-review.mjs" > trusted/projections-review.mjs'));
  assert.ok(workflow.includes('git archive "$BASE_SHA" .github/projections | tar -x -C trusted'));
  assert.ok(workflow.includes('github.event.pull_request.base.ref == github.event.repository.default_branch'));
  assert.ok(workflow.includes("github.event.action != 'labeled' || github.event.label.name == 'agent-proposed'"));
  assert.match(workflow, /node trusted\/projections-review\.mjs/);
  assert.doesNotMatch(workflow, /node experiments\/planet-feature-factory\/projections-review\.mjs/);
});

test('trust mode and repository code execution are never enabled', () => {
  assert.doesNotMatch(workflow, /--trust/);
  assert.doesNotMatch(workflow, /--container|--in-place|component code/);
  assert.match(workflow, /compare "\$\{BASE_SHA\}\.\.\$\{HEAD_SHA\}" -p "\$id" --definition-revision "\$BASE_SHA" --json --no-cache/);
});

test('exact base/head SHAs are bound and verified before any extraction', () => {
  assert.match(workflow, /github\.event\.pull_request\.base\.sha/);
  assert.match(workflow, /github\.event\.pull_request\.head\.sha/);
  assert.match(workflow, /git cat-file -e "\$\{sha\}\^\{commit\}"/);
  assert.match(workflow, /binding-ok=\$binding_ok/);
  assert.match(workflow, /--binding-ok "\$BINDING_OK"/);
});

test('the advisory outcome uploads a structured artifact and never comments on the PR', () => {
  assert.match(workflow, /actions\/upload-artifact@v7/);
  assert.match(workflow, /name: planet-feature-projections-review/);
  assert.match(workflow, /projections-review-receipt\.json/);
  assert.match(workflow, /sha256sum projections-review-receipt\.json/);
  assert.doesNotMatch(workflow, /gh pr comment|gh api .*comments|create-issue|add-comment/);
});

test('every committed projection definition uses a trusted no-code-execution extractor', () => {
  for (const name of ['agentic-workflows.json', 'ci-workflows.json', 'planet-factory-coordinator.json', 'repository-map.json']) {
    const spec = JSON.parse(readFileSync(new URL(`../../.github/projections/${name}`, import.meta.url), 'utf8'));
    assert.ok(ALLOWED_EXTRACTORS.includes(spec.extractor), `${name} extractor ${spec.extractor} must be allowlisted`);
    assert.equal(spec.id, name.replace(/\.json$/, ''));
    assert.doesNotMatch(JSON.stringify(spec), /"trust"/);
  }
});

test('the validator workflow runs the projections tests and watches the new files', () => {
  const validate = readFileSync(new URL('../../.github/workflows/planet-c-validate.yml', import.meta.url), 'utf8');
  assert.match(validate, /projections-review\.test\.mjs/);
  assert.match(validate, /\.github\/workflows\/planet-feature-projections-review\.yml/);
  assert.match(validate, /\.github\/projections\/\*\*/);
});
test('malformed same-format comparison and embedded error cannot be clear', () => {
  for (const comparison of [
    { ...comparisonDoc(), error: 'extractor failed' },
    { ...comparisonDoc(), before: {} },
    { ...comparisonDoc(), after: { extraction: { entities: 'spoof', relationships: [] } } },
    { ...comparisonDoc(), comparison: { changes: [null] } },
  ]) {
    const fixture = tempRepoFixture({ definitions: { 'repository-map': trustedDefinition }, comparison });
    try { assert.equal(runFixtureCli(fixture).receipt.disposition, 'incomplete'); }
    finally { rmSync(fixture.dir, { recursive: true, force: true }); }
  }
});
