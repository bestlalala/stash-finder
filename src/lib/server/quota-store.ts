import { createClient } from '@supabase/supabase-js';

import type { QuotaDeps } from './tag-handler';

/**
 * 한도 저장소: Supabase(서비스 롤)에 붙는 QuotaDeps. 서버(/api/tag)에서만 써요.
 * SUPABASE_SERVICE_ROLE_KEY는 앱에 절대 넣지 않아요 (EXPO_PUBLIC_ 접두어 금지).
 * 테이블과 RPC는 supabase/migrations/20261209000000_ai_usage.sql.
 *
 * @param devUnlimitedUserIds 개발용: 쉼표로 구분한 사용자 id는 한도 없이 써요 (운영에는 설정하지 않아요)
 */
export function createQuotaDeps(url: string, serviceRoleKey: string, devUnlimitedUserIds?: string): QuotaDeps {
  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const unlimited = new Set((devUnlimitedUserIds ?? '').split(',').map((s) => s.trim()).filter(Boolean));

  async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data as T;
  }

  return {
    async getUserId(token) {
      const { data, error } = await admin.auth.getUser(token);
      return error ? null : (data.user?.id ?? null);
    },
    async isPlus(userId) {
      if (unlimited.has(userId)) return true;
      return rpc<boolean>('is_plus', { p_user: userId });
    },
    consumeUser: (userId, month, limit) => rpc<number | null>('consume_ai_tag', { p_user: userId, p_month: month, p_limit: limit }),
    async refundUser(userId, month) {
      await rpc('refund_ai_tag', { p_user: userId, p_month: month });
    },
    consumeDaily: (day, cap) => rpc<number | null>('consume_ai_daily', { p_day: day, p_cap: cap }),
    async refundDaily(day) {
      await rpc('refund_ai_daily', { p_day: day });
    },
  };
}
