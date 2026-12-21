/**
 * 한국어 문구 (기준 언어). 다른 언어 파일은 이 모양(Messages)을 그대로 따라야 타입 검사를 통과해요.
 * 숫자 등이 들어가는 문구는 함수로 써요. 영어처럼 단·복수가 다른 언어도 함수 안에서 처리해요.
 *
 * 아직은 lib에서 쓰는 문구만 있어요. 화면 문구는 디자인 작업이 합쳐진 뒤 화면별로 옮겨요.
 */
const ko = {
  languageName: '한국어',
  plan: {
    products: {
      plus_yearly: { title: '플러스 1년', period: '1년', badge: '35% 할인', note: (monthly: string) => `월 ${monthly}꼴 · 7일 무료 체험` },
      plus_monthly: { title: '플러스 1개월', period: '1개월' },
      remove_ads: { title: '광고만 없애기', note: '한 번 사면 평생' },
    },
    benefits: {
      aiUnlimited: { title: 'AI 메모 무제한', body: (free: number) => `무료는 한 달 ${free}회까지예요` },
      roomsUnlimited: { title: '방 무제한', body: (free: number) => `무료는 ${free}개까지예요` },
      noAds: { title: '광고 없음', body: '광고 없애기가 포함돼요' },
      backupSharing: { title: '자동 백업 · 가족 공유', body: '곧 나와요. 플러스는 추가 요금 없이 써요' },
    },
  },
};

export type Messages = typeof ko;
export default ko;
