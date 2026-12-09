import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describeCount, pastedOverflow, trimmedNotice, WARN_REMAINING } from '../char-count.mjs';

test('count text and state follow the remaining room, with singular and limit wording', () => {
  assert.deepEqual(describeCount(0, 280), { state: 'ok', remaining: 280, text: 'Quedan 280 caracteres de 280.' });
  assert.equal(describeCount(280 - WARN_REMAINING - 1, 280).state, 'ok');
  assert.equal(describeCount(280 - WARN_REMAINING, 280).state, 'warn');
  assert.equal(describeCount(279, 280).text, 'Queda 1 carácter de 280.');
  assert.deepEqual(describeCount(280, 280), { state: 'limit', remaining: 0, text: 'Has llegado al límite de 280 caracteres.' });
  assert.equal(describeCount(400, 280).state, 'limit', 'never reports negative room');
  assert.equal(describeCount(undefined, 280).remaining, 280);
  assert.throws(() => describeCount(1, 0));
});

test('paste overflow matches what maxlength drops after replacing the selection', () => {
  assert.equal(pastedOverflow(0, 0, 300, 280), 20, 'the #207 case: a long paste into an empty field');
  assert.equal(pastedOverflow(270, 0, 15, 280), 5);
  assert.equal(pastedOverflow(270, 10, 15, 280), 0, 'the selection is replaced, so there is room');
  assert.equal(pastedOverflow(280, 0, 3, 280), 3);
  assert.equal(pastedOverflow(100, 0, 50, 280), 0);
  assert.equal(trimmedNotice(0), '');
  assert.equal(trimmedNotice(1), ' Se ha recortado 1 carácter del texto pegado.');
  assert.equal(trimmedNotice(20), ' Se han recortado 20 caracteres del texto pegado.');
});

test('the form wires the counter to the description field with the same maximum as the Worker', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const textarea = html.match(/<textarea name="description"[^>]*>/)[0];
  assert.match(textarea, /maxlength="280"/);
  assert.match(textarea, /aria-describedby="description-count"/);
  assert.match(html, /<p id="description-count" class="micro char-count"[^>]*>Quedan 280 caracteres de 280\.<\/p>/);
  assert.match(html, /<p id="description-count-live" class="visually-hidden" aria-live="polite" aria-atomic="true"><\/p>/);
  // The capability hint is written by id, so it can never overwrite the counter.
  assert.match(html, /<p id="create-hint" class="micro">/);
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /querySelector\(['"]\.micro['"]\)/);
  assert.match(app, /const hint=\$\('create-hint'\)/);
  const worker = readFileSync(new URL('../../worker/src/validation.mjs', import.meta.url), 'utf8');
  assert.match(worker, /description:\[8,280\]/);
});
