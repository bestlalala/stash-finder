import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * 앱의 Supabase 연결. 지금은 익명 로그인 세션을 만들어 /api/tag에 토큰을 보내는 데만 써요.
 * 이메일 등을 연결해도 사용자 id가 그대로라서 나중에 로그인으로 올릴 수 있어요.
 * 두 값은 공개돼도 되는 값이에요 (비밀 키는 서버에만 있어요).
 */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const SUPABASE_CONFIGURED = Boolean(URL && PUBLISHABLE_KEY);

let client: SupabaseClient | null = null;

function getClient() {
  client ??= createClient(URL!, PUBLISHABLE_KEY!, {
    auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

let signingIn: Promise<string | null> | null = null;

/** 액세스 토큰. 세션이 없으면 익명 로그인을 한 번 해요. 설정이 없거나 실패하면 null */
export function getAccessToken(): Promise<string | null> {
  if (!SUPABASE_CONFIGURED) return Promise.resolve(null);
  signingIn ??= (async () => {
    try {
      const supabase = getClient();
      // 만료됐으면 getSession이 알아서 새로 받아요
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.access_token;
      const { data: anon, error } = await supabase.auth.signInAnonymously();
      return error ? null : (anon.session?.access_token ?? null);
    } catch {
      return null;
    }
  })().finally(() => {
    signingIn = null;
  });
  return signingIn;
}
