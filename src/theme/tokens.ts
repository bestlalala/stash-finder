// 어따둠 디자인 토큰 — "사진 앨범 + 지도 핀"
// 크림 종이 바탕 + 토마토 핀 포인트 컬러 1개. 상태는 색 + 아이콘 + 말을 항상 같이 쓴다.
// 디자인 캔버스의 '토큰' 보드와 같은 값이다. 값을 바꿀 땐 캔버스도 같이 바꾼다.

export const light = {
  bg: '#F5EFE6',
  surface: '#FFFBF5',
  sunk: '#EDE4D6',
  line: '#E2D8C9',
  text: '#2A211B',
  textSub: '#6B5D50',
  accent: '#C9401A',
  accentPressed: '#9E3112',
  accentSoft: '#FBE2D6',
  onAccent: '#FFFFFF',
  pin: '#E2502A',
  pendingBg: '#F8E6BC',
  pendingFg: '#6A4300',
  warnBg: '#F7DAD4',
  warnFg: '#9B2316',
  wantedBg: '#DCE9E1',
  wantedFg: '#245544',
  staleBg: '#E6DED2',
  staleFg: '#4F443A',
  cellDrawer: '#F1E3CC',
  cellShelf: '#F7F0E4',
  cellDoor: '#EADCC6',
  /** 열린 칸의 그늘진 안쪽. 앞판 색보다 확실히 어둡게 */
  cellInside: '#B9A283',
  /** 칸 안 물건 사진의 흰 테두리 (인화지) */
  print: '#FFFBF5',
  /** 핀이 떨어질 때 바닥 그림자 */
  pinShadow: 'rgba(60,36,18,0.28)',
  stroke: '#4A3E34',
};

export type Palette = typeof light;

export const dark: Palette = {
  bg: '#1C1714',
  surface: '#27201B',
  sunk: '#14100E',
  line: '#3D342C',
  text: '#F3ECE2',
  textSub: '#BDB0A1',
  accent: '#FF7A50',
  accentPressed: '#FF9670',
  accentSoft: '#4A2418',
  onAccent: '#1C1714',
  pin: '#FF7A50',
  pendingBg: '#3A2C10',
  pendingFg: '#F2C66B',
  warnBg: '#3E1A14',
  warnFg: '#FF9A86',
  wantedBg: '#17302A',
  wantedFg: '#8FD0B5',
  staleBg: '#2E2722',
  staleFg: '#CBBFB0',
  cellDrawer: '#3A2F25',
  cellShelf: '#2F2720',
  cellDoor: '#43372C',
  cellInside: '#0F0C0A',
  print: '#F3ECE2',
  pinShadow: 'rgba(0,0,0,0.5)',
  stroke: '#CBBFB0',
};

/** 카메라 화면처럼 항상 어두운 화면용 */
export const camera = {
  bg: '#14100E',
  viewfinder: '#2A231E',
  text: '#FFFBF5',
  textSub: '#CBBFB0',
  track: '#5A4E44',
  scrim: 'rgba(20,16,14,0.45)',
  panel: 'rgba(255,251,245,0.12)',
  /** 사진 위에 얹는 어두운 이름표 */
  tag: 'rgba(42,33,27,0.78)',
  /** 사진 위 글자 그림자 */
  textShadow: 'rgba(20,16,14,0.6)',
};

export const type = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '800' },
  title: { fontSize: 26, lineHeight: 34, fontWeight: '800' },
  heading: { fontSize: 21, lineHeight: 28, fontWeight: '700' },
  label: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 26, fontWeight: '400' },
  caption: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
} as const;

export const space = { xs: 4, s: 8, m: 12, md: 16, l: 20, xl: 24, xxl: 32, screen: 20 } as const;
export const radius = { chip: 10, control: 18, card: 24, sheet: 28, pill: 999 } as const;
export const hit = { min: 48, cta: 60 } as const;

/** 그림자는 두 개만. 카드는 그림자 없이 1px line, 떠 있는 것(CTA·시트)만 float. */
export const shadow = {
  float: '0 8px 20px rgba(60,36,18,0.14)',
  pin: '0 2px 4px rgba(60,36,18,0.28)',
} as const;

/** 고른 핀 둘레 (색 + 크기 + 이름표로 같이 표시) */
export const pinHalo = '0 0 0 6px rgba(226,80,42,0.28)';

/**
 * 모션. 시간은 ms. 화면 전환은 여기 없어요 (네이티브 기본값을 따라요. 규칙은 src/app/_layout.tsx).
 * - 등장·퇴장은 easeOut, 화면 안에서 자리를 옮기는 건 easeInOut. ease-in은 쓰지 않는다.
 * - 튕김(스프링)은 핀·수납장·뭉치에만.
 * - 동작 줄이기면 이동·크기 변화는 빼고 짧은 페이드만 남긴다.
 * 곡선은 src/theme/easing.ts의 EASE_OUT / EASE_IN_OUT으로 쓴다.
 */
export const motion = {
  easeOut: [0.23, 1, 0.32, 1] as const,
  easeInOut: [0.77, 0, 0.175, 1] as const,
  /** 누름 반응 */
  press: 120,
  /** 화면 안에서 새 내용이 나타날 때 */
  fade: 200,
  /** 화면 안에서 사라질 때 (등장보다 짧게) */
  fadeOut: 150,
  /** 사진이 늦게 읽혔을 때 나타나기. 이미 메모리에 있으면 바로 보여요 */
  photo: 150,
  /** 팝업: 투명도 + 크기. 뜨는 것보다 닫히는 게 짧아요 */
  popup: { in: 220, out: 150, scale: 0.96, menuScale: 0.95 },
  /** 목록 줄이 걸러져 사라질 때 */
  rowOut: 120,
  /** 홈에 새로 생긴 카드가 떠오르는 시간과 거리(px) */
  rise: { duration: 250, distance: 12 },
  /** 빈자리로 미끄러져 들어오기 */
  reflow: 250,
  /** 칸 열기·닫기 스프링 (지각 시간 ms, 1보다 작으면 한 번 살짝 튀어요) */
  open: { duration: 380, dampingRatio: 0.78 },
  /** 핀이 떨어져 꽂히는 스프링 */
  drop: { duration: 420, dampingRatio: 0.55 },
  /** 뭉치 전용 스프링: 콩 뛰기 / 제자리로 / 머리 위 핀 */
  mung: {
    bounce: { duration: 480, dampingRatio: 0.56 },
    settle: { duration: 400, dampingRatio: 0.78 },
    pin: { duration: 520, dampingRatio: 0.52 },
  },
} as const;

/**
 * 마스코트 뭉치(3D 펠트 먼지뭉치) 보조 색.
 * 캐릭터 본체와 토마토 핀은 3D 렌더 이미지라 라이트·다크 공통이고,
 * 바닥 그림자·스테이지 광채·반짝이는 배경에 맞춰 쓰도록 묶어 둬요.
 */
export const mung = {
  /** 바닥 접촉 그림자 (라이트/다크) */
  shadowLight: 'rgba(60,36,18,0.16)',
  shadowDark: 'rgba(0,0,0,0.46)',
  /** 마스코트 뒤 은은한 따뜻한 종이/스포트라이트 원 (라이트 바탕에서 크림 뭉치 대비 확보) */
  haloLight: 'rgba(224,207,183,0.34)',
  haloDark: 'rgba(255,214,178,0.09)',
  /** 반짝이·먼지 파티클 */
  sparkleGold: '#F4BC4E',
  sparklePin: '#E2502A',
  sparkleCream: '#E5D5BF',
} as const;
