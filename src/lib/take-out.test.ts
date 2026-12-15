import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isTakenOut, placeOf, putBackPatch, samePlace, takeOutPatch, takenOutLabel } from './take-out.ts';

const home = { location: '안방 › 서랍장 › 2단', spotId: 's1', cellId: 'd2' };
const other = { location: '베란다 › 선반', spotId: 's2', cellId: null };

test('placeOf: 예전 기록처럼 핀이 없으면 null로 맞춰요', () => {
  assert.deepEqual(placeOf({ location: '창고' }), { location: '창고', spotId: null, cellId: null });
});

test('samePlace: 이름·핀·칸이 모두 같아야 같은 곳이에요', () => {
  assert.equal(samePlace(home, { ...home }), true);
  assert.equal(samePlace(home, { ...home, cellId: 'd3' }), false);
  assert.equal(samePlace(home, other), false);
});

test('isTakenOut: 예전 기록(필드 없음)과 null은 넣어 둔 상태예요', () => {
  assert.equal(isTakenOut({}), false);
  assert.equal(isTakenOut({ takenOutAt: null }), false);
  assert.equal(isTakenOut({ takenOutAt: 5 }), true);
});

test('takeOutPatch: 꺼낸 시각을 적고 확인 날짜도 갱신해요 (위치는 원래 자리로 남겨요)', () => {
  assert.deepEqual(takeOutPatch(500), { takenOutAt: 500, confirmedAt: 500 });
});

test('takenOutLabel: 월·일로 적어요', () => {
  assert.equal(takenOutLabel(new Date(2026, 11, 15, 9).getTime()), '12월 15일 꺼냄');
});

test('putBackPatch: 새로 찍었으면 위치 사진을 바꾸고 꺼내 쓰는 중을 풀고 넣은 날도 바꿔요', () => {
  assert.deepEqual(putBackPatch(home, other, 'new.jpg', 'old.jpg', 900), {
    takenOutAt: null,
    locationPhotoUri: 'new.jpg',
    status: 'complete',
    createdAt: 900,
    confirmedAt: 900,
  });
});

test('putBackPatch: 사진 없이 원래 자리에 넣으면 예전 위치 사진을 그대로 써요', () => {
  assert.equal(putBackPatch(home, { ...home }, null, 'old.jpg', 900).locationPhotoUri, 'old.jpg');
});

test('putBackPatch: 사진 없이 다른 곳에 넣으면 틀린 예전 위치 사진을 비워요', () => {
  assert.equal(putBackPatch(home, other, null, 'old.jpg', 900).locationPhotoUri, null);
});

test('putBackPatch: 사진 없이 넣어도 넣은 날과 확인 날짜를 다시 넣은 때로 바꿔요', () => {
  const p = putBackPatch(home, { ...home }, null, 'old.jpg', 1234);
  assert.equal(p.createdAt, 1234);
  assert.equal(p.confirmedAt, 1234);
});
