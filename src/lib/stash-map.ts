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
