import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UpsellNotice } from '@/components/upsell';
import { Button, C, Photo, SectionTitle, TagEditor, styles } from '@/components/ui';
import { FREE_LIMITS } from '@/lib/plan';
import { useRecords } from '@/lib/records-context';
import { TAGGER_IS_MOCK } from '@/lib/tagger';

/** 넣는 중: 물건 사진과 AI 메모를 보여주고 위치 찍기로 안내 */
export default function Waiting() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, updateRecord } = useRecords();
  const record = records.find((r) => r.id === id);

  if (!record) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>기록을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>이제 넣어 주세요</Text>
          <Text style={{ fontSize: 15, color: C.muted }}>넣고 나서 어디에 뒀는지 한 장만 더 찍으면 끝나요.</Text>
        </View>
        <View style={styles.card}>
          <Photo uri={record.itemPhotoUri} label="물건 사진" style={{ height: 200 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <SectionTitle>{record.aiSkipped ? '메모' : 'AI가 적은 메모'}</SectionTitle>
            {record.tags.length === 0 && !record.aiSkipped ? <ActivityIndicator size="small" color={C.muted} /> : null}
          </View>
          <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
          {record.aiSkipped ? (
            <UpsellNotice
              reason="ai"
              title="이번 달 AI 메모를 다 썼어요"
              body={`무료는 한 달 ${FREE_LIMITS.aiTagsPerMonth}회예요. 태그는 직접 적어 주세요. 기록은 그대로 저장돼요.`}
            />
          ) : TAGGER_IS_MOCK ? (
            <Text style={{ fontSize: 12, color: C.muted }}>AI 연결 전이라 지금은 예시 태그가 붙어요. 틀린 건 눌러서 빼 주세요.</Text>
          ) : null}
        </View>
      </ScrollView>
      <View style={{ padding: 20, gap: 8 }}>
        <Button
          label="넣었어요 · 위치 찍기"
          onPress={() => router.replace({ pathname: '/record/location', params: { id: record.id } })}
        />
        <Button label="나중에 찍을게요" variant="ghost" onPress={() => router.dismissTo('/')} />
      </View>
    </SafeAreaView>
  );
}
