import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { KeyboardScrollView } from '@/components/keyboard-scroll';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AiStatusLine, MemoBox } from '@/components/memo-box';
import { HelpButton } from '@/components/screen-header';
import { StepBar } from '@/components/step-bar';
import { ActionRow, Button, Photo, PressScale, SectionTitle, TagEditor, useStyles } from '@/components/ui';
import { askLeaveRecord } from '@/lib/confirm';
import { useRecords } from '@/lib/records-context';
import { needsName } from '@/lib/search';
import { useLeaveDown } from '@/lib/task-screen';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/** 넣는 중: 물건 사진과 AI 메모를 보여주고 위치 찍기로 안내 */
export default function Waiting() {
  const C = useColors();
  const styles = useStyles();
  useLeaveDown();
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
      {/* 카메라 화면과 같은 머리: ✕ 닫기 · 단계 · 도움말. 취소는 ✕를 누른 뒤 고르게 해서 실수로 지우지 않게 해요 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 }}>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={async () => {
            const choice = await askLeaveRecord();
            if (choice === 'stay') return;
            if (choice === 'discard') deleteRecord(record.id);
            router.dismissTo('/');
          }}
          scaleTo={0.92}
          style={{ width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20, color: C.text }}>✕</Text>
        </PressScale>
        <StepBar step={2} tone="paper" />
        <HelpButton topic="record" />
      </View>
      <KeyboardScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18 }} keyboardShouldPersistTaps="handled">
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
      </KeyboardScrollView>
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
            ‘나중에’를 누르면 홈에 남아서 넣은 곳 사진을 이어서 찍을 수 있어요.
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
