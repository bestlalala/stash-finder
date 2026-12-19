import assert from 'node:assert/strict';
import { test } from 'node:test';

import { footAnchorOffsetY, groundShadow, moodForLine, nextBlinkDelay, nextComboCount, squashScaleX } from './mung-mood.ts';

test('말 id에 따라 뭉치 기분과 꼬리표가 바뀌어요', () => {
  assert.deepEqual(moodForLine('season:x'), { mood: 'season', badge: '철 맞은 물건', baseExpression: 'idle' });
  assert.deepEqual(moodForLine('old:y'), { mood: 'curious', badge: '오래된 물건', baseExpression: 'curious' });
  assert.deepEqual(moodForLine('hello'), { mood: 'welcome', badge: '반가워요', baseExpression: 'idle' });
  assert.deepEqual(moodForLine('count'), { mood: 'calm', badge: '뭉치의 기억', baseExpression: 'idle' });
});

test('스쿼시하면 가로가 넓어지고, 스트레치하면 좁아져요', () => {
  assert.ok(squashScaleX(0.84) > 1.08);
  assert.equal(squashScaleX(1), 1);
  assert.ok(squashScaleX(1.14) < 0.94);
});

test('발바닥 고정 보정은 납작해질 때 아래로 내려 발을 바닥에 붙여요', () => {
  assert.ok(footAnchorOffsetY(120, 0.85) > 0);
  assert.equal(footAnchorOffsetY(120, 1), 0);
  assert.ok(footAnchorOffsetY(120, 1.15) < 0);
});

test('높이 뛸수록 바닥 그림자는 작고 흐려져요', () => {
  const rest = groundShadow(0, 1);
  const air = groundShadow(-28, 0.9);
  assert.equal(rest.opacity, 1);
  assert.ok(air.scaleX < rest.scaleX);
  assert.ok(air.opacity < rest.opacity);
});

test('깜빡임 간격은 2.4초~4.7초 사이예요', () => {
  const lo = nextBlinkDelay(() => 0);
  const hi = nextBlinkDelay(() => 0.999);
  assert.equal(lo.delayMs, 2400);
  assert.equal(lo.doubleBlink, true);
  assert.ok(hi.delayMs <= 4700);
  assert.equal(hi.doubleBlink, false);
});

test('1.4초 안에 세 번 두드리면 콤보가 터지고 카운트가 초기화돼요', () => {
  const a = nextComboCount(0, 0, 1000);
  assert.deepEqual(a, { count: 1, triggered: false });
  const b = nextComboCount(a.count, 1000, 1400);
  assert.deepEqual(b, { count: 2, triggered: false });
  const c = nextComboCount(b.count, 1400, 1900);
  assert.deepEqual(c, { count: 0, triggered: true });
  // 시간이 지나면 다시 1부터 시작해요
  const late = nextComboCount(2, 1000, 3000);
  assert.deepEqual(late, { count: 1, triggered: false });
});
