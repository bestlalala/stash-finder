/*
 * 뭉치의 기분·표정·보조 움직임 계산(순수 함수).
 * 화면(React)이나 Reanimated와 분리해 Node 테스트로도 검증해요.
 */

export type MungMood = 'season' | 'curious' | 'welcome' | 'calm';
export type MungExpression = 'idle' | 'blink' | 'happy' | 'curious';

/** 말풍선 위에 띄울 짧은 꼬리표와 뭉치 기본 기분을 말 id에서 골라요 */
export function moodForLine(lineId?: string): { mood: MungMood; badge: string; baseExpression: MungExpression } {
  if (!lineId) return { mood: 'calm', badge: '뭉치의 기억', baseExpression: 'idle' };
  if (lineId.startsWith('season:')) return { mood: 'season', badge: '철 맞은 물건', baseExpression: 'idle' };
  if (lineId.startsWith('old:')) return { mood: 'curious', badge: '오래된 물건', baseExpression: 'curious' };
  if (lineId === 'hello') return { mood: 'welcome', badge: '반가워요', baseExpression: 'idle' };
  return { mood: 'calm', badge: '뭉치의 기억', baseExpression: 'idle' };
}

/**
 * 부피를 지키는 스쿼시·스트레치.
 * 세로가 납작해지면(sy < 1) 가로가 자연스럽게 퍼지고(sx > 1), 길어지면 홀쭉해져요.
 */
export function squashScaleX(scaleY: number): number {
  'worklet';
  const clamped = Math.max(0.72, Math.min(1.28, scaleY));
  return Math.pow(clamped, -0.62);
}

/**
 * 발바닥을 바닥에 고정한 채로 세로 크기(sy)를 바꿀 때 필요한 보정 이동(px).
 * iOS·Android·Web 모두 transformOrigin 차이 없이 똑같이 발이 바닥에 붙어요.
 */
export function footAnchorOffsetY(height: number, scaleY: number, footRatio = 0.94): number {
  'worklet';
  const pivotFromCenter = (footRatio - 0.5) * height;
  return pivotFromCenter * (1 - scaleY);
}

/** 점프 높이(jumpY <= 0)와 가로 스쿼시(sx)에 따른 바닥 그림자 크기·진하기 */
export function groundShadow(jumpY: number, scaleX: number, maxJump = 36): { scaleX: number; opacity: number } {
  'worklet';
  const lift = Math.max(0, Math.min(1, -jumpY / maxJump));
  return {
    scaleX: Math.max(0.45, scaleX * (1 - lift * 0.42)),
    opacity: Math.max(0.28, 1 - lift * 0.62),
  };
}

/** 다음 눈 깜빡임까지 기다릴 시간(ms)과 두 번 깜빡일지 여부 */
export function nextBlinkDelay(rand: () => number): { delayMs: number; doubleBlink: boolean } {
  return {
    delayMs: Math.round(2400 + rand() * 2300),
    doubleBlink: rand() < 0.26,
  };
}

/** 3연타 콤보 판정: 짧은 시간(windowMs) 안에 3번 이상 두드리면 빙그르르 점프해요 */
export function nextComboCount(prevCount: number, prevAt: number, now: number, windowMs = 1400): { count: number; triggered: boolean } {
  const count = now - prevAt <= windowMs ? prevCount + 1 : 1;
  if (count >= 3) return { count: 0, triggered: true };
  return { count, triggered: false };
}

/** 반짝이·먼지 파티클 배치(정규화 극좌표). 3D 뭉치 주변에서 사방으로 톡 퍼져요 */
export type SparkleSpec = {
  angleDeg: number;
  distance: number;
  size: number;
  kind: 'star' | 'dot';
  tint: 'gold' | 'pin' | 'cream';
};

export const SPARKLE_SPECS: readonly SparkleSpec[] = [
  { angleDeg: -138, distance: 0.56, size: 14, kind: 'star', tint: 'gold' },
  { angleDeg: -42, distance: 0.58, size: 15, kind: 'star', tint: 'gold' },
  { angleDeg: -92, distance: 0.62, size: 11, kind: 'star', tint: 'pin' },
  { angleDeg: -162, distance: 0.48, size: 7, kind: 'dot', tint: 'cream' },
  { angleDeg: -16, distance: 0.50, size: 7, kind: 'dot', tint: 'cream' },
  { angleDeg: -116, distance: 0.52, size: 6, kind: 'dot', tint: 'gold' },
];
