import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { MAX_CHUNK_BYTES, readBoundPRDiff } = require('./read-bound-pr-diff.cjs');

const binding = {
  BOUND_REPOSITORY: 'davidop/academyverso-2026',
  BOUND_PULL_NUMBER: '153',
  EXPECTED_BASE_SHA: '0123456789abcdef0123456789abcdef01234567',
  EXPECTED_HEAD_SHA: '8d884c2afbb223765be1d1c927162a3744e03f0c',
  GITHUB_TOKEN: 'test-token',
  GITHUB_API_URL: 'https://api.github.com',
};

function response(body) {
  return {
    ok: true,
    json: async () => body,
    arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
  };
}

function apiHarness(diff, pull = {}) {
  const calls = [];
  const pullRecord = {
    number: 153,
    state: 'open',
    head: { sha: binding.EXPECTED_HEAD_SHA, repo: { full_name: binding.BOUND_REPOSITORY } },
    base: { sha: binding.EXPECTED_BASE_SHA, repo: { full_name: binding.BOUND_REPOSITORY } },
    ...pull,
  };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return options.headers.Accept === 'application/vnd.github.diff'
      ? response(diff)
      : response(pullRecord);
  };
  return { calls, fetchImpl };
}

test('reads the complete bound PR diff as contiguous UTF-8 byte chunks', async () => {
  const text = `${'a'.repeat(MAX_CHUNK_BYTES - 1)}💫${'b'.repeat(MAX_CHUNK_BYTES * 2 + 19)}`;
  const diff = Buffer.from(text, 'utf8');
  const { calls, fetchImpl } = apiHarness(diff);
  const chunks = [];
  const hashes = new Set();
  let offset = 0;
  let result;

  do {
    result = await readBoundPRDiff({ offset }, { env: binding, fetchImpl });
    assert.equal(result.status, 'ok');
    assert.equal(result.offset, offset);
    assert.ok(result.next_offset > offset || result.complete);
    assert.ok(Buffer.byteLength(result.chunk, 'utf8') <= MAX_CHUNK_BYTES);
    assert.equal(result.total_bytes, diff.byteLength);
    chunks.push(result.chunk);
    hashes.add(result.sha256);
    offset = result.next_offset;
  } while (!result.complete);

  assert.equal(Buffer.from(chunks.join(''), 'utf8').compare(diff), 0);
  assert.equal(hashes.size, 1);
  assert.equal(calls.length, chunks.length * 2);
  const compareURL = `https://api.github.com/repos/davidop/academyverso-2026/compare/${binding.EXPECTED_BASE_SHA}...${binding.EXPECTED_HEAD_SHA}`;
  assert.ok(calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').every(({ url }) => url === compareURL));
  assert.ok(calls.some(({ options }) => options.headers.Accept === 'application/vnd.github.diff'));
});

test('does not fetch a diff when the current PR head or repository binding changed', async () => {
  const diff = Buffer.from('unused');
  const { calls, fetchImpl } = apiHarness(diff, {
    head: { sha: '0'.repeat(40), repo: { full_name: binding.BOUND_REPOSITORY } },
  });

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });

  assert.equal(result.status, 'unbound');
  assert.equal(result.expected_head_sha, binding.EXPECTED_HEAD_SHA);
  assert.equal(result.observed_head_sha, '0'.repeat(40));
  assert.equal(calls.length, 1);
});

test('does not fetch a diff when the current PR base changed', async () => {
  const { calls, fetchImpl } = apiHarness(Buffer.from('unused'), {
    base: { sha: 'f'.repeat(40), repo: { full_name: binding.BOUND_REPOSITORY } },
  });

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });

  assert.equal(result.status, 'unbound');
  assert.equal(result.expected_base_sha, binding.EXPECTED_BASE_SHA);
  assert.equal(result.observed_base_sha, 'f'.repeat(40));
  assert.equal(calls.length, 1);
});

test('rejects invalid offsets and untrusted API endpoints before network access', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; throw new Error('unexpected network request'); };

  await assert.rejects(readBoundPRDiff({ offset: -1 }, { env: binding, fetchImpl }), /offset must be a non-negative safe integer/);
  await assert.rejects(
    readBoundPRDiff({ offset: 0 }, { env: { ...binding, GITHUB_API_URL: 'https://example.com' }, fetchImpl }),
    /Only the configured GitHub.com API endpoint is supported/,
  );
  assert.equal(calls, 0);
});

test('fails closed when the full diff exceeds the configured review size cap', async () => {
  const diff = Buffer.alloc(2_000_001, 97);
  const { fetchImpl } = apiHarness(diff);

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });

  assert.deepEqual(result, {
    status: 'incomplete',
    reason: 'diff_exceeds_bounded_review_limit',
    total_bytes: 2_000_001,
  });
});
