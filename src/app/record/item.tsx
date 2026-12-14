import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { CameraScreen } from '@/components/camera-screen';
import { goBack } from '@/lib/nav';
import { persistPhoto } from '@/lib/photos';
import { usePlaces } from '@/lib/places-context';
import { newId, useRecords } from '@/lib/records-context';
import { useAutoTag } from '@/lib/use-auto-tag';
import { camera } from '@/theme/tokens';
import { makeStyles } from '@/theme/theme';

/** 기록 1/2: 넣을 물건 찍기 */
export default function ItemCapture() {
  const s = useS();
  // spotId·cellId: 방 그림에서 수납장(칸)을 먼저 눌러 들어왔을 때. 위치가 이미 정해져 있어요
  const { wanted, spotId, cellId } = useLocalSearchParams<{ wanted?: string; spotId?: string; cellId?: string }>();
  const { createRecord, removeWanted } = useRecords();
  const { spotLabel } = usePlaces();
  const autoTag = useAutoTag();
  const placeLabel = spotId ? spotLabel(spotId, cellId || null) : null;
  const place = spotId && placeLabel ? { spotId, cellId: cellId || null, location: placeLabel } : {};
  const passParams = { ...(wanted ? { wanted } : {}), ...(spotId && placeLabel ? { spotId, ...(cellId ? { cellId } : {}) } : {}) };

  async function onCaptured(uri: string) {
    const photoId = newId();
    const saved = await persistPhoto(uri, photoId);
    const preset = wanted ? [wanted] : [];
    const record = createRecord({ itemPhotoUri: saved, tags: preset, ...place });
    if (wanted) removeWanted(wanted);
    // AI 태그는 기다리지 않고 뒤에서 채워요
    autoTag(record.id, saved);
    router.replace({ pathname: '/record/waiting', params: { id: record.id } });
  }

  return (
    <CameraScreen
      title="넣을 물건 찍기"
      step={1}
      helpTopic="record"
      hint="넣을 물건을 펼쳐 놓고 한 번에 찍어 주세요"
      onClose={goBack}
      onCaptured={onCaptured}
      right={{
        label: '건너뛰기',
        onPress: () => router.replace({ pathname: '/record/location', params: passParams }),
      }}
      bottom={
        placeLabel ? (
          <View style={s.banner}>
            <Text style={s.bannerText}>‘{placeLabel}’에 넣어요</Text>
          </View>
        ) : wanted ? (
          <View style={s.banner}>
            <Text style={s.bannerText}>‘{wanted}’ 태그가 자동으로 붙어요</Text>
          </View>
        ) : (
          <View style={s.banner}>
            <Text style={s.bannerText}>열린 선반이라 다 보이면 ‘건너뛰기’로 위치만 찍어요</Text>
          </View>
        )
      }
    />
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  banner: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: camera.panel },
  bannerText: { color: camera.textSub, fontSize: 15, textAlign: 'center' },
  }),
);
