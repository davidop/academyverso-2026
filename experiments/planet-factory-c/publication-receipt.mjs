import { sourceBodySha256, deploymentReplayKey } from './replay.mjs';
import { createHash } from 'node:crypto';
import { validateWorldSpec } from '../../web/worlds/spec.mjs';

const MARKER = '<!-- academyverso-factory-replay-receipt:v1 -->';
const MAX_RECEIPT_BYTES = 60_000;
const line = (body, key) => body.match(new RegExp(`^${key}: (.+)$`, 'm'))?.[1] ?? null;
const labelsOf = issue => (issue.labels || []).map(label => typeof label === 'string' ? label : label.name);

function identity(plan) {
  const { replay } = plan;
  if (!replay || replay.action !== 'replay') throw Error('Replay authorization is missing');
  const key = deploymentReplayKey({ featureIssue: replay.featureIssue, mergeSha: replay.mergeSha,
    deploymentSha: replay.deploymentSha, sourceIssue: replay.sourceIssue, sourceBodySha256: replay.sourceBodySha256,
    scopeApprovalSha256: replay.approvedScope?.fingerprint });
  if (key !== replay.idempotencyKey || (plan.originalBody == null && !/^[0-9a-f]{64}$/.test(plan.originalBodySha256 || '')) || typeof plan.expectedBody !== 'string' || typeof plan.expectedComment !== 'string') {
    throw Error('Invalid replay publication identity');
  }
  const originalHash = plan.originalBody == null ? plan.originalBodySha256 : sourceBodySha256(plan.originalBody);
  const expectedHash = sourceBodySha256(plan.expectedBody);
  if (originalHash !== replay.sourceBodySha256 || expectedHash !== plan.expectedBodySha256 || !/^[0-9a-f]{64}$/.test(plan.specSha256 || '')) {
    throw Error('Replay publication body hash mismatch');
  }
  return { key, originalHash, expectedHash };
}

function receiptBody(state, payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const body = `${MARKER}\nreplay-key: ${payload.key}\nstate: ${state}\npayload-base64: ${encoded}`;
  if (Buffer.byteLength(body, 'utf8') > MAX_RECEIPT_BYTES) throw Error('Replay receipt exceeds safe comment size');
  return body;
}

function parseReceipt(body) {
  if (!body?.startsWith(MARKER + '\n')) return null;
  const state = line(body, 'state');
  const encoded = line(body, 'payload-base64');
  if (!['prepared', 'complete'].includes(state) || !encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw Error('Malformed replay receipt');
  let payload;
  try { payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')); }
  catch { throw Error('Malformed replay receipt payload'); }
  if (receiptBody(state, payload) !== body) throw Error('Non-canonical replay receipt');
  return { state, payload };
}

async function comments(api, issueNumber) {
  const result = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await api('GET', `/issues/${issueNumber}/comments?per_page=100&page=${page}`);
    if (!Array.isArray(batch)) throw Error('Replay comment history is unavailable');
    result.push(...batch);
    if (batch.length < 100) return result;
  }
  throw Error('Replay comment history exceeds bounded lookup');
}

function verifyPayload(payload, plan, identityValue) {
  if (payload.key !== identityValue.key || payload.sourceIssue !== plan.replay.sourceIssue ||
      payload.featureIssue !== plan.replay.featureIssue || payload.mergeSha !== plan.replay.mergeSha ||
      payload.deploymentSha !== plan.replay.deploymentSha || payload.originalBodySha256 !== identityValue.originalHash ||
      (payload.scopeApprovalSha256 ?? null) !== (plan.replay.approvedScope?.fingerprint ?? null) ||
      payload.expectedBodySha256 !== identityValue.expectedHash || payload.specSha256 !== plan.specSha256 ||
      typeof payload.expectedBodyBase64 !== 'string' || typeof payload.expectedCommentBase64 !== 'string') {
    throw Error('Replay receipt does not match the authorized publication');
  }
  const expectedBody = Buffer.from(payload.expectedBodyBase64, 'base64url').toString('utf8');
  const expectedComment = Buffer.from(payload.expectedCommentBase64, 'base64url').toString('utf8');
  if (sourceBodySha256(expectedBody) !== identityValue.expectedHash || expectedBody !== plan.expectedBody || expectedComment !== plan.expectedComment) {
    throw Error('Replay receipt payload was altered or belongs to another candidate');
  }
  if ((plan.replay.approvedScope && line(expectedComment, 'factory-scope-approval-sha256') !== plan.replay.approvedScope.fingerprint) ||
      (!plan.replay.approvedScope && line(expectedComment, 'factory-scope-approval-sha256') !== null)) throw Error('Replay scope approval receipt is invalid');
  return { expectedBody, expectedComment };
}

async function findReceipt(api, number, expectedBot, key) {
  const all = await comments(api, number);
  const matches = all.filter(comment => comment.user?.login === expectedBot && comment.body?.startsWith(MARKER + '\n') && line(comment.body, 'replay-key') === key);
  if (matches.length > 1) throw Error('Duplicate replay receipts require manual reconciliation');
  if (all.some(comment => comment.body?.startsWith(MARKER + '\n') && line(comment.body, 'replay-key') === key && comment.user?.login !== expectedBot)) {
    throw Error('Untrusted replay receipt exists');
  }
  return { all, comment: matches[0] || null, parsed: matches[0] ? parseReceipt(matches[0].body) : null };
}

export async function loadReplayPublicationReceipt(api, replay, specSha256, expectedBot) {
  const key = deploymentReplayKey({ featureIssue: replay.featureIssue, mergeSha: replay.mergeSha,
    deploymentSha: replay.deploymentSha, sourceIssue: replay.sourceIssue, sourceBodySha256: replay.sourceBodySha256,
    scopeApprovalSha256: replay.approvedScope?.fingerprint });
  if (replay.action !== 'replay' || replay.idempotencyKey !== key) throw Error('Replay authorization is missing');
  const receipt = await findReceipt(api, replay.sourceIssue, expectedBot, key);
  if (!receipt.comment) return null;
  const payload = receipt.parsed.payload;
  if (payload.specSha256 !== specSha256 || payload.originalBodySha256 !== replay.sourceBodySha256 ||
      payload.featureIssue !== replay.featureIssue || payload.mergeSha !== replay.mergeSha ||
      payload.deploymentSha !== replay.deploymentSha || payload.sourceIssue !== replay.sourceIssue ||
      (payload.scopeApprovalSha256 ?? null) !== (replay.approvedScope?.fingerprint ?? null)) {
    throw Error('Replay receipt does not match the gated candidate or deployment');
  }
  const expectedBody = Buffer.from(payload.expectedBodyBase64, 'base64url').toString('utf8');
  const expectedComment = Buffer.from(payload.expectedCommentBase64, 'base64url').toString('utf8');
  if (sourceBodySha256(expectedBody) !== payload.expectedBodySha256 ||
      line(expectedComment, 'factory-replay-key') !== key || line(expectedComment, 'factory-body-sha256') !== payload.expectedBodySha256 ||
      line(expectedComment, 'factory-spec-sha256') !== specSha256 ||
      (replay.approvedScope && line(expectedComment, 'factory-scope-approval-sha256') !== replay.approvedScope.fingerprint) ||
      (!replay.approvedScope && line(expectedComment, 'factory-scope-approval-sha256') !== null)) throw Error('Replay receipt payload is invalid');
  return { replay, originalBodySha256: payload.originalBodySha256, expectedBody, expectedBodySha256: payload.expectedBodySha256,
    expectedComment, specSha256 };
}

// A prepared receipt is written only after the candidate has passed all gates.
 // Resume the exact trusted payload without invoking models again.
export async function recoverReplayPublicationReceipt(api,replay,expectedBot){
 const found=await findReceipt(api,replay.sourceIssue,expectedBot,replay.idempotencyKey);
 if(!found.comment)return null;
 const specSha256=found.parsed.payload.specSha256;
 const plan=await loadReplayPublicationReceipt(api,replay,specSha256,expectedBot);
 if(!plan)throw Error('Replay receipt disappeared during recovery');
 const encoded=line(plan.expectedComment,'factory-spec-base64');
 if(!encoded||!/^[A-Za-z0-9_-]+$/.test(encoded))throw Error('Prepared receipt has no exact candidate');
 const bytes=Buffer.from(encoded,'base64url');
 if(bytes.toString('base64url')!==encoded||createHash('sha256').update(bytes).digest('hex')!==specSha256||
    line(plan.expectedComment,'factory-issue')!==String(replay.sourceIssue)||
    line(plan.expectedComment,'factory-replay-source-body-sha256')!==replay.sourceBodySha256)throw Error('Prepared receipt candidate or source mismatch');
 // Schema validation is deterministic; the trusted receipt binds the previous exact-hash approval.
 const validated=validateWorldSpec(JSON.parse(bytes.toString('utf8')));
 if(!validated)throw Error('Prepared receipt candidate is invalid');
 return {plan,state:found.parsed.state};
}

export async function publishReplayWithReceipt(api, plan, expectedBot) {
  const identityValue = identity(plan);
  if (typeof expectedBot !== 'string' || !expectedBot.endsWith('[bot]')) throw Error('Trusted publisher identity is unavailable');
  const number = plan.replay.sourceIssue;
  let issue = await api('GET', `/issues/${number}`);
  if (issue.state !== 'open') throw Error('Replay source issue is not open');
  let labels = labelsOf(issue);
  let receipt = await findReceipt(api, number, expectedBot, identityValue.key);
  if (labels.includes('planet:rejected') || (!labels.includes('planet:review') &&
      !(receipt.comment && (labels.includes('planet:held') || labels.includes('planet:ready'))))) throw Error('Replay source issue has an invalid or terminal stage');
  let payload;
  if (!receipt.comment) {
    if (sourceBodySha256(issue.body) !== identityValue.originalHash || labels.includes('planet:ready') || !labels.includes('planet:review')) throw Error('Replay source body hash does not match original');
    payload = {
      key: identityValue.key, featureIssue: plan.replay.featureIssue, sourceIssue: number,
      mergeSha: plan.replay.mergeSha, deploymentSha: plan.replay.deploymentSha,
      scopeApprovalSha256: plan.replay.approvedScope?.fingerprint ?? null,
      originalBodySha256: identityValue.originalHash, expectedBodySha256: identityValue.expectedHash,
      specSha256: plan.specSha256,
      expectedBodyBase64: Buffer.from(plan.expectedBody).toString('base64url'),
      expectedCommentBase64: Buffer.from(plan.expectedComment).toString('base64url')
    };
    const body = receiptBody('prepared', payload);
    if (Buffer.byteLength(body, 'utf8') > MAX_RECEIPT_BYTES) throw Error('Replay receipt exceeds safe comment size');
    const created = await api('POST', `/issues/${number}/comments`, { body });
    if (!created?.id || created.user?.login !== expectedBot) throw Error('Replay prepared receipt was not authored by the trusted publisher');
    receipt = { all: [...receipt.all, created], comment: created, parsed: { state: 'prepared', payload } };
  } else {
    payload = receipt.parsed.payload;
  }
  const { expectedBody, expectedComment } = verifyPayload(payload, plan, identityValue);
  if (receipt.parsed.state === 'complete') {
    const worldComments = receipt.all.filter(comment => comment.user?.login === expectedBot && comment.body === expectedComment);
    if (sourceBodySha256(issue.body) !== identityValue.expectedHash || !labels.includes('planet:ready') || worldComments.length !== 1) {
      throw Error('Completed replay receipt does not match published issue state');
    }
    return { complete: true, replayKey: identityValue.key };
  }

  const currentHash = sourceBodySha256(issue.body);
  if (currentHash !== identityValue.originalHash && currentHash !== identityValue.expectedHash) throw Error('Replay source body hash is neither original nor prepared final body');
  const existingWorldComments = receipt.all.filter(comment => comment.user?.login === expectedBot && line(comment.body || '', 'factory-replay-key') === identityValue.key);
  if (existingWorldComments.length > 1 || (existingWorldComments.length === 1 && existingWorldComments[0].body !== expectedComment)) {
    throw Error('Replay publication comment is duplicated or altered');
  }
  if (!existingWorldComments.length) {
    const created = await api('POST', `/issues/${number}/comments`, { body: expectedComment });
    if (created?.user?.login !== expectedBot) throw Error('Replay publication comment was not authored by the trusted publisher');
  }

  issue = await api('GET', `/issues/${number}`);
  if (issue.state !== 'open') throw Error('Replay source issue closed during publication');
  const afterCommentHash = sourceBodySha256(issue.body);
  if (afterCommentHash === identityValue.originalHash) await api('PATCH', `/issues/${number}`, { body: expectedBody });
  else if (afterCommentHash !== identityValue.expectedHash) throw Error('Replay source body changed during publication');

  issue = await api('GET', `/issues/${number}`);
  labels = labelsOf(issue);
  if (issue.state !== 'open' || sourceBodySha256(issue.body) !== identityValue.expectedHash || labels.includes('planet:rejected')) throw Error('Replay publication body or state verification failed');
  if (!labels.includes('planet:ready')) await api('POST', `/issues/${number}/labels`, { labels: ['planet:ready'] });
  for (const previous of ['planet:review', 'planet:held']) {
    if (labels.includes(previous)) await api('DELETE', `/issues/${number}/labels/${encodeURIComponent(previous)}`);
  }

  issue = await api('GET', `/issues/${number}`);
  const finalComments = await comments(api, number);
  const finalWorldComments = finalComments.filter(comment => comment.user?.login === expectedBot && comment.body === expectedComment);
  const finalLabels = labelsOf(issue);
  const finalStages = finalLabels.filter(label => ['planet:admission','planet:design','planet:build','planet:review','planet:held','planet:rejected','planet:ready'].includes(label));
  if (issue.state !== 'open' || sourceBodySha256(issue.body) !== identityValue.expectedHash || finalStages.length !== 1 || finalStages[0] !== 'planet:ready' || finalWorldComments.length !== 1) {
    throw Error('Replay publication is not complete');
  }
  const completeBody = receiptBody('complete', payload);
  const finalized = await api('PATCH', `/issues/comments/${receipt.comment.id}`, { body: completeBody });
  if (finalized?.user?.login !== expectedBot || finalized.body !== completeBody) throw Error('Replay completion receipt was not persisted by the trusted publisher');
  return { complete: true, replayKey: identityValue.key };
}
