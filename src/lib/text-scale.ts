/** 스타일의 fontSize·lineHeight에 배율을 곱해요. 직접 적은 값만 바꾸고, 물려받는 크기는 그대로 둬요 */
export function scaleFont<T extends { fontSize?: number; lineHeight?: number }>(style: T | null | undefined, k: number) {
  if (k === 1 || !style) return null;
  const out: { fontSize?: number; lineHeight?: number } = {};
  if (typeof style.fontSize === 'number') out.fontSize = Math.round(style.fontSize * k);
  if (typeof style.lineHeight === 'number') out.lineHeight = Math.round(style.lineHeight * k);
  return out.fontSize || out.lineHeight ? out : null;
}
