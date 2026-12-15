import type { StashRecord } from './types';

/*
 * 물건의 한 바퀴: 넣기 → 찾기 → 꺼내 쓰기 → 다시 넣기.
 * 꺼내 쓰는 중에는 위치를 지우지 않고 '원래 자리'로 남겨 둬요. 대개 같은 곳에 다시 넣으니까요.
 */

/** 기록의 위치 부분 (이름 + 핀 + 칸) */
export type Place = { location: string; spotId: string | null; cellId: string | null };

export function placeOf(r: Pick<StashRecord, 'location' | 'spotId' | 'cellId'>): Place {
  return { location: r.location, spotId: r.spotId ?? null, cellId: r.cellId ?? null };
}

export function samePlace(a: Place, b: Place): boolean {
  return a.location === b.location && a.spotId === b.spotId && a.cellId === b.cellId;
}

export function isTakenOut(r: Pick<StashRecord, 'takenOutAt'>): boolean {
  return !!r.takenOutAt;
}

/** 찾아서 꺼내 가요: 꺼내 쓰는 중으로 두고, 찾았으니 확인 날짜도 오늘로 */
export function takeOutPatch(now: number): Partial<StashRecord> {
  return { takenOutAt: now, confirmedAt: now };
}

/** '12월 15일 꺼냄' */
export function takenOutLabel(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 꺼냄`;
}

/**
 * 다시 넣었어요. 같은 기록을 고쳐요 (물건 사진·태그·메모는 그대로).
 * - 새로 찍었으면 위치 사진을 바꿔요
 * - 안 찍었는데 원래 자리 그대로면 예전 위치 사진도 그대로 맞아요
 * - 안 찍었는데 다른 곳에 넣었으면 예전 위치 사진은 틀린 곳이라 비워요
 * - 넣은 날도 다시 넣은 날로 바꿔요 (최근 기록 맨 앞으로 와요)
 */
export function putBackPatch(
  original: Place,
  current: Place,
  photoUri: string | null,
  oldPhotoUri: string | null,
  now: number,
): Partial<StashRecord> {
  const keepOld = !photoUri && samePlace(original, current);
  return {
    takenOutAt: null,
    locationPhotoUri: photoUri ?? (keepOld ? oldPhotoUri : null),
    status: 'complete',
    createdAt: now,
    confirmedAt: now,
  };
}
