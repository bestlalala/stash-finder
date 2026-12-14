import assert from 'node:assert/strict';
import { test } from 'node:test';

import { movePatch, placeOf, samePlace } from './relocate.ts';

const old = { location: '안방 › 서랍장 › 2단', spotId: 's1', cellId: 'd2' };
const next = { location: '베란다 › 선반', spotId: 's2', cellId: null };

test('placeOf: 예전 기록처럼 핀이 없으면 null로 맞춰요', () => {
  assert.deepEqual(placeOf({ location: '창고' }), { location: '창고', spotId: null, cellId: null });
});

test('samePlace: 이름·핀·칸이 모두 같아야 같은 곳이에요', () => {
  assert.equal(samePlace(old, { ...old }), true);
  assert.equal(samePlace(old, { ...old, cellId: 'd3' }), false);
  assert.equal(samePlace(old, next), false);
});

test('movePatch: 새 위치를 골랐으면 위치는 그대로 두고 사진·확인 날짜만 바꿔요', () => {
  assert.deepEqual(movePatch(old, next, 'file://new.jpg', 500), {
    locationPhotoUri: 'file://new.jpg',
    status: 'complete',
    confirmedAt: 500,
  });
});

test('movePatch: 새 위치를 안 골랐으면 틀린 예전 위치를 지워 위치 미정으로 둬요', () => {
  assert.deepEqual(movePatch(old, old, 'file://new.jpg', 500), {
    location: '',
    spotId: null,
    cellId: null,
    locationPhotoUri: 'file://new.jpg',
    status: 'complete',
    confirmedAt: 500,
  });
});

test('movePatch: 사진 없이 저장하면 틀린 곳을 찍은 예전 위치 사진을 비워요', () => {
  assert.equal(movePatch(old, next, null, 500).locationPhotoUri, null);
});
