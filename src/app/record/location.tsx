import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CameraScreen } from '@/components/camera-screen';
import { Chip, Photo } from '@/components/ui';
import { askLeaveRecord } from '@/lib/confirm';
import { persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { newId, useRecords } from '@/lib/records-context';
import { useAutoTag } from '@/lib/use-auto-tag';
import { camera } from '@/theme/tokens';
import { makeStyles } from '@/theme/theme';

/** 기록 2/2: 어디에 넣었는지 찍기. id가 없으면 물건 찍기를 건너뛴 경우라 여기서 기록을 만들어요. */
export default function LocationCapture() {
  const s = useS();
  const params = useLocalSearchParams<{ id?: string; wanted?: string }>();
  const { records, recentPlaces, createRecord, updateRecord, deleteRecord, removeWanted } = useRecords();
  const autoTag = useAutoTag();
  const { spotLabel } = usePlaces();
  const [id, setId] = useState(params.id);
  const createdHere = useRef(false);
  const record = id ? records.find((r) => r.id === id) : undefined;

  // 물건 사진 없이 시작했으면 빈 기록을 먼저 만들어요 (핀 고르기 화면이 이 기록에 위치를 적어요)
  useEffect(() => {
    if (id || createdHere.current) return;
    createdHere.current = true;
    const created = createRecord({ tags: params.wanted ? [params.wanted] : [] });
    setId(created.id);
  }, [id, createRecord, params.wanted]);

  async function close() {
    // 여기서 만든 빈 기록은 그냥 지워요
    if (!record?.itemPhotoUri) {
      if (record && createdHere.current && !record.locationPhotoUri) deleteRecord(record.id);
      router.dismissTo('/');
      return;
    }
    // 물건 사진이 있으면: 나중에 찍기(홈에 "위치 사진 남음") / 기록 취소 / 계속 찍기
    const choice = await askLeaveRecord();
    if (choice === 'stay') return;
    if (choice === 'discard') deleteRecord(record.id);
    router.dismissTo('/');
  }

  async function onCaptured(uri: string) {
    if (!record) return;
    const saved = await persistPhoto(uri, newId());
    updateRecord(record.id, { locationPhotoUri: saved, status: 'complete' });
    if (params.wanted) removeWanted(params.wanted);
    // 물건 사진이 없으면 위치 사진에서 태그를 뽑아요
    if (!record.itemPhotoUri) autoTag(record.id, saved);
    router.replace({ pathname: '/record/saved', params: { id: record.id } });
  }

  const quick = recentPlaces
    .filter((p) => !(p.spotId === record?.spotId && p.cellId === (record?.cellId ?? null)) && spotLabel(p.spotId))
    .slice(0, 3);
  // 위치를 아직 안 골랐으면 지난번 위치를 '제안'만 해요. 미리 채우면 다른 곳에 넣었을 때 모르고 저장돼요
  const chosen = !!record?.location;
  const suggestion = !chosen ? quick[0] : undefined;
  const chips = suggestion ? quick.slice(1) : quick;

  return (
    <CameraScreen
      title="어디에 넣었는지 찍기"
      step={2}
      helpTopic="location"
      hint="상자나 수납장이 보이게 찍어 주세요"
      onClose={close}
      onCaptured={onCaptured}
      top={
        <View style={s.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="위치 고르기"
            disabled={!record}
            onPress={() => record && router.push({ pathname: '/places/pick', params: { recordId: record.id } })}
            style={s.picker}>
            <Text style={s.pickerLabel}>위치</Text>
            <Text style={[s.pickerValue, !chosen && s.pickerEmpty]} numberOfLines={1}>
              {record?.location || '아직 안 골랐어요'}
            </Text>
            <Text style={s.pickerAction}>{chosen ? '바꾸기 ›' : '고르기 ›'}</Text>
          </Pressable>
          {suggestion && record ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`지난번 넣은 곳 ${spotLabel(suggestion.spotId, suggestion.cellId)}, 여기로 정하기`}
              onPress={() =>
                updateRecord(record.id, { ...suggestion, location: spotLabel(suggestion.spotId, suggestion.cellId)! })
              }
              style={s.suggest}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.suggestLabel}>지난번 넣은 곳 · 같은 곳이면 눌러요</Text>
                <Text style={s.suggestValue} numberOfLines={1}>
                  {spotLabel(suggestion.spotId, suggestion.cellId)}
                </Text>
              </View>
              <Text style={s.suggestAction}>여기예요</Text>
            </Pressable>
          ) : null}
          {chips.length > 0 && record ? (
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
        record?.itemPhotoUri ? (
          <View style={s.itemRow}>
            <Photo uri={record.itemPhotoUri} size={40} />
            <Text style={s.itemText} numberOfLines={1}>
              방금 찍은 물건 · {record.tags.slice(0, 2).join(', ') || 'AI가 보는 중'}
            </Text>
          </View>
        ) : null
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
  suggest: {
    minHeight: 56,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: C.accentSoft,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  suggestLabel: { color: camera.textSub, fontSize: 13 },
  suggestValue: { color: camera.text, fontSize: 16, fontWeight: '600' },
  suggestAction: { color: C.onAccent, backgroundColor: C.accent, fontSize: 15, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, overflow: 'hidden' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12 },
  itemText: { color: camera.textSub, fontSize: 15, flex: 1 },
  }),
);
