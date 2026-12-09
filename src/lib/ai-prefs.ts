import AsyncStorage from '@react-native-async-storage/async-storage';

import { askYesNo } from './confirm';

/**
 * AI 자동 태그 설정.
 * - enabled: 끄면 AI를 부르지 않아요 (네트워크 호출도, 월 차감도 없어요)
 * - consented: 사진이 AI 분석을 위해 서버로 전송된다는 걸 알고 동의했어요
 */
export type AiPrefs = { enabled: boolean; consented: boolean };

const KEY = 'stash/ai-consent/v1';
const DEFAULT_PREFS: AiPrefs = { enabled: true, consented: false };

export async function loadAiPrefs(): Promise<AiPrefs> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AiPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      consented: typeof parsed.consented === 'boolean' ? parsed.consented : DEFAULT_PREFS.consented,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveAiPrefs(prefs: AiPrefs): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(prefs));
}

let pending: Promise<boolean> | null = null;

/**
 * AI를 불러도 되는지. 끔이면 false, 이미 동의했으면 true,
 * 아니면 동의창을 한 번 띄워요(동의하면 true, 거부하면 끔으로 저장하고 false).
 * 기록을 연달아 만들어도 창은 하나만 떠요.
 */
export function ensureAiConsent(): Promise<boolean> {
  if (!pending) {
    pending = (async () => {
      const prefs = await loadAiPrefs();
      if (!prefs.enabled) return false;
      if (prefs.consented) return true;
      const agreed = await askYesNo(
        'AI가 사진을 보고 메모를 적어요',
        '사진이 AI 분석을 위해 서버로 전송돼요. 서버에는 저장하지 않아요. 설정에서 언제든 끌 수 있어요.',
        '동의하고 쓰기',
        '쓰지 않기',
      );
      await saveAiPrefs(agreed ? { enabled: true, consented: true } : { ...prefs, enabled: false });
      return agreed;
    })().finally(() => {
      pending = null;
    });
  }
  return pending;
}
