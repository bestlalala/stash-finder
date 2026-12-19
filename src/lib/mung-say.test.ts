import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MUNG_HIDE_MS, OLD_MS, pickMungLine } from './mung-say.ts';
import { displayName, lastSeen, timeAgo } from './search.ts';
import type { StashRecord } from './types.ts';

const deps = { name: displayName, ago: (ts: number, now: number) => timeAgo(ts, now), seen: lastSeen };
const DAY = 86_400_000;
const DEC = new Date(2026, 11, 15).getTime();
const JUN = new Date(2026, 5, 15).getTime();
const rec = (id: string, tags: string[], over: Partial<StashRecord> = {}): StashRecord => ({
  id,
  itemPhotoUri: null,
  locationPhotoUri: null,
  tags,
  memo: '',
  location: '안방 › 서랍장',
  status: 'complete',
  createdAt: DEC - 10 * DAY,
  confirmedAt: null,
  ...over,
});

test('12월엔 크리스마스 장식을 먼저 꺼내 보자고 해요', () => {
  const line = pickMungLine([rec('a', ['선풍기']), rec('b', ['크리스마스 장식'])], deps, DEC);
  assert.equal(line?.recordId, 'b');
  assert.match(line!.text, /크리스마스 장식, 꺼낼 때 됐죠\?/);
});

test('메모에만 철 물건 말이 있으면 권하지 않아요', () => {
  const line = pickMungLine([rec('a', ['선풍기'], { memo: '크리스마스 트리 옆' })], deps, DEC);
  assert.equal(line?.id, 'count');
});

test('꺼내 쓰는 중인 물건은 권하지 않아요', () => {
  const line = pickMungLine([rec('b', ['트리'], { takenOutAt: DEC - DAY })], deps, DEC);
  assert.equal(line?.recordId, undefined);
});

test('반년 넘게 안 본 물건은 아직 거기 있는지 물어요', () => {
  const line = pickMungLine([rec('a', ['보증서'], { createdAt: JUN - OLD_MS - 30 * DAY })], deps, JUN + 40 * DAY);
  assert.equal(line?.id, 'old:a');
  assert.equal(line?.text, '보증서는 8개월째 안방 › 서랍장에서 자고 있어요. 아직 거기 있나요?');
});

test('받침이 있으면 "은"을 붙여요', () => {
  const line = pickMungLine([rec('a', ['여름옷'], { createdAt: DEC - 400 * DAY })], deps, DEC);
  assert.match(line!.text, /^여름옷은 1년째/);
});

test('"나중에"로 숨긴 말은 건너뛰고, 다 숨기면 아무 말도 안 해요', () => {
  const records = [rec('b', ['크리스마스 장식'])];
  const hidden = { 'season:b': DEC + MUNG_HIDE_MS };
  assert.equal(pickMungLine(records, deps, DEC, hidden)?.id, 'count');
  assert.equal(pickMungLine(records, deps, DEC, { ...hidden, count: DEC + 1 }), null);
  assert.equal(pickMungLine(records, deps, DEC + MUNG_HIDE_MS + 1, hidden)?.id, 'season:b');
});

test('기록이 없으면 인사해요', () => {
  assert.equal(pickMungLine([], deps, DEC)?.id, 'hello');
});
