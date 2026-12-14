import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AiStatusLine, MemoBox } from '@/components/memo-box';
import { ActionRow, Button, Photo, SectionTitle, TagEditor, useStyles } from '@/components/ui';
import { confirmDiscardRecord } from '@/lib/confirm';
import { useRecords } from '@/lib/records-context';
import { needsName } from '@/lib/search';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/** 넣는 중: 물건 사진과 AI 메모를 보여주고 위치 찍기로 안내 */
export default function Waiting() {
  const C = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, updateRecord, deleteRecord } = useRecords();
  const record = records.find((r) => r.id === id);
  const askName = !!record && record.aiStatus !== 'pending' && needsName(record);
  // 방 그림에서 칸을 눌러 들어왔으면 위치가 이미 정해져 있어요. 그땐 위치 사진이 선택이에요
  const placed = !!record?.location;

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
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: -8, marginRight: -8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이 기록 취소"
            onPress={() =>
              confirmDiscardRecord(() => {
                deleteRecord(record.id);
                router.dismissTo('/');
              })
            }
            style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: C.danger }}>기록 취소</Text>
          </Pressable>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>이제 넣어 주세요</Text>
          <Text style={{ fontSize: 15, color: C.muted }}>
            {placed ? '넣고 나서 저장하면 끝나요. 위치 사진은 찍어도, 안 찍어도 돼요.' : '넣고 나서 어디에 뒀는지 한 장만 더 찍으면 끝나요.'}
          </Text>
        </View>
        <View style={[styles.card, askName && { borderColor: C.warnText, borderWidth: 1.5 }]}>
          <Photo uri={record.itemPhotoUri} label="물건 사진" style={{ height: 200 }} />
          <SectionTitle>{record.aiStatus === 'done' ? 'AI가 사진에서 본 것' : askName ? '물건 이름' : '태그'}</SectionTitle>
          {askName ? (
            <Text style={{ fontSize: 15, color: C.text }}>이름이 없으면 나중에 검색해도 안 나와요. 하나만 적어 주세요.</Text>
          ) : null}
          <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
          <AiStatusLine record={record} />
          {record.aiStatus === 'done' ? (
            <Text style={{ fontSize: 12, color: C.muted }}>사진에 보이는 것만 적어요. 틀린 건 눌러서 빼 주세요.</Text>
          ) : null}
        </View>
        <MemoBox record={record} />
      </ScrollView>
      {placed ? (
        <View style={{ padding: 20, gap: 12 }}>
          <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }]}>
            <Text style={{ fontSize: 13, color: C.muted }}>넣을 곳</Text>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: C.text }} numberOfLines={1}>
              {record.location}
            </Text>
            <Button
              label="바꾸기"
              variant="soft"
              style={{ minHeight: hit.min }}
              onPress={() => router.push({ pathname: '/places/pick', params: { recordId: record.id } })}
            />
          </View>
          <ActionRow
            secondary={{
              label: '위치 사진도 찍기',
              onPress: () => router.replace({ pathname: '/record/location', params: { id: record.id } }),
            }}
            primary={{
              label: '넣었어요 · 저장',
              onPress: () => {
                updateRecord(record.id, { status: 'complete' });
                router.replace({ pathname: '/record/saved', params: { id: record.id, fresh: '1' } });
              },
            }}
          />
        </View>
      ) : (
        <View style={{ padding: 20, gap: 8 }}>
          <Text style={{ fontSize: 14, color: C.muted, textAlign: 'center' }}>
            ‘나중에’를 누르면 홈에 ‘위치 사진 남음’으로 남아요.
          </Text>
          <ActionRow
            secondary={{ label: '나중에', onPress: () => router.dismissTo('/') }}
            primary={{
              label: '넣었어요 · 위치 찍기',
              onPress: () => router.replace({ pathname: '/record/location', params: { id: record.id } }),
            }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}
