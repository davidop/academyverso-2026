import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { MAX_CHUNK_BYTES, createDiffCache, readBoundPRDiff } = require('./read-bound-pr-diff.cjs');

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

function diffSection(path, body = 'new content\n') {
  return `diff --git a/${path} b/${path}\nindex 1111111..2222222 100644\n--- a/${path}\n+++ b/${path}\n@@ -0,0 +1 @@\n+${body}`;
}

function apiHarness(diff, pull = {}, files = [{ filename: 'review.md', status: 'modified' }]) {
  const calls = [];
  const cache = createDiffCache();
  const pullRecord = {
    number: 153,
    state: 'open',
    head: { sha: binding.EXPECTED_HEAD_SHA, repo: { full_name: binding.BOUND_REPOSITORY } },
    base: { sha: binding.EXPECTED_BASE_SHA, repo: { full_name: binding.BOUND_REPOSITORY } },
    ...pull,
  };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (options.headers.Accept === 'application/vnd.github.diff') return response(diff);
    if (url.includes('/files?')) return response(files);
    return response({ ...pullRecord, number: Number(new URL(url).pathname.split('/').at(-1)) });
  };
  return { calls, fetchImpl, cache };
}

test('reads the complete bound PR diff as contiguous UTF-8 byte chunks', async () => {
  const text = diffSection('review.md', `${'a'.repeat(MAX_CHUNK_BYTES - 1)}💫${'b'.repeat(MAX_CHUNK_BYTES * 2 + 19)}`);
  const diff = Buffer.from(text, 'utf8');
  const { calls, fetchImpl, cache } = apiHarness(diff);
  const chunks = [];
  const hashes = new Set();
  let offset = 0;
  let result;

  do {
    result = await readBoundPRDiff({ offset }, { env: binding, fetchImpl, cache });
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
  assert.equal(calls.length, chunks.length * 2 + 1);
  const compareURL = `https://api.github.com/repos/davidop/academyverso-2026/compare/${binding.EXPECTED_BASE_SHA}...${binding.EXPECTED_HEAD_SHA}`;
  assert.ok(calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').every(({ url }) => url === compareURL));
  assert.equal(calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').length, 1);
});

test('does not fetch a diff when the current PR head or repository binding changed', async () => {
  const diff = Buffer.from(diffSection('review.md'));
  const { calls, fetchImpl, cache } = apiHarness(diff, {
    head: { sha: '0'.repeat(40), repo: { full_name: binding.BOUND_REPOSITORY } },
  });

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl, cache });

  assert.equal(result.status, 'unbound');
  assert.equal(result.expected_head_sha, binding.EXPECTED_HEAD_SHA);
  assert.equal(result.observed_head_sha, '0'.repeat(40));
  assert.equal(calls.length, 1);
});

test('does not fetch a diff when the current PR base changed', async () => {
  const { calls, fetchImpl, cache } = apiHarness(Buffer.from(diffSection('review.md')), {
    base: { sha: 'f'.repeat(40), repo: { full_name: binding.BOUND_REPOSITORY } },
  });

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl, cache });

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
  const diff = Buffer.from(diffSection('review.md', 'a'.repeat(2_000_001)));
  const { fetchImpl, cache } = apiHarness(diff);

  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl, cache });

  assert.deepEqual(result, {
    status: 'incomplete',
    reason: 'diff_exceeds_bounded_review_limit',
    total_bytes: diff.byteLength,
  });
});

test('fails closed when GitHub truncates the paginated changed-file inventory', async () => {
  const files = Array.from({ length: 100 }, (_, index) => ({ filename: `file-${index}.md`, status: 'modified' }));
  const { fetchImpl } = apiHarness(Buffer.from(diffSection('review.md')), {}, files);
  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });
  assert.equal(result.status, 'incomplete');
  assert.equal(result.reason, 'changed_file_inventory_truncated');
});

test('fails closed when changed-file inventory and diff sections do not match', async () => {
  const { fetchImpl } = apiHarness(Buffer.from(diffSection('review.md')), {}, [
    { filename: 'other.md', status: 'modified' },
  ]);
  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });
  assert.equal(result.status, 'incomplete');
  assert.equal(result.reason, 'changed_file_inventory_mismatch');
});

test('fails closed when the changed-file inventory API is unavailable', async () => {
  const { fetchImpl } = apiHarness(Buffer.from(diffSection('review.md')));
  const result = await readBoundPRDiff({ offset: 0 }, {
    env: binding,
    fetchImpl: async (url, options) => url.includes('/files?') ? { ok: false } : fetchImpl(url, options),
  });
  assert.equal(result.status, 'unavailable');
  assert.equal(result.reason, 'changed_file_inventory_unavailable');
});

test('matches renamed and quoted diff paths against the new inventory filename', async () => {
  const diff = Buffer.from('diff --git "a/old name.md" "b/new name.md"\nrename from "old name.md"\nrename to "new name.md"\n');
  const { fetchImpl } = apiHarness(diff, {}, [{ filename: 'new name.md', status: 'renamed' }]);
  const result = await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl });
  assert.equal(result.status, 'ok');
  assert.equal(result.complete, true);
});

test('reuses validated bytes for chunks only within the same binding and credential', async () => {
  const { createDiffCache } = require('./read-bound-pr-diff.cjs');
  const diff = Buffer.from(diffSection('review.md', 'a'.repeat(MAX_CHUNK_BYTES * 2)));
  const cache = createDiffCache();
  const harness = apiHarness(diff);
  await readBoundPRDiff({ offset: 0 }, { env: binding, fetchImpl: harness.fetchImpl, cache });
  await readBoundPRDiff({ offset: MAX_CHUNK_BYTES }, { env: binding, fetchImpl: harness.fetchImpl, cache });
  assert.equal(harness.calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').length, 1);
  assert.equal(harness.calls.filter(({ url }) => url.endsWith('/pulls/153')).length, 2);

  const stale = await readBoundPRDiff({ offset: 0 }, {
    env: { ...binding, EXPECTED_HEAD_SHA: 'f'.repeat(40) }, fetchImpl: harness.fetchImpl, cache,
  });
  assert.equal(stale.status, 'unbound');
  assert.equal(harness.calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').length, 1);

  const otherPR = await readBoundPRDiff({ offset: 0 }, {
    env: { ...binding, BOUND_PULL_NUMBER: '154' }, fetchImpl: harness.fetchImpl, cache,
  });
  assert.equal(otherPR.status, 'ok');
  assert.equal(harness.calls.filter(({ options }) => options.headers.Accept === 'application/vnd.github.diff').length, 2);
});
