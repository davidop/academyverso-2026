import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyCapabilities, featureIssuePlan, refinedSpecification, implementationPlan, reviewPlan, classifyRisk, autoMergePlan, featureReviewDecision, deploymentReplay } from './contract.mjs';
import { ARCHETYPES, FEATURES, TYPES } from '../../web/worlds/spec.mjs';

test('capability intake uses a catalog synchronized with WorldSpec and identifies unrenderable #120/#124 semantics', () => {
  const catalog = readFileSync(new URL('../../web/worlds/capability-catalog.md', import.meta.url), 'utf8');
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  for (const key of [...TYPES, ...ARCHETYPES, ...FEATURES]) assert.ok(catalog.includes(`\`${key}\``), `catalog must include WorldSpec key ${key}`);
  for (const limitation of ['dream-responsive landscapes', 'transparent animals', 'autonomous-agent narrative']) assert.ok(catalog.includes(limitation), `catalog must name the limitation ${limitation}`);
  assert.match(intake, /web\/worlds\/capability-catalog\.md/);
});

const catalog = ['ocean', 'three-moons'];
function safeOutputBlock(yaml, name) {
  const lines = yaml.split(/\r?\n/);
  const start = lines.indexOf('safe-outputs:');
  if (start < 0) return '';
  let collecting = false;
  const block = [];
  for (const line of lines.slice(start + 1)) {
    if (line && !/^\s/.test(line)) break;
    const child = line.match(/^  ([\w-]+):\s*$/);
    if (child) {
      if (collecting) break;
      collecting = child[1] === name;
    } else if (collecting) {
      block.push(line);
    }
  }
  return collecting ? block.join('\n') : '';
}

test('unsupported capability disclosure keeps source issue held and creates a stable linked feature request', () => {
  const result = classifyCapabilities(['ocean', 'crystal-forests'], catalog);
  assert.deepEqual(result, { supported: ['ocean'], unsupported: ['crystal-forests'] });
  const plan = featureIssuePlan({ sourceIssue: 18, originalText: 'Ocean + crystal forests', unsupported: result.unsupported });
  assert.equal(plan.disposition, 'hold');
  assert.equal(plan.originalText, 'Ocean + crystal forests');
  assert.match(plan.disclosure, /crystal-forests/);
  assert.equal('fingerprint' in plan, false);
  assert.doesNotMatch(plan.issueBody, /feature-fingerprint:/);
  const duplicate = featureIssuePlan({ sourceIssue: 19, originalText: 'different phrasing', unsupported: result.unsupported });
  assert.equal(duplicate.issueTitle, plan.issueTitle);
});

test('uncertain capability coverage stays hold-only and feature requests deduplicate by canonical title', () => {
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  assert.match(intake, /If any capability is unsupported, the result is uncertain,[\s\S]*add only `planet:held`; never add the approval label/);
  assert.match(intake, /title uses only canonical unsupported capability keys in sorted order/);
  assert.match(intake, /deduplicate-by-title: true/);
  assert.doesNotMatch(intake, /feature-fingerprint|sha256-prefix/);
  assert.match(intake, /Source issue body SHA-256: <source_body_sha256 from the trusted snapshot file>/);
  assert.match(intake, /source-body-sha256: <the exact trusted digest above>/);
});

test('unsupported feature issue markers use one valid GH AW temporary ID', () => {
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  const temporaryId = intake.match(/temporary_id `([^`]+)`/)?.[1];
  assert.ok(temporaryId, 'feature issue must declare its temporary ID');
  assert.match(temporaryId, /^aw_[A-Za-z0-9_]{3,12}$/, 'GH AW temporary IDs allow only 3–12 suffix characters');
  const references = [...intake.matchAll(/#(aw_[A-Za-z0-9_]+)/g)].map(([, id]) => id);
  assert.ok(references.length >= 2, 'the source comment must link and mark the feature issue');
  assert.ok(references.every(id => id === temporaryId), 'every machine-readable reference must resolve to the created feature issue');
});

test('feature triage admits app-created issues and supports an issue-number-bound replay', () => {
  const triage = readFileSync(new URL('../../.github/workflows/planet-feature-triage.md', import.meta.url), 'utf8');
  assert.match(triage, /workflow_dispatch:[\s\S]*?issue_number:[\s\S]*?required: true[\s\S]*?type: number/);
  assert.match(triage, /on:[\s\S]*?roles: all/);
  assert.match(triage, /job-discriminator: \$\{\{ inputs\.issue_number \|\| github\.event\.issue\.number \|\| github\.run_id \}\}/);
  assert.match(triage, /github\.event\.issue\.user\.login == 'academyverso-triage\[bot\]'/);
  assert.match(triage, /inputs\.issue_number/);
  assert.match(triage, /target: "\$\{\{ inputs\.issue_number \|\| github\.event\.issue\.number \}\}"/);
  assert.match(triage, /Before analyzing content, verify that the selected target is an issue \(not a pull request\) and currently has the `feature-request` label/i);
  assert.match(triage, /currently has the `feature-request` label/i);
  assert.match(triage, /does not approve implementation/i);
});

test('held source intake supports issue-number-bound guarded replay', () => {
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  const lock = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.lock.yml', import.meta.url), 'utf8');
  assert.match(intake, /issues:\s*\r?\n\s*types: \[opened, reopened\]/);
  assert.match(intake, /workflow_dispatch:\s*\r?\n\s*inputs:\s*\r?\n\s*issue_number:[\s\S]*?required: true[\s\S]*?type: number/);
  assert.match(intake, /job-discriminator: \$\{\{ inputs\.issue_number \|\| github\.event\.issue\.number \|\| github\.run_id \}\}/);
  assert.match(intake, /github\.event_name == 'workflow_dispatch' && inputs\.issue_number > 0/);
  assert.match(intake, /actions\/github-script@v\d[\s\S]*?github\.rest\.issues\.get/);
  assert.match(intake, /issue\.state !== 'open'/);
  assert.match(intake, /issue\.pull_request/);
  assert.match(intake, /labels\.has\('cosmic-object'\)/);
  assert.match(intake, /labels\.has\('planet:held'\)/);
  assert.match(intake, /### Tipo de objeto[\s\S]*?### Alias del explorador[\s\S]*?### Nombre del objeto[\s\S]*?### Descripción creativa/);
  assert.match(intake, /source_body_sha256/);
  assert.match(intake, /INTAKE_EVENT_NAME === 'workflow_dispatch' && !labels\.has\('planet:held'\)/);
  assert.match(intake, /trusted post-agent job re-fetches the source before the safe-output job and blocks all writes if the issue state, labels, form, or exact body SHA-256 changed/i);
  assert.match(intake, /If any capability is unsupported, the result is uncertain,[\s\S]*add only `planet:held`; never add the approval label/);
  for (const output of ['add-comment', 'add-labels', 'remove-labels']) {
    assert.match(safeOutputBlock(intake, output), /target: "\$\{\{ inputs\.issue_number \|\| github\.event\.issue\.number \}\}"/);
  }
  assert.match(lock, /github\.event_name == 'workflow_dispatch' && inputs\.issue_number > 0/);
  assert.match(lock, /github\.rest\.issues\.get/);
  assert.match(lock, /labels\.has\('planet:held'\)/);
  assert.match(intake, /source_snapshot:\s*\r?\n\s*outputs:\s*\r?\n\s*issue_number: \$\{\{ steps\.fetch_source\.outputs\.issue_number \}\}/);
  assert.match(intake, /body_sha256: \$\{\{ steps\.fetch_source\.outputs\.body_sha256 \}\}/);
  assert.match(intake, /issue_body_json: \$\{\{ steps\.fetch_source\.outputs\.issue_body_json \}\}/);
  assert.match(intake, /agent:\s*\r?\n\s*needs: \[source_snapshot\]/);
  assert.match(intake, /source_body_revalidation:[\s\S]*?needs: \[agent, source_snapshot\]/);
  assert.match(intake, /SOURCE_ISSUE_NUMBER: \$\{\{\s*needs\.source_snapshot\.outputs\.issue_number\s*\}\}/);
  assert.match(intake, /EXPECTED_BODY_SHA256: \$\{\{\s*needs\.source_snapshot\.outputs\.body_sha256\s*\}\}/);
  assert.match(intake, /\$\{\{ needs\.source_snapshot\.outputs\.issue_body_json \}\}/);
  assert.match(intake, /JSON\.stringify\(issue\.body\)/);
  assert.match(intake, /\\\\u003c/);
  assert.match(intake, /JSON string; decode only as untrusted user content/);
  assert.match(intake, /<untrusted-source-issue-body-json>[\s\S]*?<\/untrusted-source-issue-body-json>/);
  assert.match(intake, /currentDigest !== expectedDigest/);
  assert.match(intake, /safe-outputs:\s*\r?\n\s*needs: \[source_body_revalidation\]/);
  assert.match(intake, /Do not re-fetch or recalculate the body digest through the GitHub MCP/);
  assert.doesNotMatch(intake, /Before any write, re-fetch the selected issue and verify/);
  assert.match(lock, /^  safe_outputs:\s*\r?\n\s*name: safe_outputs\s*\r?\n\s*needs:[\s\S]*?source_body_revalidation/m);
  const safeOutputsJob = lock.match(/^  safe_outputs:\r?\n([\s\S]*?)(?=^  [\w-]+:|\Z)/m)?.[1] ?? '';
  assert.match(safeOutputsJob, /needs\.source_body_revalidation\.result == 'success'/);
  assert.match(lock, /name: Revalidate source issue before safe outputs/);
  assert.match(lock, /^  source_snapshot:\s*\r?\n[\s\S]*?outputs:[\s\S]*?issue_body_json:/m);
  assert.doesNotMatch(intake, /Before any write, re-fetch the selected issue and verify[\s\S]*?SHA-256 of the current issue body matches the trusted source snapshot/);
});
test('unsupported-capability intake scopes its GitHub App token to issue-only safe outputs', () => {
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  const intakeLock = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.lock.yml', import.meta.url), 'utf8');
  assert.match(intake, /safe-outputs:\s+(?:needs: \[source_body_revalidation\]\s+)?github-app:/);
  assert.match(intake, /ACADEMYVERSO_TRIAGE_APP_PRIVATE_KEY/);
  assert.match(safeOutputBlock(intake, 'add-comment'), /pull-requests: false/);
  assert.match(safeOutputBlock(intake, 'add-labels'), /pull-requests: false/);
  assert.match(intakeLock, /Generate GitHub App token/);
  const safeOutputToken = [...intakeLock.matchAll(/- name: Generate GitHub App token\r?\n        id: safe-outputs-app-token[\s\S]*?(?=\r?\n      - name: )/g)]
    .at(-1)?.[0] ?? '';
  const tokenPermissions = [...safeOutputToken.matchAll(/^\s+permission-[\w-]+:\s+\w+/gm)]
    .map(([permission]) => permission.trim())
    .sort();
  assert.deepEqual(tokenPermissions, ['permission-issues: write']);
  const permissions = intakeLock.match(/# Permissions for the safe_outputs job[\s\S]*?permissions:\r?\n((?:\s{6}[\w-]+:.*\r?\n)+)/)?.[1] ?? '';
  assert.match(permissions, /issues: write/);
  assert.doesNotMatch(permissions, /pull-requests: write/);
});

test('issue-only safe-output assertions cannot borrow a sibling block permission', () => {
  const siblingFixture = `safe-outputs:\n  add-comment:\n    pull-requests: true\n  add-labels:\n    pull-requests: false\n`;
  assert.doesNotMatch(safeOutputBlock(siblingFixture, 'add-comment'), /pull-requests: false/);
  assert.match(safeOutputBlock(siblingFixture, 'add-labels'), /pull-requests: false/);
});

test('feature triage preserves original text and appends a linked refined specification', () => {
  const source = 'Please add crystal forests';
  const result = refinedSpecification({ sourceIssue: 18, sourceText: source, featureIssue: 44, scope: ['add crystal forest capability', 'keep existing planet gate'] });
  assert.equal(result.sourceText, source);
  assert.deepEqual(result.scope, ['add crystal forest capability', 'keep existing planet gate']);
  assert.match(result.comment, /#18/);
  assert.match(result.comment, /#44/);
  assert.match(result.comment, /Please add crystal forests/);
});

test('implementation and Haiku review are PR-only and bind advisory review to exact head SHA', () => {
  assert.deepEqual(implementationPlan({ issue: 44, model: 'copilot/gpt-6-luna' }), { model: 'copilot/gpt-6-luna', draft: true, merge: false, deploy: false });
  assert.deepEqual(reviewPlan({ pr: 7, headSha: '0123456789abcdef0123456789abcdef01234567' }), { pr: 7, headSha: '0123456789abcdef0123456789abcdef01234567', advisoryOnly: true });
  assert.throws(() => reviewPlan({ pr: 7, headSha: '' }), /head SHA/);
});

test('risk classification is fail-closed and auto-merge requires an explicitly enabled protected capability', () => {
  assert.equal(classifyRisk(['docs-only']), 'low');
  assert.equal(classifyRisk(['source-code']), 'high');
  assert.equal(classifyRisk(['unknown']), 'unclassified');
  assert.equal(autoMergePlan('low', { allowAutoMerge: true, requiredChecksPassed: true, requiredReviewsPassed: true }).action, 'request-auto-merge');
  for (const [risk, repository] of [['high', { allowAutoMerge: true, requiredChecksPassed: true, requiredReviewsPassed: true }], ['low', { allowAutoMerge: false, requiredChecksPassed: true, requiredReviewsPassed: true }], ['low', { allowAutoMerge: true, requiredChecksPassed: false, requiredReviewsPassed: true }], ['low', { allowAutoMerge: true, requiredChecksPassed: true, requiredReviewsPassed: false }]]) {
    assert.equal(autoMergePlan(risk, repository).action, 'human-review');
  }
});

test('feature review decision is bound to the exact SHA and requires clean Haiku evidence and protected GitHub checks', () => {
  const sha = '0123456789abcdef0123456789abcdef01234567';
  const safe = {
    candidateSha: sha,
    changedAreas: ['docs-only'],
    haikuReview: { headSha: sha, reviewer: 'github-actions[bot]', findings: [] },
    requiredChecksPassed: true,
    requiredReviewsPassed: true,
    allowAutoMerge: true,
    protectedBranch: true
  };
  assert.deepEqual(featureReviewDecision(safe), { action: 'request-auto-merge', risk: 'low', reason: 'protected_low_risk_candidate' });
  assert.equal(featureReviewDecision({ ...safe, haikuReview: { ...safe.haikuReview, headSha: 'f'.repeat(40) } }).action, 'human-review');
  assert.equal(featureReviewDecision({ ...safe, haikuReview: { ...safe.haikuReview, findings: ['possible regression'] } }).reason, 'haiku_findings');
  assert.equal(featureReviewDecision({ ...safe, changedAreas: ['unknown'] }).reason, 'risk_unclassified');
  assert.equal(featureReviewDecision({ ...safe, allowAutoMerge: false }).reason, 'auto_merge_disabled');
  assert.equal(featureReviewDecision({ ...safe, protectedBranch: false }).reason, 'branch_protection_unavailable');
  assert.equal(featureReviewDecision({ ...safe, requiredChecksPassed: false }).reason, 'required_checks_incomplete');
  assert.equal(featureReviewDecision({ ...safe, requiredReviewsPassed: false }).reason, 'required_reviews_incomplete');
  assert.equal(featureReviewDecision({ ...safe, haikuReview: null }).reason, 'haiku_review_unavailable');
});

test('feature risk decision workflow consumes the Haiku event and only emits an advisory exact-SHA decision', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const riskLock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  const haikuLock = read('../../.github/workflows/planet-feature-haiku-review.lock.yml');
  const haikuWorkflowName = haikuLock.match(/^name: ["']?(.+?)["']?\s*$/m)?.[1];
  assert.match(workflow, /workflow_run:/);
  assert.ok(haikuWorkflowName);
  assert.match(workflow, new RegExp(`workflows: \\["${haikuWorkflowName}"\\]`));
  assert.match(workflow, /Feature Haiku review receipt: v1/);
  assert.match(workflow, /current base and head SHAs/);
  assert.match(workflow, /Base SHA: <40-64 hex characters>/);
  assert.match(workflow, /copilot\/gpt-6-luna/);
  assert.match(workflow, /pull-requests: read/);
  assert.match(workflow, /issues: read/);
  assert.match(workflow, /actions: read/);
  assert.match(workflow, /toolsets: \[actions, issues, pull_requests\]/);
  assert.match(riskLock, /"GITHUB_TOOLSETS":\s*"actions,issues,pull_requests"/);
  assert.match(workflow, /add-comment:/);
  assert.match(workflow, /Human review recommendation: required/);
  assert.match(workflow, /exact head SHA/i);
  assert.match(workflow, /Never merge|Never approve/i);
  assert.doesNotMatch(workflow, /merge-pull-request:|approve-pull-request:/);
  const haiku = read('../../.github/workflows/planet-feature-haiku-review.md');
  assert.match(haiku, /Feature Haiku review receipt: v1/);
  assert.match(haiku, /Base SHA: <40-64 hex characters>/);
  assert.match(haiku, /Findings: <non-negative integer, or unknown>/);
  assert.match(haiku, /Do not use shell, read the checked-out workspace/);
  assert.match(haiku, /bash: false/);
  assert.match(haiku, /cli-proxy: false/);
  assert.match(haiku, /github: false/);
  assert.match(haiku, /args: \["--tools", ""\]/);
  assert.match(haiku, /bash: false/);
  const shellQuotedEmptyTools = String.fromCharCode(39, 92, 39, 39, 39, 92, 39, 39);
  assert.ok(haikuLock.includes(`--tools ${shellQuotedEmptyTools} --mcp-config`));
  assert.equal((haikuLock.match(/--disallowed-tools/g) ?? []).length, 1);
  assert.doesNotMatch(haikuLock, /mcp__github|mcp__github__|get_pull_request_diff|pull_request_read/);
  assert.match(haiku, /read_bound_pr_diff/);
  assert.match(haiku, /call `report_incomplete`/);
  assert.match(haiku, /emit no findings or receipt/);
  assert.match(haiku, /EXPECTED_HEAD_SHA/);
  assert.match(haiku, /EXPECTED_BASE_SHA/);
  assert.match(haiku, /github\.event\.pull_request\.base\.sha/);
  assert.match(haiku, /github\.event\.pull_request\.head\.sha/);
  const diffReader = read('../../experiments/planet-feature-factory/read-bound-pr-diff.cjs');
  assert.match(diffReader, /application\/vnd\.github\.diff/);
  assert.match(diffReader, /compare\/\$\{expectedBaseSHA\}\.\.\.\$\{expectedHeadSHA\}/);
  assert.match(diffReader, /MAX_CHUNK_BYTES = 8000/);
  assert.match(diffReader, /MAX_DIFF_BYTES = 2_000_000/);
});

test('risk decision stays on the trusted workflow-run boundary', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const workflowLock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  const sourceTrigger = workflow.match(/^on:\r?\n([\s\S]*?)(?=^concurrency:)/m)?.[1] ?? '';
  const lockTrigger = workflowLock.match(/^on:\r?\n([\s\S]*?)(?=^[\w-]+:)/m)?.[1] ?? '';
  const triggerNames = trigger => [...trigger.matchAll(/^  ([\w-]+):/gm)].map(([, name]) => name);
  assert.deepEqual(triggerNames(sourceTrigger), ['workflow_run']);
  assert.deepEqual(triggerNames(lockTrigger), ['workflow_run']);

  for (const [content, job] of [
    [workflow, 'resolve-pr'],
    [workflow, 'fail-closed-risk'],
    [workflowLock, 'resolve-pr'],
    [workflowLock, 'fail-closed-risk']
  ]) {
    const section = content.match(new RegExp(`^  ${job}:\\r?\\n([\\s\\S]*?)(?=^  [\\w-]+:|^safe[-_]outputs:)`, 'm'))?.[1] ?? '';
    const checkoutSteps = section.split(/(?=^\s+- name:)/gm).filter(step =>
      /^\s+- name: Check out trusted default-branch/m.test(step) && /^\s+uses: actions\/checkout@/m.test(step));
    assert.equal(checkoutSteps.length, 1, `${job} should have one trusted checkout in ${content === workflow ? 'workflow source' : 'generated lock'}`);
    assert.match(checkoutSteps[0], /with:\r?\n(?:\s+[^\r\n]*\r?\n)*\s+ref:\s*\$\{\{\s*github\.event\.repository\.default_branch\s*\}\}/);
  }
});

test('Haiku MCP loads an isolated trusted helper and relies on one generated native-tool deny flag', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-haiku-review.md');
  const workflowLock = read('../../.github/workflows/planet-feature-haiku-review.lock.yml');
  const shellQuotedEmptyTools = String.fromCharCode(39, 92, 39, 39, 39, 92, 39, 39);

  for (const [content, label] of [[workflow, 'workflow source'], [workflowLock, 'generated lock']]) {
    assert.match(content, /Check out trusted default-branch helper/, `${label} must check out a trusted helper`);
    assert.match(content, /ref:\s*\$\{\{\s*github\.event\.repository\.default_branch\s*\}\}/, `${label} must pin helper source to the default branch`);
    assert.match(content, /path:\s*\.gh-aw-trusted-helper/, `${label} must use a workspace-relative checkout path supported by actions/checkout`);
    assert.match(content, /Check trusted helper destination is absent/, `${label} must fail closed if PR-controlled content pre-creates the checkout path`);
    assert.match(content, /Copy trusted helper to runner temp/, `${label} must copy the trusted helper before agent/MCP startup`);
    assert.match(content, /RUNNER_TEMP[\s\S]{0,250}read-bound-pr-diff\.cjs/, `${label} must stage the helper under runner temp`);
    assert.match(content, /process\.env\.RUNNER_TEMP[\s\S]{0,120}read-bound-pr-diff\.cjs/, `${label} must load the helper from runner temp`);
    assert.doesNotMatch(content, /require\(`\$\{process\.env\.GITHUB_WORKSPACE\}\/\.gh-aw-trusted-helper/, `${label} must not execute helper code from the workspace`);
    const guardIndex = content.indexOf('Check trusted helper destination is absent');
    const checkoutIndex = content.indexOf('Check out trusted default-branch helper');
    const copyIndex = content.indexOf('Copy trusted helper to runner temp');
    assert.ok(guardIndex < checkoutIndex && checkoutIndex < copyIndex, `${label} must guard, check out, then isolate the helper in order`);
  }

  assert.match(workflow, /args:\s*\["--tools", ""\]/, 'the workflow must disable Claude built-in tools while retaining the separately scoped MCP reader');
  assert.match(workflow, /bash:\s*false/, 'GH AW must keep shell access disabled independently of Claude tool availability');
  assert.equal((workflowLock.match(/--disallowed-tools/g) ?? []).length, 1, 'GH AW must emit only its single generated native-tool deny flag');
  assert.ok(workflowLock.includes(`--tools ${shellQuotedEmptyTools} --mcp-config`), 'generated Claude invocation must disable built-ins while keeping MCP separately available');
  assert.doesNotMatch(workflowLock, /--allowed-tools mcp__mcpscripts,mcp__safeoutputs/, 'do not append a second, ambiguous allowlist');
});

test('risk decisions serialize all revisions of the same PR source branch', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const workflowLock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  assert.match(workflow, /concurrency:/);
  assert.match(workflow, /group: planet-feature-risk-\$\{\{ github\.event\.workflow_run\.head_repository\.full_name \}\}-\$\{\{ github\.event\.workflow_run\.head_branch \}\}/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /queue: max/);
  assert.match(workflowLock, /group:\s*planet-feature-risk-\$\{\{\s*github\.event\.workflow_run\.head_repository\.full_name\s*\}\}-\$\{\{\s*github\.event\.workflow_run\.head_branch\s*\}\}/);
  assert.match(workflowLock, /queue: max/);
});

test('risk decision workflow source and lock pin trusted checkouts without persisted credentials', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const lock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  const expectedCheckout = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1';
  for (const [content, label] of [[workflow, 'workflow source'], [lock, 'generated lock']]) {
    const steps = content.split(/(?=^\s+- name:)/gm).filter(step => /^\s+- name: Check out trusted default-branch/.test(step));
    assert.equal(steps.length, 2, `${label} should have two trusted default-branch checkouts`);
    for (const step of steps) {
      assert.match(step, new RegExp(`uses: ${expectedCheckout}`), `${label} should pin the checkout action`);
      assert.match(step, /persist-credentials: false/, `${label} must not persist the token in Git config`);
    }
  }
});

test('risk decision workflow is limited to the feature generator and Codex work branches', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const trigger = workflow.match(/workflow_run:[\s\S]*?^if:/m)?.[0] ?? '';
  const branchFilters = [...trigger.matchAll(/^\s+- '([^']+)'$/gm)].map(([, branch]) => branch);
  assert.deepEqual(branchFilters, ['codex/**', 'planet-feature/**']);
});

test('GH AW compiles the status-only detection gate into the generated job dependency', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const workflowLock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  const gateJob = workflowLock.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$)/m)?.[1] ?? '';
  assert.match(workflow, /detection-gate: status-only/);
  assert.match(gateJob, /^    needs:\r?\n      - agent\r?\n      - detection\r?\n      - resolve-pr\r?\n      - safe_outputs/m);
  assert.doesNotMatch(gateJob, /detection-gate:/);
});

test('custom risk workflow jobs honor the feature-factory kill switch', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const workflowLock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  const sourceResolver = workflow.match(/^  resolve-pr:\r?\n([\s\S]*?)(?=^  [\w-]+:|^safe-outputs:)/m)?.[1] ?? '';
  const sourceGate = workflow.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:|^safe-outputs:)/m)?.[1] ?? '';
  const lockResolver = workflowLock.match(/^  resolve-pr:\r?\n([\s\S]*?)(?=^  [\w-]+:|^safe_outputs:)/m)?.[1] ?? '';
  const lockGate = workflowLock.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:|^safe_outputs:)/m)?.[1] ?? '';
  const enabledSuccessfulRun = /if:[\s\S]*?vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'[\s\S]*?github\.event\.workflow_run\.conclusion == 'success'/s;
  const enabledSuccessfulGate = /if:[\s\S]*?always\(\)[\s\S]*?vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'[\s\S]*?github\.event\.workflow_run\.conclusion == 'success'/s;
  assert.match(sourceResolver, enabledSuccessfulRun);
  assert.match(sourceGate, enabledSuccessfulGate);
  assert.match(lockResolver, enabledSuccessfulRun);
  assert.match(lockGate, enabledSuccessfulGate);
});

test('risk gate still publishes a failure check if exact PR resolution fails', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const workflowLock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  const gateJob = workflowLock.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$)/m)?.[1] ?? '';
  const sourceGateJob = workflow.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$|^safe-outputs:)/m)?.[1] ?? '';
  assert.match(sourceGateJob, /if:[\s\S]*?always\(\)/);
  assert.match(workflow, /PLANET_FEATURE_RESOLUTION_RESULT:\s*\$\{\{\s*needs\.resolve-pr\.result\s*\}\}/);
  assert.match(gateJob, /if:[\s\S]*?always\(\)/);
  assert.match(gateJob, /PLANET_FEATURE_RESOLUTION_RESULT:\s*\$\{\{\s*needs\.resolve-pr\.result\s*\}\}/);
});

test('trusted risk-decision jobs skip fork workflow runs in source and compiled lock', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const workflowLock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  const jobBlock = (content, job) => content.match(new RegExp(`^  ${job}:\\r?\\n([\\s\\S]*?)(?=^  [\\w-]+:\\r?$|^safe[-_]outputs:)`, 'm'))?.[1] ?? '';
  for (const [content, label] of [[workflow, 'source'], [workflowLock, 'compiled lock']]) {
    for (const job of ['resolve-pr', 'fail-closed-risk']) {
      const block = jobBlock(content, job);
      assert.match(block, /github\.event\.workflow_run\.head_repository\.full_name == github\.repository/, `${label} ${job} must reject cross-repository runs`);
      assert.match(block, /github\.event\.workflow_run\.head_repository\.fork == false/, `${label} ${job} must reject fork runs`);
    }
  }
});

test('post-deploy replay requires successful deployment for exact merged feature revision and is idempotent', () => {
  const event = { deploymentState: 'success', merged: true, featureIssue: 44, sourceIssue: 18, featureRevision: '0123456789abcdef0123456789abcdef01234567', replayedKeys: [] };
  const replay = deploymentReplay(event);
  assert.equal(replay.action, 'dispatch-source-issue');
  assert.equal(replay.idempotencyKey, 'feature:44@0123456789abcdef0123456789abcdef01234567->planet:18');
  assert.equal(deploymentReplay({ ...event, deploymentState: 'failure' }).action, 'hold');
  assert.equal(deploymentReplay({ ...event, featureRevision: 'other' }).action, 'hold');
  assert.equal(deploymentReplay({ ...event, replayedKeys: [replay.idempotencyKey] }).action, 'already-replayed');
});

test('owned workflow prompts and safe-output contracts keep every agent advisory and least-privilege', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const request = read('../../.github/workflows/planet-feature-request-factory.md');
  const triage = read('../../.github/workflows/planet-feature-triage.md');
  const implement = read('../../.github/workflows/planet-feature-implementation.md');
  const review = read('../../.github/workflows/planet-feature-haiku-review.md');
  const merge = read('../../.github/workflows/planet-feature-risk-decision.md');
  const riskGate = read('./risk-gate.mjs');
  const coordinator = read('../../.github/workflows/planet-factory-c.yml');
  assert.match(request, /safe-outputs:/);
  assert.match(request, /create-issue:/);
  assert.match(request, /source-snapshot\.txt/);
  assert.match(request, /createHash\('sha256'\)\.update\(issue\.body, 'utf8'\)/);
  assert.doesNotMatch(request, /\$\{\{\s*steps\.source_snapshot\.outputs\./);
  assert.match(request, /untrusted/i);
  assert.match(request, /add-labels:/);
  assert.match(request, /planet:capability-approved/);
  assert.match(request, /planet:held/);
  assert.match(request, /academyverso-planet-source-snapshot:v1/);
  assert.match(request, /contains\(github\.event\.issue\.labels\.\*\.name, 'cosmic-object'\)/,'feature intake must not recursively process its own feature issues');
  assert.match(triage, /preserve the source issue text/i);
  assert.match(implement, /copilot\/gpt-6-luna/);
  assert.match(implement, /create-pull-request:/);
  assert.match(implement, /branch-prefix: planet-feature\//);
  assert.match(review, /claude-haiku/i);
  assert.match(review, /advisory/i);
  assert.doesNotMatch(review, /submit-pull-request-review:/);
  assert.match(merge, /workflow_run:/);
  assert.match(merge, /resolve-workflow-run-pr\.mjs/);
  assert.match(merge, /needs: \[agent, safe_outputs, resolve-pr\]/);
  assert.match(merge, /target: "\$\{\{ needs\.resolve-pr\.outputs\.pr_number \}\}"/);
  assert.match(riskGate, /unclassified/i);
  assert.match(riskGate, /allow_auto_merge/);
  assert.match(merge, /pull-requests:\s*write/);
  assert.doesNotMatch(merge, /administration:\s*read|contents:\s*write/);
  assert.match(coordinator, /deployment_status:/);
  assert.match(coordinator, /types: \[labeled, unlabeled\]/);
  assert.match(coordinator, /github\.event\.label\.name == 'planet:capability-approved'/);
  assert.match(coordinator, /github\.event\.label\.name == 'planet:held'/);
  assert.match(coordinator, /github\.event\.sender\.login == vars\.ACADEMYVERSO_TRIAGE_BOT/);
  assert.doesNotMatch(coordinator, /github\.event\.action == 'opened'/);
  assert.match(coordinator, /replay_admitted/);
});

test('app-created feature requests are triaged only after the trusted label event', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const source = read('../../.github/workflows/planet-feature-triage.md');
  const lock = read('../../.github/workflows/planet-feature-triage.lock.yml');
  assert.match(source, /issues:\s*\r?\n\s*types: \[labeled\]/);
  assert.match(source, /github\.event\.action == 'labeled' &&\s*\r?\n\s*github\.event\.label\.name == 'feature-request'/);
  assert.doesNotMatch(source, /contains\(github\.event\.issue\.labels\.\*\.name, 'feature-request'\)/);
  assert.match(source, /github\.event\.issue\.user\.login == 'academyverso-triage\[bot\]'/);
  assert.match(source, /!github\.event\.issue\.pull_request/);
  assert.match(source, /vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'/);
  assert.match(lock, /github\.event\.issue\.user\.login == 'academyverso-triage\[bot\]'/);
  assert.match(lock, /!github\.event\.issue\.pull_request/);
  assert.match(lock, /vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'/);
  assert.match(source, /workflow_dispatch/);
  assert.match(source, /github\.event_name == 'workflow_dispatch' && inputs\.issue_number > 0/);
  assert.match(lock, /issues:\s*\r?\n\s*types:\s*\r?\n\s*- labeled/);
  assert.match(lock, /github\.event\.action == 'labeled' &&\s*\r?\n\s*github\.event\.label\.name == 'feature-request'/);
  assert.doesNotMatch(lock, /contains\(github\.event\.issue\.labels\.\*\.name, 'feature-request'\)/);
});
test('Planet C CI runs the feature-factory contract suite', () => {
  const audit = readFileSync(new URL('../../.github/workflows/planet-c-validate.yml', import.meta.url), 'utf8');
  assert.match(audit, /node --test experiments\/planet-feature-factory\/contract\.test\.mjs experiments\/planet-feature-factory\/risk-gate\.test\.mjs experiments\/planet-feature-factory\/failed-upstream-risk-gate\.test\.mjs experiments\/planet-feature-factory\/resolve-workflow-run-pr\.test\.mjs experiments\/planet-feature-factory\/read-bound-pr-diff\.test\.mjs/);
});

test('workflow-run risk routing includes the feature implementation branch namespace', () => {
  const implementation = readFileSync(new URL('../../.github/workflows/planet-feature-implementation.md', import.meta.url), 'utf8');
  const riskDecision = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  assert.match(implementation, /branch-prefix: planet-feature\//);
  assert.match(riskDecision, /- 'planet-feature\/\*\*'/);
});
