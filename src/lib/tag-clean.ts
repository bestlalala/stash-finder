/** AI가 돌려준 태그·다른 이름 목록을 정리해요. 서버와 앱이 함께 써요 (RN·Node 전용 API 없음) */

const MAX_LENGTH = 20;

/** 공백·하이픈을 빼고 숫자가 6자리 이상 이어지면 번호로 봐요 (여권·카드·전화번호 등) */
function looksLikeNumber(value: string) {
  return /\d{6,}/.test(value.replace(/[\s-]/g, ''));
}

/**
 * 앞뒤 공백 제거, 빈 값·20자 초과·번호처럼 보이는 값 제거, 대소문자 무시 중복 제거,
 * exclude에 있는 값 제거, 최대 max개.
 */
export function cleanTagList(list: readonly string[], max: number, exclude: readonly string[] = []): string[] {
  const seen = new Set(exclude.map((v) => v.trim().toLowerCase()));
  const out: string[] = [];
  for (const raw of list) {
    const value = raw.trim().replace(/\s+/g, ' ');
    if (!value || value.length > MAX_LENGTH || looksLikeNumber(value)) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= max) break;
  }
  return out;
}

/** current 뒤에 incoming 중 없는 것만 붙여요 */
export function mergeUnique(current: readonly string[] | undefined, incoming: readonly string[]): string[] {
  const base = current ? [...current] : [];
  for (const value of incoming) if (!base.includes(value)) base.push(value);
  return base;
}
