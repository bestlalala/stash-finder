/** 앱과 서버(/api/tag)가 함께 쓰는 AI 태깅 결과 모양 */

/**
 * - items: 물건 자체가 보여요 (펼쳐 놓은 옷, 선풍기 등)
 * - container: 닫힌 상자·가방·수납함이라 안이 안 보여요 → 메모가 꼭 필요해요
 * - place: 수납장·선반 같은 위치 사진이에요
 */
export type PhotoKind = 'items' | 'container' | 'place';

export type TagResult = {
  kind: PhotoKind;
  /** 사진에서 실제로 보이는 것만 (한국어 일상어) */
  tags: string[];
  /** 같은 물건의 다른 이름 (예: 전기장판 → 전기요, 온수매트). 화면엔 안 보이고 검색에만 써요 */
  aliases: string[];
  /** 상자·가방에 적힌 글씨. 없으면 빈 문자열 */
  labelText: string;
  /** 안 보이는 내용물 추측. 자동으로 붙이지 않고, 눌러야 들어가요 */
  guesses: string[];
  /** 사용자에게 메모를 권하는 한 문장 (해요체). 권할 필요 없으면 빈 문자열 */
  memoPrompt: string;
  /** 서버가 한도를 세는 경우에만 와요. 이번 달 사용량과 한도(플러스는 limit null) */
  usage?: TagUsage;
};

export type TagUsage = { used: number; limit: number | null };

export type TagRequest = {
  /** JPEG base64 (data: 접두어 없이) */
  image: string;
  /** 기기마다 한 번 만드는 임의 id. 서버 사용량 제한용 */
  installId: string;
  /** 태그·메모 권유를 쓸 언어 ('ko' | 'en'). 없거나 모르는 값이면 한국어 */
  language?: string;
};

export type TagErrorCode =
  | 'not_configured'
  | 'bad_request'
  | 'unauthorized'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'service_busy'
  | 'ai_error'
  | 'refused';
