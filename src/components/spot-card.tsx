import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Spot } from '@/lib/types';

import { FurnitureView } from './furniture-view';
import { useStyles } from './ui';
import { makeStyles, useColors } from '@/theme/theme';

/** 그림 방에서 수납장 하나를 보여주는 카드 (두 개씩 한 줄) */
export function SpotCard({
  spot,
  caption,
  selected,
  onPress,
}: {
  spot: Spot;
  caption?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spot.name}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.card, s.card, selected && { borderColor: C.accent, borderWidth: 1.5 }]}>
      <View style={s.art}>
        {spot.furniture ? (
          <FurnitureView furnitureId={spot.furniture} size={84} compact />
        ) : (
          <Text style={{ fontSize: 12, color: C.muted }}>그림 없음</Text>
        )}
      </View>
      <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }} numberOfLines={1}>
        {spot.name}
      </Text>
      {caption ? <Text style={{ fontSize: 12, color: C.muted }}>{caption}</Text> : null}
    </Pressable>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  card: { width: '47%', padding: 12, gap: 4, alignItems: 'center' },
  art: { height: 92, justifyContent: 'center', alignItems: 'center' },
  }),
);
