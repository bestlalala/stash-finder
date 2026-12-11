import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  boxFromCenter,
  boxSize,
  FLOOR_MARGIN,
  WALL_H,
  CANVAS_W,
  centerOf,
  clampBox,
  findFreeSpot,
  MIN_SIDE,
  resizeBox,
  scaleBox,
  snapResize,
  spotSize,
  resolveLayout,
  snapBox,
  type Box,
} from './room-layout.ts';

const box = (x: number, y: number, w = 100, h = 100): Box => ({ x, y, w, h });

test('boxSize: 긴 쪽은 같고 비율만 달라요', () => {
  assert.deepEqual(boxSize(1), { w: 300, h: 300 });
  assert.deepEqual(boxSize(3), { w: 300, h: 100 });
  const tall = boxSize(0.5);
  assert.equal(tall.h, 300);
  assert.equal(tall.w, 150);
  assert.deepEqual(boxSize(null), { w: 200, h: 200 });
});

test('clampBox: 캔버스 밖으로 못 나가요', () => {
  assert.deepEqual(clampBox(box(-50, -10)), box(0, 0));
  const c = clampBox(box(CANVAS_W, 9999));
  assert.equal(c.x, CANVAS_W - 100);
  // 아래쪽엔 이름표가 놓이는 바닥 띠를 남겨요
  assert.equal(c.y, WALL_H - 100);
  assert.ok(FLOOR_MARGIN > 0);
});

test('centerOf와 boxFromCenter는 서로 되돌려요', () => {
  const b = boxFromCenter(0.4, 0.5, { w: 200, h: 100 });
  const c = centerOf(b);
  assert.ok(Math.abs(c.x - 0.4) < 1e-9);
  assert.ok(Math.abs(c.y - 0.5) < 1e-9);
});

test('findFreeSpot: 겹치지 않는 자리를 찾아요', () => {
  const size = { w: 300, h: 300 };
  const first = findFreeSpot(size, []);
  const second = findFreeSpot(size, [{ ...first, ...size }]);
  assert.notDeepEqual(first, second);
  const a = { ...first, ...size };
  const b = { ...second, ...size };
  const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  assert.equal(overlap, false);
});

test('resolveLayout: 저장된 자리는 두고 없는 것만 빈자리에 놓아요', () => {
  const out = resolveLayout([
    { id: 'a', w: 300, h: 300, cx: null, cy: null },
    { id: 'b', w: 300, h: 300, cx: 0.5, cy: 0.5 },
  ]);
  assert.deepEqual(out.b, boxFromCenter(0.5, 0.5, { w: 300, h: 300 }));
  const a = out.a;
  const b = out.b;
  const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  assert.equal(overlap, false);
  // 같은 입력이면 같은 결과
  assert.deepEqual(
    resolveLayout([{ id: 'a', w: 300, h: 300, cx: null, cy: null }]),
    resolveLayout([{ id: 'a', w: 300, h: 300, cx: null, cy: null }]),
  );
});

test('snapBox: 가까우면 다른 수납장의 왼쪽 선에 맞추고 세로 가이드가 떠요', () => {
  const other = box(400, 100);
  const moving = box(405, 400);
  const { box: snapped, guides } = snapBox(moving, [other], 16);
  assert.equal(snapped.x, 400);
  assert.equal(snapped.y, 400);
  const v = guides.find((g) => g.axis === 'v' && g.at === 400);
  assert.ok(v, '세로 가이드');
  // 가이드는 두 수납장을 모두 지나가요
  assert.equal(v.from, 100);
  assert.equal(v.to, 500);
});

test('snapBox: 가운데끼리 맞추면 가로 가이드가 떠요', () => {
  const other = box(100, 300, 100, 100); // 가운데 y=350
  const moving = box(600, 305, 100, 90); // 가운데 y=350
  const { box: snapped, guides } = snapBox(moving, [other], 16);
  assert.equal(snapped.y + snapped.h / 2, 350);
  assert.ok(guides.some((g) => g.axis === 'h' && g.at === 350));
});

test('snapBox: 멀면 그대로 두고 가이드도 없어요', () => {
  const other = box(100, 100);
  const moving = box(420, 230);
  const { box: snapped, guides } = snapBox(moving, [other], 16);
  assert.deepEqual(snapped, moving);
  assert.deepEqual(guides, []);
});

test('snapBox: 벽 가운데에도 맞춰요', () => {
  const moving = box(CANVAS_W / 2 - 50 + 6, 100); // 가운데에서 6 어긋남
  const { box: snapped, guides } = snapBox(moving, [], 16);
  assert.equal(snapped.x + snapped.w / 2, CANVAS_W / 2);
  const v = guides.find((g) => g.axis === 'v');
  assert.ok(v);
  assert.equal(v.from, 0);
  assert.equal(v.to, WALL_H);
});

test('snapBox: 벽 가장자리에 붙어도 캔버스 밖으로 안 나가요', () => {
  const { box: snapped } = snapBox(box(-8, -8), [], 16);
  assert.equal(snapped.x, 0);
  assert.equal(snapped.y, 0);
});

test('spotSize: 저장된 크기가 있으면 그걸, 없으면 그림 비율 기본 크기', () => {
  assert.deepEqual(spotSize(1, null, null), { w: 300, h: 300 });
  assert.deepEqual(spotSize(1, 0.2, 0.4), { w: 200, h: 300 });
  // 한쪽만 있으면 저장 크기로 안 봐요
  assert.deepEqual(spotSize(1, 0.2, null), { w: 300, h: 300 });
});

test('resizeBox: 왼쪽 위는 두고 늘어나요. 최소 크기와 캔버스 안을 지켜요', () => {
  const r = resizeBox(box(100, 100, 200, 200), 50, -30);
  assert.deepEqual(r, box(100, 100, 250, 170));
  const tiny = resizeBox(box(100, 100, 200, 200), -500, -500);
  assert.equal(tiny.w, MIN_SIDE);
  assert.equal(tiny.h, MIN_SIDE);
  const huge = resizeBox(box(900, 100, 50, 50), 500, 0);
  assert.equal(huge.x + huge.w, CANVAS_W);
});

test('scaleBox: 가운데는 두고 같은 비율로 커져요', () => {
  const b = box(400, 300, 200, 100);
  const bigger = scaleBox(b, 1.5);
  assert.equal(bigger.w, 300);
  assert.equal(bigger.h, 150);
  assert.equal(bigger.x + bigger.w / 2, 500);
  assert.equal(bigger.y + bigger.h / 2, 350);
  assert.equal(scaleBox(box(0, 0, 100, 100), 0.1).w, MIN_SIDE);
});

test('snapResize: 오른쪽 끝이 다른 수납장 왼쪽 선 가까이면 붙고 가이드가 떠요', () => {
  const other = box(600, 100, 100, 100);
  const resizing = box(300, 300, 296, 100); // 오른쪽 끝 596, 600과 4 차이
  const { box: snapped, guides } = snapResize(resizing, [other], 16);
  assert.equal(snapped.x + snapped.w, 600);
  assert.ok(guides.some((g) => g.axis === 'v' && g.at === 600));
  assert.equal(snapped.x, 300);
  assert.equal(snapped.h, 100);
});
