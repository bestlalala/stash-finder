import type { StashRecord } from './types';

/** 기록의 위치 부분 (이름 + 핀 + 칸) */
export type Place = { location: string; spotId: string | null; cellId: string | null };

export function placeOf(r: Pick<StashRecord, 'location' | 'spotId' | 'cellId'>): Place {
  return { location: r.location, spotId: r.spotId ?? null, cellId: r.cellId ?? null };
}

export function samePlace(a: Place, b: Place): boolean {
  return a.location === b.location && a.spotId === b.spotId && a.cellId === b.cellId;
}

/**
 * 검색에서 '다른 곳에서 찾았어요'로 기록을 옮길 때 적을 내용.
 * 새 기록을 만들지 않고 기존 기록의 위치만 고쳐요.
 * - 예전 위치 사진은 틀린 곳이라 새 사진으로 바꿔요 (없으면 비워요)
 * - 새 위치를 안 골랐으면 예전 위치 이름도 틀린 거라 위치 미정으로 둬요
 * - 방금 찾았으니 오늘 확인한 걸로 쳐요
 */
export function movePatch(
  original: Place,
  current: Place,
  photoUri: string | null,
  now: number,
): Partial<StashRecord> {
  const moved = !samePlace(original, current);
  return {
    ...(moved ? {} : { location: '', spotId: null, cellId: null }),
    locationPhotoUri: photoUri,
    status: 'complete',
    confirmedAt: now,
  };
}
