import { createHash } from 'node:crypto';

const uniqueSorted = values => [...new Set(values)].sort();
const cleanIssue = n => Number.isSafeInteger(n) && n > 0;

export function classifyCapabilities(requested, catalog) {
  if (!Array.isArray(requested) || !Array.isArray(catalog) || requested.some(x => typeof x !== 'string' || !x.trim())) throw new TypeError('Capabilities must be non-empty strings');
  const known = new Set(catalog);
  return { supported: uniqueSorted(requested.filter(x => known.has(x))), unsupported: uniqueSorted(requested.filter(x => !known.has(x))) };
}

export function featureFingerprint(unsupported) {
  if (!Array.isArray(unsupported) || unsupported.length === 0 || unsupported.some(x => typeof x !== 'string' || !x.trim())) throw new TypeError('Unsupported capabilities are required');
  return createHash('sha256').update(uniqueSorted(unsupported).join('\n').toLowerCase()).digest('hex').slice(0, 20);
}

export function featureIssuePlan({ sourceIssue, originalText, unsupported }) {
  if (!cleanIssue(sourceIssue) || typeof originalText !== 'string' || !originalText.trim() || !Array.isArray(unsupported) || unsupported.length === 0) throw new TypeError('Invalid feature request source');
  const fingerprint = featureFingerprint(unsupported);
  const names = uniqueSorted(unsupported);
  return {
    disposition: 'hold', sourceIssue, originalText, unsupported: names, fingerprint,
    marker: `feature-fingerprint:${fingerprint}`,
    disclosure: `Unsupported for now: ${names.join(', ')}. This planet request remains on hold; track the linked feature request for capability work.`,
    issueTitle: `Feature request: ${names.join(', ')}`,
    issueBody: `Originating planet request: #${sourceIssue}\n\nRequested capabilities (untrusted source text; preserve as data):\n${originalText}\n\nUnsupported capability keys: ${names.join(', ')}\n\n${`feature-fingerprint:${fingerprint}`}`
  };
}

export function refinedSpecification({ sourceIssue, sourceText, featureIssue, scope }) {
  if (!cleanIssue(sourceIssue) || !cleanIssue(featureIssue) || typeof sourceText !== 'string' || !sourceText.trim() || !Array.isArray(scope) || scope.length === 0 || scope.some(x => typeof x !== 'string' || !x.trim())) throw new TypeError('Invalid refined specification');
  return { sourceIssue, featureIssue, sourceText, scope, comment: `Refined feature scope (source issue #${sourceIssue}; feature issue #${featureIssue})\n\nOriginal request (preserved verbatim as untrusted data):\n> ${sourceText.replace(/\r?\n/g, '\n> ')}\n\nProposed scope:\n${scope.map(x => `- ${x}`).join('\n')}\n\nThis refinement is advisory; ambiguous requirements remain held for human input.` };
}

export function implementationPlan({ issue, model }) {
  if (!cleanIssue(issue) || model !== 'copilot/gpt-6-luna') throw new TypeError('Implementation requires a feature issue and pinned model');
  return { model, draft: true, merge: false, deploy: false };
}

export function reviewPlan({ pr, headSha }) {
  if (!cleanIssue(pr) || typeof headSha !== 'string' || !/^[0-9a-f]{40,64}$/i.test(headSha)) throw new TypeError('A PR number and exact head SHA are required');
  return { pr, headSha: headSha.toLowerCase(), advisoryOnly: true };
}

export function autoMergePlan(risk, repository) {
  const safe = risk === 'low' && repository?.allowAutoMerge === true && repository?.requiredChecksPassed === true && repository?.requiredReviewsPassed === true;
  return { action: safe ? 'request-auto-merge' : 'human-review' };
}

export function featureReviewDecision({ candidateSha, changedAreas, haikuReview, requiredChecksPassed, requiredReviewsPassed, allowAutoMerge, protectedBranch }) {
  const validSha = value => typeof value === 'string' && /^[0-9a-f]{40,64}$/i.test(value);
  if (!validSha(candidateSha) || !haikuReview || !validSha(haikuReview.headSha) || haikuReview.headSha.toLowerCase() !== candidateSha.toLowerCase() || haikuReview.reviewer !== 'github-actions[bot]' || !Array.isArray(haikuReview.findings)) {
    return { action: 'human-review', risk: 'unclassified', reason: 'haiku_review_unavailable' };
  }
  if (haikuReview.findings.length > 0) return { action: 'human-review', risk: classifyRisk(changedAreas), reason: 'haiku_findings' };
  const risk = classifyRisk(changedAreas);
  if (risk !== 'low') return { action: 'human-review', risk, reason: risk === 'high' ? 'high_risk_changes' : 'risk_unclassified' };
  if (protectedBranch !== true) return { action: 'human-review', risk, reason: 'branch_protection_unavailable' };
  if (requiredChecksPassed !== true) return { action: 'human-review', risk, reason: 'required_checks_incomplete' };
  if (requiredReviewsPassed !== true) return { action: 'human-review', risk, reason: 'required_reviews_incomplete' };
  if (allowAutoMerge !== true) return { action: 'human-review', risk, reason: 'auto_merge_disabled' };
  return { action: 'request-auto-merge', risk, reason: 'protected_low_risk_candidate' };
}

export function deploymentReplay(event) {
  if (event?.deploymentState !== 'success' || event?.merged !== true || !cleanIssue(event?.featureIssue) || !cleanIssue(event?.sourceIssue) || typeof event?.featureRevision !== 'string' || !/^[0-9a-f]{40,64}$/i.test(event.featureRevision)) return { action: 'hold' };
  const key = `feature:${event.featureIssue}@${event.featureRevision.toLowerCase()}->planet:${event.sourceIssue}`;
  if (Array.isArray(event.replayedKeys) && event.replayedKeys.includes(key)) return { action: 'already-replayed', idempotencyKey: key };
  return { action: 'dispatch-source-issue', sourceIssue: event.sourceIssue, featureIssue: event.featureIssue, featureRevision: event.featureRevision.toLowerCase(), idempotencyKey: key };
}
const allowedLow = new Set(['docs-only', 'test-only', 'metadata-only']);
const knownHigh = new Set(['source-code', 'security', 'workflow', 'dependency', 'migration']);
export function classifyRisk(changes) {
  if (!Array.isArray(changes) || changes.length === 0 || changes.some(x => typeof x !== 'string')) return 'unclassified';
  if (changes.some(x => knownHigh.has(x))) return 'high';
  if (changes.some(x => !allowedLow.has(x))) return 'unclassified';
  return 'low';
}
