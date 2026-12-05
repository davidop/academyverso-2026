import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWorkflowRunPullRequest } from './resolve-workflow-run-pr.mjs';

const repo = 'davidop/academyverso-2026';
const sha = 'a'.repeat(40);
const workflowRun = {
  conclusion: 'success',
  id: 987654,
  head_sha: sha,
  head_repository: { full_name: repo }
};

function associatedPullRequest(overrides = {}) {
  return {
    number: 17,
    state: 'open',
    head: { sha, repo: { full_name: repo } },
    base: { repo: { full_name: repo } },
    ...overrides
  };
}

test('resolves a successful workflow run to its unique open same-repository exact-head PR', async () => {
  const calls = [];
  const result = await resolveWorkflowRunPullRequest({
    repo,
    event: { repository: { full_name: repo }, workflow_run: workflowRun },
    token: 'read-token',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify([associatedPullRequest()]), { status: 200 });
    }
  });

  assert.deepEqual(result, { number: 17, headSha: sha, runId: '987654' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, new RegExp(`/repos/${repo}/commits/${sha}/pulls\\?`));
  assert.equal(calls[0].options.headers.authorization, 'Bearer read-token');
});

test('fails closed for missing, ambiguous, stale, closed, forked, or unsuccessful workflow-run candidates', async () => {
  const scenarios = [
    { event: { repository: { full_name: repo }, workflow_run: { ...workflowRun, conclusion: 'failure' } }, rows: [associatedPullRequest()] },
    { event: { repository: { full_name: repo }, workflow_run: { ...workflowRun, head_sha: 'not-a-sha' } }, rows: [associatedPullRequest()] },
    { event: { repository: { full_name: repo }, workflow_run: { ...workflowRun, head_repository: { full_name: 'fork/academyverso-2026' } } }, rows: [associatedPullRequest()] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [associatedPullRequest({ state: 'closed' })] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [associatedPullRequest({ head: { sha: 'b'.repeat(40), repo: { full_name: repo } } })] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [associatedPullRequest(), associatedPullRequest({ number: 18 })] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [associatedPullRequest({ head: { sha, repo: { full_name: 'fork/academyverso-2026' } } })] },
    { event: { repository: { full_name: repo }, workflow_run: workflowRun }, rows: [associatedPullRequest({ base: { repo: { full_name: 'fork/academyverso-2026' } } })] }
  ];

  for (const { event, rows } of scenarios) {
    let requestCount = 0;
    const result = await resolveWorkflowRunPullRequest({
      repo,
      event,
      token: 'read-token',
      fetchImpl: async () => {
        requestCount += 1;
        return new Response(JSON.stringify(rows), { status: 200 });
      }
    });
    assert.equal(result, null);
    if (event.workflow_run.conclusion !== 'success' || event.workflow_run.head_sha === 'not-a-sha' || event.workflow_run.head_repository.full_name !== repo) assert.equal(requestCount, 0);
  }
});

test('does not resolve when the associated-PR endpoint fails or returns malformed data', async () => {
  for (const response of [new Response('', { status: 403 }), new Response('{}', { status: 200 })]) {
    const result = await resolveWorkflowRunPullRequest({
      repo,
      event: { repository: { full_name: repo }, workflow_run: workflowRun },
      token: 'read-token',
      fetchImpl: async () => response
    });
    assert.equal(result, null);
  }
});
