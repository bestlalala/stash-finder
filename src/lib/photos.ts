import { Directory, File, Paths } from 'expo-file-system';

/** 지금 앱 사진 폴더 주소. 앱 업데이트 뒤 바뀔 수 있어서 저장된 경로를 이 기준으로 맞춰요 (photo-path.ts) */
export function photosDir(): string | null {
  try {
    return new Directory(Paths.document, 'photos').uri;
  } catch {
    // 폴더 주소를 못 얻어도 기록 불러오기는 막지 않아요 (경로만 안 맞춰요)
    return null;
  }
}

// 카메라가 준 사진은 임시 폴더에 있어서, 앱 폴더로 복사해 둬야 사라지지 않아요.
export async function persistPhoto(uri: string, id: string): Promise<string> {
  const dir = new Directory(Paths.document, 'photos');
  dir.create({ idempotent: true, intermediates: true });
  const target = new File(dir, `${id}.jpg`);
  if (target.exists) target.delete();
  await new File(uri).copy(target);
  return target.uri;
}

// 기록을 지울 때 앱 폴더에 복사해 둔 사진도 지워요. 앱 폴더 밖(사진첩 등) 파일은 건드리지 않아요.
export function deletePhoto(uri: string | null | undefined) {
  if (!uri || !uri.startsWith(Paths.document.uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // 이미 없거나 지울 수 없으면 그냥 넘어가요
  }
}
