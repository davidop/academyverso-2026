import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateFeatureRiskGate, parseHaikuReceipt, parseRiskDecisionReceipt, runFeatureRiskGate } from './risk-gate.mjs';

const sha = '0123456789abcdef0123456789abcdef01234567';
const haikuBody = `Feature Haiku review receipt: v1\nPR: #17\nHead SHA: ${sha}\nFindings: 0\nDisposition: clear`;
const decisionBody = `Planet feature risk decision receipt: v1\nPR: #17\nHead SHA: ${sha}\nRisk: low\nHuman review recommendation: not-required\nHaiku findings: 0\nBasis: documentation-only change with no findings`;

function safeEvidence(overrides = {}) {
  return {
    haikuReceipt: parseHaikuReceipt({ body: haikuBody, login: 'github-actions[bot]' }),
    riskReceipt: parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions[bot]' }),
    pullRequest: { number: 17, headSha: sha, author: 'submitter', baseBranch: 'main', draft: false, labels: ['agent-proposed'] },
    files: [{ filename: 'docs/planet-factory.md', status: 'modified' }],
    repository: { allow_auto_merge: true },
    branchProtection: { required_status_checks: { contexts: ['ci', 'Planet Feature Risk Gate'] }, required_pull_request_reviews: { required_approving_review_count: 1 } },
    checkRuns: [{ name: 'ci', status: 'completed', conclusion: 'success' }],
    reviews: [{ user: { login: 'maintainer' }, state: 'APPROVED' }],
    ...overrides
  };
}

test('parses only complete bot-authored, versioned receipts', () => {
  assert.equal(parseHaikuReceipt({ body: haikuBody, login: 'github-actions[bot]' }).findings, 0);
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody, login: 'github-actions[bot]' }).recommendation, 'not-required');
  assert.equal(parseRiskDecisionReceipt({ body: decisionBody, login: 'human' }), null);
  assert.equal(parseHaikuReceipt({ body: haikuBody.replace('Findings: 0', 'Findings: unknown').replace('Disposition: clear', 'Disposition: unbound'), login: 'github-actions[bot]' }).findings, null);
});

test('permits auto-merge only for exact-SHA, zero-finding docs changes with verified GitHub protections', () => {
  assert.deepEqual(evaluateFeatureRiskGate(safeEvidence()), { action: 'request-auto-merge', risk: 'low', reason: 'protected_low_risk_candidate' });
});

test('routes stale, risky, unprotected, unconfigured, or incomplete evidence to human review', () => {
  const safe = safeEvidence();
  assert.equal(evaluateFeatureRiskGate({ ...safe, riskReceipt: parseRiskDecisionReceipt({ body: decisionBody.replace(sha, 'f'.repeat(40)), login: 'github-actions[bot]' }) }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, files: [{ filename: '.github/workflows/release.yml' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection: null }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, repository: { allow_auto_merge: false } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, checkRuns: [{ name: 'ci', status: 'completed', conclusion: 'failure' }] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, reviews: [] }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, pullRequest: { ...safe.pullRequest, draft: true } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, pullRequest: { ...safe.pullRequest, labels: [] } }).action, 'human-review');
  assert.equal(evaluateFeatureRiskGate({ ...safe, branchProtection: { ...safe.branchProtection, required_status_checks: { contexts: ['ci'] } } }).action, 'human-review');
});

test('risk gate runs after the GH AW risk-decision workflow and does not use pull_request_target', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-gate.yml', import.meta.url), 'utf8');
  const riskDecisionLock = readFileSync(new URL('../../.github/workflows/planet-feature-risk-decision.lock.yml', import.meta.url), 'utf8');
  const riskDecisionName = riskDecisionLock.match(/^name: ["']?(.+?)["']?\s*$/m)?.[1];
  assert.match(workflow, /workflow_run:/);
  assert.ok(riskDecisionName);
  assert.match(workflow, new RegExp(`workflows: \\["${riskDecisionName}"\\]`));
  assert.match(workflow, /branches: \['planet-feature\/\*\*', 'codex\/\*\*'\]/);
  assert.match(workflow, /workflow_run\.conclusion == 'success'/);
  assert.match(workflow, /pull-requests: write/);
  assert.match(workflow, /checks: write/);
  assert.match(workflow, /checks: write/);
  assert.match(workflow, /statuses: read/);
  assert.match(workflow, /id-token: none/);
  assert.doesNotMatch(workflow, /pull_request_target|administration: write|contents: write/);
  assert.match(workflow, /risk-gate\.mjs/);
});

test('revokes an earlier auto-merge request before publishing a human-review result for a riskier head', async () => {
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
    env: { GITHUB_REPOSITORY: 'davidop/academyverso-2026', GITHUB_TOKEN: 'test-token' },
    event: { workflow_run: { conclusion: 'success', head_sha: sha, pull_requests: [{ number: 17 }] } },
    fetchImpl: fakeFetch,
    runGh: () => { mergeCalled = true; return { status: 0 }; }
  });
  const createdCheck = calls.find(call => call.path.endsWith('/check-runs') && call.options.method === 'POST');
  assert.equal(result.action, 'human-review');
  assert.ok(calls.some(call => call.path === 'https://api.github.com/graphql' && JSON.parse(call.options.body).query.startsWith('mutation')));
  assert.equal(JSON.parse(createdCheck.options.body).conclusion, 'neutral');
  assert.equal(mergeCalled, false);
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
    env: { GITHUB_REPOSITORY: 'davidop/academyverso-2026', GITHUB_TOKEN: 'test-token' },
    event: { workflow_run: { conclusion: 'success', head_sha: sha, pull_requests: [{ number: 17 }] } },
    fetchImpl: fakeFetch,
    runGh: () => ({ status: 0 })
  });
  const gateRun = calls.find(call => call.path.endsWith('/check-runs') && call.options.method === 'POST');
  assert.equal(result.action, 'hold');
  assert.equal(result.reason, 'github_evidence_unavailable_and_auto_merge_not_revoked');
  assert.ok(calls.some(call => call.path === 'https://api.github.com/graphql' && JSON.parse(call.options.body).query.startsWith('mutation')));
  assert.equal(JSON.parse(gateRun.options.body).conclusion, 'failure');
});
