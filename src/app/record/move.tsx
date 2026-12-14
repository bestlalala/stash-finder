import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraScreen } from '@/components/camera-screen';
import { Button, Chip, Photo } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { deletePhoto, persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { newId, useRecords } from '@/lib/records-context';
import { movePatch, placeOf, samePlace } from '@/lib/relocate';
import { displayName } from '@/lib/search';
import { camera } from '@/theme/tokens';
import { makeStyles } from '@/theme/theme';

/**
 * 검색에서 '다른 곳에서 찾았어요'를 눌렀을 때: 찾은 자리를 찍어 기존 기록의 위치를 고쳐요.
 * 새 기록을 만들지 않아서, 틀린 예전 위치가 다음 검색에 또 나오지 않아요.
 */
export default function MoveRecord() {
  const s = useS();
  const { id, wanted } = useLocalSearchParams<{ id: string; wanted?: string }>();
  const { records, recentPlaces, updateRecord, removeWanted } = useRecords();
  const { spotLabel } = usePlaces();
  const record = records.find((r) => r.id === id);
  // 들어올 때의 (틀린) 위치. 핀 고르기 화면이 기록에 바로 적으니, 그냥 닫으면 이걸로 되돌려요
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
  const moved = !samePlace(original, current);

  function close() {
    if (moved) updateRecord(record!.id, original!);
    goBack();
  }

  function finish(photoUri: string | null) {
    const old = record!.locationPhotoUri;
    updateRecord(record!.id, movePatch(original!, placeOf(record!), photoUri, Date.now()));
    if (old && old !== photoUri) deletePhoto(old);
    // 검색에서 '찾으면 알려주세요'로 남겨 둔 것도 찾았으니 지워요
    if (wanted) removeWanted(wanted);
    router.replace({ pathname: '/record/saved', params: { id: record!.id } });
  }

  async function onCaptured(uri: string) {
    finish(await persistPhoto(uri, newId()));
  }

  const chips = recentPlaces
    .filter(
      (p) =>
        !(p.spotId === original.spotId && p.cellId === original.cellId) &&
        !(p.spotId === current.spotId && p.cellId === current.cellId) &&
        spotLabel(p.spotId),
    )
    .slice(0, 3);
  const name = displayName(record);

  return (
    <CameraScreen
      title="찾은 자리 찍기"
      hint="찾은 곳이 보이게 찍어 주세요"
      helpTopic="location"
      onClose={close}
      onCaptured={onCaptured}
      right={moved ? { label: '사진 없이 저장', onPress: () => finish(null) } : undefined}
      top={
        <View style={s.top}>
          {original.location ? (
            <Text style={s.oldLine} numberOfLines={2}>
              예전 기록 · <Text style={s.oldPlace}>{original.location}</Text> (여기 없었어요)
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="찾은 위치 고르기"
            onPress={() => router.push({ pathname: '/places/pick', params: { recordId: record.id } })}
            style={s.picker}>
            <Text style={s.pickerLabel}>찾은 곳</Text>
            <Text style={[s.pickerValue, !moved && s.pickerEmpty]} numberOfLines={1}>
              {moved ? current.location || '위치 미정' : '아직 안 골랐어요'}
            </Text>
            <Text style={s.pickerAction}>{moved ? '바꾸기 ›' : '고르기 ›'}</Text>
          </Pressable>
          {chips.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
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
            새 기록을 만들지 않고 {name ? `‘${name}’` : '이'} 기록의 위치를 고쳐요
          </Text>
        </View>
      }
    />
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    top: { paddingHorizontal: 16, gap: 8 },
    oldLine: { color: camera.textSub, fontSize: 15 },
    oldPlace: { color: camera.text, textDecorationLine: 'line-through' },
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
