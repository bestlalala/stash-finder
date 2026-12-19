import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Button, SectionTitle, useStyles } from '@/components/ui';
import {
  attachPhotos,
  BackupError,
  backupErrorMessage,
  isEmptyPlan,
  planRestore,
  restoreConfirmText,
  restoreDoneText,
} from '@/lib/backup';
import { BACKUP_SUPPORTED, exportBackup, openBackup } from '@/lib/backup-io';
import { askYesNo, notify } from '@/lib/confirm';
import { photosDir } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { makeStyles, useColors } from '@/theme/theme';

type Busy = { kind: 'export' | 'import'; done: number; total: number } | null;

function errorCode(e: unknown) {
  return e instanceof BackupError ? e.code : 'failed';
}

/** 설정 > 백업: 기록·방·사진을 파일 하나로 내보내고, 그 파일로 되살려요 */
export function BackupSection() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const recordsApi = useRecords();
  const placesApi = usePlaces();
  const [busy, setBusy] = useState<Busy>(null);

  if (!BACKUP_SUPPORTED) {
    return (
      <View style={{ gap: 10 }}>
        <SectionTitle>백업</SectionTitle>
        <View style={styles.card}>
          <Text style={s.body}>백업 파일은 폰 앱에서 만들고 불러올 수 있어요.</Text>
        </View>
      </View>
    );
  }

  const onExport = async () => {
    setBusy({ kind: 'export', done: 0, total: 0 });
    try {
      const result = await exportBackup((done, total) => setBusy({ kind: 'export', done, total }));
      if (result === 'empty') notify('아직 백업할 기록이 없어요.');
    } catch (e) {
      notify(backupErrorMessage(errorCode(e), 'export'));
    } finally {
      setBusy(null);
    }
  };

  const onImport = async () => {
    let opened: Awaited<ReturnType<typeof openBackup>> = null;
    try {
      opened = await openBackup();
      if (!opened) return;
      const { backup } = opened;
      const current = {
        records: recordsApi.records,
        wanted: recordsApi.wanted,
        rooms: placesApi.rooms,
        spots: placesApi.spots,
      };
      const plan = planRestore(current, backup);
      if (isEmptyPlan(plan)) {
        notify('이 백업의 기록은 이미 폰에 모두 있어요.');
        return;
      }
      const yes = await askYesNo(
        '백업을 불러올까요?',
        restoreConfirmText(backup, plan, current.records.length),
        '불러오기',
        '취소',
      );
      if (!yes) return;

      setBusy({ kind: 'import', done: 0, total: plan.photoNames.length });
      const { restored, failed } = await opened.restorePhotos(plan.photoNames, (done, total) =>
        setBusy({ kind: 'import', done, total }),
      );
      const dir = photosDir();
      if (!dir) throw new BackupError('failed', 'no photos dir');
      const ready = attachPhotos(plan, dir, restored);
      // 방을 먼저 넣어야 기록의 위치(핀)가 바로 이어져요
      placesApi.importPlaces(ready.rooms, ready.spots);
      recordsApi.importRecords(ready.records, ready.wanted);
      notify(restoreDoneText(plan, failed, backup.skipped));
    } catch (e) {
      notify(backupErrorMessage(errorCode(e), 'import'));
    } finally {
      opened?.close();
      setBusy(null);
    }
  };

  const status = busy
    ? busy.kind === 'export'
      ? busy.total > 0
        ? `백업 파일 만드는 중… 사진 ${busy.done} / ${busy.total}장`
        : '백업 파일 만드는 중…'
      : busy.total > 0
        ? `사진 옮기는 중… ${busy.done} / ${busy.total}장`
        : '불러오는 중…'
    : null;

  return (
    <View style={{ gap: 10 }}>
      <SectionTitle>백업</SectionTitle>
      <View style={styles.card}>
        <Text style={s.body}>
          기록·방·사진을 파일 하나로 저장해 두면, 폰을 바꾸거나 앱을 지웠다 다시 깔아도 되살릴 수 있어요. 공유 창에서
          ‘파일에 저장’(iCloud Drive)이나 구글 드라이브를 골라 주세요.
        </Text>
        <Button label="백업 파일 만들기" variant="primary" disabled={!!busy} onPress={onExport} />
        <Button label="백업에서 불러오기" variant="soft" disabled={!!busy} onPress={onImport} />
        {status ? (
          <Text accessibilityLiveRegion="polite" style={[s.body, { color: C.text }]}>
            {status}
          </Text>
        ) : (
          <Text style={s.note}>불러오면 지금 폰에 있는 기록은 그대로 두고, 백업에만 있는 기록을 더해요.</Text>
        )}
      </View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    body: { fontSize: 15, color: C.muted, lineHeight: 22 },
    note: { fontSize: 13, color: C.muted, lineHeight: 19 },
  }),
);
