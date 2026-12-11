import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cellSummary, spotContents } from './stash-map.ts';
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
    createdAt: 0,
    confirmedAt: null,
    ...over,
  };
}

test('spotContents: 칸별로 묶고 최근 것이 앞이에요', () => {
  const records = [
    rec({ id: '1', spotId: 's1', cellId: 'a', createdAt: 1 }),
    rec({ id: '2', spotId: 's1', cellId: 'a', createdAt: 3 }),
    rec({ id: '3', spotId: 's1', cellId: null, createdAt: 2 }),
    rec({ id: '4', spotId: 's2', cellId: 'a', createdAt: 9 }),
  ];
  const c = spotContents(records, 's1');
  assert.equal(c.total, 3);
  assert.deepEqual(c.byCell.a.map((r) => r.id), ['2', '1']);
  assert.deepEqual(c.noCell.map((r) => r.id), ['3']);
  assert.deepEqual(c.all.map((r) => r.id), ['2', '3', '1']);
});

test('cellSummary: 가장 최근 사진과 개수를 줘요. 사진이 없는 칸은 개수만요', () => {
  const records = [
    rec({ id: '1', spotId: 's1', cellId: 'a', createdAt: 1, itemPhotoUri: 'old.jpg' }),
    rec({ id: '2', spotId: 's1', cellId: 'a', createdAt: 3, itemPhotoUri: 'new.jpg' }),
    rec({ id: '3', spotId: 's1', cellId: 'b', createdAt: 2 }),
  ];
  const { photos, counts } = cellSummary(spotContents(records, 's1'));
  assert.equal(photos.a, 'new.jpg');
  assert.equal(photos.b, undefined);
  assert.deepEqual(counts, { a: 2, b: 1 });
});

test('cellSummary: 물건 사진이 없으면 위치 사진을 써요', () => {
  const records = [rec({ id: '1', spotId: 's1', cellId: 'a', locationPhotoUri: 'loc.jpg' })];
  assert.equal(cellSummary(spotContents(records, 's1')).photos.a, 'loc.jpg');
});

test('cellSummary: 내용이 없으면 빈 값이에요', () => {
  assert.deepEqual(cellSummary(undefined), { photos: {}, counts: {} });
});
