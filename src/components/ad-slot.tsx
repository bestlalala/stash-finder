import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { adsModule, BANNER_UNIT_ID, startAds } from '@/lib/ads';
import { useEntitlements } from '@/lib/entitlements-context';
import { FREE_LIMITS, MONETIZATION_ENABLED } from '@/lib/plan';
import { useRecords } from '@/lib/records-context';
import { makeStyles } from '@/theme/theme';
import { hit } from '@/theme/tokens';
import { PressScale } from './ui';

/**
 * 광고 자리.
 *
 * 개발 빌드·출시 빌드에선 AdMob 적응형 배너를 보여줘요 (src/lib/ads.ts).
 * Expo Go·웹, 광고 동의를 못 받았을 때, 광고를 못 불러왔을 때, 출시 빌드에 실제 광고 단위 ID가 없을 때는
 * "광고 없애기"를 알리는 자체 광고를 보여줘요.
 * 규칙: 기록 중 화면(저장 직후 확인·기록 수정 포함), 검색 결과 위쪽에는 넣지 않아요 (급한 순간이에요).
 * 놓는 자리: 스크롤 안이 아니라 화면 맨 아래에 고정해요 (SafeAreaView의 마지막 자식). 앵커 배너 자리와 같아요.
 */
export function AdSlot() {
  const { adFree, ready } = useEntitlements();
  const { records } = useRecords();
  // 무료 출시 중엔 자체 광고도 안 보여요. 살 수 없는 '광고 없애기'를 권하면 안 돼요 (#110)
  if (!MONETIZATION_ENABLED || !ready || adFree) return null;
  // 첫 경험은 광고 없이
  if (records.filter((r) => r.status === 'complete').length < FREE_LIMITS.adsAfterRecords) return null;
  return BANNER_UNIT_ID ? <AdMobBanner unitId={BANNER_UNIT_ID} /> : <HouseAd />;
}

type BannerRef = InstanceType<NonNullable<ReturnType<typeof adsModule>>['BannerAd']>;

function AdMobBanner({ unitId }: { unitId: string }) {
  const s = useS();
  // starting: 동의 확인 중(아무것도 안 그려요) / banner: 실제 광고 / house: 자체 광고
  const [mode, setMode] = useState<'starting' | 'banner' | 'house'>('starting');
  const ref = useRef<BannerRef>(null);

  useEffect(() => {
    let alive = true;
    startAds().then((ok) => {
      if (alive) setMode(ok ? 'banner' : 'house');
    });
    return () => {
      alive = false;
    };
  }, []);

  // iOS는 앱이 오래 뒤로 가 있으면 배너가 비어서, 돌아올 때 다시 불러요 (AdMob 문서 권장)
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') ref.current?.load();
    });
    return () => sub.remove();
  }, []);

  const m = adsModule();
  if (mode === 'house' || !m) return <HouseAd />;
  if (mode === 'starting') return null;
  const { BannerAd, BannerAdSize } = m;
  return (
    <View style={s.bannerBox}>
      <BannerAd
        ref={ref}
        unitId={unitId}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setMode('house')}
      />
    </View>
  );
}

/** 자체 광고: 광고 없애기 안내 */
function HouseAd() {
  const s = useS();
  return (
    <View style={s.box} accessibilityLabel="광고">
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.badgeText}>광고</Text>
        <Text style={s.title}>광고 없이 쓰고 싶으세요?</Text>
        <Text style={s.body}>한 번만 사면 광고가 사라져요.</Text>
      </View>
      <PressScale accessibilityRole="button" onPress={() => router.push('/plus')} style={s.cta}>
        <Text style={s.ctaText}>광고 없애기</Text>
      </PressScale>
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
  // 실제 배너도 같은 띠 안에 가운데로 놓아요
  bannerBox: { alignItems: 'center', borderTopWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  badgeText: { fontSize: 10, color: C.muted },
  title: { fontSize: 14, fontWeight: '700', color: C.text },
  body: { fontSize: 12, color: C.muted },
  cta: { minHeight: hit.min, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.chip, justifyContent: 'center' },
  ctaText: { fontSize: 13, fontWeight: '700', color: C.text },
  }),
);
