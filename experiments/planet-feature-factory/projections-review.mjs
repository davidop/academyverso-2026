// Advisory structural reviewer for agent-proposed Planet Feature Factory PRs (#214).
// Pure functions plus a small CLI used by .github/workflows/planet-feature-projections-review.yml.
// The workflow runs the copy of this file staged from the default branch, never the PR's own copy.
// Advisory-only: this module never blocks, comments, merges, or enables Projections trust mode.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';

export const RECEIPT_SCHEMA = 'planet-feature-projections-review/v1';
export const COMPARISON_FORMAT = 'projections.comparison';
// Extractors verified upstream (v0.4.0) as file readers that never run repository code.
// Anything outside this list is rejected: unsafe extractors make the review incomplete.
export const ALLOWED_EXTRACTORS = Object.freeze([
  'github-actions-jobs',
  'github-agentic-workflows',
  'repository-map',
  'workspace-dependencies',
]);
export const MAX_SUMMARY_FINDINGS = 25;

export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function evaluateEligibility({ enabled, isDraft, labels = [], sameRepository }) {
  const reasons = [];
  if (!enabled) reasons.push('ACADEMYVERSO_PLANET_FACTORY_ENABLED is not "true"');
  if (isDraft) reasons.push('pull request is a draft');
  if (!labels.includes('agent-proposed')) reasons.push('missing agent-proposed label');
  if (!sameRepository) reasons.push('head repository differs from base repository');
  return { eligible: reasons.length === 0, reasons };
}

export function inspectDefinitions(definitionsDir) {
  const definitions = [];
  const problems = [];
  let files;
  try {
    files = readdirSync(definitionsDir).filter((name) => name.endsWith('.json')).sort();
  } catch (error) {
    return { definitions, problems: [`trusted definitions directory not readable: ${error.message}`] };
  }
  if (files.length === 0) problems.push('no trusted projection definitions found');
  for (const name of files) {
    const path = join(definitionsDir, name);
    const id = basename(name, '.json');
    try {
      const raw = readFileSync(path);
      const spec = JSON.parse(raw.toString('utf8'));
      const extractor = spec?.extractor;
      if (typeof extractor !== 'string' || !ALLOWED_EXTRACTORS.includes(extractor)) {
        problems.push(`projection ${id} uses extractor "${extractor}" which is outside the trusted no-code-execution allowlist`);
        continue;
      }
      definitions.push({ id, extractor, digest: `sha256:${sha256Hex(raw)}` });
    } catch (error) {
      problems.push(`projection ${id} definition unreadable: ${error.message}`);
    }
  }
  return { definitions, problems };
}

export function inspectComparison(filePath, projectionId) {
  const base = { projection: projectionId, status: 'error', digest: null, entityCount: 0, relationshipCount: 0, changeCount: 0, findingIds: [], problems: [] };
  let raw;
  try {
    raw = readFileSync(filePath);
  } catch (error) {
    return { ...base, problems: [`comparison output unreadable: ${error.message}`] };
  }
  const digest = `sha256:${sha256Hex(raw)}`;
  let doc;
  try {
    doc = JSON.parse(raw.toString('utf8'));
  } catch (error) {
    return { ...base, digest, problems: [`comparison output is not valid JSON: ${error.message}`] };
  }
  // Reject spoofed or truncated artifacts: only genuine projections.comparison documents pass.
  if (!doc || doc.format !== COMPARISON_FORMAT || doc.error || !doc.comparison || !Array.isArray(doc.comparison.changes) ||
      !Array.isArray(doc.before?.extraction?.entities) || !Array.isArray(doc.before?.extraction?.relationships) ||
      !Array.isArray(doc.after?.extraction?.entities) || !Array.isArray(doc.after?.extraction?.relationships) ||
      doc.comparison.changes.some((change) => !change || typeof change.id !== 'string' || typeof change.status !== 'string')) {
    return { ...base, digest, problems: ['comparison output is not a projections.comparison document (spoofed or failed artifact rejected)'] };
  }
  const entities = doc.after?.extraction?.entities ?? [];
  const relationships = doc.after?.extraction?.relationships ?? [];
  const changes = doc.comparison.changes;
  const findingIds = changes.map((change) => `${projectionId}:${change.collection ?? 'entities'}:${change.id}:${change.status}`);
  const status = entities.length === 0 ? 'empty' : 'extracted';
  return {
    projection: projectionId,
    status,
    digest,
    entityCount: entities.length,
    relationshipCount: relationships.length,
    changeCount: changes.length,
    findingIds,
    notices: Array.isArray(doc.notices) ? doc.notices : [],
    comparisonVersion: doc.version ?? null,
    problems: doc.error ? [`compare failed: ${doc.error}`] : [],
  };
}

export function deriveDisposition(coverage, { bindingVerified, definitionProblems }) {
  const reasons = [];
  if (!bindingVerified) reasons.push('base or head SHA was not bound to the local clone');
  for (const problem of definitionProblems) reasons.push(problem);
  const errored = coverage.filter((entry) => entry.status === 'error');
  const empty = coverage.filter((entry) => entry.status === 'empty');
  if (errored.length > 0) {
    const details = errored.map((entry) => ((entry.problems ?? []).length > 0 ? `${entry.projection} (${entry.problems.join('; ')})` : entry.projection));
    reasons.push(`projection extraction failed: ${details.join(', ')}`);
  }
  // Missing evidence is never reported as clear: an empty extraction means we cannot see the change.
  if (empty.length > 0) reasons.push(`projection extracted no entities: ${empty.map((entry) => entry.projection).join(', ')}`);
  if (reasons.length > 0) return { disposition: 'incomplete', reasons };
  const findingIds = coverage.flatMap((entry) => entry.findingIds);
  if (findingIds.length > 0) return { disposition: 'findings', reasons: [] };
  return { disposition: 'clear', reasons: [] };
}

export function buildReceipt(input) {
  const {
    repository, pullRequest, baseSha, headSha, bindingVerified, cliVersion,
    runId, runAttempt, definitions, coverage, definitionProblems,
  } = input;
  const { disposition, reasons } = deriveDisposition(coverage, { bindingVerified, definitionProblems });
  return {
    schema: RECEIPT_SCHEMA,
    advisoryOnly: true,
    repository,
    pullRequest,
    baseSha,
    headSha,
    bindingVerified,
    cliVersion,
    runId,
    runAttempt,
    definitions,
    coverage: coverage.map(({ problems, notices, ...entry }) => ({ ...entry, problems, notices })),
    disposition,
    reasons,
    findingIds: coverage.flatMap((entry) => entry.findingIds),
    artifactDigests: coverage.map(({ projection, digest }) => ({ projection, digest })),
    generatedAt: new Date().toISOString(),
  };
}

export function renderSummary(receipt) {
  const lines = [];
  lines.push('## Planet Feature Projections review (advisory)');
  lines.push('');
  lines.push(`**Disposition:** ${receipt.disposition} · **PR:** #${receipt.pullRequest} · **Compare:** \`${String(receipt.baseSha).slice(0, 12)}..${String(receipt.headSha).slice(0, 12)}\``);
  lines.push(`**CLI:** projections ${receipt.cliVersion} · **Run:** ${receipt.runId}/${receipt.runAttempt}`);
  lines.push('');
  if (receipt.reasons.length > 0) {
    lines.push(...receipt.reasons.map((reason) => `- ⚠️ ${reason}`));
    lines.push('');
  }
  lines.push('| Projection | Status | Entities | Changes | Artifact digest |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const entry of receipt.coverage) {
    lines.push(`| ${entry.projection} | ${entry.status} | ${entry.entityCount} | ${entry.changeCount} | \`${String(entry.digest ?? '').slice(0, 16)}\` |`);
  }
  lines.push('');
  const shown = receipt.findingIds.slice(0, MAX_SUMMARY_FINDINGS);
  if (shown.length > 0) {
    lines.push(`### Finding IDs (${receipt.findingIds.length} total)`);
    lines.push('');
    lines.push(...shown.map((id) => `- \`${id}\``));
    if (receipt.findingIds.length > shown.length) {
      lines.push(`- … ${receipt.findingIds.length - shown.length} more omitted; see the review artifact for the full list`);
    }
    lines.push('');
  }
  lines.push('_Missing evidence is never reported as clear. Advisory only: this review has no merge authority and changes nothing else in the pipeline._');
  return lines.join('\n');
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key?.startsWith('--')) throw new Error(`unexpected argument: ${key}`);
    args[key.slice(2)] = argv[i + 1];
  }
  return args;
}

export function runCli(argv, { log = console.log } = {}) {
  const args = parseArgs(argv);
  for (const required of ['repo', 'pr', 'base-sha', 'head-sha', 'binding-ok', 'cli-version', 'definitions-dir', 'compare-dir', 'receipt-out', 'summary-out']) {
    if (args[required] === undefined) throw new Error(`missing --${required}`);
  }
  const { definitions, problems } = inspectDefinitions(args['definitions-dir']);
  const coverage = definitions.map(({ id }) => inspectComparison(join(args['compare-dir'], `${id}.json`), id));
  const receipt = buildReceipt({
    repository: args.repo,
    pullRequest: Number(args.pr),
    baseSha: args['base-sha'],
    headSha: args['head-sha'],
    bindingVerified: args['binding-ok'] === 'true',
    cliVersion: args['cli-version'],
    runId: args['run-id'] ?? null,
    runAttempt: args['run-attempt'] ?? null,
    definitions,
    coverage,
    definitionProblems: problems,
  });
  writeFileSync(args['receipt-out'], `${JSON.stringify(receipt, null, 2)}\n`);
  writeFileSync(args['summary-out'], `${renderSummary(receipt)}\n`, { flag: 'a' });
  log(`disposition: ${receipt.disposition}`);
  return receipt;
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1].replaceAll('\\', '/')}`) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}