import type { StashRecord } from './types';

/*
 * 홈에서 뭉치가 먼저 건네는 한마디. 기록을 보고 하나만 골라요.
 * 1) 계절: 지금 철에 꺼낼 만한 물건이 기록에 있으면 그걸 알려 줘요 (12월 → 크리스마스 장식)
 * 2) 오래된 것: 반년 넘게 안 본 물건이 있으면 아직 그 자리에 있는지 물어요
 * 3) 그 밖엔 몇 개를 기억하고 있는지 가볍게 말해요. 기록이 없으면 인사해요
 * "나중에"를 누른 말은 한동안 다시 안 해요 (hidden: 말 id → 이 시각까지 숨김).
 *
 * Node 테스트에서도 부르는 파일이라 이름·날짜 함수는 밖에서 받아요 (search.ts).
 */

export type MungLine = {
  /** 같은 말을 숨길 때 쓰는 id */
  id: string;
  text: string;
  /** 누르면 그 기록의 자리를 보여줘요. 없으면 말만 해요 */
  recordId?: string;
  actionLabel?: string;
};

export type MungSayDeps = {
  name: (r: StashRecord) => string | null;
  ago: (ts: number, now: number) => string;
  seen: (r: StashRecord) => number;
};

/** 철마다 꺼낼 만한 물건. 월은 1~12 */
const SEASONS: { months: number[]; lead: string; words: string[] }[] = [
  { months: [12], lead: '연말이에요!', words: ['크리스마스', '트리', '연말', '장식', '오너먼트', 'christmas', 'ornament'] },
  { months: [1, 2], lead: '설이 다가와요.', words: ['한복', '제기', '제사', '명절', '세뱃돈'] },
  { months: [3, 4], lead: '봄이에요!', words: ['봄옷', '자전거', '돗자리', '피크닉', '트렌치', '얇은 이불'] },
  { months: [5, 6], lead: '더워지기 시작했어요.', words: ['선풍기', '여름옷', '반팔', '모기장', '서큘레이터', '여름 이불', '쿨매트'] },
  { months: [7, 8], lead: '휴가철이에요!', words: ['캠핑', '텐트', '튜브', '수영', '래시가드', '아이스박스', '랜턴', '물놀이'] },
  { months: [9], lead: '추석이 다가와요.', words: ['한복', '제기', '제사', '명절', '송편'] },
  { months: [10, 11], lead: '쌀쌀해졌어요.', words: ['전기장판', '전기요', '온수매트', '겨울옷', '패딩', '히터', '가습기', '겨울 이불', '목도리'] },
];

/** 이만큼 안 본 물건은 아직 그 자리에 있는지 물어요 */
export const OLD_MS = 180 * 86_400_000;
/** "나중에"를 누르면 숨기는 기간 */
export const MUNG_HIDE_MS = 3 * 86_400_000;

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

// 물건 이름(태그·별칭·라벨)만 봐요. 메모엔 "트리 옆"처럼 넣은 자리 설명이 들어가서, 보면 엉뚱한 물건을 권해요
function mentions(r: StashRecord, words: string[]) {
  const hay = norm([...r.tags, ...(r.aliases ?? []), r.labelText ?? ''].join(' '));
  return words.some((w) => hay.includes(norm(w)));
}

/** 받침이 있으면 '은', 없으면 '는'. 한글이 아니면 '은(는)' 대신 '은'으로 둬요 */
function eunNeun(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 0 ? '는' : '은';
  return '은';
}

export function pickMungLine(
  records: StashRecord[],
  deps: MungSayDeps,
  now = Date.now(),
  hidden: Record<string, number> = {},
): MungLine | null {
  const ok = (id: string) => !(hidden[id] && hidden[id] > now);
  // 넣어 두고 아직 안 꺼낸, 이름 있는 기록
  const stored = records.filter((r) => r.status === 'complete' && !r.takenOutAt && deps.name(r));

  const month = new Date(now).getMonth() + 1;
  const season = SEASONS.find((s) => s.months.includes(month));
  if (season) {
    const r = stored.filter((x) => mentions(x, season.words)).sort((a, b) => deps.seen(a) - deps.seen(b))[0];
    if (r && ok(`season:${r.id}`)) {
      const name = deps.name(r)!;
      return {
        id: `season:${r.id}`,
        text: `${season.lead} ${name}, 꺼낼 때 됐죠?`,
        recordId: r.id,
        actionLabel: '어디 있는지 보기',
      };
    }
  }

  const old = stored
    .filter((r) => now - deps.seen(r) > OLD_MS && ok(`old:${r.id}`))
    .sort((a, b) => deps.seen(a) - deps.seen(b))[0];
  if (old) {
    const name = deps.name(old)!;
    const place = old.location.trim();
    // "6개월 전" → "6개월째"
    const long = deps.ago(deps.seen(old), now).replace(/\s*전$/, '');
    return {
      id: `old:${old.id}`,
      text: place
        ? `${name}${eunNeun(name)} ${long}째 ${place}에서 자고 있어요. 아직 거기 있나요?`
        : `${name}${eunNeun(name)} ${long}째 넣어 둔 그대로예요. 아직 쓸 일 없으세요?`,
      recordId: old.id,
      actionLabel: '자리 보기',
    };
  }

  const count = records.filter((r) => r.status === 'complete' && !r.takenOutAt).length;
  if (count === 0) {
    return ok('hello') ? { id: 'hello', text: '안녕하세요, 뭉치예요! 오래 넣어 둘 물건, 제가 같이 기억해 둘게요.' } : null;
  }
  return ok('count') ? { id: 'count', text: `물건 ${count}개가 어디 있는지 기억하고 있어요. 찾을 땐 위에 적어 주세요!` } : null;
}
