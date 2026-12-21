import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rebasePhotoUri, rebaseRecords, rebaseRooms } from './photo-path.ts';
import type { Room, StashRecord } from './types.ts';

const OLD = 'file:///var/mobile/Containers/Data/Application/AAAA-1111/Documents/photos/';
const NOW = 'file:///var/mobile/Containers/Data/Application/BBBB-2222/Documents/photos/';

test('rebasePhotoUri: 업데이트로 앱 폴더가 바뀌면 지금 폴더로 맞춰요', () => {
  assert.equal(rebasePhotoUri(`${OLD}abc.jpg`, NOW), `${NOW}abc.jpg`);
});

test('rebasePhotoUri: 이미 지금 폴더면 그대로예요', () => {
  assert.equal(rebasePhotoUri(`${NOW}abc.jpg`, NOW), `${NOW}abc.jpg`);
});

test('rebasePhotoUri: 폴더 주소 끝에 /가 없어도 돼요', () => {
  assert.equal(rebasePhotoUri(`${OLD}abc.jpg`, NOW.slice(0, -1)), `${NOW}abc.jpg`);
});

test('rebasePhotoUri: Expo Go처럼 앱 폴더가 더 깊어도 맞춰요', () => {
  const old = 'file:///var/mobile/Containers/Data/Application/AAAA/Documents/ExponentExperienceData/@me/app/photos/x.jpg';
  const now = 'file:///var/mobile/Containers/Data/Application/CCCC/Documents/ExponentExperienceData/@me/app/photos/';
  assert.equal(rebasePhotoUri(old, now), `${now}x.jpg`);
});

test('rebasePhotoUri: 안드로이드 앱 폴더도 맞춰요', () => {
  const now = 'file:///data/user/0/com.example.app/files/photos/';
  assert.equal(rebasePhotoUri('file:///data/user/0/old.app/files/photos/x.jpg', now), `${now}x.jpg`);
});

test('rebasePhotoUri: 앱 사진 폴더가 아닌 주소와 빈 값은 건드리지 않아요', () => {
  assert.equal(rebasePhotoUri(null, NOW), null);
  assert.equal(rebasePhotoUri('data:image/jpeg;base64,AAAA', NOW), 'data:image/jpeg;base64,AAAA');
  assert.equal(rebasePhotoUri('file:///tmp/ImagePicker/x.jpg', NOW), 'file:///tmp/ImagePicker/x.jpg');
  assert.equal(rebasePhotoUri('https://example.com/photos/x.jpg', NOW), 'https://example.com/photos/x.jpg');
});

const record = (over: Partial<StashRecord>): StashRecord => ({
  id: 'r1',
  itemPhotoUri: null,
  locationPhotoUri: null,
  tags: [],
  memo: '',
  location: '',
  status: 'complete',
  createdAt: 0,
  confirmedAt: null,
  ...over,
});

test('rebaseRecords: 물건·위치 사진을 둘 다 맞추고 다른 값은 그대로 둬요', () => {
  const [r] = rebaseRecords([record({ itemPhotoUri: `${OLD}a.jpg`, locationPhotoUri: `${OLD}b.jpg`, memo: '겨울 이불' })], NOW);
  assert.equal(r.itemPhotoUri, `${NOW}a.jpg`);
  assert.equal(r.locationPhotoUri, `${NOW}b.jpg`);
  assert.equal(r.memo, '겨울 이불');
});

test('rebaseRecords: 바꿀 게 없으면 같은 객체를 돌려줘요', () => {
  const r = record({ itemPhotoUri: `${NOW}a.jpg` });
  assert.equal(rebaseRecords([r], NOW)[0], r);
});

test('rebaseRooms: 방 사진도 맞춰요', () => {
  const rooms: Room[] = [
    { id: 'room1', name: '안방', mode: 'photo', photoUri: `${OLD}room.jpg`, createdAt: 0 },
    { id: 'room2', name: '창고', mode: 'drawing', photoUri: null, createdAt: 0 },
  ];
  const [a, b] = rebaseRooms(rooms, NOW);
  assert.equal(a.photoUri, `${NOW}room.jpg`);
  assert.equal(b, rooms[1]);
});
