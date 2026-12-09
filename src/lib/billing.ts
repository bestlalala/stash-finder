import { PRODUCTS, type ProductId } from './plan';

/**
 * 스토어 결제.
 *
 * 지금은 모의(mock) 구현이에요. 개발 빌드(__DEV__)에서만 결제가 "성공"하고,
 * 출시 빌드에선 실수로 플러스가 공짜로 풀리지 않게 막아둬요.
 *
 * 출시 전에 RevenueCat(react-native-purchases) 같은 실제 결제로 바꿔요.
 * 바꿀 곳은 purchase / restore 두 함수뿐이고, 돌려주는 모양(Entitlement)은 그대로 둬요.
 * 네이티브 모듈이라 Expo Go가 아니라 개발 빌드(eas build --profile development)가 필요해요.
 */
export const BILLING_IS_MOCK = true;

/** 스토어가 알려주는 권한. 앱은 이것만 저장해요 */
export type Entitlement = {
  adFree: boolean;
  /** 플러스 만료 시각. null이면 플러스 아님 */
  plusUntil: number | null;
};

export type PurchaseResult =
  | { ok: true; entitlement: Partial<Entitlement> }
  | { ok: false; reason: 'cancelled' | 'unavailable' | 'error'; message?: string };

const DAY = 24 * 60 * 60 * 1000;

export async function purchase(id: ProductId): Promise<PurchaseResult> {
  if (!__DEV__) {
    return { ok: false, reason: 'unavailable', message: '결제는 곧 열려요. 조금만 기다려 주세요.' };
  }
  await new Promise((r) => setTimeout(r, 500));
  const product = PRODUCTS[id];
  if (product.id === 'remove_ads') return { ok: true, entitlement: { adFree: true } };
  const days = product.id === 'plus_yearly' ? 365 : 30;
  return { ok: true, entitlement: { plusUntil: Date.now() + days * DAY } };
}

/** 기기를 바꿨거나 앱을 다시 깔았을 때 산 것 되찾기 */
export async function restore(): Promise<Entitlement | null> {
  await new Promise((r) => setTimeout(r, 400));
  // 모의 구현은 스토어 기록이 없어서 되찾을 게 없어요
  return null;
}
