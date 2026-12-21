import { openBrowserAsync } from 'expo-web-browser';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { Text } from '@/components/text';
import { Button, SectionTitle, useStyles } from '@/components/ui';
import data from '@/generated/oss-licenses.json';
import { ASSET_CREDITS, licenseRows, missingTextNote, reflowLicense, type OssLicenseData, type OssPackage, type OssRow } from '@/lib/oss-licenses';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, radius, space, type } from '@/theme/tokens';

const DATA = data as OssLicenseData;
const ROWS = licenseRows(DATA);

/** 설정 → 오픈소스 라이선스: 앱에 들어간 오픈소스 패키지와 라이선스 원문 */
export default function Licenses() {
  const C = useColors();
  const s = useS();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());

  const toggle = useCallback((key: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const header = useMemo(() => <Intro total={DATA.packages.length} />, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="오픈소스 라이선스" />
      <FlatList
        data={ROWS}
        keyExtractor={(row) => row.key}
        extraData={open}
        ListHeaderComponent={header}
        contentContainerStyle={s.list}
        initialNumToRender={20}
        windowSize={11}
        renderItem={({ item }: { item: OssRow }) =>
          item.kind === 'section' ? (
            <View style={s.sectionRow}>
              <SectionTitle>
                {item.title} · {item.count}개
              </SectionTitle>
            </View>
          ) : (
            <PackageRow pkg={item.pkg} expanded={open.has(item.key)} onToggle={() => toggle(item.key)} />
          )
        }
      />
    </SafeAreaView>
  );
}

function Intro({ total }: { total: number }) {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  return (
    <View style={{ gap: space.l, paddingBottom: space.s }}>
      <Text style={s.body}>
        어따둠은 아래 오픈소스 소프트웨어 {total}개를 써서 만들었어요. 고마운 마음을 담아 저작권과 라이선스를 알려 드려요.
        패키지를 누르면 라이선스 원문이 펼쳐져요.
      </Text>
      <View style={{ gap: 10 }}>
        <SectionTitle>그림 · 글꼴 출처</SectionTitle>
        <View style={styles.card}>
          {ASSET_CREDITS.map((a) => (
            <View key={a.title} style={{ gap: 2 }}>
              <Text style={s.name}>{a.title}</Text>
              <Text style={[s.meta, { color: C.textSub }]}>{a.body}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function PackageRow({ pkg, expanded, onToggle }: { pkg: OssPackage; expanded: boolean; onToggle: () => void }) {
  const C = useColors();
  const s = useS();
  const text = pkg.text === null ? null : reflowLicense(DATA.texts[pkg.text]);
  return (
    <View style={[s.item, expanded && s.itemOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${pkg.name} ${pkg.version}, ${pkg.license}`}
        accessibilityHint={expanded ? '라이선스 원문을 접어요' : '라이선스 원문을 펼쳐요'}
        aria-expanded={expanded}
        onPress={onToggle}
        style={({ pressed }) => [s.head, pressed && { backgroundColor: C.sunk }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.name}>{pkg.name}</Text>
          <Text style={s.meta}>
            {pkg.version} · {pkg.license}
          </Text>
        </View>
        <Text style={s.toggle}>{expanded ? '접기 ▴' : '원문 ▾'}</Text>
      </Pressable>
      {expanded ? (
        <View style={s.panel}>
          {text ? (
            <Text style={s.license} selectable>
              {text}
            </Text>
          ) : (
            <Text style={s.meta}>{missingTextNote(pkg)}</Text>
          )}
          {pkg.repo ? <Button label="저장소 열기" variant="ghost" onPress={() => openBrowserAsync(pkg.repo!)} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    list: { padding: space.screen, paddingTop: space.s, paddingBottom: space.xxl, gap: space.s },
    body: { ...type.body, color: C.text },
    sectionRow: { paddingTop: space.md, paddingBottom: space.xs },
    item: { backgroundColor: C.surface, borderRadius: radius.control, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
    itemOpen: { borderColor: C.textSub },
    head: { minHeight: hit.cta, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.md, paddingVertical: space.m },
    name: { ...type.label, color: C.text },
    meta: { ...type.caption, color: C.textSub },
    toggle: { ...type.caption, fontWeight: '700', color: C.accent },
    panel: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.m, borderTopWidth: 1, borderTopColor: C.line, paddingTop: space.m },
    license: { fontSize: 15, lineHeight: 22, color: C.text },
  }),
);
