import type { Room, Spot, StashRecord, WantedItem } from './types';

/**
 * 백업 파일 안의 backup.json 모양과 검사·합치기 규칙이에요.
 * 파일 읽고 쓰기는 backup-io.ts가 하고, 여기는 node 테스트로 확인하는 순수 로직만 둬요.
 *
 * 백업 파일 = 압축 없는 zip
 *   backup.json        기록·찾는 중·방·수납장 (사진 칸에는 파일 이름만)
 *   photos/<이름>.jpg   앱 사진 폴더의 사진
 */

export const BACKUP_FORMAT = 'eottadum-backup';
/** 모양이 바뀌면 올려요. 더 새 버전 파일은 앱 업데이트를 안내해요 */
export const BACKUP_VERSION = 1;
export const MANIFEST_NAME = 'backup.json';
export const PHOTO_PREFIX = 'photos/';
/** backup.json이 이보다 크면 백업 파일이 아니라고 봐요 */
export const MAX_MANIFEST_BYTES = 64 * 1024 * 1024;
/** 사진 한 장이 이보다 크면 메모리를 지키려고 건너뛰어요 (앱 사진은 1~3MB쯤이에요) */
export const MAX_PHOTO_BYTES = 40 * 1024 * 1024;

export type BackupContent = {
  records: StashRecord[];
  wanted: WantedItem[];
  rooms: Room[];
  spots: Spot[];
};

/** backup.json. 사진 칸(itemPhotoUri 등)에는 전체 경로 대신 사진 파일 이름이 들어가요 */
export type BackupManifest = BackupContent & {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: number;
};

export type BackupErrorCode =
  | 'not_backup'
  | 'corrupt'
  | 'newer_version'
  | 'too_big'
  | 'no_space'
  | 'unavailable'
  | 'failed';

export class BackupError extends Error {
  readonly code: BackupErrorCode;
  constructor(code: BackupErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

/** 실패 이유를 사용자에게 보여줄 문구로 바꿔요. 지금 기록은 안 바뀌었다는 걸 꼭 알려요 */
export function backupErrorMessage(code: BackupErrorCode, action: 'export' | 'import'): string {
  if (action === 'export') {
    switch (code) {
      case 'no_space':
        return '폰 저장 공간이 부족해서 백업 파일을 못 만들었어요. 공간을 비운 뒤 다시 해 주세요.';
      case 'too_big':
        return '사진이 너무 많아서 백업 파일 하나에 담지 못했어요.';
      case 'unavailable':
        return '이 폰에서는 파일 저장 창을 열 수 없어요.';
      default:
        return '백업 파일을 만들지 못했어요. 잠시 뒤 다시 해 주세요. 기록은 그대로예요.';
    }
  }
  switch (code) {
    case 'not_backup':
      return '어따둠 백업 파일이 아니에요. ‘백업 파일 만들기’로 만든 .zip 파일을 골라 주세요. 지금 기록은 그대로예요.';
    case 'corrupt':
      return '백업 파일이 손상돼서 열 수 없어요. 다른 백업 파일을 골라 주세요. 지금 기록은 그대로예요.';
    case 'newer_version':
      return '더 새 버전 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 다시 불러와 주세요. 지금 기록은 그대로예요.';
    case 'too_big':
      return '파일이 너무 커서 열 수 없어요. 지금 기록은 그대로예요.';
    case 'no_space':
      return '폰 저장 공간이 부족해서 사진을 옮기지 못했어요. 공간을 비운 뒤 다시 해 주세요. 지금 기록은 그대로예요.';
    default:
      return '백업을 불러오지 못했어요. 잠시 뒤 다시 해 주세요. 지금 기록은 그대로예요.';
  }
}

/** 앱이 만드는 사진 파일 이름 (`<id>.jpg`). 백업 안 경로를 그대로 믿지 않으려고 이 모양만 받아요 */
const PHOTO_NAME = /^[A-Za-z0-9_-]{1,128}\.jpg$/;

export function isPhotoName(name: unknown): name is string {
  return typeof name === 'string' && PHOTO_NAME.test(name);
}

/** 앱 사진 폴더의 사진이면 파일 이름을, 아니면(사진첩·임시 폴더·data: 등) null을 돌려줘요 */
export function photoNameOf(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const m = /^file:\/\/.+\/photos\/([^/?#]+)$/.exec(uri);
  return m && isPhotoName(m[1]) ? m[1] : null;
}

function withDir(dir: string) {
  return dir.endsWith('/') ? dir : `${dir}/`;
}

/**
 * 지금 데이터로 backup.json을 만들어요.
 * hasPhoto(name): 사진 폴더에 그 파일이 실제로 있는지. 없는 사진은 이름 대신 null로 담아요.
 */
export function buildManifest(
  content: BackupContent,
  hasPhoto: (name: string) => boolean,
  now: number,
): { manifest: BackupManifest; photoNames: string[] } {
  const names = new Set<string>();
  const toName = (uri: string | null | undefined) => {
    const name = photoNameOf(uri);
    if (!name || !hasPhoto(name)) return null;
    names.add(name);
    return name;
  };
  const records = content.records.map((r) => ({
    ...r,
    itemPhotoUri: toName(r.itemPhotoUri),
    locationPhotoUri: toName(r.locationPhotoUri),
  }));
  const rooms = content.rooms.map((room) => ({ ...room, photoUri: toName(room.photoUri) }));
  return {
    manifest: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: now,
      records,
      wanted: content.wanted,
      rooms,
      spots: content.spots,
    },
    photoNames: [...names],
  };
}

// ── 검사 ──────────────────────────────────────────────

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const optNum = (v: unknown) => v === undefined || v === null || isNum(v);
const optStr = (v: unknown) => v === undefined || v === null || isStr(v);
const photo = (v: unknown) => (isPhotoName(v) ? v : null);

function validRecord(v: unknown): StashRecord | null {
  if (!isObj(v)) return null;
  if (!isStr(v.id) || !v.id || !isStrArr(v.tags) || !isStr(v.memo) || !isStr(v.location)) return null;
  if (v.status !== 'complete' && v.status !== 'pending_location') return null;
  if (!isNum(v.createdAt) || !optNum(v.confirmedAt) || !optNum(v.takenOutAt)) return null;
  if (!optStr(v.spotId) || !optStr(v.cellId)) return null;
  // 앱이 꺼져 AI 응답을 못 받은 기록은 불러올 때처럼 실패로 봐요 (계속 도는 표시 방지)
  return {
    ...(v as StashRecord),
    ...(v.aiStatus === 'pending' ? { aiStatus: 'failed' as const } : {}),
    itemPhotoUri: photo(v.itemPhotoUri),
    locationPhotoUri: photo(v.locationPhotoUri),
    confirmedAt: (v.confirmedAt as number | null | undefined) ?? null,
  };
}

function validWanted(v: unknown): WantedItem | null {
  if (!isObj(v) || !isStr(v.query) || !v.query || !isNum(v.createdAt)) return null;
  if (!optNum(v.snoozedUntil) || !optStr(v.recordId)) return null;
  if (v.rejectedIds !== undefined && !isStrArr(v.rejectedIds)) return null;
  return v as WantedItem;
}

function validRoom(v: unknown): Room | null {
  if (!isObj(v) || !isStr(v.id) || !v.id || !isStr(v.name) || !isNum(v.createdAt)) return null;
  if (v.mode !== undefined && v.mode !== 'photo' && v.mode !== 'drawing') return null;
  return { ...(v as Room), photoUri: photo(v.photoUri) };
}

function validSpot(v: unknown): Spot | null {
  if (!isObj(v) || !isStr(v.id) || !v.id || !isStr(v.roomId) || !isStr(v.name)) return null;
  if (!optNum(v.x) || !optNum(v.y) || !optStr(v.furniture)) return null;
  return { ...(v as Spot), x: (v.x as number | null | undefined) ?? null, y: (v.y as number | null | undefined) ?? null };
}

function list<T>(v: unknown, check: (x: unknown) => T | null): { items: T[]; skipped: number } {
  if (v === undefined) return { items: [], skipped: 0 };
  if (!Array.isArray(v)) throw new BackupError('corrupt', 'not an array');
  const items: T[] = [];
  let skipped = 0;
  for (const x of v) {
    const ok = check(x);
    if (ok) items.push(ok);
    else skipped++;
  }
  return { items, skipped };
}

export type ParsedBackup = BackupContent & {
  exportedAt: number;
  version: number;
  /** 모양이 틀려서 빼놓은 항목 수 */
  skipped: number;
};

/**
 * backup.json 글자를 검사해요. 다른 앱 파일이면 not_backup, 깨졌으면 corrupt,
 * 더 새 버전이면 newer_version을 던져요. 항목 하나가 이상하면 그것만 빼요.
 */
export function parseManifest(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('corrupt', 'bad json');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) throw new BackupError('not_backup');
  if (!isNum(raw.version) || raw.version < 1) throw new BackupError('corrupt', 'bad version');
  if (raw.version > BACKUP_VERSION) throw new BackupError('newer_version');
  const records = list(raw.records, validRecord);
  const wanted = list(raw.wanted, validWanted);
  const rooms = list(raw.rooms, validRoom);
  const spots = list(raw.spots, validSpot);
  // 같은 id가 두 번 나오면 처음 것만 써요
  const uniq = <T>(xs: T[], key: (x: T) => string) => {
    const seen = new Set<string>();
    return xs.filter((x) => (seen.has(key(x)) ? false : (seen.add(key(x)), true)));
  };
  return {
    version: raw.version,
    exportedAt: isNum(raw.exportedAt) ? raw.exportedAt : 0,
    records: uniq(records.items, (r) => r.id),
    wanted: uniq(wanted.items, (w) => w.query),
    rooms: uniq(rooms.items, (r) => r.id),
    spots: uniq(spots.items, (s) => s.id),
    skipped: records.skipped + wanted.skipped + rooms.skipped + spots.skipped,
  };
}

// ── 합치기 ────────────────────────────────────────────

/**
 * 불러오기는 덮어쓰지 않고 합쳐요. 폰에 이미 있는 건(같은 id·같은 검색어) 손대지 않고,
 * 폰에 없는 것만 더해요. 옛 백업을 잘못 골라도 지금 기록이 사라지거나 옛날 내용으로 바뀌지 않아요.
 */
export type RestorePlan = BackupContent & {
  /** 새로 더하는 기록·방이 쓰는 사진 이름 (백업 안 photos/에서 꺼내요) */
  photoNames: string[];
};

export function planRestore(current: BackupContent, backup: BackupContent): RestorePlan {
  const recordIds = new Set(current.records.map((r) => r.id));
  const queries = new Set(current.wanted.map((w) => w.query));
  const roomIds = new Set(current.rooms.map((r) => r.id));
  const spotIds = new Set(current.spots.map((s) => s.id));

  const records = backup.records.filter((r) => !recordIds.has(r.id));
  const wanted = backup.wanted.filter((w) => !queries.has(w.query));
  const rooms = backup.rooms.filter((r) => !roomIds.has(r.id));
  const allRoomIds = new Set([...roomIds, ...rooms.map((r) => r.id)]);
  // 방이 없는 수납장은 화면에 안 보이니 빼요
  const spots = backup.spots.filter((s) => !spotIds.has(s.id) && allRoomIds.has(s.roomId));

  const names = new Set<string>();
  for (const r of records) {
    if (r.itemPhotoUri) names.add(r.itemPhotoUri);
    if (r.locationPhotoUri) names.add(r.locationPhotoUri);
  }
  for (const room of rooms) if (room.photoUri) names.add(room.photoUri);

  return { records, wanted, rooms, spots, photoNames: [...names] };
}

/**
 * 사진 이름을 지금 앱 사진 폴더 경로로 바꿔요.
 * restored에 없는 사진(백업에 없거나 손상)은 null로 둬요. 기록은 사진 없이도 남아요.
 */
export function attachPhotos(plan: BackupContent, photosDir: string, restored: ReadonlySet<string>): BackupContent {
  const dir = withDir(photosDir);
  const uri = (name: string | null) => (name && restored.has(name) ? dir + name : null);
  return {
    records: plan.records.map((r) => ({ ...r, itemPhotoUri: uri(r.itemPhotoUri), locationPhotoUri: uri(r.locationPhotoUri) })),
    wanted: plan.wanted,
    rooms: plan.rooms.map((room) => ({ ...room, photoUri: uri(room.photoUri) })),
    spots: plan.spots,
  };
}

/** 기록 합치기: 같은 id는 폰 것을 두고, 최근 기록이 앞에 오게 다시 정렬해요 */
export function mergeRecords(current: StashRecord[], incoming: StashRecord[]): StashRecord[] {
  const ids = new Set(current.map((r) => r.id));
  const added = incoming.filter((r) => !ids.has(r.id));
  if (!added.length) return current;
  return [...current, ...added].sort((a, b) => b.createdAt - a.createdAt);
}

export function mergeWanted(current: WantedItem[], incoming: WantedItem[]): WantedItem[] {
  const queries = new Set(current.map((w) => w.query));
  const added = incoming.filter((w) => !queries.has(w.query));
  if (!added.length) return current;
  return [...current, ...added].sort((a, b) => b.createdAt - a.createdAt);
}

/** 방·수납장 합치기: 폰에 있는 순서는 그대로 두고 뒤에 붙여요 */
export function mergePlaces(
  current: { rooms: Room[]; spots: Spot[] },
  incoming: { rooms: Room[]; spots: Spot[] },
): { rooms: Room[]; spots: Spot[] } {
  const roomIds = new Set(current.rooms.map((r) => r.id));
  const rooms = [...current.rooms, ...incoming.rooms.filter((r) => !roomIds.has(r.id))];
  const allRooms = new Set(rooms.map((r) => r.id));
  const spotIds = new Set(current.spots.map((s) => s.id));
  const spots = [...current.spots, ...incoming.spots.filter((s) => !spotIds.has(s.id) && allRooms.has(s.roomId))];
  return { rooms, spots };
}

// ── 문구 ──────────────────────────────────────────────

function dateText(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** "기록 3개, 방 1개"처럼 더하는 것들. 방 없이 수납장만 더할 때만 수납장을 따로 세요 */
function countParts(plan: BackupContent): string[] {
  return [
    plan.records.length ? `기록 ${plan.records.length}개` : '',
    plan.rooms.length ? `방 ${plan.rooms.length}개` : '',
    !plan.rooms.length && plan.spots.length ? `수납장 ${plan.spots.length}개` : '',
    plan.wanted.length ? `찾는 중인 물건 ${plan.wanted.length}개` : '',
  ].filter(Boolean);
}

/** 불러오기 전에 묻는 말. 백업에 몇 개가 있고, 폰 기록은 그대로라는 걸 보여줘요 */
export function restoreConfirmText(backup: ParsedBackup, plan: BackupContent, currentRecords: number): string {
  const made = backup.exportedAt > 0 ? `${dateText(backup.exportedAt)}에 만든 백업이에요. ` : '';
  const has = `기록 ${backup.records.length}개, 방 ${backup.rooms.length}개가 들어 있어요.`;
  const keep = currentRecords > 0 ? `지금 폰에 있는 기록 ${currentRecords}개는 그대로 두고, ` : '';
  const add = countParts(plan);
  return `${made}${has}\n\n${keep}폰에 없는 ${add.join(', ')}를 더해요.`;
}

/** 아무것도 더할 게 없는지 (같은 백업을 또 불러온 경우 등) */
export function isEmptyPlan(plan: BackupContent): boolean {
  return !plan.records.length && !plan.rooms.length && !plan.spots.length && !plan.wanted.length;
}

/** 다 불러온 뒤 알려주는 말 */
export function restoreDoneText(plan: BackupContent, failedPhotos: number, skipped: number): string {
  let text = `${countParts(plan).join(', ')}를 되살렸어요.`;
  if (failedPhotos > 0) text += ` 사진 ${failedPhotos}장은 백업 파일에 없거나 손상돼서 사진 없이 넣었어요.`;
  if (skipped > 0) text += ` 읽을 수 없는 항목 ${skipped}개는 건너뛰었어요.`;
  return text;
}
