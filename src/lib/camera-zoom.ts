/**
 * 카메라 확대 단계(0 = 그대로, 1 = 가장 크게)를 다루는 계산.
 * 화면에서는 단계만 쓰고, 기기 값으로 바꾸는 건 cameraZoomFor가 해요.
 */

/** − / + 버튼 한 번에 움직이는 단계 */
export const ZOOM_STEP = 0.2;
/** 두 손가락 사이가 이만큼(배) 벌어지면 처음부터 끝까지 커져요 */
const PINCH_FULL = 5;

/** 0~1로 자르고 0.01 단위로 맞춰요. 손가락이 조금 떨릴 때마다 다시 그리지 않게 해요 */
export function clampZoom(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.round(Math.min(1, Math.max(0, level)) * 100) / 100;
}

/** 두 손가락 사이 거리가 startDistance에서 distance로 바뀌었을 때의 단계 */
export function pinchZoom(startLevel: number, startDistance: number, distance: number): number {
  if (startDistance <= 0 || distance <= 0) return clampZoom(startLevel);
  return clampZoom(startLevel + Math.log(distance / startDistance) / Math.log(PINCH_FULL));
}

/**
 * 단계를 expo-camera의 zoom 값(0~1)으로 바꿔요. 같은 값이라도 기기마다 커지는 정도가 달라요 (SDK 58 네이티브 코드 기준).
 * - iOS: 최대배율^zoom 이라 최대가 100배가 넘는 기기에서는 끝까지 올리면 알아볼 수 없어요. 앞부분만 써요 (약 5배까지).
 * - Android: 최대배율 × zoom 이고 1배보다 작으면 무시돼요. 최대 10배 기기에서는 0.1까지 아무 변화가 없어서 그 근처부터 시작해요.
 */
export function cameraZoomFor(level: number, os: string): number {
  const l = clampZoom(level);
  if (l === 0) return 0;
  return os === 'android' ? 0.08 + l * 0.42 : l * 0.35;
}
