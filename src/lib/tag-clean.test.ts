import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanTagList, mergeUnique } from './tag-clean.ts';

test('trims, dedupes case-insensitively and caps the list', () => {
  const out = cleanTagList([' 전기장판 ', '전기장판', 'LED 등', 'led 등', '이불', '담요'], 3);
  assert.deepEqual(out, ['전기장판', 'LED 등', '이불']);
});

test('drops empty items and items longer than 20 chars', () => {
  assert.deepEqual(cleanTagList(['', '   ', '가'.repeat(21), '가'.repeat(20)], 8), ['가'.repeat(20)]);
});

test('drops items containing 6+ digits even with spaces or hyphens', () => {
  const out = cleanTagList(['M12345678', '123-456-789', '1234 5678', '3단 서랍', '여권'], 8);
  assert.deepEqual(out, ['3단 서랍', '여권']);
});

test('drops items that equal an excluded entry', () => {
  assert.deepEqual(cleanTagList(['전기요', '온수매트'], 8, ['전기요']), ['온수매트']);
});

test('mergeUnique appends only new items', () => {
  assert.deepEqual(mergeUnique(['전기장판'], ['전기장판', '이불']), ['전기장판', '이불']);
});

test('mergeUnique works with an undefined current list', () => {
  assert.deepEqual(mergeUnique(undefined, ['이불']), ['이불']);
});
