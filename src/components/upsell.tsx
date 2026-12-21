import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/text';

import { MONETIZATION_ENABLED } from '@/lib/plan';

import { Button, useStyles } from './ui';
import { useColors } from '@/theme/theme';

/**
 * 한도에 닿은 순간에만 보여주는 안내. 하던 일은 막지 않아요.
 * 무료 출시 중(수익화 꺼짐)엔 안내 문구만 보여주고 플러스 버튼은 빼요 (#110)
 */
export function UpsellNotice({ title, body, reason }: { title: string; body: string; reason: 'ai' | 'rooms' }) {
  const C = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.card, { backgroundColor: C.warnSoft, borderColor: C.warnSoft }]}>
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{title}</Text>
        <Text style={{ fontSize: 13, color: C.text, lineHeight: 19 }}>{body}</Text>
      </View>
      {MONETIZATION_ENABLED ? (
        <Button
          label="플러스 알아보기"
          variant="soft"
          style={{ minHeight: 48, backgroundColor: C.surface }}
          onPress={() => router.push({ pathname: '/plus', params: { from: reason } })}
        />
      ) : null}
    </View>
  );
}
