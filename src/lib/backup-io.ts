import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, type FileHandle, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  BackupError,
  buildManifest,
  isPhotoName,
  MANIFEST_NAME,
  MAX_MANIFEST_BYTES,
  MAX_PHOTO_BYTES,
  parseManifest,
  PHOTO_PREFIX,
  type BackupContent,
  type ParsedBackup,
} from './backup';
import { loadPlaces, loadRecords, loadWanted } from './storage';
import { readZipEntries, readZipEntry, utf8Decode, utf8Encode, ZipError, ZipWriter, type ZipEntry, type ZipSource } from './zip';

export const BACKUP_SUPPORTED = true;

export type Progress = (done: number, total: number) => void;

const BACKUP_PREFIX = 'eottadum-backup';

function photosFolder() {
  return new Directory(Paths.document, 'photos');
}

/** 디스크 여유 공간. 못 읽으면 검사를 건너뛰어요 */
function freeSpace(): number {
  try {
    return Paths.availableDiskSpace;
  } catch {
    return Infinity;
  }
}

function fileSize(file: File): number {
  try {
    return file.size ?? 0;
  } catch {
    return 0;
  }
}

function toBackupError(e: unknown): BackupError {
  if (e instanceof BackupError) return e;
  if (e instanceof ZipError) {
    if (e.code === 'not_zip') return new BackupError('not_backup', e.message);
    if (e.code === 'unsupported') return new BackupError('not_backup', e.message);
    if (e.code === 'too_big') return new BackupError('too_big', e.message);
    return new BackupError('corrupt', e.message);
  }
  return new BackupError('failed', e instanceof Error ? e.message : String(e));
}

function ymd(ms: number) {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 전에 만든 백업 파일이 캐시에 쌓이지 않게 지워요 */
function cleanOldExports() {
  try {
    for (const f of new Directory(Paths.cache).list()) {
      if (f instanceof File && f.name.startsWith(BACKUP_PREFIX)) f.delete();
    }
  } catch {
    // 못 지워도 백업은 계속해요
  }
}

/**
 * 기록·찾는 중·방·수납장과 앱 사진을 zip 하나로 만들어 공유 창을 열어요.
 * 사진은 한 장씩 읽어 써서 사진이 많아도 메모리를 적게 써요.
 * 기록이 하나도 없으면 'empty'를 돌려줘요.
 */
export async function exportBackup(onProgress?: Progress): Promise<'shared' | 'empty'> {
  if (!(await Sharing.isAvailableAsync())) throw new BackupError('unavailable');
  const [records, wanted, places] = await Promise.all([loadRecords(), loadWanted(), loadPlaces()]);
  const content: BackupContent = { records, wanted, rooms: places.rooms ?? [], spots: places.spots ?? [] };
  if (!records.length && !wanted.length && !content.rooms.length) return 'empty';

  const folder = photosFolder();
  const now = Date.now();
  const { manifest, photoNames } = buildManifest(content, (name) => new File(folder, name).exists, now);

  const needed = photoNames.reduce((sum, name) => sum + fileSize(new File(folder, name)), 0);
  if (needed + 1024 * 1024 > freeSpace()) throw new BackupError('no_space');

  cleanOldExports();
  const out = new File(Paths.cache, `${BACKUP_PREFIX}-${ymd(now)}.zip`);
  let handle: FileHandle | null = null;
  try {
    out.create({ overwrite: true });
    handle = out.open();
    const h = handle;
    const zip = new ZipWriter({ write: (bytes) => h.writeBytes(bytes) });
    // backup.json을 앞에 둬요. 컴퓨터에서 열었을 때도 먼저 보여요
    await zip.add(MANIFEST_NAME, utf8Encode(JSON.stringify(manifest)));
    onProgress?.(0, photoNames.length);
    for (let i = 0; i < photoNames.length; i++) {
      const bytes = await new File(folder, photoNames[i]).bytes();
      await zip.add(PHOTO_PREFIX + photoNames[i], bytes);
      onProgress?.(i + 1, photoNames.length);
    }
    await zip.finish();
    handle.close();
    handle = null;
  } catch (e) {
    try {
      handle?.close();
      if (out.exists) out.delete();
    } catch {}
    throw toBackupError(e);
  }

  // 공유 창에서 'iCloud Drive에 저장', '드라이브에 저장' 등을 골라요.
  // 안드로이드는 창이 뜨자마자 끝날 수 있어서 파일은 여기서 지우지 않고 다음 백업 때 지워요.
  await Sharing.shareAsync(out.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: '백업 파일 저장' });
  return 'shared';
}

/** 고른 백업 파일. 확인을 받은 뒤 restorePhotos로 사진을 꺼내고, 끝나면 close로 정리해요 */
export type OpenedBackup = {
  backup: ParsedBackup;
  /** 백업 안 사진 이름 → 목차 항목 */
  photos: Map<string, ZipEntry>;
  restorePhotos: (names: string[], onProgress?: Progress) => Promise<{ restored: Set<string>; failed: number }>;
  close: () => void;
};

/** 파일 고르기 창을 열고 백업 파일을 검사해요. 취소하면 null */
export async function openBackup(): Promise<OpenedBackup | null> {
  // 드라이브 앱마다 zip의 종류 표시가 달라서 모든 파일을 보여주고 안에서 검사해요
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.length) return null;
  const file = new File(picked.assets[0].uri);
  const removeCopy = () => {
    try {
      if (file.exists) file.delete();
    } catch {}
  };

  let handle: FileHandle | null = null;
  const close = () => {
    try {
      handle?.close();
    } catch {}
    handle = null;
    removeCopy();
  };

  try {
    handle = file.open();
    const h = handle;
    const size = h.size ?? fileSize(file);
    const src: ZipSource = {
      size,
      read: async (offset, length) => {
        h.offset = offset;
        return h.readBytes(length);
      },
    };
    const entries = await readZipEntries(src);
    const manifestEntry = entries.find((e) => e.name === MANIFEST_NAME);
    if (!manifestEntry) throw new BackupError('not_backup');
    const text = utf8Decode(await readZipEntry(src, manifestEntry, MAX_MANIFEST_BYTES));
    const backup = parseManifest(text);

    const photos = new Map<string, ZipEntry>();
    for (const e of entries) {
      const name = e.name.startsWith(PHOTO_PREFIX) ? e.name.slice(PHOTO_PREFIX.length) : '';
      if (isPhotoName(name)) photos.set(name, e);
    }

    const restorePhotos = async (names: string[], onProgress?: Progress) => {
      const folder = photosFolder();
      folder.create({ idempotent: true, intermediates: true });
      const todo = names.filter((n) => photos.has(n) && !new File(folder, n).exists);
      const needed = todo.reduce((sum, n) => sum + photos.get(n)!.size, 0);
      if (needed + 1024 * 1024 > freeSpace()) throw new BackupError('no_space');

      // 이미 같은 이름 사진이 폰에 있으면 그대로 써요 (사진 이름은 기록마다 달라요)
      const restored = new Set(names.filter((n) => photos.has(n) && !todo.includes(n)));
      const written: File[] = [];
      let failed = names.filter((n) => !photos.has(n)).length;
      try {
        for (let i = 0; i < todo.length; i++) {
          const name = todo[i];
          let bytes: Uint8Array | null = null;
          try {
            bytes = await readZipEntry(src, photos.get(name)!, MAX_PHOTO_BYTES);
          } catch (e) {
            // 사진 한 장이 손상됐으면 그 사진만 빼고 계속해요
            if (!(e instanceof ZipError)) throw e;
            failed++;
          }
          if (bytes) {
            const target = new File(folder, name);
            target.create({ overwrite: true });
            written.push(target);
            await target.write(bytes);
            restored.add(name);
          }
          onProgress?.(i + 1, todo.length);
        }
      } catch (e) {
        // 중간에 멈추면 이번에 넣은 사진을 지워서 반쯤 들어간 상태를 남기지 않아요
        for (const f of written) {
          try {
            if (f.exists) f.delete();
          } catch {}
        }
        throw toBackupError(e);
      }
      return { restored, failed };
    };

    return { backup, photos, restorePhotos, close };
  } catch (e) {
    close();
    throw toBackupError(e);
  }
}
