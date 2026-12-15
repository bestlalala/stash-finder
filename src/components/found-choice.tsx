import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { deletePhoto } from '@/lib/photos';
import { useRecords } from '@/lib/records-context';
import { takeOutPatch } from '@/lib/take-out';
import type { StashRecord } from '@/lib/types';
import { makeStyles } from '@/theme/theme';
import { hit, type } from '@/theme/tokens';

import { ActionRow } from './ui';

/** took: 꺼내 감 · left: 그대로 둠 · moved: 다른 곳에 있어서 위치를 고르러 감 */
export type FoundOutcome = 'took' | 'left' | 'moved';

export function foundDoneText(o: FoundOutcome): string {
  if (o === 'took') return '✓ 꺼내 쓰는 중으로 적어 뒀어요. 다 쓰면 홈에서 ‘다시 넣기’를 눌러 주세요.';
  if (o === 'moved') return '✓ 확인했어요. 찾은 곳으로 위치를 고쳐 주세요.';
  return '✓ 확인했어요. 기록 날짜를 오늘로 바꿨어요.';
}

/**
 * 찾았을 때 한 번만 물어요: 꺼내 가요 / 그대로 둬요. 카메라는 열지 않아요.
 * 찾았다는 건 대개 지금 꺼내 쓰려는 거라, 그 자리를 찍어 봐야 다시 넣을 때 곧 틀려져요.
 * 다른 곳에 있었는데 그대로 두면 사진 없이 위치만 골라요.
 */
export function FoundChoice({ record, onDone }: { record: StashRecord; onDone: (o: FoundOutcome) => void }) {
  const s = useS();
  const { updateRecord } = useRecords();

  function takeOut() {
    updateRecord(record.id, takeOutPatch(Date.now()));
    onDone('took');
  }

  // 다른 곳에서 찾았거나 위치 미정이었으면, 틀린 위치 사진을 비우고 찾은 곳만 골라요
  function pickPlace() {
    const old = record.locationPhotoUri;
    updateRecord(record.id, { confirmedAt: Date.now(), ...(record.location ? { locationPhotoUri: null } : {}) });
    if (record.location) deletePhoto(old);
    onDone('moved');
    router.push({ pathname: '/places/pick', params: { recordId: record.id } });
  }

  function leave() {
    if (!record.location) return pickPlace();
    updateRecord(record.id, { confirmedAt: Date.now() });
    onDone('left');
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={s.ask}>찾았어요! 어떻게 할까요?</Text>
      <ActionRow
        secondary={{ label: '그대로 둬요', onPress: leave }}
        primary={{ label: '꺼내 가요', onPress: takeOut }}
      />
      {record.location ? (
        <Pressable accessibilityRole="button" onPress={pickPlace} style={s.quiet}>
          <Text style={s.quietText}>다른 곳에 있었어요 · 거기 둘게요</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    ask: { ...type.label, color: C.text, textAlign: 'center' },
    quiet: { alignSelf: 'center', minHeight: hit.min, paddingHorizontal: 16, justifyContent: 'center' },
    quietText: { ...type.caption, fontWeight: '600', color: C.textSub, textDecorationLine: 'underline' },
  }),
);
