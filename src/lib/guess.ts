import type { StashRecord } from './types';

/**
 * 검색 결과가 0건일 때 "혹시 여기?"를 찾아요 (AI 없이, 기기 안에서만).
 *
 * 1. 비슷한 이름: 오타(자모 단위로 한두 글자 차이)나 초성(ㅇㅂ)으로 적은 이름을 찾아요.
 * 2. 비슷한 물건이 모인 곳: 검색어와 같은 종류(여름옷, 캠핑 등)의 물건이 모여 있는 자리를 골라요.
 * 3. 꺼내 쓰고 아직 안 넣은 같은 종류의 물건.
 *
 * Node 테스트에서 바로 불러야 해서 다른 파일의 값을 import하지 않아요 (normalize는 search.ts와 같아요).
 */

// ── 정규화 ────────────────────────────────────────────────

function normalize(s: string) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .toLowerCase();
}

// ── 물건 종류 사전 ────────────────────────────────────────

export type Category = {
  id: string;
  label: string;
  words: string[];
  /**
   * 하나하나 적기 번거로워 묶어서 넣을 때 쓰는 이름 ('수영용품', '충전기', '화장품').
   * 이 이름의 기록은 그 종류 물건을 담은 묶음으로 보고, 검색한 물건이 그 안에 있을 거라고 먼저 추천해요.
   */
  bundles?: string[];
};

/**
 * 집에서 오래 넣어 두는 물건의 종류. label은 "여름옷 2개 · 래시가드"처럼 화면에 나와요.
 * 한 낱말이 여러 종류에 들어가도 돼요 (내복: 겨울옷·아이 용품).
 * 1글자 낱말은 정확히 같을 때만, 2글자 이상은 포함되면 맞다고 봐요.
 */
export const CATEGORIES: Category[] = [
  {
    id: 'summer-clothes',
    label: '여름옷',
    words: ['여름옷', '반팔', '반바지', '민소매', '나시', '린넨', '수영복', '래시가드', '비키니', '샌들', '쿨토시', '선캡', 'swimsuit', 'shorts', 'swimwear'],
    bundles: ['여름옷'],
  },
  {
    id: 'winter-clothes',
    label: '겨울옷',
    words: ['겨울옷', '패딩', '롱패딩', '코트', '니트', '스웨터', '목도리', '머플러', '장갑', '털모자', '비니', '내복', '히트텍', '기모', '플리스', '후리스', '부츠', '귀마개', '핫팩', 'coat', 'sweater', 'scarf', 'gloves', 'jacket'],
    bundles: ['겨울옷'],
  },
  {
    id: 'swim',
    label: '수영 용품',
    words: ['수영', '수영복', '수영모', '물안경', '래시가드', '튜브', '구명조끼', '오리발', '아쿠아슈즈', '스노클', '비치타월', '물놀이', 'swim', 'goggles'],
    bundles: ['수영용품', '수영가방', '물놀이용품'],
  },
  {
    id: 'beauty',
    label: '화장품',
    words: ['화장품', '스킨', '토너', '로션', '에센스', '세럼', '수분크림', '선크림', '썬크림', '립스틱', '립밤', '틴트', '파운데이션', '마스카라', '아이섀도', '향수', '매니큐어', '네일', '클렌징', '마스크팩', '화장솜', '메이크업', '화장대', 'cosmetics', 'makeup', 'lipstick', 'perfume'],
    bundles: ['화장품', '화장품샘플', '메이크업', '화장품파우치'],
  },
  {
    id: 'clothes',
    label: '옷',
    words: ['옷', '의류', '셔츠', '바지', '청바지', '치마', '스커트', '원피스', '자켓', '재킷', '점퍼', '티셔츠', '맨투맨', '후드', '양말', '속옷', '정장', '넥타이', '벨트', '스카프', '모자', 'clothes', 'shirt', 'pants'],
    bundles: ['옷', '의류'],
  },
  {
    id: 'kids',
    label: '아이 용품',
    words: ['아기', '유아', '아동', '아이옷', '애기', '기저귀', '젖병', '장난감', '내복', '유모차', '카시트', '아기띠', '턱받이', '이유식', '레고', '인형', 'baby', 'toy', 'toys'],
    bundles: ['아기용품', '아이용품', '유아용품', '아기옷', '아이옷', '장난감'],
  },
  {
    id: 'bedding',
    label: '침구',
    words: ['이불', '베개', '담요', '침구', '침대패드', '매트리스패드', '토퍼', '매트리스', '침대시트', '이불커버', '베개커버', '극세사', '차렵', '전기장판', '전기요', '온수매트', 'blanket', 'pillow', 'duvet', 'comforter'],
    bundles: ['침구', '이불'],
  },
  {
    id: 'seasonal-appliances',
    label: '계절 가전',
    words: ['선풍기', '서큘레이터', '히터', '난로', '온풍기', '가습기', '제습기', '전기장판', '전기요', '온수매트', '에어컨', '냉풍기', 'fan', 'heater', 'humidifier'],
  },
  {
    id: 'camping',
    label: '캠핑·아웃도어',
    words: ['캠핑', '텐트', '타프', '랜턴', '버너', '코펠', '침낭', '캠핑의자', '아이스박스', '쿨러', '돗자리', '등산', '등산스틱', '낚시', '그늘막', '해먹', 'camping', 'tent', 'lantern'],
    bundles: ['캠핑용품', '캠핑장비', '캠핑박스', '등산용품'],
  },
  {
    id: 'travel',
    label: '여행 용품',
    words: ['여행', '캐리어', '여행가방', '파우치', '여권', '목베개', '멀티어댑터', '돼지코', '보조배터리', 'luggage', 'suitcase', 'passport'],
    bundles: ['여행용품', '여행가방', '캐리어'],
  },
  {
    id: 'holiday',
    label: '명절·장식',
    words: ['크리스마스', '트리', '오너먼트', '장식', '명절', '제기', '한복', '할로윈', '전구', '가랜드', '풍선', '생일', '파티', 'christmas', 'ornament', 'decoration'],
    bundles: ['명절용품', '크리스마스용품', '장식', '파티용품'],
  },
  {
    id: 'documents',
    label: '서류',
    words: ['서류', '보증서', '계약서', '영수증', '등본', '증명서', '통장', '여권', '설명서', '매뉴얼', '졸업장', '상장', '앨범', '편지', 'documents', 'warranty', 'manual'],
    bundles: ['서류', '서류파일', '서류함'],
  },
  {
    id: 'tools',
    label: '공구·부품',
    words: ['공구', '드라이버', '망치', '렌치', '스패너', '나사', '못', '드릴', '줄자', '펜치', '니퍼', '부품', '볼트', '너트', '실리콘', '글루건', '사포', 'tool', 'tools', 'screwdriver', 'hammer'],
    bundles: ['공구', '공구함', '공구상자'],
  },
  {
    id: 'electronics',
    label: '전자기기·케이블',
    words: ['케이블', '충전기', '어댑터', '이어폰', '헤드폰', '배터리', '건전지', '리모컨', '멀티탭', '공유기', '마우스', '키보드', '보조배터리', '공기계', '카메라', 'cable', 'charger', 'battery'],
    bundles: ['충전기', '케이블', '전선', '충전선', '전자기기'],
  },
  {
    id: 'kitchen',
    label: '주방 용품',
    words: ['냄비', '프라이팬', '그릇', '접시', '컵', '수저', '젓가락', '밀폐용기', '보온병', '도시락', '텀블러', '찜기', '믹서', '에어프라이어', '주방', 'frying pan', 'saucepan'],
    bundles: ['주방용품', '그릇'],
  },
  {
    id: 'sports',
    label: '운동 용품',
    words: ['운동', '요가매트', '아령', '덤벨', '줄넘기', '자전거', '헬멧', '공', '라켓', '스키', '스노보드', '인라인', '골프', '배드민턴', '수영모', '물안경', 'yoga', 'dumbbell', 'bike'],
    bundles: ['운동용품', '운동기구'],
  },
  {
    id: 'household',
    label: '생활용품',
    words: ['휴지', '세제', '청소', '청소기', '걸레', '수건', '비누', '샴푸', '칫솔', '치약', '생필품', '방향제', '쓰레기봉투', 'towel', 'detergent'],
    bundles: ['생활용품', '청소용품', '욕실용품'],
  },
  {
    id: 'medicine',
    label: '약·구급',
    words: ['약', '구급', '구급상자', '반창고', '일회용밴드', '체온계', '파스', '연고', '마스크', '소독', '붕대', 'medicine', 'bandage', 'thermometer'],
    bundles: ['상비약', '구급상자', '약'],
  },
];

/** 글자에 들어 있는 물건 종류 id */
export function categoriesOf(text: string): string[] {
  const t = normalize(text);
  if (!t) return [];
  const ids: string[] = [];
  for (const c of CATEGORIES) {
    const hit = [...c.words, ...(c.bundles ?? [])].some((w) => {
      const n = normalize(w);
      return n.length <= 1 ? t === n : t.includes(n);
    });
    if (hit) ids.push(c.id);
  }
  return ids;
}

// '○○용품', '○○ 모음'처럼 끝나면 묶음 이름이에요
const BUNDLE_SUFFIX = /(용품|모음|세트|박스|상자|가방|파우치|류|함)$/;

/** 이 이름이 그 종류 물건을 담은 묶음 이름인지 ('수영용품', '충전기', '여행 파우치') */
export function isBundleName(name: string, categoryId: string): boolean {
  const n = normalize(name);
  const c = CATEGORIES.find((x) => x.id === categoryId);
  if (!n || !c) return false;
  if (n === normalize(c.label) || (c.bundles ?? []).some((b) => normalize(b) === n)) return true;
  return BUNDLE_SUFFIX.test(n) && categoriesOf(n).includes(categoryId);
}

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

/** 기록의 이름들(태그·다른 이름·메모·상자 글씨). 메모는 낱말 단위로 봐요 */
function namesOf(r: StashRecord): string[] {
  const memoWords = `${r.memo} ${r.labelText ?? ''}`.split(/[\s,·/]+/).filter(Boolean);
  return [...r.tags, ...(r.aliases ?? []), ...memoWords];
}

function recordCategories(r: StashRecord): Set<string> {
  const set = new Set<string>();
  for (const name of namesOf(r)) for (const id of categoriesOf(name)) set.add(id);
  return set;
}

// ── 비슷한 이름 (오타·초성) ──────────────────────────────

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

/** 한글을 자모로 풀어요 (이불 → ㅇㅣㅂㅜㄹ). 한글이 아닌 글자는 그대로 */
export function toJamo(s: string): string {
  let out = '';
  for (const ch of s) {
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) {
      out += ch;
      continue;
    }
    out += CHO[Math.floor(code / 588)] + JUNG[Math.floor((code % 588) / 28)] + JONG[code % 28];
  }
  return out;
}

/** 초성만 (겨울 이불 → ㄱㅇㅇㅂ) */
export function toChoseong(s: string): string {
  let out = '';
  for (const ch of s) {
    const code = ch.charCodeAt(0) - 0xac00;
    out += code >= 0 && code <= 11171 ? CHO[Math.floor(code / 588)] : ch;
  }
  return out;
}

const isChoseongOnly = (s: string) => s.length >= 2 && [...s].every((ch) => CHO.includes(ch));

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * 오타나 초성으로 적은 검색어에 맞는 저장된 이름 (최대 4개).
 * 예: '이볼' → '이불', 'ㄱㅇㅇㅂ' → '겨울 이불', '섬풍기' → '선풍기'
 */
export function similarNames(records: StashRecord[], query: string): string[] {
  const q = normalize(query);
  if (!q) return [];
  const names = new Map<string, number>();
  // NFKC가 초성 낱자(ㅅ)를 다른 코드로 바꿔서, 초성 검색은 정규화 전 글자로 봐요
  const raw = query.replace(/\s+/g, '');
  const choseong = isChoseongOnly(raw);
  const qj = toJamo(q);
  // 자모 3개 정도가 한 글자예요. 짧은 말은 1개, 길면 2개까지 틀려도 봐줘요
  const max = qj.length <= 6 ? 1 : 2;
  // 한 글자(자모 3개 이하)는 오타로 보기엔 너무 짧아서 엉뚱한 이름이 걸려요
  if (!choseong && qj.length < 4) return [];
  for (const r of records) {
    for (const name of [...r.tags, ...(r.aliases ?? [])]) {
      const n = normalize(name);
      if (!n || n === q) continue;
      let score: number | null = null;
      if (choseong) {
        const c = toChoseong(n);
        if (c.startsWith(raw)) score = 0;
        else if (c.includes(raw)) score = 1;
      } else {
        // 이름 전체와 띄어 쓴 낱말 각각을 봐요 ('이볼' → '겨울 이불')
        const parts = [n, ...name.split(/\s+/).map(normalize).filter((w) => w && w !== n)];
        const d = Math.min(...parts.map((p) => editDistance(qj, toJamo(p), max)));
        if (d <= max) score = d;
      }
      if (score !== null && (!names.has(name) || names.get(name)! > score)) names.set(name, score);
    }
  }
  return [...names.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([name]) => name)
    .slice(0, 4);
}

// ── 비슷한 물건이 모인 곳 ────────────────────────────────

export type PlaceGuess = {
  /** 같은 자리를 묶는 키 */
  key: string;
  location: string;
  spotId: string | null;
  cellId: string | null;
  /** 이 자리에 있는 같은 종류 물건 */
  records: StashRecord[];
  categoryId: string;
  /** "여름옷 2개 · 래시가드, 반바지" 또는 "‘수영용품’으로 묶어 넣었어요" */
  reason: string;
  /**
   * 이 자리에 검색어 종류를 묶어 넣은 기록 ('수영용품'). 있으면 검색한 물건이 그 안에 있을 가능성이 커서 먼저 보여줘요.
   * "여기 있었어요"를 누르면 새 기록 대신 이 묶음에 검색어를 더해요.
   */
  bundle: StashRecord | null;
};

export type Guesses = {
  /** 검색어가 어떤 종류인지 (없으면 빈 배열) */
  categories: string[];
  places: PlaceGuess[];
  /** 꺼내 쓰고 아직 안 넣은 같은 종류 물건 */
  takenOut: StashRecord[];
};

function placeKey(r: StashRecord) {
  return r.spotId ? `spot:${r.spotId}:${r.cellId ?? ''}` : `loc:${normalize(r.location)}`;
}

/** 받침에 맞춘 '로/으로' (ㄹ 받침은 '로') */
export function ro(word: string): string {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return '로';
  const jong = code % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
}

function shortName(r: StashRecord) {
  return r.tags[0] ?? r.aliases?.[0] ?? (r.memo.trim() || r.labelText || '');
}

/**
 * 검색어와 같은 종류의 물건이 모인 자리를 많이 모인 순서로 (최대 3곳).
 * 꺼내 쓰는 중인 물건도 원래 자리를 세요 (그 자리가 그 종류를 두는 곳이라서).
 * `rejected`는 "아니에요"를 누른 자리 키예요.
 */
export function guessPlaces(records: StashRecord[], query: string, rejected: string[] = []): Guesses {
  const categories = categoriesOf(query);
  if (categories.length === 0) return { categories, places: [], takenOut: [] };
  const wanted = new Set(categories);
  const complete = records.filter((r) => r.status === 'complete');

  const groups = new Map<
    string,
    { records: StashRecord[]; counts: Map<string, number>; latest: number; bundle: StashRecord | null }
  >();
  const takenOut: StashRecord[] = [];
  for (const r of complete) {
    const cats = [...recordCategories(r)].filter((c) => wanted.has(c));
    if (cats.length === 0) continue;
    if (r.takenOutAt) takenOut.push(r);
    if (!r.location.trim()) continue;
    const key = placeKey(r);
    const g = groups.get(key) ?? {
      records: [] as StashRecord[],
      counts: new Map<string, number>(),
      latest: 0,
      bundle: null as StashRecord | null,
    };
    g.records.push(r);
    if (!g.bundle && namesOf(r).some((n) => cats.some((c) => isBundleName(n, c)))) g.bundle = r;
    for (const c of cats) g.counts.set(c, (g.counts.get(c) ?? 0) + 1);
    g.latest = Math.max(g.latest, r.confirmedAt ?? 0, r.createdAt);
    groups.set(key, g);
  }

  const places: PlaceGuess[] = [...groups.entries()]
    .filter(([key]) => !rejected.includes(key))
    .map(([key, g]) => {
      // 이 자리에서 가장 많은 종류로 이유를 적어요. 같으면 검색어에 먼저 걸린 (더 구체적인) 종류
      const [categoryId, count] = [...g.counts.entries()].sort(
        (a, b) => b[1] - a[1] || categories.indexOf(a[0]) - categories.indexOf(b[0]),
      )[0];
      const first = g.records[0];
      const examples = [...new Set(g.records.map(shortName).filter(Boolean))].slice(0, 2).join(', ');
      const reason = g.bundle
        ? `‘${shortName(g.bundle)}’${ro(shortName(g.bundle))} 묶어 넣었어요`
        : `${categoryLabel(categoryId)} ${count}개${examples ? ` · ${examples}` : ''}`;
      return {
        key,
        location: first.location,
        spotId: first.spotId ?? null,
        cellId: first.cellId ?? null,
        records: g.records,
        categoryId,
        reason,
        bundle: g.bundle,
        // 묶음이 있는 자리가 먼저, 그다음 많이 모인 자리, 같으면 최근에 넣은 자리
        _score: (g.bundle ? 1000 : 0) + count * 10 + g.latest / 1e13,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 3)
    .map(({ _score, ...p }) => p);

  takenOut.sort((a, b) => (b.takenOutAt ?? 0) - (a.takenOutAt ?? 0));
  return { categories, places, takenOut: takenOut.slice(0, 3) };
}

/**
 * "여기 있었어요"를 누르면 그 자리에 검색어 이름으로 새 기록을 만들어요.
 * 다음부터는 바로 찾아요. 사진은 없고, 나중에 기록 화면에서 더할 수 있어요.
 */
export function learnedRecord(
  query: string,
  place: Pick<PlaceGuess, 'location' | 'spotId' | 'cellId'>,
  now = Date.now(),
): Partial<StashRecord> {
  return {
    tags: [query.trim()],
    location: place.location,
    spotId: place.spotId,
    cellId: place.cellId,
    status: 'complete',
    createdAt: now,
    confirmedAt: now,
  };
}

/**
 * 묶음에서 찾았으면 묶음 기록에 검색어를 태그로 더해요 ('수영용품'에 '물안경').
 * 새 기록을 만들지 않아서 묶음 사진과 함께 다음부터 바로 찾아요.
 */
export function learnIntoBundle(bundle: StashRecord, query: string, now = Date.now()): Partial<StashRecord> {
  const q = query.trim();
  const tags = bundle.tags.some((t) => normalize(t) === normalize(q)) ? bundle.tags : [...bundle.tags, q];
  return { tags, confirmedAt: now };
}
