/**
 * 수익화 스위치 (#110). 무료 출시 중엔 꺼 둬요.
 * react-native를 import하지 않아서 node 테스트로 확인해요 (monetization.test.ts).
 *
 * 꺼져 있으면
 * - 광고 자리(자체 광고 포함)를 안 보여주고, AdMob·ATT·RevenueCat을 시작하지 않아요.
 * - 플러스 안내 버튼과 /plus 화면을 숨겨요.
 * - 방 개수 제한을 풀어요.
 * - AI 메모 월 한도는 남겨요. 서버 비용을 지키는 장치라서요 (안내 문구에서 플러스 버튼만 빠져요).
 */

/** .env의 EXPO_PUBLIC_MONETIZATION 값. 정확히 'on'일 때만 켜요 (빠뜨리면 꺼진 채로 안전하게 나가요) */
export function monetizationEnabled(raw: string | undefined): boolean {
  return raw?.trim().toLowerCase() === 'on';
}

type LimitInput = {
  monetization: boolean;
  plus: boolean;
  free: { aiTagsPerMonth: number; rooms: number };
};

/** 지금 적용할 한도. Infinity면 제한 없음 */
export function planLimits({ monetization, plus, free }: LimitInput) {
  return {
    aiLimit: plus ? Infinity : free.aiTagsPerMonth,
    roomLimit: plus || !monetization ? Infinity : free.rooms,
  };
}
