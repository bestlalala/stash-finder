import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { CameraScreen } from '@/components/camera-screen';
import { goBack } from '@/lib/nav';
import { persistPhoto } from '@/lib/photos';
import { useEntitlements } from '@/lib/entitlements-context';
import { newId, useRecords } from '@/lib/records-context';
import { suggestTags } from '@/lib/tagger';

/** 기록 1/2: 넣을 물건 찍기 */
export default function ItemCapture() {
  const { wanted } = useLocalSearchParams<{ wanted?: string }>();
  const { createRecord, updateRecord, getRecord, removeWanted } = useRecords();
  const { consumeAiTag } = useEntitlements();

  async function onCaptured(uri: string) {
    const photoId = newId();
    const saved = await persistPhoto(uri, photoId);
    const preset = wanted ? [wanted] : [];
    const record = createRecord({ itemPhotoUri: saved, tags: preset });
    if (wanted) removeWanted(wanted);
    // AI 태그는 기다리지 않고 뒤에서 채워요. 무료 한도를 다 썼으면 건너뛰어요
    if (!consumeAiTag()) {
      updateRecord(record.id, { aiSkipped: true });
      router.replace({ pathname: '/record/waiting', params: { id: record.id } });
      return;
    }
    suggestTags(saved).then((tags) => {
      const current = getRecord(record.id);
      if (!current) return;
      const merged = [...current.tags, ...tags.filter((t) => !current.tags.includes(t))];
      updateRecord(record.id, { tags: merged });
    });
    router.replace({ pathname: '/record/waiting', params: { id: record.id } });
  }

  return (
    <CameraScreen
      title="넣을 물건 찍기"
      step={1}
      hint="넣을 물건을 펼쳐 놓고 한 번에 찍어 주세요"
      onClose={goBack}
      onCaptured={onCaptured}
      right={{
        label: '건너뛰기',
        onPress: () =>
          router.replace({ pathname: '/record/location', params: wanted ? { wanted } : {} }),
      }}
      bottom={
        wanted ? (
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

const s = StyleSheet.create({
  banner: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#232323' },
  bannerText: { color: '#D0D0D0', fontSize: 13, textAlign: 'center' },
});
