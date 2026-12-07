import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateFeatureRiskGate, parseHaikuReceipt, parseRiskDecisionReceipt, runFeatureRiskGate, selectHaikuReviewReceipt, selectRiskDecisionReceipt } from './risk-gate.mjs';

const sha = '0123456789abcdef0123456789abcdef01234567';
const baseSha = 'abcdef0123456789abcdef0123456789abcdef01';
const haikuBody = `Feature Haiku review receipt: v1\nPR: #17\nBase SHA: ${baseSha}\nHead SHA: ${sha}\nFindings: 0\nDisposition: clear`;
const decisionBody = `Planet feature risk decision receipt: v1\nPR: #17\nRun ID: 987654\nBase SHA: ${baseSha}\nHead SHA: ${sha}\nRisk: low\nHuman review recommendation: not-required\nHaiku findings: 0\nBasis: documentation-only change with no findings`;

function safeEvidence(overrides = {}) {
  return {
    haikuReceipt: parseHaikuReceipt({ body: haikuBody, login: 'github-actions[bot]' }),
    riskReceipt: parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions[bot]' }),
    pullRequest: { number: 17, baseSha, headSha: sha, author: 'submitter', baseBranch: 'main', draft: false, labels: ['agent-proposed'] },
    runId: '987654',
    files: [{ filename: 'docs/planet-factory.md', status: 'modified' }],
    repository: { allow_auto_merge: true },
    branchProtection: { required_status_checks: { contexts: ['ci', 'Planet Feature Risk Gate'] }, required_pull_request_reviews: { required_approving_review_count: 1 } },
    checkRuns: [{ name: 'ci', status: 'completed', conclusion: 'success' }],
    reviews: [{ user: { login: 'maintainer', type: 'User' }, state: 'APPROVED', commit_id: sha }],
    ...overrides
  };
}

test('parses only complete bot-authored, versioned receipts', () => {
  assert.equal(parseHaikuReceipt({ body: haikuBody, login: 'github-actions[bot]' }).findings, 0);
  assert.equal(parseHaikuReceipt({ body: haikuBody.replace(`Base SHA: ${baseSha}\n`, ''), login: 'github-actions[bot]' }), null);
  assert.equal(parseHaikuReceipt({ body: haikuBody, login: 'github-actions' }), null);
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions[bot]' }).recommendation, 'not-required');
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody.replace(`Base SHA: ${baseSha}\n`, ''), login: 'github-actions[bot]' }), null);
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions' }), null);
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody, login: 'human' }), null);
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody.replace('Run ID: 987654\n', ''), login: 'github-actions[bot]' }), null);
  assert.equal(parseHaikuReceipt({ body: haikuBody.replace('Findings: 0', 'Findings: unknown').replace('Disposition: clear', 'Disposition: unbound'), login: 'github-actions[bot]' }).findings, null);
});

test('accepts idempotent duplicate risk receipts but rejects conflicting rerun receipts', async () => {
  const comment = { body: decisionBody, user: { login: 'github-actions[bot]' } };
  const selected = selectRiskDecisionReceipt([comment, { ...comment }], 17, sha, baseSha, '987654');
  assert.deepEqual(selected, parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions[bot]' }));
  const conflicting = { ...comment, body: decisionBody.replace('Risk: low', 'Risk: high') };
  assert.equal(selectRiskDecisionReceipt([comment, conflicting], 17, sha, baseSha, '987654'), null);
});

test('accepts identical Haiku rerun receipts but rejects conflicting findings for the same head', async () => {
  const comment = { body: haikuBody, user: { login: 'github-actions[bot]' } };
  assert.deepEqual(selectHaikuReviewReceipt([comment, { ...comment }], 17, sha, baseSha), parseHaikuReceipt({ body: haikuBody, login: 'github-actions[bot]' }));
  const conflicting = { ...comment, body: haikuBody.replace('Findings: 0', 'Findings: 2').replace('Disposition: clear', 'Disposition: findings') };
  assert.equal(selectHaikuReviewReceipt([comment, conflicting], 17, sha, baseSha), null);
});

test('requires both reviewer receipts to match the live PR base and head SHAs', () => {
  const safe = safeEvidence();
  const staleHaiku = parseHaikuReceipt({ body: haikuBody.replace(baseSha, 'f'.repeat(40)), login: 'github-actions[bot]' });
  const staleRisk = parseRiskDecisionReceipt({ body: decisionBody.replace(baseSha, 'f'.repeat(40)), login: 'github-actions[bot]' });
  assert.equal(evaluateFeatureRiskGate({ ...safe, haikuReceipt: staleHaiku }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, riskReceipt: staleRisk }).action, 'human-review');
  assert.equal(selectHaikuReviewReceipt([{ body: haikuBody.replace(baseSha, 'f'.repeat(40)), user: { login: 'github-actions[bot]' } }], 17, sha, baseSha), null);
  assert.equal(selectRiskDecisionReceipt([{ body: decisionBody.replace(baseSha, 'f'.repeat(40)), user: { login: 'github-actions[bot]' } }], 17, sha, baseSha, '987654'), null);
});

test('permits auto-merge only for exact-SHA, zero-finding docs changes with verified GitHub protections', () => {
  assert.deepEqual(evaluateFeatureRiskGate(safeEvidence()), { action: 'request-auto-merge', risk: 'low', reason: 'protected_low_risk_candidate' });
});

test('model risk receipts are advisory and cannot lower deterministic path risk', () => {
  const highRiskReceipt = parseRiskDecisionReceipt({
    body: decisionBody.replace('Risk: low', 'Risk: high').replace('Human review recommendation: not-required', 'Human review recommendation: required'),
    login: 'github-actions[bot]'
  });
  assert.deepEqual(evaluateFeatureRiskGate(safeEvidence({
    riskReceipt: highRiskReceipt,
    files: [{ filename: 'src/feature.mjs', status: 'modified' }]
  })), { action: 'human-review', risk: 'high', reason: 'high_risk_changes' });
  assert.deepEqual(evaluateFeatureRiskGate(safeEvidence({ riskReceipt: highRiskReceipt })), {
    action: 'human-review', risk: 'low', reason: 'risk_decision_escalation'
  });
});

test('requires exact safe model risk evidence and never lets it lower deterministic path risk', () => {
  const safe = safeEvidence();
  const makeRisk = (overrides = {}) => ({ ...safe.riskReceipt, ...overrides });
  for (const riskReceipt of [
    null,
    makeRisk({ runId: '987655' }),
    makeRisk({ risk: 'unknown' }),
    makeRisk({ recommendation: 'required' }),
    makeRisk({ haikuFindings: null }),
    makeRisk({ haikuFindings: 1 })
  ]) {
    assert.equal(evaluateFeatureRiskGate({ ...safe, riskReceipt }).action, 'human-review');
  }
  assert.deepEqual(evaluateFeatureRiskGate({
    ...safe,
    files: [{ filename: 'src/feature.mjs', status: 'modified' }],
    riskReceipt: makeRisk()
  }), { action: 'human-review', risk: 'high', reason: 'high_risk_changes' });
  assert.equal(evaluateFeatureRiskGate(safe).action, 'request-auto-merge');
});

test('routes stale, risky, unprotected, unconfigured, or incomplete evidence to human review', () => {
  const safe = safeEvidence();
  assert.equal(evaluateFeatureRiskGate({ ...safe, runId: '987655' }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, riskReceipt: parseRiskDecisionReceipt({ body: decisionBody.replace(sha, 'f'.repeat(40)), login: 'github-actions[bot]' }) }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: '.github/workflows/release.yml' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: '.github/workflows/planet-feature-haiku-review.md' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: '.github/workflows/planet-feature-haiku-review.lock.yml' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection: null }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, repository: { allow_auto_merge: false } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, checkRuns: [{ name: 'ci', status: 'completed', conclusion: 'failure' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, reviews: [] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, pullRequest: { ...safe.pullRequest, draft: true } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, pullRequest: { ...safe.pullRequest, labels: [] } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection: { ...safe.branchProtection, required_status_checks: { contexts: ['ci'] } } }).action, 'human-review');
});

test('risk gate runs after the GH AW risk-decision workflow and does not use pull_request_target', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const gateJob = workflow.match(/^  fail-closed-risk:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$|^safe-outputs:)/m)?.[1] ?? '';
  assert.match(workflow, /workflow_run:/);
  assert.match(workflow, /resolve-pr:/);
  assert.match(workflow, /needs\.resolve-pr\.outputs\.pr_number/);
  assert.match(workflow, /safe-outputs:\s+needs: \[resolve-pr\]/);
  assert.match(workflow, /fail-closed-risk:/);
  assert.match(workflow, /needs: \[agent, safe_outputs, resolve-pr\]/);
  assert.match(gateJob, /pull-requests: write/);
  assert.match(gateJob, /checks: write/);
  assert.match(gateJob, /statuses: read/);
  assert.doesNotMatch(workflow, /pull_request_target|contents: write/);
  assert.match(workflow, /risk-gate\.mjs/);
  assert.match(workflow, /resolve-workflow-run-pr\.mjs/);
  assert.doesNotMatch(workflow, /issue_comment:/);
});

test('risk decision workflow pins both trusted checkouts and disables persisted checkout credentials', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  const lock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  for (const [content, label] of [[workflow, 'source'], [lock, 'generated lock']]) {
    const checkouts = content.split(/(?=^\s+- name:)/gm).filter(step => /^\s+- name: Check out trusted default-branch/m.test(step));
    assert.equal(checkouts.length, 2, `${label} should retain both trusted checkouts`);
    for (const checkout of checkouts) {
      assert.match(checkout, /uses: actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/);
      assert.match(checkout, /persist-credentials: false/);
    }
  }
});

test('advisory workflow resolves its PR from the exact workflow-run head before agent and comment output', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.md', import.meta.url), 'utf8');
  assert.match(workflow, /resolve-workflow-run-pr\.mjs/);
  assert.match(workflow, /needs\.resolve-pr\.outputs\.head_sha/);
  assert.match(workflow, /target: "\$\{\{ needs\.resolve-pr\.outputs\.pr_number \}\}"/);
  assert.match(workflow, /workflow_run\.conclusion == 'success'/);
  assert.doesNotMatch(workflow, /workflow_run\.pull_requests\[0\]/);
});

test('revokes auto-merge for human review and publishes an informational neutral status without requesting merge', async () => {
  const comments = [
    { user: { login: 'github-actions[bot]' }, body: haikuBody.replace('Findings: 0', 'Findings: 1').replace('Disposition: clear', 'Disposition: findings') },
    { user: { login: 'github-actions[bot]' }, body: decisionBody.replace('Risk: low', 'Risk: high').replace('Human review recommendation: not-required', 'Human review recommendation: required').replace('Haiku findings: 0', 'Haiku findings: 1') }
  ];
  const calls = [];
  const pullRequest = { number: 17, node_id: 'PR_node_17', head: { sha }, user: { login: 'submitter' }, base: { ref: 'main' }, draft: false, labels: [{ name: 'agent-proposed' }] };
  const fakeFetch = async (url, options = {}) => {
    const path = String(url);
    calls.push({ path, options });
    if (path === 'https://api.github.com/graphql') {
      const request = JSON.parse(options.body);
      if (request.query.startsWith('query')) return new Response(JSON.stringify({ data: { node: { autoMergeRequest: { enabledAt: '2026-12-01T10:00:00Z' } } } }), { status: 200 });
      return new Response(JSON.stringify({ data: { disablePullRequestAutoMerge: { pullRequest: { number: 17 } } } }), { status: 200 });
    }
    if (path.endsWith(`/commits/${sha}/pulls?per_page=100&page=1`)) return new Response(JSON.stringify([{ number: 17, state: 'open', head: { sha, repo: { full_name: 'davidop/academyverso-2026' } }, base: { repo: { full_name: 'davidop/academyverso-2026' } } }]), { status: 200 });
    if (path.endsWith('/pulls/17')) return new Response(JSON.stringify(pullRequest), { status: 200 });
    if (path.includes('/issues/17/comments?')) return new Response(JSON.stringify(comments), { status: 200 });
    if (path.includes('/pulls/17/files?')) return new Response(JSON.stringify([{ filename: 'src/unsafe.js', status: 'modified' }]), { status: 200 });
    if (path.endsWith('/repos/davidop/academyverso-2026')) return new Response(JSON.stringify({ allow_auto_merge: true }), { status: 200 });
    if (path.includes('/pulls/17/reviews?')) return new Response(JSON.stringify([]), { status: 200 });
    if (path.endsWith('/branches/main/protection')) return new Response(JSON.stringify({ required_status_checks: { contexts: ['ci', 'Planet Feature Risk Gate'] }, required_pull_request_reviews: { required_approving_review_count: 1 } }), { status: 200 });
    if (path.endsWith(`/commits/${sha}/check-runs`)) return new Response(JSON.stringify({ check_runs: [{ name: 'ci', status: 'completed', conclusion: 'success' }] }), { status: 200 });
    if (path.endsWith(`/commits/${sha}/statuses`)) return new Response(JSON.stringify([]), { status: 200 });
    if (path.endsWith('/check-runs') && options.method === 'POST') return new Response(JSON.stringify({ id: 700 }), { status: 201 });
    throw new Error(`Unexpected API request: ${path}`);
  };
  let mergeCalled = false;
  const result = await runFeatureRiskGate({
    env: { GITHUB_REPOSITORY: 'davidop/academyverso-2026', GITHUB_TOKEN: 'test-token', PLANET_FEATURE_RESOLUTION_RESULT: 'success', PLANET_FEATURE_PR_NUMBER: '17', PLANET_FEATURE_HEAD_SHA: sha, PLANET_FEATURE_RUN_ID: '987654' },
    event: { repository: { full_name: 'davidop/academyverso-2026' }, workflow_run: { id: 987654, conclusion: 'success', head_sha: sha, head_repository: { full_name: 'davidop/academyverso-2026' } } },
    fetchImpl: fakeFetch,
    runGh: () => { mergeCalled = true; return { status: 0 }; }
  });
  const createdCheck = calls.find(call => call.path.endsWith('/check-runs') && call.options.method === 'POST');
  assert.equal(result.action, 'human-review');
  assert.ok(calls.some(call => call.path === 'https://api.github.com/graphql' && JSON.parse(call.options.body).query.startsWith('mutation')));
  assert.equal(JSON.parse(createdCheck.options.body).conclusion, 'neutral');
  assert.match(JSON.parse(createdCheck.options.body).output.summary, /advisory human-review recommendation only; this neutral status is informational and GitHub treats it as successful/);
  assert.match(JSON.parse(createdCheck.options.body).output.summary, /Repository review rules must enforce human approval/);
  assert.equal(mergeCalled, false);
});

test('rejects untrusted workflow runs and publishes failure for unresolved trusted runs', async () => {
  for (const { event, prNumber, headSha, runId, resolutionResult, expected } of [
    { event: { workflow_run: { conclusion: 'success', head_sha: sha, pull_requests: [] } }, prNumber: '', expected: 'resolution-failed' },
    { event: { workflow_run: { conclusion: 'failure', head_sha: sha, pull_requests: [{ number: 17 }] } }, prNumber: '17', expected: 'no-op' },
    { event: { workflow_run: { conclusion: 'success', head_sha: 'not-a-sha', pull_requests: [{ number: 17 }] } }, prNumber: '17', expected: 'no-op' },
    { event: { workflow_run: { conclusion: 'success', head_sha: sha, pull_requests: [] } }, prNumber: '17', headSha: 'f'.repeat(40), resolutionResult: 'success', expected: 'resolution-failed' },
    { event: { workflow_run: { conclusion: 'success', head_sha: sha, pull_requests: [] } }, prNumber: '17', headSha: sha, runId: '987655', resolutionResult: 'success', expected: 'resolution-failed' }
  ]) {
    const calls = [];
    const result = await runFeatureRiskGate({
      env: { GITHUB_REPOSITORY: 'davidop/academyverso-2026', GITHUB_TOKEN: 'test-token', PLANET_FEATURE_RESOLUTION_RESULT: resolutionResult, PLANET_FEATURE_PR_NUMBER: prNumber, PLANET_FEATURE_HEAD_SHA: headSha ?? sha, PLANET_FEATURE_RUN_ID: runId ?? '987654' },
      event: { repository: { full_name: 'davidop/academyverso-2026' }, ...event, workflow_run: { ...event.workflow_run, id: 987654, head_repository: { full_name: 'davidop/academyverso-2026' } } },
      fetchImpl: async (url, options = {}) => {
        calls.push({ url: String(url), options });
        if (String(url).endsWith('/check-runs') && options.method === 'POST') return new Response(JSON.stringify({ id: 700 }), { status: 201 });
        throw new Error(`Unexpected API request: ${url}`);
      },
      runGh: () => { throw new Error('Must not request auto-merge for an unresolved or unsuccessful run'); }
    });
    assert.equal(result.action, expected);
    if (expected === 'no-op') assert.deepEqual(calls, []);
    else {
      assert.equal(calls.length, 1);
      assert.ok(calls[0].url.endsWith('/check-runs'));
      assert.equal(JSON.parse(calls[0].options.body).conclusion, 'failure');
    }
  }
});

test('publishes a failure check on the trusted upstream SHA when PR resolution fails', async () => {
  const calls = [];
  const repo = 'davidop/academyverso-2026';
  const event = { repository: { full_name: repo }, workflow_run: { id: 987655, conclusion: 'success', head_sha: sha, head_repository: { full_name: repo } } };
  const result = await runFeatureRiskGate({
    env: { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: 'test-token', PLANET_FEATURE_RESOLUTION_RESULT: 'failure' },
    event,
    fetchImpl: async (url, options = {}) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ id: 701 }), { status: 201 });
    },
    runGh: () => { throw new Error('Must not query or merge an unresolved PR'); }
  });
  assert.equal(result.action, 'resolution-failed');
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/check-runs'));
  const check = JSON.parse(calls[0].options.body);
  assert.equal(check.name, 'Planet Feature Risk Gate');
  assert.equal(check.head_sha, sha);
  assert.equal(check.conclusion, 'failure');
});

test('revokes prior auto-merge when GitHub evidence is incomplete and blocks the gate if revocation fails', async () => {
  const pullRequest = { number: 17, node_id: 'PR_node_17', head: { sha }, user: { login: 'submitter' }, base: { ref: 'main' }, draft: false, labels: [{ name: 'agent-proposed' }] };
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    const path = String(url);
    calls.push({ path, options });
    if (path === 'https://api.github.com/graphql') {
      const request = JSON.parse(options.body);
      if (request.query.startsWith('query')) return new Response(JSON.stringify({ data: { node: { autoMergeRequest: { enabledAt: '2026-12-01T10:00:00Z' } } } }), { status: 200 });
      return new Response(JSON.stringify({ errors: [{ message: 'permission denied' }] }), { status: 200 });
    }
    if (path.endsWith('/pulls/17')) return new Response(JSON.stringify(pullRequest), { status: 200 });
    if (path.includes('/issues/17/comments?')) return new Response('', { status: 403 });
    if (path.includes('/pulls/17/files?')) return new Response(JSON.stringify([]), { status: 200 });
    if (path.endsWith('/repos/davidop/academyverso-2026')) return new Response(JSON.stringify({ allow_auto_merge: true }), { status: 200 });
    if (path.includes('/pulls/17/reviews?')) return new Response(JSON.stringify([]), { status: 200 });
    if (path.endsWith('/check-runs') && options.method === 'POST') return new Response(JSON.stringify({ id: 700 }), { status: 201 });
    throw new Error(`Unexpected API request: ${path}`);
  };
  const result = await runFeatureRiskGate({
    env: { GITHUB_REPOSITORY: 'davidop/academyverso-2026', GITHUB_TOKEN: 'test-token', PLANET_FEATURE_RESOLUTION_RESULT: 'success', PLANET_FEATURE_PR_NUMBER: '17', PLANET_FEATURE_HEAD_SHA: sha, PLANET_FEATURE_RUN_ID: '987654' },
    event: { repository: { full_name: 'davidop/academyverso-2026' }, workflow_run: { id: 987654, conclusion: 'success', head_sha: sha, head_repository: { full_name: 'davidop/academyverso-2026' } } },
    fetchImpl: fakeFetch,
    runGh: () => ({ status: 0 })
  });
  const gateRun = calls.find(call => call.path.endsWith('/check-runs') && call.options.method === 'POST');
  assert.equal(result.action, 'hold');
  assert.equal(result.reason, 'github_evidence_unavailable_and_auto_merge_not_revoked');
  assert.ok(calls.some(call => call.path === 'https://api.github.com/graphql' && JSON.parse(call.options.body).query.startsWith('mutation')));
  assert.equal(JSON.parse(gateRun.options.body).conclusion, 'failure');
});


test('risk gate requires independent successful CI, not its own check alone', () => {
  const safe = safeEvidence();
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection: { ...safe.branchProtection, required_status_checks: { contexts: ['Planet Feature Risk Gate'] } }, checkRuns: [] }).action, 'human-review');
  for (const conflicting of [
    { name: 'ci', status: 'completed', conclusion: 'failure' },
    { name: 'ci', status: 'in_progress', conclusion: null }
  ]) assert.equal(evaluateFeatureRiskGate({ ...safe, checkRuns: [...safe.checkRuns, conflicting] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, statuses: [{ context: 'ci', state: 'failure' }] }).action, 'human-review');
});

test('required app-bound CI cannot be substituted by another app or commit status', () => {
  const safe = safeEvidence();
  const branchProtection = { ...safe.branchProtection, required_status_checks: { contexts: ['ci', 'Planet Feature Risk Gate'], checks: [{ context: 'ci', app_id: 123 }] } };
  const wrong = [{ ...safe.checkRuns[0], app: { id: 456 } }];
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection, checkRuns: wrong, statuses: [{ context: 'ci', state: 'success' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection, checkRuns: [{ ...safe.checkRuns[0], app: { id: 123 } }] }).action, 'request-auto-merge');
});

test('human approvals must be positive, non-bot, exact-head and not opposed by changes requested', () => {
  const safe = safeEvidence();
  const base = safe.reviews[0];
  const variants = [
    { branchProtection: { ...safe.branchProtection, required_pull_request_reviews: { required_approving_review_count: 0 } } },
    { reviews: [{ ...base, commit_id: 'f'.repeat(40) }] },
    { reviews: [{ ...base, user: { login: 'agent[bot]', type: 'Bot' } }] },
    { reviews: [...safe.reviews, { user: { login: 'reviewer', type: 'User' }, state: 'CHANGES_REQUESTED', commit_id: sha }] }
  ];
  for (const variant of variants) assert.equal(evaluateFeatureRiskGate({ ...safe, ...variant }).action, 'human-review');
});

test('renaming source or workflow code into documentation is not docs-only risk', () => {
  const safe = safeEvidence();
  for (const previous_filename of ['src/feature.mjs', '.github/workflows/release.yml']) {
    assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: 'docs/renamed.md', status: 'renamed', previous_filename }] }).action, 'human-review');
  }
  assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: 'docs/renamed.md', status: 'renamed' }] }).action, 'human-review');
});
