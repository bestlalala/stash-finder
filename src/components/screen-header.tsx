import { Pressable, StyleSheet, Text, View } from 'react-native';

import { goBack } from '@/lib/nav';
import { makeStyles, useColors } from '@/theme/theme';



export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const C = useColors();
  const s = useS();
  return (
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={goBack} style={s.back}>
        <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
      </Pressable>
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

const useS = makeStyles((C) =>
  StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: C.text },
  subtitle: { fontSize: 13, color: C.muted },
  }),
);
