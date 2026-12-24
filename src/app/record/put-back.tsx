import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraScreen } from '@/components/camera-screen';
import { Button, Chip, Photo, PressScale, chipRowInset } from '@/components/ui';
import { tapSuccess } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { deletePhoto, persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { newId, useRecords } from '@/lib/records-context';
import { displayName } from '@/lib/search';
import { placeOf, putBackPatch, samePlace, takenOutLabel } from '@/lib/take-out';
import { camera } from '@/theme/tokens';
import { makeStyles } from '@/theme/theme';

/**
 * 꺼내 쓰던 물건 다시 넣기. 같은 기록을 고쳐요 (물건 사진·태그·메모는 그대로, 새 기록 안 만듦).
 * 위치 카메라가 바로 열리고, 원래 자리가 미리 골라져 있어서 같은 곳이면 찍기만 하거나 '사진 없이 넣기' 한 번이면 끝나요.
 */
export default function PutBack() {
  const s = useS();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, recentPlaces, updateRecord } = useRecords();
  const { spotLabel } = usePlaces();
  const record = records.find((r) => r.id === id);
  // 원래 자리. 핀 고르기 화면이 기록에 바로 적으니, 그냥 닫으면 이걸로 되돌려요
  const [original] = useState(() => (record ? placeOf(record) : null));

  if (!record || !original) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>기록을 찾을 수 없어요.</Text>
        <Button label="뒤로" onPress={goBack} />
      </SafeAreaView>
    );
  }

  const current = placeOf(record);
  const changed = !samePlace(original, current);
  const name = displayName(record);

  function close() {
    if (changed) updateRecord(record!.id, original!);
    goBack();
  }

  function finish(photoUri: string | null) {
    const old = record!.locationPhotoUri;
    const patch = putBackPatch(original!, placeOf(record!), photoUri, old, Date.now());
    updateRecord(record!.id, patch);
    if (old && old !== patch.locationPhotoUri) deletePhoto(old);
    // 한 바퀴 끝. 돌아간 결과 화면에서 핀이 제자리에 다시 꽂혀요
    tapSuccess();
    goBack();
  }

  async function onCaptured(uri: string) {
    finish(await persistPhoto(uri, newId()));
  }

  const chips = recentPlaces
    .filter((p) => !(p.spotId === current.spotId && p.cellId === current.cellId) && spotLabel(p.spotId))
    .slice(0, 3);

  return (
    <CameraScreen
      title="다시 넣기"
      hint="넣은 곳이 보이게 찍어 주세요"
      helpTopic="location"
      onClose={close}
      onCaptured={onCaptured}
      right={current.location ? { label: '사진 없이 넣기', onPress: () => finish(null) } : undefined}
      top={
        <View style={s.top}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`넣은 곳 ${current.location || '아직 안 골랐어요'}, 바꾸기`}
            onPress={() => router.push({ pathname: '/places/pick', params: { recordId: record.id } })}
            style={s.picker}>
            <Text style={s.pickerLabel}>{changed || !current.location ? '넣은 곳' : '원래 자리'}</Text>
            <Text style={[s.pickerValue, !current.location && s.pickerEmpty]} numberOfLines={1}>
              {current.location || '아직 안 골랐어요'}
            </Text>
            <Text style={s.pickerAction}>{current.location ? '바꾸기 ›' : '고르기 ›'}</Text>
          </PressScale>
          {chips.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, ...chipRowInset }}>
              {chips.map((p) => {
                const label = spotLabel(p.spotId, p.cellId)!;
                return (
                  <Chip
                    key={`${p.spotId}/${p.cellId}`}
                    label={label}
                    onPress={() => updateRecord(record.id, { ...p, location: label })}
                  />
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      }
      bottom={
        <View style={s.itemRow}>
          {record.itemPhotoUri ? <Photo uri={record.itemPhotoUri} size={40} /> : null}
          <Text style={s.itemText} numberOfLines={2}>
            {name ?? '물건'} · {record.takenOutAt ? takenOutLabel(record.takenOutAt) : '꺼내 쓰는 중'}
          </Text>
        </View>
      }
    />
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    top: { paddingHorizontal: 16, gap: 8 },
    picker: {
      minHeight: 48,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: camera.panel,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    pickerLabel: { color: camera.textSub, fontSize: 15 },
    pickerValue: { color: camera.text, fontSize: 17, fontWeight: '600', flex: 1 },
    pickerEmpty: { color: camera.textSub, fontWeight: '500' },
    pickerAction: { color: C.accentSoft, fontSize: 15, fontWeight: '600' },
    itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12 },
    itemText: { color: camera.textSub, fontSize: 15, flex: 1 },
  }),
);
