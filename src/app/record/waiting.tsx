import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AiStatusLine, MemoBox } from '@/components/memo-box';
import { Button, Photo, SectionTitle, TagEditor, useStyles } from '@/components/ui';
import { useRecords } from '@/lib/records-context';
import { useColors } from '@/theme/theme';

/** 넣는 중: 물건 사진과 AI 메모를 보여주고 위치 찍기로 안내 */
export default function Waiting() {
  const C = useColors();
  const styles = useStyles();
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
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>이제 넣어 주세요</Text>
          <Text style={{ fontSize: 15, color: C.muted }}>넣고 나서 어디에 뒀는지 한 장만 더 찍으면 끝나요.</Text>
        </View>
        <View style={styles.card}>
          <Photo uri={record.itemPhotoUri} label="물건 사진" style={{ height: 200 }} />
          <SectionTitle>{record.aiStatus === 'done' ? 'AI가 사진에서 본 것' : '태그'}</SectionTitle>
          <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
          <AiStatusLine record={record} />
          {record.aiStatus === 'done' ? (
            <Text style={{ fontSize: 12, color: C.muted }}>사진에 보이는 것만 적어요. 틀린 건 눌러서 빼 주세요.</Text>
          ) : null}
        </View>
        <MemoBox record={record} />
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
