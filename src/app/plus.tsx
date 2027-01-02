import { Redirect, useLocalSearchParams } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { Button, PressScale, useStyles } from '@/components/ui';
import { BILLING_IS_MOCK } from '@/lib/billing';
import { notify } from '@/lib/confirm';
import { useEntitlements } from '@/lib/entitlements-context';
import { goBack } from '@/lib/nav';
import { FREE_LIMITS, LEGAL_URLS, MONETIZATION_ENABLED, PLUS_BENEFITS, PRODUCTS, type ProductId } from '@/lib/plan';
import { makeStyles, useColors } from '@/theme/theme';

const HEADLINES: Record<string, string> = {
  ai: `이번 달 AI 메모 ${FREE_LIMITS.aiTagsPerMonth}회를 다 썼어요`,
  rooms: `방은 ${FREE_LIMITS.rooms}개까지 무료예요`,
};

/** 페이월. 무료 출시 중(수익화 꺼짐)엔 살 수 있는 게 없어서 홈으로 보내요 (#110) */
export default function Plus() {
  if (!MONETIZATION_ENABLED) return <Redirect href="/" />;
  return <Paywall />;
}

/** 페이월: 플러스 구독 / 광고만 없애기 */
function Paywall() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { isPlus, adFree, purchase, restore } = useEntitlements();
  const [selected, setSelected] = useState<ProductId>('plus_yearly');
  const [busy, setBusy] = useState(false);

  async function buy(id: ProductId) {
    setBusy(true);
    try {
      const result = await purchase(id);
      if (result.ok) {
        notify(id === 'remove_ads' ? '이제 광고가 안 나와요. 고마워요!' : '플러스가 시작됐어요. 고마워요!');
        goBack();
      } else if (result.reason !== 'cancelled') {
        notify(result.message ?? '결제를 마치지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function onRestore() {
    setBusy(true);
    try {
      notify((await restore()) ? '구매 내역을 되찾았어요.' : '되찾을 구매 내역이 없어요.');
    } finally {
      setBusy(false);
    }
  }

  if (isPlus) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title="플러스" />
        <View style={{ padding: 20, gap: 16 }}>
          <Text style={s.headline}>플러스를 쓰고 있어요</Text>
          <Text style={s.sub}>AI 메모와 방을 마음껏 쓰세요.</Text>
          <Button label="확인" onPress={goBack} />
        </View>
      </SafeAreaView>
    );
  }

  const product = PRODUCTS[selected];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="어따둠 플러스" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>
        <View style={{ gap: 6 }}>
          <Text style={s.headline}>{(from && HEADLINES[from]) || '넣어둔 물건, 끝까지 찾아드려요'}</Text>
          <Text style={s.sub}>기록과 검색은 무료로 계속 쓸 수 있어요. 플러스는 더 편하게 해 줘요.</Text>
        </View>

        <View style={[styles.card, { gap: 14 }]}>
          {PLUS_BENEFITS.map((b) => (
            <View key={b.title} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={{ fontSize: 16, color: C.accent, fontWeight: '700' }}>✓</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{b.title}</Text>
                <Text style={{ fontSize: 13, color: C.muted }}>{b.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ gap: 10 }} accessibilityRole="radiogroup">
          {(['plus_yearly', 'plus_monthly'] as const).map((id) => {
            const p = PRODUCTS[id];
            const on = selected === id;
            return (
              <PressScale
                key={id}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => setSelected(id)}
                style={[s.option, on && { borderColor: C.accent, backgroundColor: C.accentSoft }]}>
                <View style={[s.radio, on && { borderColor: C.accent }]}>{on ? <View style={s.radioDot} /> : null}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>{p.title}</Text>
                    {p.badge ? (
                      <View style={s.badge}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: C.onAccent }}>{p.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  {p.note ? <Text style={{ fontSize: 12, color: C.muted }}>{p.note}</Text> : null}
                </View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>{p.price}</Text>
              </PressScale>
            );
          })}
        </View>

        {!adFree ? (
          <PressScale
            accessibilityRole="button"
            disabled={busy}
            onPress={() => buy('remove_ads')}
            style={[styles.card, { flexDirection: 'row', alignItems: 'center', padding: 14 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{PRODUCTS.remove_ads.title}</Text>
              <Text style={{ fontSize: 12, color: C.muted }}>구독 없이 {PRODUCTS.remove_ads.note}</Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{PRODUCTS.remove_ads.price} ›</Text>
          </PressScale>
        ) : null}

        <Text style={s.legal}>
          구독은 {product.period}마다 {product.price}이 자동으로 결제되고, 기간이 끝나기 24시간 전까지 스토어의 구독 관리에서
          해지하지 않으면 갱신돼요. 무료 체험 중 해지하면 결제되지 않아요.
        </Text>
        {BILLING_IS_MOCK ? (
          <Text style={[s.legal, { color: C.warnText }]}>개발용 모의 결제예요. 실제로 돈이 나가지 않아요.</Text>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
          <Button label="구매 복원" variant="ghost" disabled={busy} onPress={onRestore} />
          {LEGAL_URLS.terms ? <Button label="이용약관" variant="ghost" onPress={() => openBrowserAsync(LEGAL_URLS.terms)} /> : null}
          {LEGAL_URLS.privacy ? (
            <Button label="개인정보처리방침" variant="ghost" onPress={() => openBrowserAsync(LEGAL_URLS.privacy)} />
          ) : null}
        </View>
      </ScrollView>
      <View style={{ padding: 20 }}>
        <Button
          label={selected === 'plus_yearly' ? '7일 무료로 시작하기' : `${product.price}로 시작하기`}
          variant="primary"
          disabled={busy}
          onPress={() => buy(selected)}
        />
      </View>
    </SafeAreaView>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  headline: { fontSize: 24, fontWeight: '700', color: C.text, lineHeight: 32 },
  sub: { fontSize: 15, color: C.muted, lineHeight: 21 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: C.accent },
  legal: { fontSize: 11, color: C.muted, lineHeight: 16 },
  }),
);
