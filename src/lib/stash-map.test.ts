import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFurniture } from './furniture.ts';
import { cellSummary, itemPins, spotContents } from './stash-map.ts';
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

test('itemPins: 칸 가운데에 핀, 같은 칸은 하나로 묶어요', () => {
  const preset = getFurniture('wardrobe-inner');
  const records = [
    rec({ id: 'a', spotId: 'sp', cellId: 'w-shelf', createdAt: 1 }),
    rec({ id: 'b', spotId: 'sp', cellId: 'w-shelf', createdAt: 2 }),
    rec({ id: 'c', spotId: 'sp', cellId: 'w-drawer', createdAt: 3 }),
  ];
  // 테두리 0, 여백 0이면 줄 높이는 flex 비율 그대로예요 (1 : 3 : 1)
  const pins = itemPins(preset, spotContents(records, 'sp'), { w: 100, h: 500, pad: 0, border: 0 });
  assert.equal(pins.length, 2);
  const shelf = pins.find((p) => p.cellId === 'w-shelf')!;
  assert.deepEqual([shelf.x, shelf.y], [50, 50]);
  assert.deepEqual(shelf.records.map((r) => r.id), ['b', 'a']);
  const drawer = pins.find((p) => p.cellId === 'w-drawer')!;
  assert.deepEqual([drawer.x, drawer.y], [50, 450]);
});

test('itemPins: 칸 없는 기록과 없어진 칸의 기록은 위쪽 가운데 핀 하나로', () => {
  const preset = getFurniture('wardrobe-inner');
  const records = [
    rec({ id: 'a', spotId: 'sp', cellId: null, createdAt: 1 }),
    rec({ id: 'b', spotId: 'sp', cellId: 'gone', createdAt: 2 }),
  ];
  const pins = itemPins(preset, spotContents(records, 'sp'), { w: 100, h: 500, pad: 6, border: 2 });
  assert.equal(pins.length, 1);
  assert.equal(pins[0].cellId, null);
  assert.deepEqual([pins[0].x, pins[0].y], [50, 8]);
  assert.deepEqual(pins[0].records.map((r) => r.id), ['b', 'a']);
});

test('itemPins: 그림 없는 수납장은 한가운데, 빈 수납장은 핀 없음', () => {
  const pins = itemPins(undefined, spotContents([rec({ id: 'a', spotId: 'sp' })], 'sp'), { w: 80, h: 60, pad: 3, border: 2 });
  assert.deepEqual([pins[0].x, pins[0].y], [40, 30]);
  assert.equal(itemPins(undefined, spotContents([], 'sp'), { w: 80, h: 60, pad: 3, border: 2 }).length, 0);
});
