import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  checkEntitlement,
  onEntitlementChange,
  purchase as storePurchase,
  restore as storeRestore,
  type Entitlement,
  type PurchaseResult,
} from './billing';
import { planLimits } from './monetization';
import { FREE_LIMITS, MONETIZATION_ENABLED, monthKey, type ProductId } from './plan';

const KEY = 'stash/entitlements/v1';

type Stored = Entitlement & {
  /** 이번 달 AI 태그 사용량. 달이 바뀌면 0부터 다시 세요 */
  aiUsage: { month: string; count: number };
};

const EMPTY: Stored = { adFree: false, plusUntil: null, aiUsage: { month: monthKey(), count: 0 } };

type EntitlementsApi = {
  ready: boolean;
  isPlus: boolean;
  /** 광고를 안 보여줘도 되는지 (광고 제거 또는 플러스) */
  adFree: boolean;
  plusUntil: number | null;
  aiUsedThisMonth: number;
  /** 플러스면 Infinity */
  aiLimit: number;
  /** 플러스거나 무료 출시 중(수익화 꺼짐)이면 Infinity */
  roomLimit: number;
  /**
   * AI 태그를 한 번 쓰려고 할 때 불러요. 쓸 수 있으면 1회 차감하고 true.
   * 앱 안 카운터는 UX용이고, 실제 AI 서버도 같은 한도를 검사해야 해요.
   */
  consumeAiTag: () => boolean;
  /** AI 서버가 실패하면 차감한 1회를 돌려줘요 */
  refundAiTag: () => void;
  /** 서버가 센 이번 달 사용량으로 앱 카운터를 맞춰요 (서버가 진짜 기준이에요) */
  syncAiUsage: (used: number) => void;
  purchase: (id: ProductId) => Promise<PurchaseResult>;
  restore: () => Promise<boolean>;
  /** 개발용: 무료 상태로 되돌리기 */
  resetForDev: () => void;
};

const EntitlementsContext = createContext<EntitlementsApi | null>(null);

function normalize(s: Stored): Stored {
  const month = monthKey();
  return s.aiUsage?.month === month ? s : { ...s, aiUsage: { month, count: 0 } };
}

export function EntitlementsProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<Stored>(EMPTY);
  const ref = useRef(state);

  const commit = useCallback((next: Stored) => {
    ref.current = next;
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next));
  }, []);

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    // 스토어가 알려준 권한으로 바꿔요. 같으면 저장하지 않아요
    const apply = (e: Entitlement) => {
      const cur = ref.current;
      if (cur.adFree !== e.adFree || cur.plusUntil !== e.plusUntil) commit({ ...cur, ...e });
    };
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = normalize({ ...EMPTY, ...(JSON.parse(raw) as Partial<Stored>) } as Stored);
        ref.current = parsed;
        setState(parsed);
      })
      .catch(() => {})
      .finally(() => {
        setReady(true);
        if (!alive) return;
        // 실제 결제일 때만: 저장된 값을 먼저 보여주고, 스토어가 진짜 기준이라 확인한 값으로 맞춰요
        stop = onEntitlementChange(apply);
        checkEntitlement().then((e) => {
          if (alive && e) apply(e);
        });
      });
    return () => {
      alive = false;
      stop();
    };
  }, [commit]);

  const isPlusNow = useCallback((s: Stored) => s.plusUntil !== null && s.plusUntil > Date.now(), []);

  const consumeAiTag = useCallback(() => {
    const cur = normalize(ref.current);
    if (isPlusNow(cur)) return true;
    if (cur.aiUsage.count >= FREE_LIMITS.aiTagsPerMonth) {
      if (cur !== ref.current) commit(cur);
      return false;
    }
    commit({ ...cur, aiUsage: { month: cur.aiUsage.month, count: cur.aiUsage.count + 1 } });
    return true;
  }, [commit, isPlusNow]);

  const refundAiTag = useCallback(() => {
    const cur = normalize(ref.current);
    if (cur.aiUsage.count === 0) return;
    commit({ ...cur, aiUsage: { month: cur.aiUsage.month, count: cur.aiUsage.count - 1 } });
  }, [commit]);

  const syncAiUsage = useCallback(
    (used: number) => {
      const cur = normalize(ref.current);
      if (cur.aiUsage.count === used) return;
      commit({ ...cur, aiUsage: { month: cur.aiUsage.month, count: used } });
    },
    [commit],
  );

  const purchase = useCallback(
    async (id: ProductId) => {
      const result = await storePurchase(id);
      if (result.ok) commit({ ...ref.current, ...result.entitlement });
      return result;
    },
    [commit],
  );

  const restore = useCallback(async () => {
    const found = await storeRestore();
    if (!found) return false;
    commit({ ...ref.current, ...found });
    return true;
  }, [commit]);

  const resetForDev = useCallback(() => commit({ ...EMPTY, aiUsage: { month: monthKey(), count: 0 } }), [commit]);

  const value = useMemo<EntitlementsApi>(() => {
    const plus = isPlusNow(state);
    const usage = normalize(state).aiUsage.count;
    const limits = planLimits({ monetization: MONETIZATION_ENABLED, plus, free: FREE_LIMITS });
    return {
      ready,
      isPlus: plus,
      adFree: plus || state.adFree,
      plusUntil: plus ? state.plusUntil : null,
      aiUsedThisMonth: usage,
      aiLimit: limits.aiLimit,
      roomLimit: limits.roomLimit,
      consumeAiTag,
      refundAiTag,
      syncAiUsage,
      purchase,
      restore,
      resetForDev,
    };
  }, [ready, state, isPlusNow, consumeAiTag, refundAiTag, syncAiUsage, purchase, restore, resetForDev]);

  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
}

export function useEntitlements() {
  const ctx = useContext(EntitlementsContext);
  if (!ctx) throw new Error('useEntitlements must be used inside EntitlementsProvider');
  return ctx;
}
