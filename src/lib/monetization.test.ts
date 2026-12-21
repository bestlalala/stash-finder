import assert from 'node:assert/strict';
import { test } from 'node:test';

import { monetizationEnabled, planLimits } from './monetization.ts';

const free = { aiTagsPerMonth: 30, rooms: 3 };

test('monetizationEnabled: on일 때만 켜요', () => {
  assert.equal(monetizationEnabled('on'), true);
  assert.equal(monetizationEnabled(' ON '), true);
});

test('monetizationEnabled: 비었거나 다른 값이면 꺼요 (무료 출시가 기본)', () => {
  assert.equal(monetizationEnabled(undefined), false);
  assert.equal(monetizationEnabled(''), false);
  assert.equal(monetizationEnabled('off'), false);
  assert.equal(monetizationEnabled('true'), false);
  assert.equal(monetizationEnabled('1'), false);
});

test('planLimits: 무료 출시 중엔 방 제한이 없고 AI 월 한도는 남아요', () => {
  assert.deepEqual(planLimits({ monetization: false, plus: false, free }), { aiLimit: 30, roomLimit: Infinity });
});

test('planLimits: 수익화를 켜면 무료 사용자는 방 3개, AI 30회예요', () => {
  assert.deepEqual(planLimits({ monetization: true, plus: false, free }), { aiLimit: 30, roomLimit: 3 });
});

test('planLimits: 플러스는 둘 다 제한이 없어요', () => {
  assert.deepEqual(planLimits({ monetization: true, plus: true, free }), { aiLimit: Infinity, roomLimit: Infinity });
  assert.deepEqual(planLimits({ monetization: false, plus: true, free }), { aiLimit: Infinity, roomLimit: Infinity });
});
