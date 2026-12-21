import { BackupError, type ParsedBackup } from './backup';
import type { ZipEntry } from './zip';

// 웹은 사진을 브라우저에 data URI로 들고 있고 테스트용이라, 백업은 앱에서만 해요.
export const BACKUP_SUPPORTED = false;

export type Progress = (done: number, total: number) => void;

export type OpenedBackup = {
  backup: ParsedBackup;
  photos: Map<string, ZipEntry>;
  restorePhotos: (names: string[], onProgress?: Progress) => Promise<{ restored: Set<string>; failed: number }>;
  close: () => void;
};

export async function exportBackup(_onProgress?: Progress): Promise<'shared' | 'empty'> {
  throw new BackupError('unavailable');
}

export async function openBackup(): Promise<OpenedBackup | null> {
  throw new BackupError('unavailable');
}
