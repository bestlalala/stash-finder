import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CameraScreen } from '@/components/camera-screen';
import { Chip, Photo } from '@/components/ui';
import { persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { useEntitlements } from '@/lib/entitlements-context';
import { newId, useRecords } from '@/lib/records-context';
import { suggestTags } from '@/lib/tagger';

/** 기록 2/2: 어디에 넣었는지 찍기. id가 없으면 물건 찍기를 건너뛴 경우라 여기서 기록을 만들어요. */
export default function LocationCapture() {
  const params = useLocalSearchParams<{ id?: string; wanted?: string }>();
  const { records, recentPlaces, createRecord, updateRecord, deleteRecord, getRecord, removeWanted } = useRecords();
  const { consumeAiTag } = useEntitlements();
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

  // 위치를 아직 안 골랐으면 가장 최근 핀을 기본으로
  const defaulted = useRef(false);
  useEffect(() => {
    if (!record || defaulted.current) return;
    defaulted.current = true;
    if (record.spotId || record.location) return;
    const recent = recentPlaces.find((p) => spotLabel(p.spotId));
    if (recent) updateRecord(record.id, { ...recent, location: spotLabel(recent.spotId, recent.cellId)! });
  }, [record, recentPlaces, spotLabel, updateRecord]);

  function close() {
    // 여기서 만든 빈 기록은 지워요. 물건 사진이 있는 기록은 홈에 "위치 사진 남음"으로 남아요.
    if (record && createdHere.current && !record.itemPhotoUri && !record.locationPhotoUri) deleteRecord(record.id);
    router.dismissTo('/');
  }

  async function onCaptured(uri: string) {
    if (!record) return;
    const saved = await persistPhoto(uri, newId());
    updateRecord(record.id, { locationPhotoUri: saved, status: 'complete' });
    if (params.wanted) removeWanted(params.wanted);
    if (!record.itemPhotoUri && !consumeAiTag()) {
      updateRecord(record.id, { aiSkipped: true });
    } else if (!record.itemPhotoUri) {
      // 물건 사진이 없으면 위치 사진에서 태그를 뽑아요
      suggestTags(saved).then((tags) => {
        const current = getRecord(record.id);
        if (!current) return;
        updateRecord(record.id, { tags: [...current.tags, ...tags.filter((t) => !current.tags.includes(t))] });
      });
    }
    router.replace({ pathname: '/record/saved', params: { id: record.id } });
  }

  const quick = recentPlaces
    .filter((p) => !(p.spotId === record?.spotId && p.cellId === (record?.cellId ?? null)) && spotLabel(p.spotId))
    .slice(0, 3);

  return (
    <CameraScreen
      title="어디에 넣었는지 찍기"
      step={2}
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
            <Text style={s.pickerValue} numberOfLines={1}>
              {record?.location || '눌러서 방과 수납장 고르기'}
            </Text>
            <Text style={s.pickerAction}>바꾸기 ›</Text>
          </Pressable>
          {quick.length > 0 && record ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {quick.map((p) => {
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

const s = StyleSheet.create({
  top: { paddingHorizontal: 16, gap: 8 },
  picker: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickerLabel: { color: '#BDBDBD', fontSize: 13 },
  pickerValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', flex: 1 },
  pickerAction: { color: '#C9D6FF', fontSize: 14, fontWeight: '600' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 12 },
  itemText: { color: '#D0D0D0', fontSize: 13, flex: 1 },
});
