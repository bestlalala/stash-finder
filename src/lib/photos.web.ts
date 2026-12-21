// 웹에서는 카메라가 data URI를 줘요. 브라우저 저장 공간이 작아서 웹은 테스트용으로만 써요.
export async function persistPhoto(uri: string, _id: string): Promise<string> {
  return uri;
}

export function deletePhoto(_uri: string | null | undefined) {}

/** 웹은 사진을 data URI로 들고 있어서 맞출 폴더가 없어요 */
export function photosDir(): string | null {
  return null;
}
