import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { publishFailedUpstreamRiskCheck, runFeatureRiskGate } from './risk-gate.mjs';

const repository = 'davidop/academyverso-2026';
const headSha = 'a'.repeat(40);

function upstreamEvent(conclusion = 'failure', overrides = {}) {
  return {
    repository: { full_name: repository },
    workflow_run: {
      conclusion,
      head_sha: headSha,
      head_repository: { full_name: repository },
      id: 12345,
      ...overrides
    }
  };
}

test('failure-like Haiku conclusions publish a completed failure check on the exact workflow-run head SHA', async () => {
  for (const conclusion of ['failure', 'cancelled', 'timed_out', 'action_required', 'stale', 'startup_failure']) {
    const calls = [];
    const result = await publishFailedUpstreamRiskCheck({
      event: upstreamEvent(conclusion),
      env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token', GITHUB_API_URL: 'https://api.github.com' },
      fetchImpl: async (url, options) => {
        calls.push({ url, options });
        return new Response('{}', { status: 201 });
      }
    });

    assert.equal(result.action, 'upstream-failed');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://api.github.com/repos/${repository}/check-runs`);
    const body = JSON.parse(calls[0].options.body);
    assert.equal(body.name, 'Planet Feature Risk Gate');
    assert.equal(body.head_sha, headSha);
    assert.equal(body.status, 'completed');
    assert.equal(body.conclusion, 'failure');
    assert.match(body.output.summary, /No risk-agent decision, approval, or merge path was run/);
  }
});

test('successful, neutral, and skipped Haiku runs do not publish a risk-gate failure', async () => {
  for (const conclusion of ['success', 'neutral', 'skipped']) {
    let requestCount = 0;
    const result = await publishFailedUpstreamRiskCheck({
      event: upstreamEvent(conclusion),
      env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token' },
      fetchImpl: async () => { requestCount++; return new Response('{}', { status: 201 }); }
    });

    assert.deepEqual(result, { action: 'no-op', reason: `haiku_review_${conclusion}` });
    assert.equal(requestCount, 0);
  }
});

test('the failure-check mode routes through the gate entry point without invoking GitHub CLI', async () => {
  let cliCalls = 0;
  const result = await runFeatureRiskGate({
    env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token', PLANET_FEATURE_GATE_MODE: 'failed-haiku-check' },
    event: upstreamEvent('failure'),
    fetchImpl: async () => new Response('{}', { status: 201 }),
    runGh: () => { cliCalls++; throw new Error('GitHub CLI must not run for failed upstream checks'); }
  });

  assert.equal(result.action, 'upstream-failed');
  assert.equal(cliCalls, 0);
});

test('invalid SHA, repository mismatch, fork head, and missing token fail without an API write', async () => {
  const cases = [
    { event: upstreamEvent('failure', { head_sha: 'not-a-sha' }), env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token' } },
    { event: { ...upstreamEvent('failure'), repository: { full_name: 'attacker/other-repo' } }, env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token' } },
    { event: upstreamEvent('failure', { head_repository: { full_name: 'attacker/fork' } }), env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token' } },
    { event: upstreamEvent('failure'), env: { GITHUB_REPOSITORY: repository } }
  ];

  for (const item of cases) {
    let requestCount = 0;
    await assert.rejects(publishFailedUpstreamRiskCheck({
      ...item,
      fetchImpl: async () => { requestCount++; return new Response('{}', { status: 201 }); }
    }));
    assert.equal(requestCount, 0);
  }
});

test('failed check API responses fail the publisher instead of silently passing', async () => {
  await assert.rejects(publishFailedUpstreamRiskCheck({
    event: upstreamEvent('cancelled'),
    env: { GITHUB_REPOSITORY: repository, GITHUB_TOKEN: 'test-token' },
    fetchImpl: async () => new Response('{}', { status: 403 })
  }), /Unable to publish Planet Feature Risk Gate failure check/);
});

test('failure-check workflow is deterministic, least-privileged, and has no AI or merge path', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-feature-risk-failure-check.yml', import.meta.url), 'utf8');
  assert.match(workflow, /workflow_run:\s*\n\s+workflows:\s*\["Advisory Haiku review"\]/);
  assert.match(workflow, /types:\s*\[completed\]/);
  assert.match(workflow, /conclusion != 'success'[\s\S]*conclusion != 'neutral'[\s\S]*conclusion != 'skipped'/);
  assert.match(workflow, /checks:\s*write/);
  assert.match(workflow, /contents:\s*read/);
  assert.doesNotMatch(workflow, /^\s*pull-requests:\s*write/m);
  assert.doesNotMatch(workflow, /^\s*id-token:\s*write/m);
  assert.doesNotMatch(workflow, /^\s*agent:\s*/m);
  assert.doesNotMatch(workflow, /--auto|merge-pull-request:/);
  assert.match(workflow, /PLANET_FEATURE_GATE_MODE:\s*failed-haiku-check/);
  assert.match(workflow, /run:\s*node experiments\/planet-feature-factory\/risk-gate\.mjs/);
  assert.match(workflow, /sparse-checkout:\s*\|\s*experiments\/planet-feature-factory\//);
});

test('Planet C validation runs the failure-gate regression suite', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/planet-c-validate.yml', import.meta.url), 'utf8');
  assert.match(workflow, /node --test[^\r\n]*failed-upstream-risk-gate\.test\.mjs/);
});
