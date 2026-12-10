import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { isLanguage, pickLanguage, type Language, type LanguagePreference } from './languages';
import { messagesFor, type Messages } from './messages';

/**
 * 앱 언어 상태. Provider 없이 어디서나 써요.
 * - 화면: useLanguage(), useMessages()
 * - 화면 밖(lib, AI 요청 등): getLanguage(), getMessages()
 *
 * iOS는 휴대폰 언어를 바꾸면 앱이 다시 시작돼요. Android는 그대로라서 앱이 앞으로 올 때 다시 읽어요.
 */

export * from './languages';
export type { Messages } from './messages';

const PREF_KEY = 'stash/language/v1';

function deviceLanguageCodes() {
  try {
    return getLocales().map((l) => l.languageCode);
  } catch {
    return [];
  }
}

let preference: LanguagePreference = 'system';
let current: Language = pickLanguage(deviceLanguageCodes(), preference);
const listeners = new Set<() => void>();

function refresh() {
  const next = pickLanguage(deviceLanguageCodes(), preference);
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

AsyncStorage.getItem(PREF_KEY)
  .then((saved) => {
    if (saved === 'system' || isLanguage(saved)) {
      preference = saved;
      refresh();
    }
  })
  .catch(() => {});

AppState.addEventListener('change', (state) => {
  if (state === 'active') refresh();
});

export function getLanguage(): Language {
  return current;
}

export function getMessages(): Messages {
  return messagesFor(current);
}

export function getLanguagePreference(): LanguagePreference {
  return preference;
}

/** 설정 화면의 언어 고르기. 켜지지 않은 언어를 고르면 휴대폰 언어를 따라요 */
export async function setLanguagePreference(next: LanguagePreference) {
  preference = next;
  refresh();
  await AsyncStorage.setItem(PREF_KEY, next);
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, getLanguage);
}

export function useMessages(): Messages {
  return messagesFor(useLanguage());
}

/** 날짜를 언어에 맞게 (예: 2026년 12월 10일 / Dec 10, 2026) */
export function formatDate(ts: number, language: Language = current) {
  try {
    return new Date(ts).toLocaleDateString(language === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric',
      month: language === 'ko' ? 'long' : 'short',
      day: 'numeric',
    });
  } catch {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
