/**
 * 저장된 위치 글자("안방 › 서랍장 › 2단 왼쪽")를 화면에서 크게 보여줄 마지막 칸과 그 앞 경로로 나눠요.
 * 비어 있으면 null (위치 미정).
 */
export function splitPlace(location: string): { path: string; last: string } | null {
  const parts = location
    .split('›')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1];
  return { path: parts.slice(0, -1).join(' › '), last };
}
