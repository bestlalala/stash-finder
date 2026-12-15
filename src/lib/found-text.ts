/** 마지막 글자에 받침이 있으면 '이에요', 없으면 '예요'. 한글이 아니면(숫자·영어) '이에요'로 둬요 */
export function ieyo(word: string): string {
  const code = word.trim().charCodeAt(word.trim().length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 === 0 ? '예요' : '이에요';
  return '이에요';
}

/**
 * '✓ 찾았어요'를 눌렀을 때 한 줄. 사용자 입장의 말로, 넣어둔 기간을 살려요.
 * 예: '찾았다! 4개월 전에 넣어둔 겨울 이불이에요'. ago는 timeAgo(넣은 날) 결과예요.
 */
export function foundLine(name: string | null, ago: string): string {
  name = name ?? '물건';
  const when = ago === '오늘' ? '오늘' : `${ago}에`;
  return `찾았다! ${when} 넣어둔 ${name}${ieyo(name)}`;
}
