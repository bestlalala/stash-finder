import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { router } from 'expo-router';

import { goBack } from '@/lib/nav';
import { makeStyles, useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';
import { PressScale } from './ui';



/** onBack을 주면 ‹ 가 화면을 닫는 대신 그걸 해요 (예: 화면 안의 한 단계 뒤로) */
export function ScreenHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const C = useColors();
  const s = useS();
  return (
    <View style={s.header}>
      <PressScale accessibilityRole="button" accessibilityLabel="뒤로" onPress={onBack ?? goBack} scaleTo={0.92} style={s.back}>
        <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
      </PressScale>
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** 헤더 오른쪽 ? 버튼. topic을 주면 그 도움말 항목을 펼쳐서 열어요 */
export function HelpButton({ topic }: { topic?: string }) {
  const s = useS();
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel="도움말"
      onPress={() => router.push({ pathname: '/help', params: topic ? { topic } : {} })}
      scaleTo={0.92}
      style={s.back}>
      <View style={s.help}>
        <Text style={s.helpText}>?</Text>
      </View>
    </PressScale>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8 },
  back: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: C.text },
  subtitle: { fontSize: 13, color: C.muted },
  help: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: 16, fontWeight: '800', color: C.text },
  }),
);
