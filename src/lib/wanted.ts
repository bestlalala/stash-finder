import type { WantedItem } from './types';

/** "아직요"를 누르면 카드를 접어 두는 기간 */
export const SNOOZE_MS = 3 * 86_400_000;

/** 홈에 보여줄 찾는 중인 것들 (접어 둔 건 빼고, 최근에 남긴 것이 앞) */
export function visibleWanted(wanted: WantedItem[], now = Date.now()): WantedItem[] {
  return wanted.filter((w) => !(w.snoozedUntil && w.snoozedUntil > now));
}
