import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  attachPhotos,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  backupErrorMessage,
  buildManifest,
  isEmptyPlan,
  mergePlaces,
  mergeRecords,
  mergeWanted,
  parseManifest,
  photoNameOf,
  planRestore,
  restoreConfirmText,
  restoreDoneText,
  type BackupContent,
} from './backup.ts';
import type { Room, Spot, StashRecord, WantedItem } from './types.ts';

const DIR = 'file:///var/mobile/Containers/Data/Application/AAAA/Documents/photos/';
const NEW_DIR = 'file:///data/user/0/app/files/photos/';

const record = (id: string, over: Partial<StashRecord> = {}): StashRecord => ({
  id,
  itemPhotoUri: null,
  locationPhotoUri: null,
  tags: ['이불'],
  memo: '',
  location: '안방',
  status: 'complete',
  createdAt: 100,
  confirmedAt: null,
  ...over,
});
const room = (id: string, over: Partial<Room> = {}): Room => ({ id, name: '안방', mode: 'photo', photoUri: null, createdAt: 1, ...over });
const spot = (id: string, roomId: string): Spot => ({ id, roomId, name: '서랍장', x: 0.5, y: 0.5, furniture: 'dresser' });
const wanted = (query: string, createdAt = 1): WantedItem => ({ query, createdAt });
const empty: BackupContent = { records: [], wanted: [], rooms: [], spots: [] };

test('photoNameOf: 앱 사진 폴더 사진만 파일 이름으로 바꿔요', () => {
  assert.equal(photoNameOf(`${DIR}abc123.jpg`), 'abc123.jpg');
  assert.equal(photoNameOf(null), null);
  assert.equal(photoNameOf('data:image/jpeg;base64,AAAA'), null);
  assert.equal(photoNameOf('file:///tmp/ImagePicker/x.jpg'), null);
  assert.equal(photoNameOf(`${DIR}../../etc.jpg`), null);
});

test('buildManifest: 사진 경로를 파일 이름으로 담고, 없는 사진은 null로 둬요', () => {
  const content: BackupContent = {
    records: [record('r1', { itemPhotoUri: `${DIR}a.jpg`, locationPhotoUri: `${DIR}gone.jpg` })],
    wanted: [wanted('랜턴')],
    rooms: [room('room1', { photoUri: `${DIR}room.jpg` })],
    spots: [spot('s1', 'room1')],
  };
  const { manifest, photoNames } = buildManifest(content, (n) => n !== 'gone.jpg', 42);
  assert.equal(manifest.format, BACKUP_FORMAT);
  assert.equal(manifest.version, BACKUP_VERSION);
  assert.equal(manifest.exportedAt, 42);
  assert.equal(manifest.records[0].itemPhotoUri, 'a.jpg');
  assert.equal(manifest.records[0].locationPhotoUri, null);
  assert.equal(manifest.rooms[0].photoUri, 'room.jpg');
  assert.deepEqual(photoNames.sort(), ['a.jpg', 'room.jpg']);
  // 원래 데이터는 그대로예요
  assert.equal(content.records[0].itemPhotoUri, `${DIR}a.jpg`);
});

test('parseManifest: 만든 그대로 다시 읽혀요', () => {
  const content: BackupContent = {
    records: [record('r1', { itemPhotoUri: `${DIR}a.jpg`, memo: '겨울 🧣' })],
    wanted: [wanted('랜턴')],
    rooms: [room('room1')],
    spots: [spot('s1', 'room1')],
  };
  const { manifest } = buildManifest(content, () => true, 42);
  const parsed = parseManifest(JSON.stringify(manifest));
  assert.equal(parsed.skipped, 0);
  assert.equal(parsed.exportedAt, 42);
  assert.deepEqual(parsed.records, manifest.records);
  assert.deepEqual(parsed.wanted, manifest.wanted);
  assert.deepEqual(parsed.rooms, manifest.rooms);
  assert.deepEqual(parsed.spots, manifest.spots);
});

test('parseManifest: 다른 파일·깨진 파일·새 버전을 구분해요', () => {
  assert.throws(() => parseManifest('{not json'), { code: 'corrupt' });
  assert.throws(() => parseManifest('{"name":"package"}'), { code: 'not_backup' });
  assert.throws(() => parseManifest('[]'), { code: 'not_backup' });
  assert.throws(() => parseManifest(JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION + 1 })), {
    code: 'newer_version',
  });
  assert.throws(() => parseManifest(JSON.stringify({ format: BACKUP_FORMAT, version: 'x' })), { code: 'corrupt' });
  assert.throws(() => parseManifest(JSON.stringify({ format: BACKUP_FORMAT, version: 1, records: 'oops' })), {
    code: 'corrupt',
  });
});

test('parseManifest: 이상한 항목은 빼고 세요. 사진 이름은 안전한 모양만 받아요', () => {
  const parsed = parseManifest(
    JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: 5,
      records: [
        record('ok', { itemPhotoUri: '../../../evil.jpg', locationPhotoUri: 'b.jpg', aiStatus: 'pending' }),
        { id: 'bad' },
        record('ok'), // 같은 id는 처음 것만
      ],
      wanted: [wanted('랜턴'), { query: 3 }],
      rooms: [room('room1', { photoUri: '/abs/path.jpg' })],
      spots: [spot('s1', 'room1'), { id: 's2' }],
    }),
  );
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].itemPhotoUri, null);
  assert.equal(parsed.records[0].locationPhotoUri, 'b.jpg');
  assert.equal(parsed.records[0].aiStatus, 'failed');
  assert.equal(parsed.rooms[0].photoUri, null);
  assert.equal(parsed.skipped, 3);
});

test('planRestore: 폰에 이미 있는 건 두고 없는 것만 더해요', () => {
  const current: BackupContent = {
    records: [record('r1', { memo: '폰에서 고친 메모' })],
    wanted: [wanted('랜턴')],
    rooms: [room('room1')],
    spots: [spot('s1', 'room1')],
  };
  const backup: BackupContent = {
    records: [record('r1', { memo: '옛 메모', itemPhotoUri: 'old.jpg' }), record('r2', { itemPhotoUri: 'a.jpg', locationPhotoUri: 'b.jpg' })],
    wanted: [wanted('랜턴'), wanted('선풍기')],
    rooms: [room('room1'), room('room2', { photoUri: 'room2.jpg' })],
    spots: [spot('s1', 'room1'), spot('s2', 'room1'), spot('s3', 'room2'), spot('s4', 'missing-room')],
  };
  const plan = planRestore(current, backup);
  assert.deepEqual(plan.records.map((r) => r.id), ['r2']);
  assert.deepEqual(plan.wanted.map((w) => w.query), ['선풍기']);
  assert.deepEqual(plan.rooms.map((r) => r.id), ['room2']);
  assert.deepEqual(plan.spots.map((s) => s.id), ['s2', 's3']);
  assert.deepEqual(plan.photoNames.sort(), ['a.jpg', 'b.jpg', 'room2.jpg']);
  assert.equal(isEmptyPlan(plan), false);
  assert.equal(isEmptyPlan(planRestore(backup, backup)), true);
});

test('attachPhotos: 꺼낸 사진만 지금 폴더 경로로 붙이고, 못 꺼낸 사진은 비워요', () => {
  const plan: BackupContent = {
    ...empty,
    records: [record('r2', { itemPhotoUri: 'a.jpg', locationPhotoUri: 'broken.jpg' })],
    rooms: [room('room2', { photoUri: 'room2.jpg' })],
  };
  const out = attachPhotos(plan, NEW_DIR.slice(0, -1), new Set(['a.jpg', 'room2.jpg']));
  assert.equal(out.records[0].itemPhotoUri, `${NEW_DIR}a.jpg`);
  assert.equal(out.records[0].locationPhotoUri, null);
  assert.equal(out.rooms[0].photoUri, `${NEW_DIR}room2.jpg`);
});

test('mergeRecords·mergeWanted: 폰 것을 두고 최근 순으로 합쳐요', () => {
  const current = [record('r1', { createdAt: 300, memo: '폰' })];
  const merged = mergeRecords(current, [record('r1', { createdAt: 300, memo: '백업' }), record('r0', { createdAt: 100 }), record('r2', { createdAt: 500 })]);
  assert.deepEqual(merged.map((r) => r.id), ['r2', 'r1', 'r0']);
  assert.equal(merged[1].memo, '폰');
  assert.equal(mergeRecords(current, [record('r1')]), current);

  const w = mergeWanted([wanted('랜턴', 5)], [wanted('랜턴', 9), wanted('선풍기', 7)]);
  assert.deepEqual(w.map((x) => [x.query, x.createdAt]), [['선풍기', 7], ['랜턴', 5]]);
});

test('mergePlaces: 폰 순서를 지키고 뒤에 붙여요. 방 없는 수납장은 빼요', () => {
  const merged = mergePlaces(
    { rooms: [room('room1')], spots: [spot('s1', 'room1')] },
    { rooms: [room('room1', { name: '백업 이름' }), room('room2')], spots: [spot('s1', 'room1'), spot('s2', 'room2'), spot('s3', 'nope')] },
  );
  assert.deepEqual(merged.rooms.map((r) => r.id), ['room1', 'room2']);
  assert.equal(merged.rooms[0].name, '안방');
  assert.deepEqual(merged.spots.map((s) => s.id), ['s1', 's2']);
});

test('문구: 확인 창에 백업 개수와 폰 기록이 그대로라는 걸 보여줘요', () => {
  const backup = { ...empty, records: [record('a'), record('b'), record('c')], rooms: [room('x')], exportedAt: new Date(2026, 11, 1).getTime(), version: 1, skipped: 0 };
  const plan = { ...empty, records: [record('c')], rooms: [room('x')] };
  assert.equal(
    restoreConfirmText(backup, plan, 2),
    '2026년 12월 1일에 만든 백업이에요. 기록 3개, 방 1개가 들어 있어요.\n\n지금 폰에 있는 기록 2개는 그대로 두고, 폰에 없는 기록 1개, 방 1개를 더해요.',
  );
  assert.equal(
    restoreConfirmText({ ...backup, exportedAt: 0 }, plan, 0),
    '기록 3개, 방 1개가 들어 있어요.\n\n폰에 없는 기록 1개, 방 1개를 더해요.',
  );
  assert.equal(restoreDoneText(plan, 0, 0), '기록 1개, 방 1개를 되살렸어요.');
  assert.equal(
    restoreDoneText({ ...empty, spots: [spot('s', 'x')] }, 2, 1),
    '수납장 1개를 되살렸어요. 사진 2장은 백업 파일에 없거나 손상돼서 사진 없이 넣었어요. 읽을 수 없는 항목 1개는 건너뛰었어요.',
  );
});

test('backupErrorMessage: 불러오기 실패 문구는 지금 기록이 그대로라고 알려요', () => {
  for (const code of ['not_backup', 'corrupt', 'newer_version', 'too_big', 'no_space', 'failed'] as const) {
    assert.match(backupErrorMessage(code, 'import'), /지금 기록은 그대로예요/);
  }
  assert.match(backupErrorMessage('no_space', 'export'), /저장 공간/);
});
