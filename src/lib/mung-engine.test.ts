import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMung } from './mung-engine.ts';

const cfg = { R: 34, ground: 108, x: 52 };
const numbers = (fr: Record<string, Record<string, string | number>>) =>
  Object.values(fr).flatMap((a) => Object.values(a).flatMap((v) => (typeof v === 'number' ? [v] : (v.match(/-?\d+(\.\d+)?/g) ?? []).map(Number))));

test('굴러와서 뿅: 서 있을 자리에 멈추고, 그리는 값에 NaN이 없어요', () => {
  const m = createMung(cfg);
  m.hello(-60);
  for (let t = 0; t < 5; t += 0.25) {
    m.run(0.25);
    assert.ok(numbers(m.frame()).every(Number.isFinite), `${t}초에 숫자가 아닌 값`);
  }
  const shadow = m.frame().shadow;
  assert.ok(Math.abs(Number(shadow.cx) - cfg.x) < 1, `멈춘 자리 ${shadow.cx}`);
  assert.equal(shadow.opacity, 1, '바닥에 내려와 있어요');
});

test('뿅 하고 뛰어오른 높이는 몸 크기에 비례해요', () => {
  const peak = (R: number) => {
    const m = createMung({ R, ground: 400, x: 200 });
    m.hello(0);
    let top = 0;
    for (let i = 0; i < 400; i++) {
      m.run(1 / 120);
      top = Math.max(top, 1 - Number(m.frame().shadow.opacity));
    }
    return top;
  };
  assert.ok(Math.abs(peak(34) - peak(92)) < 0.05);
});

test('같은 순서로 돌리면 늘 같은 모양이에요', () => {
  const a = createMung(cfg);
  const b = createMung(cfg);
  a.hello(-60);
  b.hello(-60);
  a.run(2.4);
  b.run(2.4);
  assert.deepEqual(a.frame(), b.frame());
});

test('눌러서 콩: 공중에 뜨고 다시 내려와요', () => {
  const m = createMung(cfg);
  m.run(1);
  m.poke();
  m.run(0.3);
  assert.ok(Number(m.frame().shadow.opacity) < 0.95);
  m.run(2);
  assert.equal(m.frame().shadow.opacity, 1);
});
