import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';


/**
 * 글자 크기 설정. 기본은 '보통'(한 화면에 많이 보이게), 필요한 사람은 '크게'.
 * 시스템 글자 크기 설정과는 따로 곱해져요.
 */
export type TextSize = 'normal' | 'large';

export const TEXT_SCALE: Record<TextSize, number> = { normal: 1, large: 1.2 };

const KEY = 'stash/text-size/v1';
let current: TextSize = 'normal';
const listeners = new Set<() => void>();

function set(next: TextSize) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 앱을 켤 때 한 번 불러요 */
export async function loadTextSize(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === 'normal' || raw === 'large') set(raw);
  } catch {
    // 못 읽으면 보통 크기로 둬요
  }
}

export function saveTextSize(next: TextSize) {
  set(next);
  AsyncStorage.setItem(KEY, next).catch(() => {});
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

export function useTextScale(): number {
  return TEXT_SCALE[useTextSize()];
}
