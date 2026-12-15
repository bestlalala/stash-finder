import type { FurniturePreset } from './furniture';
import type { StashRecord } from './types';

/** 수납장 하나에 넣어 둔 것들 (최근에 넣은 것이 앞) */
export type SpotContents = {
  total: number;
  /** 전부 (최근에 넣은 것이 앞) */
  all: StashRecord[];
  /** 칸 id → 그 칸의 기록 */
  byCell: Record<string, StashRecord[]>;
  /** 칸을 안 정한 기록 */
  noCell: StashRecord[];
};

/** 칸 그림 위에 얹을 사진. 물건 사진이 없으면 위치 사진 */
export function photoOf(r: StashRecord): string | null {
  return r.itemPhotoUri ?? r.locationPhotoUri;
}

export function spotContents(records: StashRecord[], spotId: string): SpotContents {
  // 꺼내 쓰는 중인 건 지금 거기 없으니 빼요
  const mine = records.filter((r) => r.spotId === spotId && !r.takenOutAt).sort((a, b) => b.createdAt - a.createdAt);
  const byCell: Record<string, StashRecord[]> = {};
  const noCell: StashRecord[] = [];
  for (const r of mine) {
    if (r.cellId) (byCell[r.cellId] ??= []).push(r);
    else noCell.push(r);
  }
  return { total: mine.length, all: mine, byCell, noCell };
}

/** 칸마다 대표 사진(가장 최근 것)과 개수. 사진이 하나도 없는 칸은 사진 없이 개수만 남아요 */
export function cellSummary(contents: SpotContents | undefined) {
  const photos: Record<string, string> = {};
  const counts: Record<string, number> = {};
  if (!contents) return { photos, counts };
  for (const [cellId, list] of Object.entries(contents.byCell)) {
    counts[cellId] = list.length;
    const withPhoto = list.find((r) => photoOf(r));
    const uri = withPhoto ? photoOf(withPhoto) : null;
    if (uri) photos[cellId] = uri;
  }
  return { photos, counts };
}

/** 방 그림 위 물건 핀 하나. 같은 칸에 넣은 것들은 핀 하나로 묶어요 */
export type ItemPin = {
  key: string;
  cellId: string | null;
  /** 수납장 상자 왼쪽 위 기준 픽셀 */
  x: number;
  y: number;
  /** 최근에 넣은 것이 앞 */
  records: StashRecord[];
};

/**
 * 수납장 그림 안 칸마다의 핀 자리. 칸 가운데에 꽂아요.
 * FurnitureView와 같은 규칙(테두리 + 안쪽 여백 pad, 줄·칸 사이 pad, flex 비율)으로 계산해서 그림의 칸과 맞아요.
 * 칸을 안 정한 기록은 수납장 위쪽 가운데(칸 그림이 없으면 한가운데)에 핀 하나로 모아요.
 */
export function itemPins(
  preset: FurniturePreset | undefined,
  contents: SpotContents | undefined,
  size: { w: number; h: number; pad: number; border: number },
): ItemPin[] {
  if (!contents || contents.total === 0) return [];
  const { w, h, pad, border } = size;
  const pins: ItemPin[] = [];
  if (preset) {
    const inset = border + pad;
    const rowFlex = preset.rows.reduce((sum, r) => sum + r.flex, 0);
    const rowsH = Math.max(0, h - inset * 2 - pad * (preset.rows.length - 1));
    let y = inset;
    for (const row of preset.rows) {
      const rowH = (rowsH * row.flex) / rowFlex;
      const cellFlex = row.cells.reduce((sum, c) => sum + (c.flex ?? 1), 0);
      const cellsW = Math.max(0, w - inset * 2 - pad * (row.cells.length - 1));
      let x = inset;
      for (const cell of row.cells) {
        const cellW = (cellsW * (cell.flex ?? 1)) / cellFlex;
        const list = contents.byCell[cell.id];
        if (list?.length) pins.push({ key: cell.id, cellId: cell.id, x: x + cellW / 2, y: y + rowH / 2, records: list });
        x += cellW + pad;
      }
      y += rowH + pad;
    }
  }
  // 칸이 없어진 기록(모양을 바꿨을 때)도 칸 없는 핀에 같이 모아요
  const known = new Set(pins.map((p) => p.cellId));
  const loose = [...contents.noCell, ...Object.entries(contents.byCell).filter(([id]) => !known.has(id)).flatMap(([, list]) => list)];
  if (loose.length) {
    loose.sort((a, b) => b.createdAt - a.createdAt);
    pins.push({ key: 'loose', cellId: null, x: w / 2, y: preset ? border + pad : h / 2, records: loose });
  }
  return pins;
}
