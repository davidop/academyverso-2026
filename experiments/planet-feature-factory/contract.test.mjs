import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyCapabilities, featureFingerprint, featureIssuePlan, refinedSpecification, implementationPlan, reviewPlan, classifyRisk, autoMergePlan, featureReviewDecision, deploymentReplay } from './contract.mjs';
import { ARCHETYPES, FEATURES, TYPES } from '../../web/worlds/spec.mjs';

test('capability intake uses a catalog synchronized with WorldSpec and identifies unrenderable #120/#124 semantics', () => {
  const catalog = readFileSync(new URL('../../web/worlds/capability-catalog.md', import.meta.url), 'utf8');
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  for (const key of [...TYPES, ...ARCHETYPES, ...FEATURES]) assert.ok(catalog.includes(`\`${key}\``), `catalog must include WorldSpec key ${key}`);
  for (const limitation of ['dream-responsive landscapes', 'transparent animals', 'autonomous-agent narrative']) assert.ok(catalog.includes(limitation), `catalog must name the limitation ${limitation}`);
  assert.match(intake, /web\/worlds\/capability-catalog\.md/);
});

const catalog = ['ocean', 'three-moons'];
test('unsupported capability disclosure keeps source issue held and creates a stable linked feature request', () => {
  const result = classifyCapabilities(['ocean', 'crystal-forests'], catalog);
  assert.deepEqual(result, { supported: ['ocean'], unsupported: ['crystal-forests'] });
  const plan = featureIssuePlan({ sourceIssue: 18, originalText: 'Ocean + crystal forests', unsupported: result.unsupported });
  assert.equal(plan.disposition, 'hold');
  assert.equal(plan.originalText, 'Ocean + crystal forests');
  assert.match(plan.disclosure, /crystal-forests/);
  assert.equal(plan.fingerprint, featureFingerprint(result.unsupported));
  const duplicate = featureIssuePlan({ sourceIssue: 19, originalText: 'different phrasing', unsupported: result.unsupported });
  assert.equal(duplicate.fingerprint, plan.fingerprint);
  assert.equal(duplicate.issueTitle, plan.issueTitle);
});

test('uncertain capability coverage stays hold-only and feature requests deduplicate by canonical title', () => {
  const intake = readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md', import.meta.url), 'utf8');
  assert.match(intake, /If any capability is unsupported, the result is uncertain,[\s\S]*add only `planet:held`; never add the approval label/);
  assert.match(intake, /title uses only canonical unsupported capability keys in sorted order/);
  assert.match(intake, /deduplicate-by-title: true/);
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
  const haikuLock = read('../../.github/workflows/planet-feature-haiku-review.lock.yml');
  const haikuWorkflowName = haikuLock.match(/^name: ["']?(.+?)["']?\s*$/m)?.[1];
  assert.match(workflow, /workflow_run:/);
  assert.ok(haikuWorkflowName);
  assert.match(workflow, new RegExp(`workflows: \\["${haikuWorkflowName}"\\]`));
  assert.match(workflow, /Feature Haiku review receipt: v1/);
  assert.match(workflow, /copilot\/gpt-6-luna/);
  assert.match(workflow, /pull-requests: read/);
  assert.match(workflow, /issues: read/);
  assert.match(workflow, /add-comment:/);
  assert.match(workflow, /Human review recommendation: required/);
  assert.match(workflow, /exact head SHA/i);
  assert.match(workflow, /Never merge|Never approve/i);
  assert.doesNotMatch(workflow, /merge-pull-request:|approve-pull-request:/);
  const haiku = read('../../.github/workflows/planet-feature-haiku-review.md');
  assert.match(haiku, /Feature Haiku review receipt: v1/);
  assert.match(haiku, /Findings: <non-negative integer, or unknown>/);
  assert.match(haiku, /method: get_files/);
  assert.match(haiku, /perPage: 4/);
  assert.match(haiku, /incrementing `page` by one until a page returns no files/);
  assert.match(haiku, /reduce `perPage` down to 1/);
  assert.match(haiku, /restart pagination from page 1 using that same smaller `perPage`/);
  assert.match(haiku, /Do not call `get_diff`/);
  assert.match(haiku, /Do not use shell, write files, change code/);
  assert.match(haiku, /If the GitHub tool's own `<persisted-output>` wrapper reports `Full output saved to: <path>` above its preview/);
  assert.match(haiku, /only the already-allowlisted `wc`, `head`, and `tail` commands, and only on that exact returned path/);
  assert.match(haiku, /bash: \["head", "tail", "wc"\]/);
  assert.match(haiku, /Never read or search the repository workspace or any other path, and never run any other command/);
  assert.match(haiku, /call `report_incomplete`/);
  assert.match(haiku, /emit no findings or receipt/);
  assert.match(haiku, /sole exception and overrides the general no-shell prohibition/);
  assert.match(haiku, /do not use the line-oriented `Read` tool/);
  assert.match(haiku, /`wc -c -- "<path>"`/);
  assert.match(haiku, /`head -c 12000 -- "<path>"`/);
  assert.match(haiku, /`tail -c \+12001 -- "<path>" \| head -c 12000`/);
  assert.match(haiku, /increasing the starting offset by exactly 12000 each time until the reported byte length is covered/);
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

test('risk decisions serialize all revisions of the same PR source branch', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const workflow = read('../../.github/workflows/planet-feature-risk-decision.md');
  const workflowLock = read('../../.github/workflows/planet-feature-risk-decision.lock.yml');
  assert.match(workflow, /concurrency:/);
  assert.match(workflow, /group: planet-feature-risk-\$\{\{ github\.event\.workflow_run\.head_branch \}\}/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /queue: max/);
  assert.match(workflowLock, /group:\s*planet-feature-risk-\$\{\{\s*github\.event\.workflow_run\.head_branch\s*\}\}/);
  assert.match(workflowLock, /queue: max/);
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
  const enabledSuccessfulRun = /if:.*vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'.*github\.event\.workflow_run\.conclusion == 'success'/s;
  const enabledSuccessfulGate = /if: always\(\).*vars\.ACADEMYVERSO_PLANET_FACTORY_ENABLED == 'true'.*github\.event\.workflow_run\.conclusion == 'success'/s;
  assert.match(sourceResolver, enabledSuccessfulRun);
  assert.match(sourceGate, enabledSuccessfulGate);
  assert.match(lockResolver, enabledSuccessfulRun);
  assert.match(lockGate, enabledSuccessfulGate);
});

test('risk gate still publishes a failure check if exact PR resolution fails', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const workflowLock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  const gateJob = workflowLock.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$)/m)?.[1] ?? '';
  assert.match(workflow, /fail-closed-risk:[\s\S]*?if: always\(\)/);
  assert.match(workflow, /PLANET_FEATURE_RESOLUTION_RESULT:\s*\$\{\{\s*needs\.resolve-pr\.result\s*\}\}/);
  assert.match(gateJob, /if: always\(\)/);
  assert.match(gateJob, /PLANET_FEATURE_RESOLUTION_RESULT:\s*\$\{\{\s*needs\.resolve-pr\.result\s*\}\}/);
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
  assert.match(request, /createHash\('sha256'\)\.update\(event\.issue\.body/);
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
  assert.match(coordinator, /types: \[labeled\]/);
  assert.match(coordinator, /github\.event\.label\.name == 'planet:capability-approved'/);
  assert.match(coordinator, /github\.event\.sender\.login == vars\.ACADEMYVERSO_TRIAGE_BOT/);
  assert.doesNotMatch(coordinator, /github\.event\.action == 'opened'/);
  assert.match(coordinator, /replay_admitted/);
});

test('Planet C CI runs the feature-factory contract suite', () => {
  const audit = readFileSync(new URL('../../.github/workflows/planet-c-validate.yml', import.meta.url), 'utf8');
  assert.match(audit, /node --test experiments\/planet-feature-factory\/contract\.test\.mjs experiments\/planet-feature-factory\/risk-gate\.test\.mjs experiments\/planet-feature-factory\/resolve-workflow-run-pr\.test\.mjs/);
});

test('workflow-run risk routing includes the feature implementation branch namespace', () => {
  const implementation = readFileSync(new URL('../../.github/workflows/planet-feature-implementation.md', import.meta.url), 'utf8');
  const riskDecision = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  assert.match(implementation, /branch-prefix: planet-feature\//);
  assert.match(riskDecision, /- 'planet-feature\/\*\*'/);
});
