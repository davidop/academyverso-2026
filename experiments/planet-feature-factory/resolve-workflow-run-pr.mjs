import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SHA = /^[0-9a-f]{40,64}$/i;
const RUN_ID = /^[1-9]\d*$/;

async function requestJson(url, token, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28'
    }
  });
  if (!response.ok) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function listAssociatedPullRequests(api, token, fetchImpl) {
  const pullRequests = [];
  for (let page = 1; page <= 30; page += 1) {
    const result = await requestJson(`${api}?per_page=100&page=${page}`, token, fetchImpl);
    if (!Array.isArray(result)) return null;
    pullRequests.push(...result);
    if (result.length < 100) return pullRequests;
  }
  return null;
}

export async function resolveWorkflowRunPullRequest({ repo, event, token, fetchImpl = fetch }) {
  const run = event?.workflow_run;
  const sha = run?.head_sha;
  const runId = String(run?.id ?? '');
  if (!repo || event?.repository?.full_name !== repo || run?.conclusion !== 'success' ||
      !SHA.test(sha ?? '') || !RUN_ID.test(runId) || run?.head_repository?.full_name !== repo || !token) return null;

  const matches = repo.match(/^([^/]+)\/([^/]+)$/);
  if (!matches) return null;
  const api = `https://api.github.com/repos/${matches[1]}/${matches[2]}/commits/${sha}/pulls`;
  const associated = await listAssociatedPullRequests(api, token, fetchImpl);
  if (!associated) return null;

  const candidates = associated.filter(pr => pr?.state === 'open' &&
    Number.isSafeInteger(pr.number) && pr.number > 0 &&
    pr.head?.sha?.toLowerCase() === sha.toLowerCase() &&
    pr.head?.repo?.full_name === repo && pr.base?.repo?.full_name === repo);
  if (candidates.length !== 1) return null;
  return { number: candidates[0].number, headSha: sha.toLowerCase(), runId };
}

async function main(env = process.env, fetchImpl = fetch) {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const resolved = await resolveWorkflowRunPullRequest({
    repo: env.GITHUB_REPOSITORY,
    event,
    token: env.GITHUB_TOKEN,
    fetchImpl
  });
  if (!resolved) throw new Error('Unable to bind workflow_run to one open same-repository PR at the exact head SHA.');
  if (!env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is required to publish validated PR metadata.');
  appendFileSync(env.GITHUB_OUTPUT, `pr_number=${resolved.number}\nhead_sha=${resolved.headSha}\nrun_id=${resolved.runId}\n`);
  process.stdout.write(`Resolved workflow run ${resolved.runId} to PR #${resolved.number} at ${resolved.headSha}.\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
