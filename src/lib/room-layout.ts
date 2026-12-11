/**
 * 그림 방의 배치 캔버스 계산. 화면 없이 숫자만 다뤄요.
 *
 * 좌표는 가상 캔버스(가로 1000 × 세로 750)를 기준으로 하고, 화면에서는 실제 너비에 맞춰 비례해서 그려요.
 * 그래서 폰 크기가 달라도 수납장이 놓인 자리가 같아요.
 * 저장은 수납장 "중심"의 0~1 비율(Spot.layoutX, layoutY)로 해요.
 */

export const CANVAS_W = 1000;
export const CANVAS_H = 750;

/** 수납장 그림의 긴 쪽 길이 */
const LONG_SIDE = 300;
/** 그림 없이 이름만 있는 수납장의 한 변 */
const PLAIN_SIDE = 200;
/** 수납장끼리 옆으로 이 정도(가상 단위)는 떨어져 놓아요 */
const GAP = 24;
/** 바닥 띠. 수납장 이름표가 수납장 바로 아래에 놓이는 자리라서, 위아래로 놓을 땐 이만큼 비워요 */
export const FLOOR_MARGIN = 48;
/** 수납장이 놓일 수 있는 벽의 높이 (바닥 띠 위까지) */
export const WALL_H = CANVAS_H - FLOOR_MARGIN;

/** 왼쪽 위 기준 상자 */
export type Box = { x: number; y: number; w: number; h: number };

/** 가이드 선. v는 세로선(x = at), h는 가로선(y = at). from~to는 선이 그어지는 범위 */
export type Guide = { axis: 'v' | 'h'; at: number; from: number; to: number };

/** 가로÷세로(aspect)로 수납장 상자 크기를 정해요. 그림이 없으면 정사각형이에요 */
export function boxSize(aspect: number | null | undefined): { w: number; h: number } {
  if (!aspect || aspect <= 0) return { w: PLAIN_SIDE, h: PLAIN_SIDE };
  return aspect >= 1 ? { w: LONG_SIDE, h: LONG_SIDE / aspect } : { w: LONG_SIDE * aspect, h: LONG_SIDE };
}

/** 캔버스 밖으로 나가지 않게 */
export function clampBox(b: Box): Box {
  return {
    ...b,
    x: Math.min(CANVAS_W - b.w, Math.max(0, b.x)),
    y: Math.min(WALL_H - b.h, Math.max(0, b.y)),
  };
}

/** 저장된 중심 비율 → 상자 */
export function boxFromCenter(cx: number, cy: number, size: { w: number; h: number }): Box {
  return clampBox({ x: cx * CANVAS_W - size.w / 2, y: cy * CANVAS_H - size.h / 2, ...size });
}

/** 상자 → 저장할 중심 비율 */
export function centerOf(b: Box): { x: number; y: number } {
  return { x: (b.x + b.w / 2) / CANVAS_W, y: (b.y + b.h / 2) / CANVAS_H };
}

function overlaps(a: Box, b: Box, gapX = 0, gapY = 0) {
  return a.x < b.x + b.w + gapX && a.x + a.w + gapX > b.x && a.y < b.y + b.h + gapY && a.y + a.h + gapY > b.y;
}

/** 이미 놓인 것들과 겹치지 않는 첫 빈자리 (왼쪽 위부터 한 줄씩 훑어요). 빈자리가 없으면 비스듬히 겹쳐 놓아요 */
export function findFreeSpot(size: { w: number; h: number }, placed: Box[]): { x: number; y: number } {
  const step = 20;
  for (let y = GAP; y + size.h <= WALL_H - GAP; y += step) {
    for (let x = GAP; x + size.w <= CANVAS_W - GAP; x += step) {
      const candidate = { x, y, ...size };
      if (!placed.some((p) => overlaps(candidate, p, GAP, FLOOR_MARGIN))) return { x, y };
    }
  }
  const n = placed.length;
  const fallback = clampBox({ x: GAP + n * 30, y: GAP + n * 30, ...size });
  return { x: fallback.x, y: fallback.y };
}

export type LayoutInput = {
  id: string;
  w: number;
  h: number;
  /** 저장된 중심 비율. 없으면 빈자리에 자동으로 놓아요 */
  cx: number | null | undefined;
  cy: number | null | undefined;
};

/**
 * 모든 수납장의 상자를 정해요. 저장된 자리는 그대로 두고, 자리가 없는 것만 빈자리에 순서대로 놓아요.
 * 같은 입력이면 항상 같은 결과라서, 홈과 수정 화면이 같은 배치를 보여줘요.
 */
export function resolveLayout(items: LayoutInput[]): Record<string, Box> {
  const out: Record<string, Box> = {};
  for (const it of items) {
    if (it.cx != null && it.cy != null) out[it.id] = boxFromCenter(it.cx, it.cy, { w: it.w, h: it.h });
  }
  for (const it of items) {
    if (out[it.id]) continue;
    const pos = findFreeSpot({ w: it.w, h: it.h }, Object.values(out));
    out[it.id] = { ...pos, w: it.w, h: it.h };
  }
  return out;
}

const SAME = 0.5;

/** 한 축에서 움직이는 상자의 선(시작·가운데·끝)과 목표 선들 중 가장 가까운 맞춤 거리 */
function bestDelta(lines: number[], targets: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const l of lines) {
    for (const t of targets) {
      const d = t - l;
      if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
  }
  return best;
}

function xLines(b: Box) {
  return [b.x, b.x + b.w / 2, b.x + b.w];
}
function yLines(b: Box) {
  return [b.y, b.y + b.h / 2, b.y + b.h];
}

/** 같은 위치의 가이드는 하나로 합치고 범위를 넓혀요 */
function pushGuide(list: Guide[], g: Guide) {
  const same = list.find((x) => x.axis === g.axis && Math.abs(x.at - g.at) < SAME);
  if (same) {
    same.from = Math.min(same.from, g.from);
    same.to = Math.max(same.to, g.to);
  } else list.push({ ...g });
}

/** 상자의 선이 목표 상자들의 선과 겹치는 곳마다 가이드를 만들어요 */
function collectGuides(box: Box, targets: Box[], wall: Box): Guide[] {
  const guides: Guide[] = [];
  for (const t of targets) {
    const isWall = t === wall;
    for (const m of xLines(box)) {
      for (const l of xLines(t)) {
        if (Math.abs(l - m) >= SAME) continue;
        pushGuide(guides, {
          axis: 'v',
          at: l,
          from: isWall ? 0 : Math.min(box.y, t.y),
          to: isWall ? WALL_H : Math.max(box.y + box.h, t.y + t.h),
        });
      }
    }
    for (const m of yLines(box)) {
      for (const l of yLines(t)) {
        if (Math.abs(l - m) >= SAME) continue;
        pushGuide(guides, {
          axis: 'h',
          at: l,
          from: isWall ? 0 : Math.min(box.x, t.x),
          to: isWall ? CANVAS_W : Math.max(box.x + box.w, t.x + t.w),
        });
      }
    }
  }
  return guides;
}

/**
 * 끌고 있는 상자를 다른 수납장·벽의 선(왼쪽/가운데/오른쪽, 위/가운데/아래)에 붙여요.
 * threshold 안에 있으면 그 선에 딱 맞추고, 맞춘 선마다 가이드를 돌려줘요.
 */
export function snapBox(moving: Box, others: Box[], threshold = 16): { box: Box; guides: Guide[] } {
  const wall: Box = { x: 0, y: 0, w: CANVAS_W, h: WALL_H };
  const targets = [...others, wall];

  const dx = bestDelta(xLines(moving), targets.flatMap(xLines), threshold);
  const dy = bestDelta(yLines(moving), targets.flatMap(yLines), threshold);
  const box = clampBox({ ...moving, x: moving.x + (dx ?? 0), y: moving.y + (dy ?? 0) });

  return { box, guides: collectGuides(box, targets, wall) };
}

/** 화면의 몇 픽셀을 가상 캔버스 거리로 바꿔요 (맞춤 거리를 화면 기준으로 일정하게 하려고) */
export function pxToUnits(px: number, canvasWidthPx: number) {
  return canvasWidthPx > 0 ? (px * CANVAS_W) / canvasWidthPx : px;
}

/** 이 크기보다 작게는 못 줄여요 (손가락으로 잡을 수 있게) */
export const MIN_SIDE = 80;

/** 저장된 크기(캔버스 대비 비율)가 있으면 그걸, 없으면 그림 비율로 정한 기본 크기를 써요 */
export function spotSize(
  aspect: number | null | undefined,
  layoutW: number | null | undefined,
  layoutH: number | null | undefined,
): { w: number; h: number } {
  if (layoutW && layoutH) {
    return { w: Math.max(MIN_SIDE, layoutW * CANVAS_W), h: Math.max(MIN_SIDE, layoutH * CANVAS_H) };
  }
  return boxSize(aspect);
}

/** 왼쪽 위를 고정하고 오른쪽 아래 모서리를 dw, dh만큼 늘리고 줄여요. 캔버스 안, 최소 크기 이상으로 */
export function resizeBox(start: Box, dw: number, dh: number): Box {
  const w = Math.min(CANVAS_W - start.x, Math.max(MIN_SIDE, start.w + dw));
  const h = Math.min(WALL_H - start.y, Math.max(MIN_SIDE, start.h + dh));
  return { ...start, w, h };
}

/** 가운데를 고정하고 가로세로를 같은 비율로 키우고 줄여요 */
export function scaleBox(b: Box, factor: number): Box {
  const w = Math.min(CANVAS_W, Math.max(MIN_SIDE, b.w * factor));
  const h = Math.min(WALL_H, Math.max(MIN_SIDE, b.h * factor));
  return clampBox({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h });
}

/** 크기를 바꾸는 동안 오른쪽 끝·아래 끝을 다른 수납장·벽의 선에 맞춰요 */
export function snapResize(box: Box, others: Box[], threshold = 16): { box: Box; guides: Guide[] } {
  const wall: Box = { x: 0, y: 0, w: CANVAS_W, h: WALL_H };
  const targets = [...others, wall];
  const dx = bestDelta([box.x + box.w], targets.flatMap(xLines), threshold);
  const dy = bestDelta([box.y + box.h], targets.flatMap(yLines), threshold);
  const next = resizeBox(box, dx ?? 0, dy ?? 0);
  return { box: next, guides: collectGuides(next, targets, wall) };
}
