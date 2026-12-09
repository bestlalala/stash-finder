import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceView } from '@/components/place-view';
import { AdSlot } from '@/components/ad-slot';
import { UpsellNotice } from '@/components/upsell';
import { Button, C, Photo, SectionTitle, TagEditor, styles } from '@/components/ui';
import { FREE_LIMITS } from '@/lib/plan';
import { confirmDelete } from '@/lib/confirm';
import { useRecords } from '@/lib/records-context';

/** 저장 직후: 확인만 하면 되는 화면 */
export default function Saved() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, updateRecord, deleteRecord } = useRecords();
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
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {record.itemPhotoUri ? <Photo uri={record.itemPhotoUri} label="물건" size={64} /> : null}
          {record.itemPhotoUri ? <Text style={{ color: C.muted }}>›</Text> : null}
          <Photo uri={record.locationPhotoUri} label="위치" size={64} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.text }}>✓ 저장했어요</Text>
            <Text style={{ fontSize: 13, color: C.muted }}>아래는 확인만 하세요.</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>
            {record.aiSkipped ? '태그' : record.itemPhotoUri ? 'AI가 적은 메모 (물건 사진에서)' : 'AI가 찾은 물건'}
          </SectionTitle>
          <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
          {record.aiSkipped && record.tags.length === 0 ? (
            <UpsellNotice
              reason="ai"
              title="이번 달 AI 메모를 다 썼어요"
              body={`무료는 한 달 ${FREE_LIMITS.aiTagsPerMonth}회예요. 태그는 직접 적어 주세요. 기록은 그대로 저장돼요.`}
            />
          ) : null}
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>어디에 넣었나요?</SectionTitle>
          <PlaceView spotId={record.spotId} cellId={record.cellId} />
          <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', padding: 12 }]}>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: record.location ? C.text : C.warnText }}>
              {record.location || '위치 미정'}
            </Text>
            <Button
              label={record.location ? '바꾸기' : '위치 고르기'}
              variant="soft"
              style={{ minHeight: 40 }}
              onPress={() => router.push({ pathname: '/places/pick', params: { recordId: record.id } })}
            />
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>메모 (선택)</SectionTitle>
          <TextInput
            value={record.memo}
            onChangeText={(memo) => updateRecord(record.id, { memo })}
            placeholder="예: 작년 겨울에 넣음"
            placeholderTextColor={C.muted}
            style={styles.input}
            accessibilityLabel="메모"
          />
        </View>

        <AdSlot />

        <Button
          label="이 기록 삭제"
          variant="danger"
          onPress={() =>
            confirmDelete('이 기록을 삭제할까요? 사진과 위치 정보가 함께 지워지고 되돌릴 수 없어요.', () => {
              deleteRecord(record.id);
              router.dismissTo('/');
            })
          }
        />
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 20 }}>
        <Button label="하나 더 넣기" variant="soft" style={{ flex: 1 }} onPress={() => router.replace('/record/item')} />
        <Button label="완료" style={{ flex: 1 }} onPress={() => router.dismissTo('/')} />
      </View>
    </SafeAreaView>
  );
}
