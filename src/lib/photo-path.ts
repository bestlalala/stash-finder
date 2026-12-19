import type { Room, StashRecord } from './types';

/**
 * 앱 사진 폴더의 사진 경로를 지금 사진 폴더 기준으로 다시 맞춰요.
 *
 * iOS는 앱을 업데이트하거나 기기를 복원하면 앱 폴더 경로
 * (…/Application/<UUID>/Documents/)가 바뀔 수 있어요. 사진 파일은 그대로 있어도
 * 저장해 둔 전체 경로가 틀어져서 사진이 안 보이게 돼요.
 * 그래서 불러올 때 `…/photos/<파일이름>`이면 파일 이름만 떼어 지금 폴더에 붙여요.
 *
 * `photosDir`는 지금 사진 폴더 주소예요 (끝의 / 유무는 상관없어요).
 * 앱 사진 폴더가 아닌 주소(data:, 사진첩 등)는 그대로 둬요.
 */
export function rebasePhotoUri(uri: string | null, photosDir: string): string | null {
  if (!uri) return uri;
  const dir = photosDir.endsWith('/') ? photosDir : `${photosDir}/`;
  if (uri.startsWith(dir)) return uri;
  // 앱은 persistPhoto로 복사한 사진만 저장하고, 그 사진은 모두 `<앱 폴더>/photos/<id>.jpg`예요
  const m = /^file:\/\/.+\/photos\/([^/?#]+)$/.exec(uri);
  return m ? dir + m[1] : uri;
}

export function rebaseRecords(records: StashRecord[], photosDir: string): StashRecord[] {
  return records.map((r) => {
    const item = rebasePhotoUri(r.itemPhotoUri, photosDir);
    const location = rebasePhotoUri(r.locationPhotoUri, photosDir);
    return item === r.itemPhotoUri && location === r.locationPhotoUri
      ? r
      : { ...r, itemPhotoUri: item, locationPhotoUri: location };
  });
}

export function rebaseRooms(rooms: Room[], photosDir: string): Room[] {
  return rooms.map((room) => {
    const photo = rebasePhotoUri(room.photoUri, photosDir);
    return photo === room.photoUri ? room : { ...room, photoUri: photo };
  });
}
