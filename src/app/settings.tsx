import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackupSection } from '@/components/backup-section';
import { ScreenHeader } from '@/components/screen-header';
import { Button, Chip, SectionTitle, useStyles } from '@/components/ui';
import { privacyOptionsRequired, showPrivacyOptions } from '@/lib/ads';
import { type AiPrefs, loadAiPrefs, saveAiPrefs } from '@/lib/ai-prefs';
import { notify } from '@/lib/confirm';
import { useEntitlements } from '@/lib/entitlements-context';
import { usePlaces } from '@/lib/places-context';
import { LEGAL_URLS, MONETIZATION_ENABLED } from '@/lib/plan';
import { useRecords } from '@/lib/records-context';
import { saveTextSize, type TextSize, useTextSize } from '@/lib/text-size';
import { makeStyles, useColors } from '@/theme/theme';

function formatDate(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

const TEXT_SIZES: { value: TextSize; label: string }[] = [
  { value: 'normal', label: '보통' },
  { value: 'large', label: '크게' },
];

/** 설정: 지금 요금제, 이번 달 사용량, 구매 복원, AI 태그, 글자 크기, 백업 */
export default function Settings() {
  const C = useColors();
  const styles = useStyles();
  const ent = useEntitlements();
  const { rooms } = usePlaces();
  const { records } = useRecords();
  const textSize = useTextSize();
  const [aiPrefs, setAiPrefs] = useState<AiPrefs>({ enabled: true, consented: false });
  // 유럽 등에서 광고 동의를 받았으면 다시 고를 수 있는 버튼을 둬야 해요 (Google 정책)
  const [adPrivacy, setAdPrivacy] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!ent.adFree) privacyOptionsRequired().then((v) => alive && setAdPrivacy(v));
    return () => {
      alive = false;
    };
  }, [ent.adFree]);

  useEffect(() => {
    loadAiPrefs().then(setAiPrefs);
  }, []);

  const planName = ent.isPlus ? '플러스' : ent.adFree ? '무료 · 광고 없음' : '무료';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="설정" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>
        {/* 무료 출시 중(수익화 꺼짐)엔 요금제가 하나뿐이라 카드를 숨겨요 (#110) */}
        {MONETIZATION_ENABLED ? (
          <View style={styles.card}>
            <Text style={{ fontSize: 13, color: C.muted }}>지금 쓰는 요금제</Text>
            <Text style={{ fontSize: 24, fontWeight: '700', color: C.text }}>{planName}</Text>
            {ent.plusUntil ? <Text style={{ fontSize: 13, color: C.muted }}>{formatDate(ent.plusUntil)}까지</Text> : null}
            {!ent.isPlus ? (
              <Button label="플러스 알아보기" variant="primary" onPress={() => router.push('/plus')} />
            ) : null}
          </View>
        ) : null}

        <View style={{ gap: 10 }}>
          <SectionTitle>이번 달 사용량</SectionTitle>
          <View style={styles.card}>
            <UsageRow label="AI 메모" used={ent.aiUsedThisMonth} limit={ent.aiLimit} unit="회" />
            {MONETIZATION_ENABLED ? <UsageRow label="방" used={rooms.length} limit={ent.roomLimit} unit="개" /> : null}
            <UsageRow label="기록" used={records.length} limit={Infinity} unit="건" />
          </View>
          <Text style={{ fontSize: 12, color: C.muted }}>
            {MONETIZATION_ENABLED ? '기록과 검색은 요금제와 상관없이 무제한이에요.' : '기록과 검색은 무제한이에요.'}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>글자 크기</SectionTitle>
          <View style={styles.card}>
            <View style={styles.wrap}>
              {TEXT_SIZES.map((o) => (
                <Chip key={o.value} label={o.label} selected={textSize === o.value} onPress={() => saveTextSize(o.value)} />
              ))}
            </View>
            <Text style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>
              글자가 작아 읽기 힘들면 ‘크게’를 골라 주세요. 앱 안의 글자가 모두 커져요.
            </Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>AI 자동 태그</SectionTitle>
          <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 15, color: C.text }}>사진을 보고 메모 적기</Text>
              <Text style={{ fontSize: 12, color: C.muted }}>
                켜면 사진이 AI 분석을 위해 서버로 전송돼요. 서버에는 저장하지 않아요.
              </Text>
            </View>
            <Switch
              accessibilityLabel="AI 자동 태그"
              value={aiPrefs.enabled}
              onValueChange={(enabled) => {
                const next = { ...aiPrefs, enabled };
                setAiPrefs(next);
                saveAiPrefs(next);
              }}
            />
          </View>
        </View>

        <BackupSection />

        <View style={{ gap: 8 }}>
          <Button label="도움말" variant="soft" onPress={() => router.push('/help')} />
          {MONETIZATION_ENABLED ? (
            <Button label="구매 복원" variant="soft" onPress={async () => notify((await ent.restore()) ? '구매 내역을 되찾았어요.' : '되찾을 구매 내역이 없어요.')} />
          ) : null}
          {adPrivacy && !ent.adFree ? <Button label="광고 개인정보 설정" variant="soft" onPress={showPrivacyOptions} /> : null}
          {LEGAL_URLS.terms ? <Button label="이용약관" variant="ghost" onPress={() => openBrowserAsync(LEGAL_URLS.terms)} /> : null}
          {LEGAL_URLS.privacy ? (
            <Button label="개인정보처리방침" variant="ghost" onPress={() => openBrowserAsync(LEGAL_URLS.privacy)} />
          ) : null}
          <Button label="오픈소스 라이선스" variant="ghost" onPress={() => router.push('/licenses')} />
          {__DEV__ ? <Button label="(개발용) 무료 상태로 되돌리기" variant="danger" onPress={ent.resetForDev} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function UsageRow({ label, used, limit, unit }: { label: string; used: number; limit: number; unit: string }) {
  const C = useColors();
  const s = useS();
  const finite = Number.isFinite(limit);
  const full = finite && used >= limit;
  const ratio = finite ? Math.min(1, used / limit) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 15, color: C.text }}>{label}</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: full ? C.warnText : C.text }}>
          {used}
          {unit}
          {finite ? ` / ${limit}${unit}` : ' · 무제한'}
          {full ? ' (다 씀)' : ''}
        </Text>
      </View>
      {finite ? (
        <View style={s.track}>
          <View style={[s.fill, { width: `${ratio * 100}%`, backgroundColor: full ? C.warnText : C.accent }]} />
        </View>
      ) : null}
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: C.chip, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  }),
);
