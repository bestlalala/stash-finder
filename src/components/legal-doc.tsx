import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { Text } from '@/components/text';
import { Button } from '@/components/ui';
import { LEGAL_PATHS, type LegalBlock, type LegalDoc, type LegalKind } from '@/lib/legal';
import { makeStyles, useColors } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const OTHER: Record<LegalKind, { kind: LegalKind; label: string }> = {
  terms: { kind: 'privacy', label: '개인정보처리방침 보기' },
  privacy: { kind: 'terms', label: '이용약관 보기' },
};

/** 이용약관·개인정보처리방침 화면. 웹 주소로도 열려서 스토어 약관 URL로 써요 */
export function LegalDocScreen({ kind, doc }: { kind: LegalKind; doc: LegalDoc }) {
  const C = useColors();
  const s = useS();
  const other = OTHER[kind];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={doc.title} />
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.page}>
          <Text style={s.intro}>{doc.intro}</Text>
          {doc.sections.map((sec) => (
            <View key={sec.title} style={s.section}>
              <Text accessibilityRole="header" style={s.title}>
                {sec.title}
              </Text>
              {sec.blocks.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </View>
          ))}
          <Button label={other.label} variant="soft" onPress={() => router.push(LEGAL_PATHS[other.kind])} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Block({ block }: { block: LegalBlock }) {
  const s = useS();
  if (typeof block === 'string') return <Text style={s.body}>{block}</Text>;
  return (
    <View style={{ gap: space.xs }}>
      {block.map((item) => (
        <View key={item} style={s.bulletRow}>
          <Text style={s.body}>•</Text>
          <Text style={[s.body, { flex: 1 }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    scroll: { padding: space.screen, paddingTop: space.s, paddingBottom: 48 },
    // 웹 넓은 화면에서도 한 줄이 너무 길지 않게
    page: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: space.l },
    // 약관은 길게 읽는 글이라 화면 본문(17)보다 한 단계 작게, 줄간격도 촘촘하게 둬요
    intro: {
      fontSize: 15,
      lineHeight: 22,
      color: C.text,
      padding: space.md,
      borderRadius: radius.control,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
    },
    section: { gap: space.s },
    title: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: C.text },
    body: { fontSize: 15, lineHeight: 22, color: C.text },
    bulletRow: { flexDirection: 'row', gap: 6 },
  }),
);
