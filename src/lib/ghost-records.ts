import type { StashRecord } from './types';

/**
 * 아무것도 안 담긴 채 남은 기록인지. 예전에는 물건 사진을 건너뛰고 나가면 이런 기록이 남았어요 (#143).
 * 홈 어디에도 안 보여서 직접 지울 수 없어요. 사진·이름·메모·위치 중 하나라도 있으면 절대 아니에요.
 */
export function isGhostRecord(r: StashRecord): boolean {
  return (
    r.status === 'pending_location' &&
    !r.itemPhotoUri &&
    !r.locationPhotoUri &&
    r.tags.length === 0 &&
    !r.memo?.trim() &&
    !r.location?.trim() &&
    !r.spotId
  );
}
