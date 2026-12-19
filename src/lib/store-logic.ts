/**
 * 결제(RevenueCat)·광고(AdMob)에서 네이티브 모듈 없이 판단할 수 있는 순수 로직.
 * react-native를 import하지 않아서 node 테스트로 확인해요 (store-logic.test.ts).
 */

/** 스토어가 알려주는 권한. 앱은 이것만 저장해요 */
export type Entitlement = {
  adFree: boolean;
  /** 플러스 만료 시각. null이면 플러스 아님 */
  plusUntil: number | null;
};

export type PurchaseFailure = { ok: false; reason: 'cancelled' | 'unavailable' | 'error'; message?: string };

/** 끝나는 날이 없는 플러스(평생 상품 등)는 아주 먼 미래로 저장해요 */
export const FOREVER = 8_640_000_000_000_000;

type Env = {
  platform: string;
  /** Expo Go 안에서 돌고 있는지 */
  isExpoGo: boolean;
  /** 이 빌드에 네이티브 모듈이 들어 있는지 */
  hasNativeModule: boolean;
  isDev: boolean;
};

/**
 * 결제를 어떻게 처리할지.
 * - store: 실제 스토어 결제 (개발 빌드·출시 빌드 + 키 있음)
 * - mock: 개발 중 모의 결제 (Expo Go, 웹, 키 없는 개발 빌드)
 * - unavailable: 출시 빌드인데 스토어를 못 씀 → 플러스가 공짜로 풀리지 않게 막아요
 */
export function billingMode(env: Env & { apiKey: string }): 'store' | 'mock' | 'unavailable' {
  if (env.platform !== 'web' && !env.isExpoGo && env.hasNativeModule && env.apiKey) return 'store';
  return env.isDev ? 'mock' : 'unavailable';
}

/**
 * 배너 광고 단위 ID를 고르고, AdMob을 쓸 수 없으면 null (자체 광고를 보여요).
 * 출시 빌드에서 아직 테스트 ID면 null이에요: 테스트 광고를 실제 사용자에게 내보내지 않아요.
 */
export function bannerUnitId(env: Env & { configured: string; testId: string }): string | null {
  if (env.platform === 'web' || env.isExpoGo || !env.hasNativeModule) return null;
  if (!env.configured || env.configured === env.testId) return env.isDev ? env.testId : null;
  return env.configured;
}

/** RevenueCat CustomerInfo 중 여기서 쓰는 부분만 */
export type CustomerInfoLike = {
  entitlements: {
    active: Record<string, { isActive: boolean; expirationDateMillis?: number | null; expirationDate?: string | null }>;
  };
};

export type EntitlementIds = { plus: string; adFree: string };

/** RevenueCat 고객 정보 → 앱 권한 */
export function entitlementFromCustomerInfo(info: CustomerInfoLike, ids: EntitlementIds): Entitlement {
  const active = info.entitlements.active;
  const plus = active[ids.plus];
  let plusUntil: number | null = null;
  if (plus?.isActive) {
    const ms = plus.expirationDateMillis ?? (plus.expirationDate ? Date.parse(plus.expirationDate) : null);
    plusUntil = ms !== null && Number.isFinite(ms) ? ms : FOREVER;
  }
  return { adFree: Boolean(active[ids.adFree]?.isActive), plusUntil };
}

/** 되찾을 게 있는지 */
export function hasAnything(e: Entitlement, now = Date.now()) {
  return e.adFree || (e.plusUntil !== null && e.plusUntil > now);
}

type PackageLike = { identifier: string; product: { identifier: string } };

/**
 * 오퍼링 안에서 우리 상품을 찾아요.
 * 안드로이드 구독은 스토어 ID가 "상품ID:기본요금제ID"로 와서 앞부분만 맞춰 봐요.
 */
export function findPackage<P extends PackageLike>(packages: readonly P[], storeId: string): P | null {
  return (
    packages.find((p) => p.product.identifier === storeId) ??
    packages.find((p) => p.product.identifier.startsWith(`${storeId}:`)) ??
    null
  );
}

/** RevenueCat PURCHASES_ERROR_CODE 값 (문자열) */
const CODE = {
  cancelled: '1',
  storeProblem: '2',
  notAllowed: '3',
  notAvailable: '5',
  alreadyPurchased: '6',
  network: '10',
  pending: '20',
} as const;

/** 결제 실패를 화면 문구로 */
export function purchaseFailure(err: unknown): PurchaseFailure & { alreadyOwned?: boolean } {
  const e = (err ?? {}) as { code?: unknown; userCancelled?: unknown };
  const code = typeof e.code === 'string' ? e.code : String(e.code ?? '');
  if (code === CODE.cancelled || e.userCancelled === true) return { ok: false, reason: 'cancelled' };
  switch (code) {
    case CODE.pending:
      return { ok: false, reason: 'error', message: '결제 승인을 기다리고 있어요. 승인되면 바로 열려요.' };
    case CODE.network:
      return { ok: false, reason: 'error', message: '인터넷 연결을 확인하고 다시 해 주세요.' };
    case CODE.notAllowed:
      return { ok: false, reason: 'error', message: '이 기기에서는 결제할 수 없어요. 결제 제한 설정을 확인해 주세요.' };
    case CODE.notAvailable:
      return { ok: false, reason: 'unavailable', message: '지금은 이 상품을 살 수 없어요. 잠시 뒤 다시 해 주세요.' };
    case CODE.alreadyPurchased:
      return { ok: false, reason: 'error', message: '이미 산 상품이에요. 구매 복원을 눌러 주세요.', alreadyOwned: true };
    case CODE.storeProblem:
      return { ok: false, reason: 'error', message: '스토어에 문제가 있어요. 잠시 뒤 다시 해 주세요.' };
    default:
      return { ok: false, reason: 'error' };
  }
}
