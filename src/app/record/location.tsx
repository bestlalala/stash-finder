import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { CameraScreen } from '@/components/camera-screen';
import { Chip, Photo, PressScale, chipRowInset } from '@/components/ui';
import { askLeaveRecord } from '@/lib/confirm';
import { goBack } from '@/lib/nav';
import { persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { newId, useRecords } from '@/lib/records-context';
import { useLeaveDown } from '@/lib/task-screen';
import { useAutoTag } from '@/lib/use-auto-tag';
import { camera } from '@/theme/tokens';
import { makeStyles } from '@/theme/theme';

/**
 * 기록 3/3: 어디에 넣었는지 찍기. id가 없으면 물건 찍기를 건너뛴 경우라, 사진을 찍거나 위치를 고르는 순간 기록을 만들어요.
 * start: 홈의 '이어서 찍기'처럼 이 화면부터 시작할 때. 화면이 아래에서 올라와요 (_layout.tsx)
 */
export default function LocationCapture() {
  const s = useS();
  useLeaveDown();
  const params = useLocalSearchParams<{ id?: string; wanted?: string; spotId?: string; cellId?: string }>();
  const { records, recentPlaces, getRecord, createRecord, updateRecord, deleteRecord, removeWanted } = useRecords();
  const autoTag = useAutoTag();
  const { spotLabel } = usePlaces();
  const [id, setId] = useState(params.id);
  // 이 화면에서 만든 기록. 사진을 못 찍고 나가면 지워요
  const createdHere = useRef<string | null>(null);
  const record = id ? records.find((r) => r.id === id) : undefined;

  // 방 그림에서 칸을 눌러 들어왔으면 그 위치가 처음부터 정해져 있어요
  const presetLabel = !id && params.spotId ? spotLabel(params.spotId, params.cellId || null) : null;
  const preset = presetLabel ? { spotId: params.spotId, cellId: params.cellId || null, location: presetLabel } : null;
  const place = record ?? preset;

  /** 적을 기록. 아직 없으면 지금 만들어요. 열기만 했는데 빈 기록이 남지 않게 미리 만들지 않아요 */
  function ensureRecord() {
    if (record) return record;
    const created = createRecord({ tags: params.wanted ? [params.wanted] : [], ...preset });
    createdHere.current = created.id;
    setId(created.id);
    return created;
  }

  // ✕ 말고 기기 뒤로 가기·밀어서 뒤로 가기로 나가도, 사진 없이 위치만 고른 기록은 남기지 않아요 (홈에서 안 보여요)
  useEffect(
    () => () => {
      const mine = createdHere.current ? getRecord(createdHere.current) : undefined;
      if (mine && mine.status !== 'complete' && !mine.itemPhotoUri && !mine.locationPhotoUri) deleteRecord(mine.id);
    },
    [getRecord, deleteRecord],
  );

  async function close() {
    // 이미 저장한 기록에 위치 사진만 더하러 온 거면 그냥 돌아가요 (기록은 그대로)
    if (record?.status === 'complete') {
      goBack();
      return;
    }
    // 아직 사진이 없으면 그냥 나가요. 여기서 만든 기록은 화면이 닫히면서 지워져요
    if (!record?.itemPhotoUri) {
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
    const record = ensureRecord();
    const saved = await persistPhoto(uri, newId());
    // 사진을 저장하는 사이에 화면을 나갔으면 기록도 이미 지워졌어요
    if (!getRecord(record.id)) return;
    const alreadySaved = record.status === 'complete';
    updateRecord(record.id, { locationPhotoUri: saved, status: 'complete' });
    if (params.wanted) removeWanted(params.wanted);
    // 물건 사진이 없으면 위치 사진에서 태그를 뽑아요
    if (!record.itemPhotoUri) autoTag(record.id, saved);
    // 저장 화면에서 위치 사진만 더하러 왔으면 그 화면으로 돌아가요
    if (alreadySaved) {
      goBack();
      return;
    }
    router.replace({ pathname: '/record/saved', params: { id: record.id, fresh: '1' } });
    // 위치를 안 고르고 찍었으면 위치 고르기를 바로 이어서 열어요. 위치 칸을 못 보고 셔터만 누르는 경우가 많아요.
    // 저장 화면 위에 열어서, 고르거나 '위치 미정으로 두기'를 누르면 저장 화면으로 돌아가요
    if (!record.location) {
      router.push({ pathname: '/places/pick', params: { recordId: record.id, afterShot: '1' } });
    }
  }

  // 위치 사진은 선택이에요. 물건 사진이 있고 위치도 골랐으면 사진 없이 저장할 수 있어요
  function saveWithoutLocationPhoto() {
    if (!record) return;
    updateRecord(record.id, { status: 'complete' });
    if (params.wanted) removeWanted(params.wanted);
    router.replace({ pathname: '/record/saved', params: { id: record.id, fresh: '1' } });
  }
  const canSkipPhoto = !!record?.itemPhotoUri && !!record.location && record.status !== 'complete';

  const quick = recentPlaces
    .filter((p) => !(p.spotId === place?.spotId && p.cellId === (place?.cellId ?? null)) && spotLabel(p.spotId))
    .slice(0, 3);
  // 위치를 아직 안 골랐으면 지난번 위치를 '제안'만 해요. 미리 채우면 다른 곳에 넣었을 때 모르고 저장돼요
  const chosen = !!place?.location;
  const suggestion = !chosen ? quick[0] : undefined;
  const chips = suggestion ? quick.slice(1) : quick;

  return (
    <CameraScreen
      title="어디에 넣었는지 찍기"
      step={3}
      helpTopic="location"
      hint="상자나 수납장이 보이게 찍어 주세요"
      onClose={close}
      onCaptured={onCaptured}
      right={canSkipPhoto ? { label: '사진 없이 저장', onPress: saveWithoutLocationPhoto } : undefined}
      top={
        <View style={s.top}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="위치 고르기"
            onPress={() => router.push({ pathname: '/places/pick', params: { recordId: ensureRecord().id } })}
            style={s.picker}>
            <Text style={s.pickerLabel}>위치</Text>
            <Text style={[s.pickerValue, !chosen && s.pickerEmpty]} numberOfLines={1}>
              {place?.location || '아직 안 골랐어요'}
            </Text>
            <Text style={s.pickerAction}>{chosen ? '바꾸기 ›' : '고르기 ›'}</Text>
          </PressScale>
          {suggestion ? (
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`지난번 넣은 곳 ${spotLabel(suggestion.spotId, suggestion.cellId)}, 여기로 정하기`}
              onPress={() =>
                updateRecord(ensureRecord().id, { ...suggestion, location: spotLabel(suggestion.spotId, suggestion.cellId)! })
              }
              style={s.suggest}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.suggestLabel}>지난번 넣은 곳 · 같은 곳이면 눌러요</Text>
                <Text style={s.suggestValue} numberOfLines={1}>
                  {spotLabel(suggestion.spotId, suggestion.cellId)}
                </Text>
              </View>
              <Text style={s.suggestAction}>여기예요</Text>
            </PressScale>
          ) : null}
          {chips.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, ...chipRowInset }}>
              {chips.map((p) => {
                const label = spotLabel(p.spotId, p.cellId)!;
                return (
                  <Chip
                    key={`${p.spotId}/${p.cellId}`}
                    label={label}
                    onPress={() => updateRecord(ensureRecord().id, { ...p, location: label })}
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
            <Text style={s.itemText} numberOfLines={2}>
              {/* AI를 껐거나 아직 안 불렀으면 'AI가 보는 중'이라고 하지 않아요. 이름은 저장 화면에서 적어요.
                  위치 사진을 찍으면 위치 고르기가 먼저 나오니 '다음 화면'이라고 하지 않아요 */}
              방금 찍은 물건 ·{' '}
              {record.tags.slice(0, 2).join(', ') || (record.aiStatus === 'pending' ? 'AI가 보는 중' : '이름은 저장할 때 적어요')}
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
