import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceView } from '@/components/place-view';
import { AdSlot } from '@/components/ad-slot';
import { AiStatusLine, MemoBox, NameNeeded } from '@/components/memo-box';
import { ActionRow, Button, Photo, SectionTitle, TagEditor, useStyles } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { useRecords } from '@/lib/records-context';
import { needsName } from '@/lib/search';
import { useColors } from '@/theme/theme';

/** 저장 직후: 확인만 하면 되는 화면 */
export default function Saved() {
  const C = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, updateRecord, deleteRecord } = useRecords();
  const record = records.find((r) => r.id === id);
  // AI가 보는 중이면 기다려요. 끝났는데도 이름이 없으면 적어 달라고 해요
  const askName = !!record && record.aiStatus !== 'pending' && needsName(record);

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
          {record.locationPhotoUri ? <Photo uri={record.locationPhotoUri} label="위치" size={64} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.text }}>✓ 저장했어요</Text>
            <Text style={{ fontSize: 13, color: askName ? C.warnText : C.muted }}>
              {askName ? '물건 이름만 하나 적어 주세요.' : '아래는 확인만 하세요.'}
            </Text>
          </View>
        </View>

        {askName ? (
          <NameNeeded>
            <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
            <AiStatusLine record={record} />
          </NameNeeded>
        ) : (
          <View style={{ gap: 10 }}>
            <SectionTitle>
              {record.aiStatus === 'done' ? (record.itemPhotoUri ? 'AI가 물건 사진에서 본 것' : 'AI가 위치 사진에서 본 것') : '태그'}
            </SectionTitle>
            <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
            <AiStatusLine record={record} />
          </View>
        )}

        <MemoBox record={record} />

        <View style={{ gap: 10 }}>
          <SectionTitle>어디에 넣었나요?</SectionTitle>
          <PlaceView spotId={record.spotId} cellId={record.cellId} />
          {!record.locationPhotoUri ? (
            <Button
              label="위치 사진도 남기기"
              variant="soft"
              onPress={() => router.push({ pathname: '/record/location', params: { id: record.id } })}
            />
          ) : null}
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
      <ActionRow
        style={{ padding: 20 }}
        secondary={{ label: '하나 더 넣기', onPress: () => router.replace('/record/item') }}
        primary={{ label: '완료', onPress: () => router.dismissTo('/') }}
      />
    </SafeAreaView>
  );
}
