/**
 * 사진 → 물건 태그.
 *
 * 지금은 예시 태그를 돌려주는 임시 구현이에요. 실제 AI를 붙일 때는
 * 서버 함수(예: Supabase Edge Function)가 비전 LLM API를 호출하고,
 * 이 함수는 그 서버에 사진을 보내 결과만 받도록 바꿔요.
 * API 키는 절대 앱 안에 넣지 않아요.
 */
export const TAGGER_IS_MOCK = true;

const SAMPLE_SETS = [
  ['전기장판', '겨울 이불', '극세사 담요'],
  ['캠핑 의자', '캠핑 랜턴', '코펠'],
  ['선풍기', '여름 이불'],
  ['크리스마스 트리', '전구 장식'],
  ['여권', '보증서', '서류 파일'],
  ['드라이버 세트', '여분 나사', '전선'],
  ['패딩', '목도리', '장갑'],
];

export async function suggestTags(_photoUri: string): Promise<string[]> {
  await new Promise((r) => setTimeout(r, 600));
  return SAMPLE_SETS[Math.floor(Math.random() * SAMPLE_SETS.length)];
}
