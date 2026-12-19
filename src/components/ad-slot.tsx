import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { useEntitlements } from '@/lib/entitlements-context';
import { FREE_LIMITS } from '@/lib/plan';
import { useRecords } from '@/lib/records-context';
import { makeStyles } from '@/theme/theme';
import { hit } from '@/theme/tokens';



/**
 * 광고 자리.
 *
 * 지금은 실제 광고 대신 "광고 없애기"를 알리는 자체 광고를 보여줘요.
 * 출시 전에 이 안을 AdMob(react-native-google-mobile-ads) 배너/네이티브 광고로 바꿔요.
 * 규칙: 기록 중 화면(저장 직후 확인·기록 수정 포함), 검색 결과 위쪽에는 넣지 않아요 (급한 순간이에요).
 * 놓는 자리: 스크롤 안이 아니라 화면 맨 아래에 고정해요 (SafeAreaView의 마지막 자식). 앵커 배너 자리와 같아요.
 */
export function AdSlot() {
  const s = useS();
  const { adFree, ready } = useEntitlements();
  const { records } = useRecords();
  if (!ready || adFree) return null;
  // 첫 경험은 광고 없이
  if (records.filter((r) => r.status === 'complete').length < FREE_LIMITS.adsAfterRecords) return null;

  return (
    <View style={s.box} accessibilityLabel="광고">
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.badgeText}>광고</Text>
        <Text style={s.title}>광고 없이 쓰고 싶으세요?</Text>
        <Text style={s.body}>한 번만 사면 광고가 사라져요.</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/plus')} style={s.cta}>
        <Text style={s.ctaText}>광고 없애기</Text>
      </Pressable>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  // 화면 아래 끝에 붙는 띠. 위쪽 선 하나로 내용과 나눠요
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  badgeText: { fontSize: 10, color: C.muted },
  title: { fontSize: 14, fontWeight: '700', color: C.text },
  body: { fontSize: 12, color: C.muted },
  cta: { minHeight: hit.min, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.chip, justifyContent: 'center' },
  ctaText: { fontSize: 13, fontWeight: '700', color: C.text },
  }),
);
