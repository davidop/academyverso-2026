const { createHash } = require('node:crypto');

const MAX_CHUNK_BYTES = 8000;
const MAX_DIFF_BYTES = 2_000_000;
const API_VERSION = '2022-11-28';

async function readBoundPRDiff(inputs, options = {}) {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const offset = inputs?.offset;

  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new Error('offset must be a non-negative safe integer');
  }

  const repository = env.BOUND_REPOSITORY;
  const pullNumber = Number(env.BOUND_PULL_NUMBER);
  const expectedBaseSHA = env.EXPECTED_BASE_SHA;
  const expectedHeadSHA = env.EXPECTED_HEAD_SHA;
  const token = env.GITHUB_TOKEN;
  const apiURL = new URL(env.GITHUB_API_URL ?? '');

  if (!/^[^/]+\/[^/]+$/.test(repository ?? '') || !Number.isSafeInteger(pullNumber) || pullNumber < 1) {
    throw new Error('The configured pull request binding is invalid');
  }
  if (
    !/^[0-9a-f]{40,64}$/i.test(expectedBaseSHA ?? '') ||
    !/^[0-9a-f]{40,64}$/i.test(expectedHeadSHA ?? '') ||
    !token
  ) {
    throw new Error('The configured pull request identity is invalid');
  }
  if (apiURL.protocol !== 'https:' || apiURL.hostname !== 'api.github.com') {
    throw new Error('Only the configured GitHub.com API endpoint is supported');
  }

  const apiBase = apiURL.origin;
  const pullURL = `${apiBase}/repos/${repository}/pulls/${pullNumber}`;
  const commonHeaders = {
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': API_VERSION,
  };

  const pullResponse = await fetchImpl(pullURL, {
    method: 'GET',
    headers: { ...commonHeaders, Accept: 'application/vnd.github+json' },
  });
  if (!pullResponse.ok) {
    return { status: 'unavailable', reason: 'pull_request_lookup_failed' };
  }

  const pull = await pullResponse.json();
  const sameRepository = value => value?.full_name?.toLowerCase() === repository.toLowerCase();
  if (
    pull.number !== pullNumber ||
    pull.state !== 'open' ||
    pull.base?.sha !== expectedBaseSHA ||
    pull.head?.sha !== expectedHeadSHA ||
    !sameRepository(pull.head?.repo) ||
    !sameRepository(pull.base?.repo)
  ) {
    return {
      status: 'unbound',
      expected_base_sha: expectedBaseSHA,
      observed_base_sha: pull.base?.sha ?? null,
      expected_head_sha: expectedHeadSHA,
      observed_head_sha: pull.head?.sha ?? null,
    };
  }

  const compareURL = `${apiBase}/repos/${repository}/compare/${expectedBaseSHA}...${expectedHeadSHA}`;
  const diffResponse = await fetchImpl(compareURL, {
    method: 'GET',
    headers: { ...commonHeaders, Accept: 'application/vnd.github.diff' },
  });
  if (!diffResponse.ok) {
    return { status: 'unavailable', reason: 'pull_request_diff_unavailable' };
  }

  const diffBytes = Buffer.from(await diffResponse.arrayBuffer());
  if (diffBytes.byteLength > MAX_DIFF_BYTES) {
    return { status: 'incomplete', reason: 'diff_exceeds_bounded_review_limit', total_bytes: diffBytes.byteLength };
  }
  if (offset > diffBytes.byteLength) {
    return { status: 'invalid_offset', total_bytes: diffBytes.byteLength };
  }

  const requestedEnd = Math.min(offset + MAX_CHUNK_BYTES, diffBytes.byteLength);
  let end = requestedEnd;
  let chunk;
  while (end > offset) {
    try {
      chunk = new TextDecoder('utf-8', { fatal: true }).decode(diffBytes.subarray(offset, end));
      break;
    } catch {
      end -= 1;
    }
  }
  if (end === offset && offset < diffBytes.byteLength) {
    return { status: 'incomplete', reason: 'diff_contains_invalid_utf8', offset };
  }

  return {
    status: 'ok',
    pull_number: pullNumber,
    base_sha: expectedBaseSHA,
    head_sha: expectedHeadSHA,
    offset,
    next_offset: end,
    total_bytes: diffBytes.byteLength,
    complete: end === diffBytes.byteLength,
    sha256: createHash('sha256').update(diffBytes).digest('hex'),
    chunk: chunk ?? '',
  };
}

module.exports = { MAX_CHUNK_BYTES, readBoundPRDiff };
