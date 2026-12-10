/**
 * 지원 언어와 언어 고르기 규칙. RN 없이 순수 함수라서 서버·Node 테스트에서도 써요.
 */

export const LANGUAGES = ['ko', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** 사용자가 설정에서 고른 값. 'system'이면 휴대폰 언어를 따라요 */
export type LanguagePreference = Language | 'system';

export const DEFAULT_LANGUAGE: Language = 'ko';

/**
 * 화면 문구 번역이 끝난 언어만 켜요.
 * 아직 화면 문구가 한국어로 박혀 있어서 ko만 켜 둬요. 문구를 옮긴 뒤 en을 추가해요.
 */
export const ENABLED_LANGUAGES: readonly Language[] = ['ko'];

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * 화면에 쓸 언어를 골라요.
 * 1. 사용자가 직접 고른 언어(켜져 있을 때)
 * 2. 휴대폰 언어 목록 중 켜진 첫 언어
 * 3. 없으면 영어(켜져 있을 때, 해외 사용자), 그것도 아니면 한국어
 */
export function pickLanguage(
  deviceLanguageCodes: readonly (string | null | undefined)[],
  preference: LanguagePreference,
  enabled: readonly Language[] = ENABLED_LANGUAGES,
): Language {
  if (preference !== 'system' && enabled.includes(preference)) return preference;
  for (const code of deviceLanguageCodes) {
    const lower = code?.toLowerCase();
    if (isLanguage(lower) && enabled.includes(lower)) return lower;
  }
  if (enabled.includes('en')) return 'en';
  return enabled[0] ?? DEFAULT_LANGUAGE;
}
