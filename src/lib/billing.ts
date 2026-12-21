import { Platform } from 'react-native';

import { hasNativeModule, IS_EXPO_GO } from './native-env';
import { MONETIZATION_ENABLED, PRODUCTS, STORE_CONFIG, type ProductId } from './plan';
import {
  billingMode,
  entitlementFromCustomerInfo,
  findPackage,
  hasAnything,
  purchaseFailure,
  type Entitlement,
  type PurchaseFailure,
} from './store-logic';

/**
 * 스토어 결제. RevenueCat(react-native-purchases)으로 App Store / Google Play 결제를 해요.
 *
 * 세 가지로 동작해요 (store-logic.ts의 billingMode):
 * - 실제 결제: 개발 빌드·출시 빌드에 RevenueCat 키(EXPO_PUBLIC_REVENUECAT_*_KEY)가 있을 때
 * - 모의 결제: Expo Go·웹·키 없는 개발 빌드. 개발 중(__DEV__)에만 결제가 "성공"해요
 * - 결제 막음: 출시 빌드인데 키나 네이티브 모듈이 없을 때. 플러스가 실수로 공짜로 풀리지 않게 해요
 *
 * 돌려주는 모양(Entitlement)은 모드와 상관없이 같아요. 대시보드 설정은 docs/store-setup.md.
 */
export type { Entitlement };

export type PurchaseResult = { ok: true; entitlement: Partial<Entitlement> } | PurchaseFailure;

const API_KEY =
  Platform.OS === 'ios' ? STORE_CONFIG.revenueCat.apiKey.ios : Platform.OS === 'android' ? STORE_CONFIG.revenueCat.apiKey.android : '';

// 수익화가 꺼져 있으면(무료 출시) 키가 있어도 RevenueCat을 시작하지 않아요 (#110)
export const BILLING_MODE = billingMode({
  platform: Platform.OS,
  isExpoGo: IS_EXPO_GO,
  hasNativeModule: hasNativeModule('RNPurchases'),
  isDev: __DEV__,
  apiKey: MONETIZATION_ENABLED ? API_KEY : '',
});

/** 개발용 모의 결제인지. 페이월에 "실제로 돈이 나가지 않아요"를 보여줘요 */
export const BILLING_IS_MOCK = BILLING_MODE === 'mock';

const IDS = STORE_CONFIG.revenueCat.entitlements;
const DAY = 24 * 60 * 60 * 1000;
const UNAVAILABLE: PurchaseFailure = { ok: false, reason: 'unavailable', message: '결제는 곧 열려요. 조금만 기다려 주세요.' };

type PurchasesModule = typeof import('react-native-purchases').default;
let purchases: PurchasesModule | null = null;

/** 실제 결제를 쓸 때만 RevenueCat을 불러와서 한 번 설정해요. Expo Go·웹에선 아예 불러오지 않아요 */
function store(): PurchasesModule | null {
  if (BILLING_MODE !== 'store') return null;
  if (!purchases) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const P = (require('react-native-purchases') as typeof import('react-native-purchases')).default;
    P.configure({ apiKey: API_KEY });
    purchases = P;
  }
  return purchases;
}

/** 앱을 켤 때 스토어에 지금 권한을 물어봐요. 실제 결제가 아니거나 연결이 안 되면 null (저장된 값을 그대로 써요) */
export async function checkEntitlement(): Promise<Entitlement | null> {
  const P = store();
  if (!P) return null;
  try {
    return entitlementFromCustomerInfo(await P.getCustomerInfo(), IDS);
  } catch {
    return null;
  }
}

/** 구독 갱신·만료·다른 기기 구매처럼 스토어 쪽 권한이 바뀌면 알려줘요. 그만 들을 때 부를 함수를 돌려줘요 */
export function onEntitlementChange(cb: (e: Entitlement) => void): () => void {
  const P = store();
  if (!P) return () => {};
  const listener = (info: Parameters<Parameters<PurchasesModule['addCustomerInfoUpdateListener']>[0]>[0]) =>
    cb(entitlementFromCustomerInfo(info, IDS));
  P.addCustomerInfoUpdateListener(listener);
  return () => {
    P.removeCustomerInfoUpdateListener(listener);
  };
}

export async function purchase(id: ProductId): Promise<PurchaseResult> {
  if (BILLING_MODE === 'mock') return mockPurchase(id);
  const P = store();
  if (!P) return UNAVAILABLE;
  const product = PRODUCTS[id];
  try {
    // RevenueCat 오퍼링에 넣은 패키지를 먼저 쓰고, 없으면 상품 ID로 직접 찾아요
    const offerings = await P.getOfferings();
    const pkg = offerings.current ? findPackage(offerings.current.availablePackages, product.storeId) : null;
    let info;
    if (pkg) {
      info = (await P.purchasePackage(pkg)).customerInfo;
    } else {
      const category = product.kind === 'subscription' ? P.PRODUCT_CATEGORY.SUBSCRIPTION : P.PRODUCT_CATEGORY.NON_SUBSCRIPTION;
      const [storeProduct] = await P.getProducts([product.storeId], category);
      if (!storeProduct) return { ok: false, reason: 'unavailable', message: '지금은 이 상품을 살 수 없어요. 잠시 뒤 다시 해 주세요.' };
      info = (await P.purchaseStoreProduct(storeProduct)).customerInfo;
    }
    const entitlement = entitlementFromCustomerInfo(info, IDS);
    const granted = id === 'remove_ads' ? entitlement.adFree : hasAnything({ adFree: false, plusUntil: entitlement.plusUntil });
    if (!granted) {
      // 결제는 됐는데 대시보드에서 상품과 권한이 아직 안 이어졌을 때
      return { ok: false, reason: 'error', message: '결제는 됐는데 아직 반영되지 않았어요. 잠시 뒤 구매 복원을 눌러 주세요.' };
    }
    return { ok: true, entitlement };
  } catch (err) {
    const failure = purchaseFailure(err);
    if (failure.alreadyOwned) {
      const found = await restore();
      if (found) return { ok: true, entitlement: found };
    }
    return { ok: false, reason: failure.reason, message: failure.message };
  }
}

/** 기기를 바꿨거나 앱을 다시 깔았을 때 산 것 되찾기 */
export async function restore(): Promise<Entitlement | null> {
  const P = store();
  if (!P) {
    await new Promise((r) => setTimeout(r, 400));
    // 모의 구현은 스토어 기록이 없어서 되찾을 게 없어요
    return null;
  }
  try {
    const entitlement = entitlementFromCustomerInfo(await P.restorePurchases(), IDS);
    return hasAnything(entitlement) ? entitlement : null;
  } catch {
    return null;
  }
}

async function mockPurchase(id: ProductId): Promise<PurchaseResult> {
  if (!__DEV__) return UNAVAILABLE;
  await new Promise((r) => setTimeout(r, 500));
  if (id === 'remove_ads') return { ok: true, entitlement: { adFree: true } };
  const days = id === 'plus_yearly' ? 365 : 30;
  return { ok: true, entitlement: { plusUntil: Date.now() + days * DAY } };
}
