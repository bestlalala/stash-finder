import assert from 'node:assert/strict';
import { test } from 'node:test';

import { needsName, searchRecords, timeAgo } from './search.ts';
import type { StashRecord } from './types.ts';

function rec(over: Partial<StashRecord>): StashRecord {
  return {
    id: 'r',
    itemPhotoUri: null,
    locationPhotoUri: null,
    tags: [],
    memo: '',
    location: '',
    status: 'complete',
    createdAt: 1,
    confirmedAt: null,
    ...over,
  };
}

test('finds a record by alias when no tag matches', () => {
  const r = rec({ tags: ['가습기'], aliases: ['습도조절기'] });
  assert.equal(searchRecords([r], '습도조절기').length, 1);
});

test('ranks a tag match above an alias-only match', () => {
  const tagHit = rec({ id: 'tag', tags: ['전동드릴'] });
  const aliasHit = rec({ id: 'alias', tags: ['공구함'], aliases: ['전동드릴'], createdAt: 2 });
  const out = searchRecords([aliasHit, tagHit], '전동드릴');
  assert.deepEqual(out.map((h) => h.record.id), ['tag', 'alias']);
});

test('does not break on records without aliases', () => {
  const r = rec({ tags: ['전기장판'] });
  assert.equal(searchRecords([r], '온수매트').length, 1); // 기존 동의어 사전
  assert.equal(searchRecords([r], '전혀없는물건').length, 0);
});

test('needsName: 검색에 걸릴 글자가 하나도 없을 때만', () => {
  assert.equal(needsName(rec({})), true);
  assert.equal(needsName(rec({ memo: '  ' })), true);
  assert.equal(needsName(rec({ tags: ['이불'] })), false);
  assert.equal(needsName(rec({ memo: '겨울 이불' })), false);
  assert.equal(needsName(rec({ labelText: '겨울' })), false);
  assert.equal(needsName(rec({ aliases: ['차렵이불'] })), false);
});

test('matches English tags case- and accent-insensitively', () => {
  const r = rec({ tags: ['Café Mugs'] });
  assert.equal(searchRecords([r], 'cafe mugs').length, 1);
});

test('expands English synonyms', () => {
  const r = rec({ tags: ['comforter'] });
  assert.equal(searchRecords([r], 'duvet').length, 1);
});

test('timeAgo speaks the requested language', () => {
  const day = 86_400_000;
  assert.equal(timeAgo(0, 3 * day), '3일 전');
  assert.equal(timeAgo(0, 1 * day, 'en'), '1 day ago');
  assert.equal(timeAgo(0, 14 * day, 'en'), '2 weeks ago');
});
