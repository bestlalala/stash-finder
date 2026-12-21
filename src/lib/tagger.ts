import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { getLanguage } from '@/i18n';

import { getAccessToken } from './supabase';
import type { TagErrorCode, TagRequest, TagResult, TagUsage } from './tag-types';

/**
 * 사진 → 태그.
 *
 * 사진을 줄여서 서버(/api/tag)에 보내고 결과만 받아요. API 키는 서버에만 있어요.
 * 상대 주소는 웹에선 페이지 주소, 네이티브 개발 빌드에선 개발 서버, 네이티브 출시 빌드에선
 * app.json `expo-router` 플러그인 `origin`(배포 서버) 기준으로 풀려요. 자세한 건 docs/ai-tagging.md.
 * 서버에 키가 없으면(not_configured) 개발 빌드에서만 예시 결과를 돌려줘요.
 */

export type TagOutcome =
  | { ok: true; result: TagResult; mock?: boolean }
  | { ok: false; reason: TagErrorCode | 'network'; /** quota_exceeded일 때 서버가 센 사용량 */ usage?: TagUsage };

const INSTALL_KEY = 'stash/install-id/v1';
let installIdCache: string | null = null;

async function installId() {
  if (installIdCache) return installIdCache;
  let id = await AsyncStorage.getItem(INSTALL_KEY);
  if (!id) {
    id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    await AsyncStorage.setItem(INSTALL_KEY, id);
  }
  installIdCache = id;
  return id;
}

/** 가로 1024px JPEG로 줄여요. 사진 1장 토큰과 업로드 시간을 크게 줄여요 */
async function toSmallJpegBase64(uri: string) {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 1024, height: null }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error('no base64');
  return saved.base64.replace(/^data:image\/\w+;base64,/, '');
}

export async function analyzePhoto(photoUri: string): Promise<TagOutcome> {
  let image: string;
  try {
    image = await toSmallJpegBase64(photoUri);
  } catch {
    return { ok: false, reason: 'bad_request' };
  }

  let res: Response;
  try {
    const token = await getAccessToken();
    res = await fetch('/api/tag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ image, installId: await installId(), language: getLanguage() } satisfies TagRequest),
    });
  } catch {
    return { ok: false, reason: 'network' };
  }

  if (res.ok) return { ok: true, result: (await res.json()) as TagResult };

  const failure = (await res.json().catch(() => null)) as { error?: TagErrorCode; usage?: TagUsage } | null;
  const reason = failure?.error ?? 'ai_error';
  if (reason === 'not_configured' && __DEV__) return { ok: true, result: sampleResult(), mock: true };
  return { ok: false, reason, usage: failure?.usage };
}

// ── 개발용 예시 (서버에 ANTHROPIC_API_KEY가 없을 때만) ──

const SAMPLES: TagResult[] = [
  {
    kind: 'items',
    tags: ['전기장판', '겨울 이불', '극세사 담요'],
    aliases: ['전기요', '온수매트'],
    labelText: '',
    guesses: [],
    memoPrompt: '',
  },
  {
    kind: 'items',
    tags: ['캠핑 의자', '캠핑 랜턴', '코펠'],
    aliases: ['접이식 의자', '캠핑 조명'],
    labelText: '',
    guesses: [],
    memoPrompt: '',
  },
  {
    kind: 'container',
    tags: ['파란 리빙박스'],
    aliases: ['플라스틱 수납함'],
    labelText: '겨울',
    guesses: ['겨울옷', '목도리', '장갑'],
    memoPrompt: '이 리빙박스 안에 뭘 넣었는지 적어 두면 몇 달 뒤에도 바로 찾아요. 뭐가 들었나요?',
  },
  {
    kind: 'container',
    tags: ['수납 가방', '지퍼 백'],
    aliases: [],
    labelText: '',
    guesses: ['여름 이불'],
    memoPrompt: '가방 안이 안 보여요. 넣은 물건을 몇 개만 적어 주세요.',
  },
];

function sampleResult() {
  return SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
}
