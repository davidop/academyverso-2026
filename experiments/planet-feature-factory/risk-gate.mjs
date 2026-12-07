import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { featureReviewDecision } from './contract.mjs';

const SHA = /^[0-9a-f]{40,64}$/i;
const bot = 'github-actions[bot]';
const gateCheck = 'Planet Feature Risk Gate';

function field(body, name, pattern) {
  const matches = [...body.matchAll(new RegExp(`^${name}: (${pattern})$`, 'gmi'))];
  return matches.length === 1 ? matches[0][1] : null;
}

function validActorComment({ body, login }) {
  return typeof body === 'string' && login === bot;
}

export function parseHaikuReceipt(comment) {
  if (!validActorComment(comment) || !/^Feature Haiku review receipt: v1$/m.test(comment.body)) return null;
  const pr = field(comment.body, 'PR', '#[1-9]\\d*');
  const baseSha = field(comment.body, 'Base SHA', '[0-9a-f]{40,64}');
  const headSha = field(comment.body, 'Head SHA', '[0-9a-f]{40,64}');
  const count = field(comment.body, 'Findings', '\\d+|unknown');
  const disposition = field(comment.body, 'Disposition', 'clear|findings|unbound');
  if (!pr || !baseSha || !headSha || !count || !disposition) return null;
  const findings = count === 'unknown' ? null : Number(count);
  if (findings !== null && (!Number.isSafeInteger(findings) || findings < 0)) return null;
  if ((disposition === 'clear' && findings !== 0) || (disposition === 'findings' && !(findings > 0))) return null;
  return { pr: Number(pr.slice(1)), baseSha: baseSha.toLowerCase(), headSha: headSha.toLowerCase(), findings, disposition, reviewer: bot };
}

export function selectHaikuReviewReceipt(comments, pr, headSha, baseSha) {
  if (!Array.isArray(comments)) return null;
  const receipts = comments.map(comment => parseHaikuReceipt({ body: comment.body, login: comment.user?.login }))
    .filter(receipt => receipt?.pr === pr && receipt.headSha === headSha && receipt.baseSha === baseSha);
  if (!receipts.length) return null;
  const decisions = new Set(receipts.map(receipt => JSON.stringify([receipt.reviewer, receipt.baseSha, receipt.findings, receipt.disposition])));
  return decisions.size === 1 ? receipts[0] : null;
}

export function parseRiskDecisionReceipt(comment) {
  if (!validActorComment(comment) || !/^Planet feature risk decision receipt: v1$/m.test(comment.body)) return null;
  const pr = field(comment.body, 'PR', '#[1-9]\\d*');
  const runId = field(comment.body, 'Run ID', '[1-9]\\d*');
  const baseSha = field(comment.body, 'Base SHA', '[0-9a-f]{40,64}');
  const headSha = field(comment.body, 'Head SHA', '[0-9a-f]{40,64}');
  const risk = field(comment.body, 'Risk', 'low|medium|high|critical|unknown');
  const recommendation = field(comment.body, 'Human review recommendation', 'required|not-required');
  const count = field(comment.body, 'Haiku findings', '\\d+|unknown');
  if (!pr || !runId || !baseSha || !headSha || !risk || !recommendation || !count) return null;
  const haikuFindings = count === 'unknown' ? null : Number(count);
  if (haikuFindings !== null && (!Number.isSafeInteger(haikuFindings) || haikuFindings < 0)) return null;
  return { pr: Number(pr.slice(1)), runId, baseSha: baseSha.toLowerCase(), headSha: headSha.toLowerCase(), risk, recommendation, haikuFindings };
}

export function selectRiskDecisionReceipt(comments, pr, headSha, baseSha, runId) {
  if (!Array.isArray(comments)) return null;
  const receipts = comments.map(comment => parseRiskDecisionReceipt({ body: comment.body, login: comment.user?.login }))
    .filter(receipt => receipt?.pr === pr && receipt.headSha === headSha && receipt.baseSha === baseSha && receipt.runId === String(runId));
  if (!receipts.length) return null;
  const decisions = new Set(receipts.map(receipt => JSON.stringify([receipt.baseSha, receipt.risk, receipt.recommendation, receipt.haikuFindings])));
  return decisions.size === 1 ? receipts[0] : null;
}

function requiredChecksPassed(protection, checks, statuses) {
  const required = protection?.required_status_checks;
  if (!required || !Array.isArray(checks) || !Array.isArray(statuses)) return false;
  const requirements = new Map();
  for (const context of required.contexts ?? []) {
    if (typeof context !== 'string' || !context.trim()) return false;
    requirements.set(context, null);
  }
  for (const check of required.checks ?? []) {
    if (typeof check?.context !== 'string' || !check.context.trim()) return false;
    const appId = check.app_id ?? null;
    if (appId !== null && (!Number.isSafeInteger(appId) || appId === 0 || appId < -1)) return false;
    const pinned = appId > 0 ? appId : null;
    const previous = requirements.get(check.context);
    if (previous !== undefined && previous !== null && pinned !== null && previous !== pinned) return false;
    requirements.set(check.context, previous ?? pinned);
  }
  // The gate must not constitute its own entire CI requirement.
  requirements.delete(gateCheck);
  if (!requirements.size) return false;
  return [...requirements].every(([name, appId]) => {
    const namedChecks = checks.filter(check => check.name === name);
    const namedStatuses = statuses.filter(status => status.context === name);
    // A provider-bound required check cannot be satisfied by an unrelated status.
    const candidates = appId === null ? namedChecks : namedChecks.filter(check => check.app?.id === appId);
    if (appId !== null) return candidates.length > 0 && candidates.every(check => check.status === 'completed' && check.conclusion === 'success');
    if (!candidates.length && !namedStatuses.length) return false;
    return candidates.every(check => check.status === 'completed' && check.conclusion === 'success') &&
      namedStatuses.every(status => status.state === 'success');
  });
}

function requiredReviewsPassed(protection, reviews, author, sha) {
  const required = protection?.required_pull_request_reviews?.required_approving_review_count;
  if (!Number.isInteger(required) || required < 1 || !Array.isArray(reviews) || !SHA.test(sha ?? '')) return false;
  const latest = new Map();
  for (const review of reviews) {
    const login = review.user?.login;
    if (!login || login === author || login === bot || /\[bot\]$/i.test(login) ||
        review.user?.type !== 'User' || !['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) continue;
    const previous = latest.get(login);
    if (!previous || String(review.submitted_at ?? '') >= String(previous.submitted_at ?? '')) latest.set(login, review);
  }
  if ([...latest.values()].some(review => review.state === 'CHANGES_REQUESTED')) return false;
  return [...latest.values()].filter(review => review.state === 'APPROVED' && review.commit_id?.toLowerCase() === sha).length >= required;
}

function classifyPaths(files) {
  const docs = path => typeof path === 'string' && ((path.startsWith('docs/') && path.toLowerCase().endsWith('.md')) || ['README.md', 'CONTRIBUTING.md', 'LICENSE'].includes(path));
  if (!Array.isArray(files) || files.length === 0 || files.some(file => typeof file?.filename !== 'string')) return ['unclassified'];
  return files.every(file => docs(file.filename) && (file.status !== 'renamed' || docs(file.previous_filename)) &&
      (file.previous_filename === undefined || docs(file.previous_filename)))
    ? ['docs-only']
    : ['source-code'];
}

export function evaluateFeatureRiskGate({ haikuReceipt, riskReceipt, pullRequest, runId, files, repository, branchProtection, checkRuns, statuses = [], reviews }) {
  const sha = pullRequest?.headSha?.toLowerCase();
  const baseSha = pullRequest?.baseSha?.toLowerCase();
  const validPr = Number.isSafeInteger(pullRequest?.number) && pullRequest.number > 0 && SHA.test(baseSha ?? '') && SHA.test(sha ?? '') &&
    pullRequest.draft !== true && Array.isArray(pullRequest.labels) && pullRequest.labels.includes('agent-proposed');
  const haikuMatches = validPr && haikuReceipt?.pr === pullRequest.number && haikuReceipt?.baseSha === baseSha && haikuReceipt?.headSha === sha &&
    haikuReceipt?.reviewer === bot && haikuReceipt?.disposition === 'clear' && haikuReceipt.findings === 0;
  const riskReceiptMatches = validPr && riskReceipt?.pr === pullRequest.number && riskReceipt?.baseSha === baseSha && riskReceipt?.headSha === sha &&
    riskReceipt?.runId === String(runId);
  const riskDecisionEscalates = !riskReceiptMatches || riskReceipt.risk !== 'low' || riskReceipt.recommendation !== 'not-required' ||
    riskReceipt.haikuFindings !== 0 || riskReceipt.haikuFindings !== haikuReceipt?.findings;
  const requiredNames = [...(branchProtection?.required_status_checks?.contexts ?? []), ...(branchProtection?.required_status_checks?.checks ?? []).map(check => check.context)];
  const protectedBranch = Boolean(branchProtection?.required_status_checks && branchProtection?.required_pull_request_reviews && requiredNames.includes(gateCheck));
  const decision = featureReviewDecision({
    candidateSha: validPr ? sha : '',
    changedAreas: classifyPaths(files),
    haikuReview: haikuMatches ? { headSha: sha, reviewer: bot, findings: [] } : null,
    requiredChecksPassed: protectedBranch && requiredChecksPassed(branchProtection, checkRuns, statuses),
    requiredReviewsPassed: protectedBranch && requiredReviewsPassed(branchProtection, reviews, pullRequest?.author, sha),
    allowAutoMerge: repository?.allow_auto_merge === true,
    protectedBranch
  });
  if (decision.action === 'request-auto-merge' && riskDecisionEscalates) {
    return { ...decision, action: 'human-review', reason: riskReceiptMatches ? 'risk_decision_escalation' : 'risk_decision_unavailable' };
  }
  return decision;
}

async function requestJson(url, token, fetchImpl) {
  const response = await fetchImpl(url, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' } });
  if (!response.ok) return { status: response.status, data: null };
  return { status: response.status, data: await response.json() };
}

async function createGateCheck(api, token, sha, decision, fetchImpl) {
  const failedUpstream = decision.action === 'upstream-failed';
  const response = await fetchImpl(`${api}/check-runs`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
    body: JSON.stringify({
      name: gateCheck,
      head_sha: sha,
      status: 'completed',
      conclusion: decision.action === 'request-auto-merge' ? 'success' : decision.action === 'human-review' ? 'neutral' : 'failure',
      output: { title: `${decision.action}: ${decision.risk}`, summary: failedUpstream
        ? 'The Advisory Haiku review did not complete successfully. No risk-agent decision, approval, or merge path was run. A successful Haiku review is required before risk routing can proceed.'
        : `Exact-SHA deterministic gate: ${decision.reason}. ${decision.action === 'request-auto-merge' ? 'GitHub auto-merge may proceed under the required protected-branch checks.' : decision.action === 'resolution-failed' ? 'The workflow run could not be bound to exactly one current same-repository pull request. This check is failed; no PR was approved or merged.' : 'This is an advisory human-review recommendation only; this neutral status is informational and GitHub treats it as successful. Repository review rules must enforce human approval; no auto-merge was requested.'}` }
    })
  });
  return response.ok;
}

export async function publishFailedUpstreamRiskCheck({ event, env, fetchImpl = fetch } = {}) {
  const repo = env?.GITHUB_REPOSITORY;
  const token = env?.GITHUB_TOKEN;
  const run = event?.workflow_run;
  if (['success', 'neutral', 'skipped'].includes(run?.conclusion)) {
    return { action: 'no-op', reason: `haiku_review_${run.conclusion}` };
  }

  const headSha = run?.head_sha?.toLowerCase();
  if (!repo || !token || event?.repository?.full_name !== repo || run?.head_repository?.full_name !== repo ||
      typeof run?.conclusion !== 'string' || !run.conclusion || !SHA.test(headSha ?? '')) {
    throw new Error('Untrusted or malformed failed Haiku workflow_run; cannot publish a bound risk-gate check');
  }

  const apiBase = (env.GITHUB_API_URL ?? 'https://api.github.com').replace(/\/$/, '');
  const decision = { action: 'upstream-failed', risk: 'unknown', reason: 'haiku_review_not_successful' };
  if (!await createGateCheck(`${apiBase}/repos/${repo}`, token, headSha, decision, fetchImpl)) {
    throw new Error('Unable to publish Planet Feature Risk Gate failure check');
  }
  return { ...decision, headSha };
}

export async function revokeAutoMergeIfEnabled(pullRequestNodeId, token, fetchImpl = fetch) {
  if (typeof pullRequestNodeId !== 'string' || !pullRequestNodeId || !token) return { ok: false, disabled: false };
  const headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' };
  const stateResponse = await fetchImpl('https://api.github.com/graphql', {
    method: 'POST', headers,
    body: JSON.stringify({ query: 'query($id: ID!) { node(id: $id) { ... on PullRequest { autoMergeRequest { enabledAt } } } }', variables: { id: pullRequestNodeId } })
  });
  if (!stateResponse.ok) return { ok: false, disabled: false };
  const state = await stateResponse.json();
  const request = state.data?.node?.autoMergeRequest;
  if (state.errors?.length || !state.data?.node) return { ok: false, disabled: false };
  if (!request) return { ok: true, disabled: false };
  const disableResponse = await fetchImpl('https://api.github.com/graphql', {
    method: 'POST', headers,
    body: JSON.stringify({ query: 'mutation($id: ID!) { disablePullRequestAutoMerge(input: { pullRequestId: $id }) { pullRequest { number } } }', variables: { id: pullRequestNodeId } })
  });
  if (!disableResponse.ok) return { ok: false, disabled: false };
  const result = await disableResponse.json();
  return { ok: !result.errors?.length && Boolean(result.data?.disablePullRequestAutoMerge?.pullRequest), disabled: !result.errors?.length };
}

async function findPullRequestNodeId(repo, issueNumber, token, fetchImpl) {
  const [owner, name] = repo.split('/');
  if (!owner || !name) return null;
  const response = await fetchImpl('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: JSON.stringify({
      query: 'query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { id } } }',
      variables: { owner, name, number: issueNumber }
    })
  });
  if (!response.ok) return null;
  const result = await response.json();
  return result.errors?.length ? null : result.data?.repository?.pullRequest?.id ?? null;
}

async function listPages(url, token, fetchImpl, limit = 30) {
  const rows = [];
  for (let page = 1; page <= limit; page += 1) {
    const response = await requestJson(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${page}`, token, fetchImpl);
    if (!Array.isArray(response.data)) return null;
    rows.push(...response.data);
    if (response.data.length < 100) return rows;
  }
  return null;
}

export async function runFeatureRiskGate({ env = process.env, event: suppliedEvent, fetchImpl = fetch, runGh = spawnSync } = {}) {
  const event = suppliedEvent ?? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  if (env.PLANET_FEATURE_GATE_MODE === 'failed-haiku-check') {
    return publishFailedUpstreamRiskCheck({ event, env, fetchImpl });
  }
  const repo = env.GITHUB_REPOSITORY;
  const token = env.GITHUB_TOKEN;
  const upstreamRun = event.workflow_run;
  const issueNumber = Number(env.PLANET_FEATURE_PR_NUMBER);
  const upstreamSha = upstreamRun?.head_sha?.toLowerCase();
  const resolvedSha = env.PLANET_FEATURE_HEAD_SHA?.toLowerCase();
  const runId = String(upstreamRun?.id ?? '');
  if (!repo || !token || event.repository?.full_name !== repo || upstreamRun?.conclusion !== 'success' ||
      !SHA.test(upstreamSha ?? '') || !/^[1-9]\d*$/.test(runId) || upstreamRun?.head_repository?.full_name !== repo) {
    return { action: 'no-op', reason: 'workflow_run_not_trusted_for_pr_resolution' };
  }
  const api = `https://api.github.com/repos/${repo}`;
  if (env.PLANET_FEATURE_RESOLUTION_RESULT !== 'success' || !Number.isSafeInteger(issueNumber) || issueNumber <= 0 ||
      resolvedSha !== upstreamSha || String(env.PLANET_FEATURE_RUN_ID ?? '') !== runId) {
    const decision = { action: 'resolution-failed', risk: 'unknown', reason: 'workflow_run_pr_resolution_failed' };
    if (!await createGateCheck(api, token, upstreamSha, decision, fetchImpl)) {
      return { action: 'hold', risk: 'unknown', reason: 'workflow_run_pr_resolution_failed_and_failure_check_unavailable' };
    }
    return decision;
  }

  const [prResult, comments, files, repository, reviews] = await Promise.all([
    requestJson(`${api}/pulls/${issueNumber}`, token, fetchImpl),
    listPages(`${api}/issues/${issueNumber}/comments`, token, fetchImpl),
    listPages(`${api}/pulls/${issueNumber}/files`, token, fetchImpl),
    requestJson(`https://api.github.com/repos/${repo}`, token, fetchImpl),
    listPages(`${api}/pulls/${issueNumber}/reviews`, token, fetchImpl)
  ]);
  const pr = prResult.data;
  if (!pr || !comments || !files || !repository || !reviews) {
    const nodeId = pr?.node_id ?? await findPullRequestNodeId(repo, issueNumber, token, fetchImpl);
    const revoke = await revokeAutoMergeIfEnabled(nodeId, token, fetchImpl);
    const unavailableDecision = {
      action: revoke.ok ? 'human-review' : 'hold',
      risk: 'unclassified',
      reason: revoke.ok ? 'github_evidence_unavailable' : 'github_evidence_unavailable_and_auto_merge_not_revoked'
    };
    const sha = SHA.test(pr?.head?.sha ?? '') ? pr.head.sha.toLowerCase() : upstreamSha;
    if (SHA.test(sha) && !await createGateCheck(api, token, sha, unavailableDecision, fetchImpl)) {
      return { action: revoke.ok ? 'human-review' : 'hold', risk: 'unclassified', reason: 'github_evidence_unavailable_and_gate_check_unavailable' };
    }
    return unavailableDecision;
  }
  const sha = pr.head?.sha?.toLowerCase();
  const baseSha = pr.base?.sha?.toLowerCase();
  const riskReceipt = selectRiskDecisionReceipt(comments, issueNumber, upstreamSha, baseSha, runId);
  const [protectionResult, checksResult, statusesResult] = await Promise.all([
    requestJson(`${api}/branches/${encodeURIComponent(pr.base?.ref ?? '')}/protection`, token, fetchImpl),
    SHA.test(sha ?? '') ? requestJson(`${api}/commits/${sha}/check-runs`, token, fetchImpl) : Promise.resolve({ data: null }),
    SHA.test(sha ?? '') ? requestJson(`${api}/commits/${sha}/statuses`, token, fetchImpl) : Promise.resolve({ data: null })
  ]);
  const haikuReceipt = selectHaikuReviewReceipt(comments, issueNumber, sha, baseSha);
  const decision = evaluateFeatureRiskGate({
    haikuReceipt,
    riskReceipt,
    runId,
    pullRequest: { number: pr.number, baseSha, headSha: sha, author: pr.user?.login, baseBranch: pr.base?.ref, draft: pr.draft, labels: (pr.labels ?? []).map(label => label.name) },
    files,
    repository,
    branchProtection: protectionResult.data,
    checkRuns: checksResult.data?.check_runs,
    statuses: statusesResult.data,
    reviews
  });
  let revoke = { ok: true, disabled: false };
  if (decision.action !== 'request-auto-merge') revoke = await revokeAutoMergeIfEnabled(pr.node_id, token, fetchImpl);
  const checkDecision = revoke.ok ? decision : { ...decision, action: 'hold' };
  if (!SHA.test(sha ?? '') || !await createGateCheck(api, token, sha, checkDecision, fetchImpl)) {
    return { action: 'human-review', risk: decision.risk, reason: 'risk_gate_check_unavailable' };
  }
  if (!revoke.ok) return { action: 'human-review', risk: decision.risk, reason: 'could_not_revoke_prior_auto_merge' };
  if (decision.action === 'request-auto-merge') {
    const result = runGh('gh', ['pr', 'merge', String(issueNumber), '--auto', '--squash', '--match-head-commit', sha, '--repo', repo], { encoding: 'utf8' });
    if (result.status !== 0) return { action: 'human-review', risk: decision.risk, reason: 'auto_merge_request_failed' };
  }
  const summary = `## Feature PR risk gate\n\nPR #${issueNumber} at ${sha ?? 'unknown SHA'}: **${decision.action}** (${decision.risk}; ${decision.reason}).\n\nThe gate used exact-SHA receipts and GitHub protection/check/review evidence. Missing or unavailable evidence fails closed to human review.`;
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  return decision;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runFeatureRiskGate().then(result => process.stdout.write(`${JSON.stringify(result)}\n`)).catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
