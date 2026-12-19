import { useSyncExternalStore } from 'react';

/** 옮긴 뒤 돌아온 화면이 새 자리를 보여 주는 시간. 그 뒤에 들어온 화면은 평소처럼 보여요 */
const FRESH_MS = 8000;

/** 방금 다른 자리로 옮긴 기록. at으로 같은 옮기기를 한 번만 보여 줘요 */
export type Moved = { recordId: string; at: number };

let current: Moved | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** 위치 고르기에서 저장된 기록을 다른 자리로 옮겼을 때 불러요 */
export function markMoved(recordId: string) {
  current = { recordId, at: Date.now() };
  clearTimeout(timer);
  timer = setTimeout(() => {
    current = null;
    emit();
  }, FRESH_MS);
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** 방금 옮긴 기록 (없으면 null). 홈 "우리집 한눈에"·방 크게 보기가 새 핀을 꽂고 카드를 열 때 써요 */
export function useJustMoved(): Moved | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
