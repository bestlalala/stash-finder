/**
 * 요금제 숫자는 여기 한 곳에서만 바꿔요. 근거는 docs/business-model.md.
 */

import type { Language } from '@/i18n/languages';
import { messagesFor } from '@/i18n/messages';
import { legalUrl } from '@/lib/legal';
import { monetizationEnabled } from '@/lib/monetization';

export const FREE_LIMITS = {
  /** 무료 AI 자동 태그 (한 달) */
  aiTagsPerMonth: 30,
  /** 무료 방 개수 */
  rooms: 3,
  /** 이만큼 기록이 쌓이기 전엔 광고를 안 보여요 (첫 경험 보호) */
  adsAfterRecords: 3,
};

/**
 * 광고·결제·플러스 안내를 켤지 (#110). 무료 출시 중엔 꺼져 있어요.
 * 켜려면 .env.local(개발)과 EAS 환경 변수(스토어 빌드)에 EXPO_PUBLIC_MONETIZATION=on.
 * 꺼졌을 때 무엇이 달라지는지는 src/lib/monetization.ts.
 */
// EXPO_PUBLIC_ 값은 빌드 때 글자 그대로 바꿔 넣어서, process.env.이름 모양 그대로 써야 해요
export const MONETIZATION_ENABLED = monetizationEnabled(process.env.EXPO_PUBLIC_MONETIZATION);

export type ProductId = 'plus_monthly' | 'plus_yearly' | 'remove_ads';

/**
 * 가격 기준값. 실제 결제 화면에는 스토어(RevenueCat)가 주는 나라별 가격 문구를 써야 해요.
 * 스토어 연결 전과 개발 중에만 이 값을 보여줘요. 나라별 가격은 App Store Connect에서 정해요.
 */
export type Price = { amount: number; currency: 'KRW' | 'USD' };

type ProductDef = {
  id: ProductId;
  /** 스토어에 등록할 상품 ID */
  storeId: string;
  kind: 'subscription' | 'one_time';
  basePrice: Price;
};

const PRODUCT_DEFS: Record<ProductId, ProductDef> = {
  plus_yearly: {
    id: 'plus_yearly',
    storeId: 'stashfinder.plus.yearly',
    kind: 'subscription',
    basePrice: { amount: 14900, currency: 'KRW' },
  },
  plus_monthly: {
    id: 'plus_monthly',
    storeId: 'stashfinder.plus.monthly',
    kind: 'subscription',
    basePrice: { amount: 1900, currency: 'KRW' },
  },
  remove_ads: {
    id: 'remove_ads',
    storeId: 'stashfinder.remove_ads',
    kind: 'one_time',
    basePrice: { amount: 9900, currency: 'KRW' },
  },
};

export type Product = ProductDef & {
  title: string;
  /** 화면에 보이는 가격 문구 */
  price: string;
  period?: string;
  badge?: string;
  note?: string;
};

function groupDigits(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 14900 KRW → "14,900원"(ko) / "₩14,900"(en), 2.99 USD → "$2.99" */
export function formatPrice({ amount, currency }: Price, language: Language) {
  if (currency === 'USD') return `$${amount.toFixed(2)}`;
  return language === 'ko' ? `${groupDigits(amount)}원` : `₩${groupDigits(amount)}`;
}

/** 언어에 맞춘 상품 목록 */
export function getProducts(language: Language): Record<ProductId, Product> {
  const m = messagesFor(language).plan.products;
  const { plus_yearly, plus_monthly, remove_ads } = PRODUCT_DEFS;
  const yearlyPerMonth = { ...plus_yearly.basePrice, amount: Math.round(plus_yearly.basePrice.amount / 12 / 10) * 10 };
  return {
    plus_yearly: {
      ...plus_yearly,
      title: m.plus_yearly.title,
      price: formatPrice(plus_yearly.basePrice, language),
      period: m.plus_yearly.period,
      badge: m.plus_yearly.badge,
      note: m.plus_yearly.note(formatPrice(yearlyPerMonth, language)),
    },
    plus_monthly: {
      ...plus_monthly,
      title: m.plus_monthly.title,
      price: formatPrice(plus_monthly.basePrice, language),
      period: m.plus_monthly.period,
    },
    remove_ads: {
      ...remove_ads,
      title: m.remove_ads.title,
      price: formatPrice(remove_ads.basePrice, language),
      note: m.remove_ads.note,
    },
  };
}

/** 한국어 상품 목록. 화면 문구를 옮길 때 getProducts(language)로 바꿔요 */
export const PRODUCTS = getProducts('ko');

export function getPlusBenefits(language: Language) {
  const b = messagesFor(language).plan.benefits;
  return [
    { title: b.aiUnlimited.title, body: b.aiUnlimited.body(FREE_LIMITS.aiTagsPerMonth) },
    { title: b.roomsUnlimited.title, body: b.roomsUnlimited.body(FREE_LIMITS.rooms) },
    { title: b.noAds.title, body: b.noAds.body },
    { title: b.backupSharing.title, body: b.backupSharing.body },
  ];
}

/** 한국어 혜택 목록. 화면 문구를 옮길 때 getPlusBenefits(language)로 바꿔요 */
export const PLUS_BENEFITS = getPlusBenefits('ko');

/**
 * 결제·광고 연결 설정은 여기 한 곳에 모아요. 대시보드에서 할 일은 docs/store-setup.md.
 *
 * - RevenueCat 공개 SDK 키는 .env.local의 EXPO_PUBLIC_REVENUECAT_IOS_KEY / _ANDROID_KEY에서 읽어요
 *   (공개 키라 앱에 들어가도 돼요). 비어 있으면 개발 중엔 모의 결제, 출시 빌드에선 결제를 막아요.
 * - AdMob 앱 ID는 빌드 때 필요해서 app.json의 react-native-google-mobile-ads 플러그인에 있어요 (지금은 공식 테스트 ID).
 * - AdMob 배너 광고 단위 ID는 아래 bannerUnitId. 기본값은 공식 테스트 ID이고,
 *   출시 빌드에서 테스트 ID 그대로면 실제 광고 대신 자체 광고(광고 없애기 안내)를 보여요.
 */
export const STORE_CONFIG = {
  revenueCat: {
    // EXPO_PUBLIC_ 값은 빌드 때 글자 그대로 바꿔 넣어서, process.env.이름 모양 그대로 써야 해요
    apiKey: {
      ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
      android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
    },
    /** RevenueCat 대시보드의 Entitlement 식별자 */
    entitlements: { plus: 'plus', adFree: 'ad_free' },
  },
  admob: {
    /** 공식 테스트 배너 ID (적응형 배너) */
    testBannerUnitId: {
      ios: 'ca-app-pub-3940256099942544/2435281174',
      android: 'ca-app-pub-3940256099942544/9214589741',
    },
    /** 실제 배너 광고 단위 ID. AdMob에서 만든 뒤 여기 넣어요 */
    bannerUnitId: {
      ios: 'ca-app-pub-3940256099942544/2435281174',
      android: 'ca-app-pub-3940256099942544/9214589741',
    },
  },
};

/**
 * 앱스토어 심사에 필요한 약관 링크. 웹 배포 주소의 /terms, /privacy 화면이에요 (src/lib/legal.ts).
 * 비어 있으면 화면에서 버튼을 숨겨요.
 */
export const LEGAL_URLS = {
  terms: legalUrl('terms'),
  privacy: legalUrl('privacy'),
};

/** "2026-12" 같은 이번 달 키 */
export function monthKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
