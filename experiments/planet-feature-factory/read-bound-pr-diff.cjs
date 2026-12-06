const { createHash } = require('node:crypto');

const MAX_CHUNK_BYTES = 8000;
const MAX_DIFF_BYTES = 2_000_000;
const MAX_FILES = 3000;
const FILES_PER_PAGE = 100;
const API_VERSION = '2022-11-28';
const processDiffCache = createDiffCache();

function createDiffCache() {
  let entry;
  return {
    get(key) { return entry?.key === key ? entry.bytes : undefined; },
    set(key, bytes) { entry = { key, bytes: Buffer.from(bytes) }; },
  };
}

function decodeDiffPathToken(line, cursor) {
  if (line[cursor] === '"') {
    const bytes = [];
    cursor += 1;
    while (cursor < line.length && line[cursor] !== '"') {
      if (line[cursor] !== '\\') {
        const codePoint = line.codePointAt(cursor);
        const character = String.fromCodePoint(codePoint);
        bytes.push(...Buffer.from(character, 'utf8'));
        cursor += character.length;
        continue;
      }
      cursor += 1;
      const escaped = line[cursor];
      if (/[0-7]/.test(escaped ?? '')) {
        const octal = line.slice(cursor, cursor + 3);
        if (!/^[0-7]{3}$/.test(octal)) return null;
        bytes.push(Number.parseInt(octal, 8));
        cursor += 3;
      } else {
        const escapes = { '"': 34, '\\': 92, t: 9, n: 10, r: 13, b: 8, f: 12, v: 11 };
        if (!(escaped in escapes)) return null;
        bytes.push(escapes[escaped]);
        cursor += 1;
      }
    }
    if (line[cursor] !== '"') return null;
    return { value: Buffer.from(bytes).toString('utf8'), next: cursor + 1 };
  }
  let end = cursor;
  while (end < line.length && line[end] !== ' ') end += 1;
  return { value: line.slice(cursor, end), next: end };
}

function readDiffFilenames(diffBytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(diffBytes);
  const names = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('diff --git ')) continue;
    const first = decodeDiffPathToken(line, 'diff --git '.length);
    if (!first || line[first.next] !== ' ') return null;
    const second = decodeDiffPathToken(line, first.next + 1);
    if (!second || second.next !== line.length || !first.value.startsWith('a/') || !second.value.startsWith('b/')) return null;
    names.push(second.value.slice(2));
  }
  return names;
}

async function fetchFileInventory(fetchImpl, pullURL, headers) {
  const paths = [];
  for (let page = 1; page <= Math.ceil(MAX_FILES / FILES_PER_PAGE); page += 1) {
    const response = await fetchImpl(`${pullURL}/files?per_page=${FILES_PER_PAGE}&page=${page}`, {
      method: 'GET', headers: { ...headers, Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) return { status: 'unavailable' };
    let files;
    try { files = await response.json(); } catch { return { status: 'malformed' }; }
    if (!Array.isArray(files) || files.length > FILES_PER_PAGE || files.some(file => !file || typeof file.filename !== 'string' || !file.filename)) {
      return { status: 'malformed' };
    }
    paths.push(...files.map(file => file.filename));
    if (paths.length > MAX_FILES) return { status: 'truncated' };
    if (files.length < FILES_PER_PAGE) return { status: 'ok', paths };
  }
  return { status: 'truncated' };
}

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

  const inventory = await fetchFileInventory(fetchImpl, pullURL, commonHeaders);
  if (inventory.status !== 'ok') {
    if (inventory.status === 'unavailable') return { status: 'unavailable', reason: 'changed_file_inventory_unavailable' };
    if (inventory.status === 'malformed') return { status: 'incomplete', reason: 'changed_file_inventory_malformed' };
    return { status: 'incomplete', reason: 'changed_file_inventory_truncated' };
  }
  if (inventory.paths.length >= MAX_FILES || new Set(inventory.paths).size !== inventory.paths.length) {
    return { status: 'incomplete', reason: inventory.paths.length >= MAX_FILES ? 'changed_file_inventory_truncated' : 'changed_file_inventory_malformed' };
  }

  const cache = options.cache ?? processDiffCache;
  const credentialKey = createHash('sha256').update(token).digest('hex');
  const cacheKey = [repository.toLowerCase(), pullNumber, expectedBaseSHA, expectedHeadSHA, credentialKey].join(':');
  let diffBytes = cache.get(cacheKey);
  if (!diffBytes) {
    const compareURL = `${apiBase}/repos/${repository}/compare/${expectedBaseSHA}...${expectedHeadSHA}`;
    const diffResponse = await fetchImpl(compareURL, {
      method: 'GET',
      headers: { ...commonHeaders, Accept: 'application/vnd.github.diff' },
    });
    if (!diffResponse.ok) return { status: 'unavailable', reason: 'pull_request_diff_unavailable' };
    diffBytes = Buffer.from(await diffResponse.arrayBuffer());
  }
  if (diffBytes.byteLength > MAX_DIFF_BYTES) {
    return { status: 'incomplete', reason: 'diff_exceeds_bounded_review_limit', total_bytes: diffBytes.byteLength };
  }
  let diffPaths;
  try { diffPaths = readDiffFilenames(diffBytes); } catch { diffPaths = null; }
  if (!diffPaths || diffPaths.length !== inventory.paths.length ||
      diffPaths.some((path, index) => !inventory.paths.includes(path)) || new Set(diffPaths).size !== diffPaths.length) {
    return { status: 'incomplete', reason: 'changed_file_inventory_mismatch' };
  }
  if (!cache.get(cacheKey)) cache.set(cacheKey, diffBytes);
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

module.exports = { MAX_CHUNK_BYTES, createDiffCache, readBoundPRDiff };
