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

// ── 물건 종류 사전 + 수납 지식 ────────────────────────────

/** 수납장 그림 프리셋 id (lib/furniture.ts). 바꾸면 안 되는 id라 글자로 적어 둬요 */
type PresetId =
  | 'closet-inner' | 'wardrobe-inner' | 'closet' | 'wardrobe'
  | 'drawers-3' | 'drawers-4' | 'drawers-5' | 'drawers-wide'
  | 'shelf-2' | 'shelf-3' | 'shelf-4' | 'cubby-6' | 'cabinet' | 'underbed' | 'top-shelf'
  | 'tall-cabinet' | 'shoe' | 'sink-base' | 'hanger' | 'tv-stand' | 'boxes-3';

const DRAWERS: PresetId[] = ['drawers-3', 'drawers-4', 'drawers-5', 'drawers-wide'];

export type Category = {
  id: string;
  label: string;
  words: string[];
  /**
   * 하나하나 적기 번거로워 묶어서 넣을 때 쓰는 이름 ('수영용품', '충전기', '화장품').
   * 이 이름의 기록은 그 종류 물건을 담은 묶음으로 보고, 검색한 물건이 그 안에 있을 거라고 먼저 추천해요.
   */
  bundles?: string[];
  // ── 수납 지식: 집집마다 비슷한 "보통 이렇게 둬요" ──
  /** 보통 두는 수납장 모양 */
  presets?: PresetId[];
  /** 보통 두는 곳 이름. 우리 집 방·수납장 이름에 들어 있으면 그곳을 추천해요 */
  places?: string[];
  /** 같이 두는 경우가 많은 종류 */
  with?: string[];
  /** 꺼내는 달 (1~12). 계절 정리 알림과 AI 추론에 써요 */
  outMonths?: number[];
  /** 정리 팁 한 줄 */
  tip?: string;
};

/**
 * 집에서 오래 넣어 두는 물건의 종류와 수납 상식. label은 "여름옷 2개 · 래시가드"처럼 화면에 나와요.
 * 한 낱말이 여러 종류에 들어가도 돼요 (내복: 겨울옷·아이 용품).
 * 1글자 낱말은 정확히 같을 때만, 2글자 이상은 포함되면 맞다고 봐요.
 * 같은 데이터를 AI 검색 도움(#120)에도 넘겨요.
 */
export const CATEGORIES: Category[] = [
  {
    id: 'winter-clothes',
    label: '겨울옷',
    words: ['겨울옷', '패딩', '롱패딩', '코트', '니트', '스웨터', '목도리', '머플러', '장갑', '털장갑', '털모자', '비니', '내복', '히트텍', '기모', '플리스', '후리스', '부츠', '귀마개', '넥워머', '핫팩', 'coat', 'sweater', 'scarf', 'gloves', 'jacket'],
    bundles: ['겨울옷', '겨울용품', '방한용품'],
    presets: ['underbed', 'closet-inner', 'closet', 'top-shelf', 'boxes-3', 'wardrobe-inner'],
    places: ['침대밑', '벙커', '붙박이장', '옷장', '드레스룸', '이불장', '리빙박스', '압축팩'],
    with: ['between-season', 'bedding'],
    outMonths: [11],
    tip: '압축팩에 넣기 전에 펼쳐서 한 장 찍어 두세요. 가방에 번호를 붙이면 꺼내지 않고도 찾아요.',
  },
  {
    id: 'between-season',
    label: '간절기 옷',
    words: ['간절기', '가디건', '카디건', '트렌치코트', '바람막이', '경량패딩', '얇은니트', '조끼', '봄옷', '가을옷', '야상', '자켓', '재킷'],
    bundles: ['간절기옷', '봄옷', '가을옷'],
    presets: ['wardrobe-inner', 'closet-inner', 'hanger', ...DRAWERS],
    places: ['옷장', '드레스룸', '행거', '붙박이장', '서랍장'],
    with: ['winter-clothes', 'summer-clothes', 'clothes'],
    outMonths: [3, 9],
    tip: '간절기 옷은 옷장 안쪽에 두고, 철이 바뀔 때 겨울옷·여름옷과 자리를 바꿔요.',
  },
  {
    id: 'summer-clothes',
    label: '여름옷',
    words: ['여름옷', '반팔', '반바지', '민소매', '나시', '린넨', '수영복', '래시가드', '비키니', '샌들', '쿨토시', '선캡', 'swimsuit', 'shorts', 'swimwear'],
    bundles: ['여름옷'],
    presets: ['underbed', 'closet-inner', 'boxes-3', ...DRAWERS],
    places: ['침대밑', '벙커', '붙박이장', '옷장', '드레스룸', '리빙박스', '서랍장'],
    with: ['swim', 'between-season'],
    outMonths: [5, 6],
    tip: '철 지난 여름옷은 종류별로 가방에 나눠 "여름옷 1번 가방"처럼 기록해요.',
  },
  {
    id: 'swim',
    label: '수영 용품',
    words: ['수영', '수영복', '수영모', '물안경', '래시가드', '튜브', '구명조끼', '오리발', '아쿠아슈즈', '스노클', '비치타월', '물놀이', 'swim', 'goggles'],
    bundles: ['수영용품', '수영가방', '물놀이용품'],
    presets: ['boxes-3', 'closet-inner', 'top-shelf', 'cabinet'],
    places: ['욕실', '베란다', '창고', '드레스룸', '리빙박스'],
    with: ['summer-clothes', 'travel'],
    outMonths: [6, 7],
    tip: '물놀이 용품은 한 가방에 모아 "수영용품"으로 기록하면 하나하나 적지 않아도 찾아요.',
  },
  {
    id: 'beauty',
    label: '화장품',
    words: ['화장품', '스킨', '토너', '로션', '에센스', '세럼', '수분크림', '선크림', '썬크림', '립스틱', '립밤', '틴트', '파운데이션', '마스카라', '아이섀도', '향수', '매니큐어', '네일', '클렌징', '마스크팩', '화장솜', '메이크업', 'cosmetics', 'makeup', 'lipstick', 'perfume'],
    bundles: ['화장품', '화장품샘플', '메이크업', '화장품파우치'],
    presets: ['drawers-3', 'cabinet', 'cubby-6'],
    places: ['화장대', '욕실', '서랍', '파우치'],
    with: ['travel', 'medicine'],
    tip: '샘플·여분 화장품은 한 상자에 모아 "화장품"으로 기록해요.',
  },
  {
    id: 'clothes',
    label: '옷',
    words: ['옷', '의류', '셔츠', '바지', '청바지', '치마', '스커트', '원피스', '점퍼', '티셔츠', '맨투맨', '후드', '양말', '속옷', '정장', '넥타이', '벨트', '스카프', '모자', 'clothes', 'shirt', 'pants'],
    bundles: ['옷', '의류'],
    presets: ['wardrobe-inner', 'closet-inner', 'hanger', 'wardrobe', 'closet', ...DRAWERS],
    places: ['옷장', '드레스룸', '서랍장', '행거', '붙박이장'],
  },
  {
    id: 'kids',
    label: '아이 용품',
    words: ['아기', '유아', '아동', '아이옷', '애기', '기저귀', '젖병', '장난감', '내복', '유모차', '카시트', '아기띠', '턱받이', '이유식', '레고', '인형', 'baby', 'toy', 'toys'],
    bundles: ['아기용품', '아이용품', '유아용품', '아기옷', '아이옷', '장난감'],
    presets: ['boxes-3', 'closet-inner', 'underbed', 'top-shelf', 'cubby-6'],
    places: ['아이방', '리빙박스', '붙박이장', '창고', '침대밑'],
    with: ['clothes', 'winter-clothes'],
    tip: '작아진 아이 옷은 치수별로 가방에 나눠 "아이 옷 110"처럼 기록해요.',
  },
  {
    id: 'bedding',
    label: '침구',
    words: ['이불', '베개', '담요', '침구', '침대패드', '매트리스패드', '토퍼', '매트리스', '침대시트', '이불커버', '베개커버', '극세사', '차렵', '전기장판', '전기요', '온수매트', 'blanket', 'pillow', 'duvet', 'comforter'],
    bundles: ['침구', '이불'],
    presets: ['closet-inner', 'closet', 'underbed', 'top-shelf'],
    places: ['붙박이장', '이불장', '침대밑', '벙커', '옷장'],
    with: ['winter-clothes', 'seasonal-appliances'],
    outMonths: [5, 10],
    tip: '계절 이불은 압축팩째 찍고 "겨울 이불 퀸"처럼 크기까지 적어 두세요.',
  },
  {
    id: 'seasonal-appliances',
    label: '계절 가전',
    words: ['선풍기', '서큘레이터', '히터', '난로', '온풍기', '가습기', '제습기', '전기장판', '전기요', '온수매트', '에어컨', '냉풍기', 'fan', 'heater', 'humidifier'],
    presets: ['top-shelf', 'tall-cabinet', 'closet'],
    places: ['창고', '다용도실', '베란다', '붙박이장', '팬트리'],
    with: ['bedding'],
    outMonths: [6, 11],
    tip: '선풍기·히터는 상자에 넣고 리모컨·설명서도 같이 넣어 두세요.',
  },
  {
    id: 'camping',
    label: '캠핑·아웃도어',
    words: ['캠핑', '텐트', '타프', '랜턴', '버너', '코펠', '침낭', '캠핑의자', '아이스박스', '쿨러', '돗자리', '등산', '등산스틱', '낚시', '그늘막', '해먹', 'camping', 'tent', 'lantern'],
    bundles: ['캠핑용품', '캠핑장비', '캠핑박스', '등산용품'],
    presets: ['top-shelf', 'tall-cabinet', 'shelf-3', 'shelf-4'],
    places: ['창고', '베란다', '다용도실', '트렁크', '현관'],
    with: ['travel', 'sports'],
    tip: '캠핑 장비는 박스별로 "캠핑 1번 박스(버너·코펠)"처럼 기록해요.',
  },
  {
    id: 'travel',
    label: '여행 용품',
    words: ['여행', '캐리어', '여행가방', '파우치', '여권', '목베개', '멀티어댑터', '돼지코', '보조배터리', 'luggage', 'suitcase', 'passport'],
    bundles: ['여행용품', '여행가방', '캐리어'],
    presets: ['top-shelf', 'closet', 'tall-cabinet', 'wardrobe'],
    places: ['붙박이장', '옷장', '창고', '드레스룸', '다용도실'],
    with: ['camping', 'beauty', 'electronics'],
    tip: '캐리어 안에 여행 파우치·어댑터를 넣어 두고 캐리어 하나로 기록해요.',
  },
  {
    id: 'holiday',
    label: '명절·장식',
    words: ['크리스마스', '트리', '오너먼트', '장식', '명절', '제기', '한복', '할로윈', '가랜드', '풍선', '생일', '파티', 'christmas', 'ornament', 'decoration'],
    bundles: ['명절용품', '크리스마스용품', '장식', '파티용품'],
    presets: ['top-shelf', 'tall-cabinet', 'closet'],
    places: ['창고', '베란다', '붙박이장', '다용도실'],
    outMonths: [1, 9, 12],
    tip: '1년에 한 번 쓰는 장식은 상자 겉에 내용을 적고 상자째 찍어 두세요.',
  },
  {
    id: 'documents',
    label: '서류',
    words: ['서류', '보증서', '계약서', '영수증', '등본', '증명서', '통장', '여권', '설명서', '매뉴얼', '졸업장', '상장', '앨범', '편지', 'documents', 'warranty', 'manual'],
    bundles: ['서류', '서류파일', '서류함'],
    presets: [...DRAWERS, 'cabinet', 'shelf-4', 'tv-stand'],
    places: ['서재', '책장', '책상', '서랍', '거실장'],
    with: ['valuables'],
    tip: '보증서·설명서는 가전별로 한 파일에 모아 "가전 보증서"로 기록해요.',
  },
  {
    id: 'valuables',
    label: '귀중품',
    words: ['도장', '인감', '보조키', '차키', '스페어키', '열쇠', '통장', '반지', '목걸이', '귀걸이', '시계', '상품권', '금', '현금', '여권'],
    bundles: ['귀중품', '중요한것'],
    presets: [...DRAWERS, 'cabinet'],
    places: ['안방', '서랍', '화장대', '금고'],
    with: ['documents'],
    tip: '도장·통장·보조키처럼 급할 때 찾는 건 한곳에 모아 두고 가족에게도 알려 두세요.',
  },
  {
    id: 'spares',
    label: '소모품·예비품',
    words: ['건전지', '배터리', '전구', '형광등', '퓨즈', '필터', '리필', '정수기필터', '손전등', '여분', '예비'],
    bundles: ['소모품', '예비품', '건전지'],
    presets: ['tv-stand', ...DRAWERS, 'shoe', 'cabinet'],
    places: ['거실장', '서랍', '신발장', '다용도실', '팬트리'],
    with: ['electronics', 'tools'],
    tip: '건전지·전구는 한 상자에 모아 리모컨 가까이 두면 고장 났을 때 바로 찾아요.',
  },
  {
    id: 'tools',
    label: '공구·부품',
    words: ['공구', '드라이버', '망치', '렌치', '스패너', '나사', '못', '드릴', '줄자', '펜치', '니퍼', '부품', '볼트', '너트', '실리콘', '글루건', '사포', 'tool', 'tools', 'screwdriver', 'hammer'],
    bundles: ['공구', '공구함', '공구상자'],
    presets: ['shoe', 'tall-cabinet', 'cabinet', 'sink-base'],
    places: ['베란다', '다용도실', '신발장', '창고', '현관'],
    with: ['spares'],
    tip: '공구는 공구함 하나에 모으고, 여분 나사·부품은 작은 통에 나눠 담아요.',
  },
  {
    id: 'electronics',
    label: '전자기기·케이블',
    words: ['케이블', '충전기', '어댑터', '이어폰', '헤드폰', '배터리', '건전지', '리모컨', '멀티탭', '공유기', '마우스', '키보드', '보조배터리', '공기계', '카메라', 'cable', 'charger', 'battery'],
    bundles: ['충전기', '케이블', '전선', '충전선', '전자기기'],
    presets: ['tv-stand', ...DRAWERS, 'cabinet'],
    places: ['거실장', '서랍', '책상', '서재'],
    with: ['spares'],
    tip: '충전기·케이블은 지퍼백에 나눠 담고 "충전기"로 묶어 기록해요.',
  },
  {
    id: 'kitchen',
    label: '주방 용품',
    words: ['냄비', '프라이팬', '그릇', '접시', '컵', '수저', '젓가락', '밀폐용기', '보온병', '도시락', '텀블러', '찜기', '믹서', '에어프라이어', '주방', 'frying pan', 'saucepan'],
    bundles: ['주방용품', '그릇'],
    presets: ['sink-base', 'top-shelf', 'cabinet'],
    places: ['주방', '싱크대', '상부장', '다용도실', '팬트리'],
  },
  {
    id: 'sports',
    label: '운동 용품',
    words: ['운동', '요가매트', '아령', '덤벨', '줄넘기', '자전거', '헬멧', '공', '라켓', '스키', '스노보드', '인라인', '골프', '배드민턴', '수영모', '물안경', 'yoga', 'dumbbell', 'bike'],
    bundles: ['운동용품', '운동기구'],
    presets: ['tall-cabinet', 'shoe', 'boxes-3'],
    places: ['베란다', '현관', '창고', '다용도실'],
    with: ['camping'],
  },
  {
    id: 'household',
    label: '생활용품',
    words: ['휴지', '세제', '청소', '청소기', '걸레', '수건', '비누', '샴푸', '칫솔', '치약', '생필품', '방향제', '쓰레기봉투', 'towel', 'detergent'],
    bundles: ['생활용품', '청소용품', '욕실용품'],
    presets: ['sink-base', 'tall-cabinet', 'cabinet'],
    places: ['다용도실', '욕실', '베란다', '팬트리'],
    tip: '휴지·세제 여분은 다용도실 한 칸에 모아 두면 떨어졌을 때 바로 찾아요.',
  },
  {
    id: 'medicine',
    label: '약·구급',
    words: ['약', '구급', '구급상자', '반창고', '일회용밴드', '체온계', '파스', '연고', '마스크', '소독', '붕대', 'medicine', 'bandage', 'thermometer'],
    bundles: ['상비약', '구급상자', '약'],
    presets: ['cabinet', ...DRAWERS, 'tv-stand', 'top-shelf'],
    places: ['거실장', '주방', '서랍', '안방'],
    with: ['household'],
    tip: '상비약은 구급상자 하나에 모아 가족 모두 아는 곳에 둬요.',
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

/**
 * 추천 근거
 * - bundle: 검색어 종류를 묶어 넣은 기록이 있는 자리 ('수영용품')
 * - same: 같은 종류 물건이 모인 자리
 * - related: 같이 두는 경우가 많은 종류가 모인 자리 (건전지 → 리모컨)
 * - typical: 아직 기록은 없지만 보통 그 종류를 두는 우리 집 수납장 (겨울옷 → 침대 밑 서랍)
 */
export type GuessKind = 'bundle' | 'same' | 'related' | 'typical';

export type PlaceGuess = {
  /** 같은 자리를 묶는 키 */
  key: string;
  kind: GuessKind;
  location: string;
  spotId: string | null;
  cellId: string | null;
  /** 이 자리에 있는 같은(또는 같이 두는) 종류 물건. typical이면 비어 있어요 */
  records: StashRecord[];
  categoryId: string;
  /** "여름옷 2개 · 래시가드, 반바지", "‘수영용품’으로 묶어 넣었어요", "보통 겨울옷을 두는 곳이에요" */
  reason: string;
  /**
   * 이 자리에 검색어 종류를 묶어 넣은 기록 ('수영용품'). 있으면 검색한 물건이 그 안에 있을 가능성이 커서 먼저 보여줘요.
   * "여기 있었어요"를 누르면 새 기록 대신 이 묶음에 검색어를 더해요.
   */
  bundle: StashRecord | null;
};

/** 우리 집 수납장 (보통 두는 곳을 찾을 때 써요) */
export type HomeSpot = { id: string; name: string; roomName: string; furniture?: string | null };

export type Guesses = {
  /** 검색어가 어떤 종류인지 (없으면 빈 배열) */
  categories: string[];
  places: PlaceGuess[];
  /** 꺼내 쓰고 아직 안 넣은 같은 종류 물건 */
  takenOut: StashRecord[];
  /** 그 종류 정리 팁 한 줄 */
  tip: string | null;
  /** 보통 두는 곳 이름 ("침대 밑", "벙커"). 우리 집에서 찾은 곳이 없을 때 보여줘요 */
  usualPlaces: string[];
};

function placeKey(r: StashRecord) {
  return r.spotId ? `spot:${r.spotId}:${r.cellId ?? ''}` : `loc:${normalize(r.location)}`;
}

function jongOf(word: string): number | null {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  return code < 0 || code > 11171 ? null : code % 28;
}

/** 받침에 맞춘 '로/으로' (ㄹ 받침은 '로') */
export function ro(word: string): string {
  const jong = jongOf(word);
  return jong === null || jong === 0 || jong === 8 ? '로' : '으로';
}

/** 받침에 맞춘 '을/를' */
export function eul(word: string): string {
  const jong = jongOf(word);
  return jong === null || jong === 0 ? '를' : '을';
}

function shortName(r: StashRecord) {
  return r.tags[0] ?? r.aliases?.[0] ?? (r.memo.trim() || r.labelText || '');
}

/** "침대밑" 같은 사전 낱말을 화면에 띄어 써서 보여줘요 */
const SPACED: Record<string, string> = { 침대밑: '침대 밑' };

const MAX_PLACES = 4;

/**
 * 검색어 종류로 "여기 있지 않을까요?"를 골라요 (최대 4곳).
 * 1. 묶어 넣은 자리 → 2. 같은 종류가 많이 모인 자리 → 3. 같이 두는 종류가 모인 자리 → 4. 보통 그 종류를 두는 우리 집 수납장
 * 꺼내 쓰는 중인 물건도 원래 자리를 세요 (그 자리가 그 종류를 두는 곳이라서).
 * `rejected`는 "아니에요"를 누른 자리 키예요.
 */
export function guessPlaces(
  records: StashRecord[],
  query: string,
  rejected: string[] = [],
  home: HomeSpot[] = [],
): Guesses {
  const categories = categoriesOf(query);
  if (categories.length === 0) return { categories, places: [], takenOut: [], tip: null, usualPlaces: [] };
  const wanted = new Set(categories);
  const knowledge = categories.map((id) => CATEGORIES.find((c) => c.id === id)!);
  const related = new Set(knowledge.flatMap((c) => c.with ?? []).filter((id) => !wanted.has(id)));
  const complete = records.filter((r) => r.status === 'complete');

  type Group = { records: StashRecord[]; counts: Map<string, number>; latest: number; bundle: StashRecord | null };
  const newGroup = (): Group => ({ records: [], counts: new Map(), latest: 0, bundle: null });
  const groups = new Map<string, Group>();
  const relGroups = new Map<string, Group>();
  const takenOut: StashRecord[] = [];
  for (const r of complete) {
    const all = [...recordCategories(r)];
    const cats = all.filter((c) => wanted.has(c));
    const rel = cats.length === 0 ? all.filter((c) => related.has(c)) : [];
    if (cats.length === 0 && rel.length === 0) continue;
    if (cats.length > 0 && r.takenOutAt) takenOut.push(r);
    if (!r.location.trim()) continue;
    const key = placeKey(r);
    const target = cats.length > 0 ? groups : relGroups;
    const g = target.get(key) ?? newGroup();
    g.records.push(r);
    if (cats.length > 0 && !g.bundle && namesOf(r).some((n) => cats.some((c) => isBundleName(n, c)))) g.bundle = r;
    for (const c of cats.length > 0 ? cats : rel) g.counts.set(c, (g.counts.get(c) ?? 0) + 1);
    g.latest = Math.max(g.latest, r.confirmedAt ?? 0, r.createdAt);
    target.set(key, g);
  }

  const toGuess = (key: string, g: Group, kind: GuessKind) => {
    // 이 자리에서 가장 많은 종류로 이유를 적어요. 같으면 검색어에 먼저 걸린 (더 구체적인) 종류
    const [categoryId, count] = [...g.counts.entries()].sort(
      (a, b) => b[1] - a[1] || categories.indexOf(a[0]) - categories.indexOf(b[0]),
    )[0];
    const first = g.records[0];
    const examples = [...new Set(g.records.map(shortName).filter(Boolean))].slice(0, 2).join(', ');
    const reason =
      kind === 'bundle'
        ? `‘${shortName(g.bundle!)}’${ro(shortName(g.bundle!))} 묶어 넣었어요`
        : kind === 'related'
          ? `${examples} · 같이 두는 경우가 많아요`
          : `${categoryLabel(categoryId)} ${count}개${examples ? ` · ${examples}` : ''}`;
    // 묶음 > 같은 종류 > 같이 두는 종류. 같으면 많이 모인 자리, 그다음 최근에 넣은 자리
    const base = kind === 'bundle' ? 3000 : kind === 'same' ? 2000 : 1000;
    return {
      key,
      kind,
      location: first.location,
      spotId: first.spotId ?? null,
      cellId: first.cellId ?? null,
      records: g.records,
      categoryId,
      reason,
      bundle: kind === 'bundle' ? g.bundle : null,
      score: base + count * 10 + g.latest / 1e13,
    };
  };

  const found = [
    ...[...groups.entries()].map(([key, g]) => toGuess(key, g, g.bundle ? 'bundle' : 'same')),
    ...[...relGroups.entries()].filter(([key]) => !groups.has(key)).map(([key, g]) => toGuess(key, g, 'related')),
  ]
    .filter((p) => !rejected.includes(p.key))
    .sort((a, b) => b.score - a.score);

  // 아직 기록은 없지만 보통 그 종류를 두는 우리 집 수납장 (모양이 같거나 이름에 '벙커', '침대 밑' 같은 말이 있으면)
  const usedSpots = new Set(found.map((p) => p.spotId).filter(Boolean));
  const typical = home
    .filter((s) => !usedSpots.has(s.id) && !rejected.includes(`spot:${s.id}:`))
    .map((s) => {
      let best: { categoryId: string; score: number } | null = null;
      for (const c of knowledge) {
        const name = normalize(s.name);
        const room = normalize(s.roomName);
        let score = 0;
        if (s.furniture && (c.presets ?? []).includes(s.furniture as PresetId)) score += 2;
        if ((c.places ?? []).some((p) => name.includes(normalize(p)))) score += 2;
        else if ((c.places ?? []).some((p) => room.includes(normalize(p)))) score += 1;
        if (score > 0 && (!best || score > best.score)) best = { categoryId: c.id, score };
      }
      return best ? { spot: s, ...best } : null;
    })
    .filter((x): x is { spot: HomeSpot; categoryId: string; score: number } => x !== null)
    .sort((a, b) => b.score - a.score)
    .map(({ spot, categoryId, score }) => {
      const label = categoryLabel(categoryId);
      return {
        key: `spot:${spot.id}:`,
        kind: 'typical' as const,
        location: spot.roomName ? `${spot.roomName} › ${spot.name}` : spot.name,
        spotId: spot.id,
        cellId: null,
        records: [],
        categoryId,
        reason: `보통 ${label}${eul(label)} 두는 곳이에요`,
        bundle: null,
        score,
      };
    });

  // 기록으로 찾은 곳 최대 3곳, 남는 자리는 보통 두는 곳으로 채워요
  const fromRecords = found.slice(0, 3);
  const places: PlaceGuess[] = [...fromRecords, ...typical]
    .slice(0, MAX_PLACES)
    .map(({ score: _score, ...p }) => p);

  takenOut.sort((a, b) => (b.takenOutAt ?? 0) - (a.takenOutAt ?? 0));
  const tip = knowledge.find((c) => c.tip)?.tip ?? null;
  const usualPlaces = (knowledge[0].places ?? []).slice(0, 3).map((p) => SPACED[p] ?? p);
  return { categories, places, takenOut: takenOut.slice(0, 3), tip, usualPlaces };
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
