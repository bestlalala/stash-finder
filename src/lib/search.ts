import type { Language } from '../i18n/languages';
import type { StashRecord, WantedItem } from './types';

// 같은 물건을 다르게 부르는 경우. 나중에는 AI나 임베딩 검색으로 바꿔요.
// 언어를 나누지 않고 모두 찾아요. 한국어 사용자가 영어로 쳐도, 기록 언어가 섞여도 찾게요.
const SYNONYM_GROUPS = [
  ['전기장판', '전기요', '온수매트', '전기매트'],
  ['랜턴', '캠핑 랜턴', '캠핑 조명', '손전등', '후레쉬'],
  ['이불', '겨울 이불', '여름 이불', '차렵이불'],
  ['담요', '극세사 담요', '무릎담요'],
  ['서류', '서류 파일', '보증서', '계약서'],
  ['공구', '드라이버', '드라이버 세트', '망치'],
  ['electric blanket', 'heated blanket', 'heating pad', 'electric mattress pad'],
  ['comforter', 'duvet', 'quilt', 'bedspread'],
  ['blanket', 'throw', 'fleece blanket'],
  ['lantern', 'camping lantern', 'flashlight', 'torch'],
  ['storage bin', 'storage box', 'tote', 'plastic bin'],
  ['documents', 'papers', 'warranty', 'paperwork', 'files'],
  ['tools', 'toolbox', 'screwdriver', 'hammer'],
  ['christmas decorations', 'holiday decorations', 'ornaments', 'xmas decorations'],
];

/**
 * 비교용 정규화: 전각·반각 통일(NFKC), 공백 제거, 소문자, 악센트 제거(café → cafe).
 * 한글은 NFKC로 조합형이 되므로 악센트 제거에 영향받지 않아요.
 */
export function normalize(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function expandQuery(query: string): string[] {
  const q = normalize(query);
  // 빈 문자열은 모든 낱말에 포함돼서, 그대로 두면 동의어 묶음을 다 끌어와요
  if (!q) return [];
  const terms = new Set([q]);
  for (const group of SYNONYM_GROUPS) {
    if (group.some((w) => normalize(w).includes(q) || q.includes(normalize(w)))) {
      group.forEach((w) => terms.add(normalize(w)));
    }
  }
  return [...terms].filter(Boolean);
}

/** 검색어에 대해 다른 이름 후보 (결과가 없을 때 제안) */
export function relatedNames(query: string): string[] {
  const q = normalize(query);
  // 빈 문자열은 모든 낱말에 포함돼서, 그대로 두면 동의어 묶음을 다 끌어와요
  if (!q) return [];
  const names: string[] = [];
  for (const group of SYNONYM_GROUPS) {
    if (!group.some((w) => normalize(w).includes(q) || q.includes(normalize(w)))) continue;
    for (const w of group) if (normalize(w) !== q && !names.includes(w)) names.push(w);
  }
  return names.slice(0, 4);
}

export type SearchHit = { record: StashRecord; matchedTags: string[]; matchedAliases: string[]; score: number };

export function searchRecords(records: StashRecord[], query: string): SearchHit[] {
  const terms = expandQuery(query);
  if (terms.length === 0) return [];
  const exact = normalize(query);
  const hits: SearchHit[] = [];
  for (const record of records) {
    const matchedTags = record.tags.filter((tag) => {
      const t = normalize(tag);
      return terms.some((term) => t.includes(term) || term.includes(t));
    });
    // AI가 적어 준 다른 이름. 태그보다 약하게 봐요
    const matchedAliases = (record.aliases ?? []).filter((alias) => {
      const a = normalize(alias);
      return terms.some((term) => a.includes(term) || term.includes(a));
    });
    const inMemo = terms.some((term) => normalize(`${record.memo} ${record.labelText ?? ''}`).includes(term));
    const inLocation = normalize(record.location).includes(exact);
    if (matchedTags.length === 0 && matchedAliases.length === 0 && !inMemo && !inLocation) continue;
    const exactTag = record.tags.some((t) => normalize(t) === exact);
    const score =
      (exactTag ? 10 : 0) + matchedTags.length * 3 + matchedAliases.length + (inMemo ? 1 : 0) + (inLocation ? 1 : 0);
    hits.push({ record, matchedTags, matchedAliases, score });
  }
  return hits.sort(
    (a, b) => b.score - a.score || lastSeen(b.record) - lastSeen(a.record),
  );
}

/**
 * 찾는 중인 물건을 남긴 뒤에 새로 기록한 것 중 그 물건 같은 것.
 * 이름(태그·다른 이름)이 맞을 때만 봐요. 위치·메모에만 걸린 건 엉뚱할 수 있어서요.
 */
export function findWantedMatch(records: StashRecord[], item: WantedItem): StashRecord | null {
  const fresh = records.filter(
    (r) => r.status === 'complete' && r.createdAt >= item.createdAt && !(item.rejectedIds ?? []).includes(r.id),
  );
  const hit = searchRecords(fresh, item.query).find((h) => h.matchedTags.length > 0 || h.matchedAliases.length > 0);
  return hit?.record ?? null;
}

export function lastSeen(r: StashRecord) {
  return Math.max(r.createdAt, r.confirmedAt ?? 0);
}

// 이 파일은 Node 테스트에서도 불러서 i18n 문구 파일을 import하지 않고 여기에 둬요
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
type AgoText = { today: string } & Record<'days' | 'weeks' | 'months' | 'years', (n: number) => string>;

const AGO: Record<Language, AgoText> = {
  ko: {
    today: '오늘',
    days: (n) => `${n}일 전`,
    weeks: (n) => `${n}주 전`,
    months: (n) => `${n}개월 전`,
    years: (n) => `${n}년 전`,
  },
  en: {
    today: 'Today',
    days: (n) => plural(n, 'day'),
    weeks: (n) => plural(n, 'week'),
    months: (n) => plural(n, 'month'),
    years: (n) => plural(n, 'year'),
  },
};

export function timeAgo(ts: number, now = Date.now(), language: Language = 'ko') {
  const t = AGO[language];
  const days = Math.floor((now - ts) / 86_400_000);
  if (days < 1) return t.today;
  if (days < 7) return t.days(days);
  if (days < 30) return t.weeks(Math.floor(days / 7));
  if (days < 365) return t.months(Math.floor(days / 30));
  return t.years(Math.floor(days / 365));
}

/** 1년 넘게 확인 안 된 기록은 믿기 어렵다고 표시해요 */
export function isStale(r: StashRecord, now = Date.now()) {
  return now - lastSeen(r) > 365 * 86_400_000;
}

/**
 * 검색에 걸릴 글자가 하나도 없는 기록 (AI가 실패했거나 꺼져 있고, 직접 적지도 않음).
 * 이대로면 검색해도 안 나와서 이름을 적어 달라고 해요.
 */
export function needsName(r: StashRecord) {
  return (
    r.tags.length === 0 &&
    !r.memo.trim() &&
    !(r.labelText ?? '').trim() &&
    (r.aliases ?? []).length === 0
  );
}

/** 홈 카드 같은 곳에 쓸 짧은 이름. 없으면 null */
export function displayName(r: StashRecord): string | null {
  return r.tags[0] ?? (r.memo.trim() || null) ?? ((r.labelText ?? '').trim() || null);
}
