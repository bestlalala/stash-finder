/**
 * 요금제 숫자는 여기 한 곳에서만 바꿔요. 근거는 docs/business-model.md.
 */

export const FREE_LIMITS = {
  /** 무료 AI 자동 태그 (한 달) */
  aiTagsPerMonth: 30,
  /** 무료 방 개수 */
  rooms: 3,
  /** 이만큼 기록이 쌓이기 전엔 광고를 안 보여요 (첫 경험 보호) */
  adsAfterRecords: 3,
};

export type ProductId = 'plus_monthly' | 'plus_yearly' | 'remove_ads';

export type Product = {
  id: ProductId;
  /** 스토어에 등록할 상품 ID */
  storeId: string;
  kind: 'subscription' | 'one_time';
  title: string;
  price: string;
  period?: string;
  badge?: string;
  note?: string;
};

export const PRODUCTS: Record<ProductId, Product> = {
  plus_yearly: {
    id: 'plus_yearly',
    storeId: 'stashfinder.plus.yearly',
    kind: 'subscription',
    title: '플러스 1년',
    price: '14,900원',
    period: '1년',
    badge: '35% 할인',
    note: '월 1,240원꼴 · 7일 무료 체험',
  },
  plus_monthly: {
    id: 'plus_monthly',
    storeId: 'stashfinder.plus.monthly',
    kind: 'subscription',
    title: '플러스 1개월',
    price: '1,900원',
    period: '1개월',
  },
  remove_ads: {
    id: 'remove_ads',
    storeId: 'stashfinder.remove_ads',
    kind: 'one_time',
    title: '광고만 없애기',
    price: '9,900원',
    note: '한 번 사면 평생',
  },
};

export const PLUS_BENEFITS = [
  { title: 'AI 메모 무제한', body: `무료는 한 달 ${FREE_LIMITS.aiTagsPerMonth}회까지예요` },
  { title: '방 무제한', body: `무료는 ${FREE_LIMITS.rooms}개까지예요` },
  { title: '광고 없음', body: '광고 없애기가 포함돼요' },
  { title: '백업 · 가족 공유', body: '곧 나와요. 플러스는 추가 요금 없이 써요' },
];

/**
 * 앱스토어 심사에 필요한 약관 링크. 출시 전에 꼭 채워요 (Notion 공개 페이지도 괜찮아요).
 * 비어 있으면 화면에서 버튼을 숨겨요.
 */
export const LEGAL_URLS = {
  terms: '',
  privacy: '',
};

/** "2026-12" 같은 이번 달 키 */
export function monthKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
