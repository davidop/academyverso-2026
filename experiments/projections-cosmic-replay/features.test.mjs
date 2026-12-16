import test from 'node:test';
import assert from 'node:assert/strict';
import {features,extract} from './features.mjs';
test('stable feature IDs and edges',()=>assert.deepEqual(extract("export const FEATURES=['ring','ocean'];"),extract("export const FEATURES=['ocean','ring'];")));
test('new capability is explicit',()=>assert.deepEqual(features("export const FEATURES=['honeycomb','ocean'];"),['honeycomb','ocean']));
test('reject dynamic declarations',()=>assert.throws(()=>features("export const FEATURES=[...other];")));
test('reject duplicate keys',()=>assert.throws(()=>features("export const FEATURES=['ring','ring'];")));
test('reject ambiguous declarations',()=>assert.throws(()=>features("export const FEATURES=['ring'];\nexport const FEATURES=['ocean'];")));
