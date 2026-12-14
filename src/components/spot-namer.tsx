import { useState } from 'react';
import { View } from 'react-native';

import { Text, TextInput } from '@/components/text';

import { getFurniture } from '@/lib/furniture';

import { FurniturePicker } from './furniture-view';
import { ActionRow, Button, Chip, useStyles } from './ui';
import { useColors } from '@/theme/theme';

const SUGGESTIONS = ['붙박이장', '서랍장', '옷장', '선반', '책장', '수납장', '침대 밑', '창고 선반'];

/** 새 핀(또는 기존 핀)의 이름과 수납장 그림 고르기 */
export function SpotNamer({
  title,
  initial = '',
  initialFurniture = null,
  placeholder = '예: 붙박이장 위 칸',
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
  autoFocus = true,
}: {
  title: string;
  initial?: string;
  initialFurniture?: string | null;
  placeholder?: string;
  submitLabel: string;
  onSubmit: (name: string, furniture: string | null) => void;
  onCancel: () => void;
  onDelete?: () => void;
  /** 열자마자 이름 칸에 커서를 둘지. 캔버스에서 옮기는 중엔 키보드가 가리지 않게 꺼요 */
  autoFocus?: boolean;
}) {
  const C = useColors();
  const styles = useStyles();
  const [name, setName] = useState(initial);
  const [furniture, setFurniture] = useState<string | null>(initialFurniture);
  const trimmed = name.trim();

  function pickFurniture(id: string | null) {
    // 이름을 안 적었거나 이전 그림 이름 그대로면 새 그림 이름으로 채워요
    const prevName = getFurniture(furniture)?.name;
    if (!trimmed || trimmed === prevName) setName(getFurniture(id)?.name ?? '');
    setFurniture(id);
  }
  return (
    <View style={[styles.card, { gap: 12 }]}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{title}</Text>
      <Text style={{ fontSize: 13, color: C.muted }}>집에 있는 것과 비슷한 모양을 고르면 칸까지 기록할 수 있어요.</Text>
      <FurniturePicker value={furniture} onChange={pickFurniture} />
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        style={styles.input}
        autoFocus={autoFocus}
        returnKeyType="done"
        onSubmitEditing={() => trimmed && onSubmit(trimmed, furniture)}
        accessibilityLabel="수납장 이름"
      />
      <View style={styles.wrap}>
        {SUGGESTIONS.map((sug) => (
          <Chip key={sug} label={sug} selected={sug === trimmed} onPress={() => setName(sug)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {onDelete ? <Button label="삭제" variant="ghost" onPress={onDelete} /> : null}
        <ActionRow
          style={{ flex: 1 }}
          secondary={{ label: '취소', onPress: onCancel }}
          primary={{ label: submitLabel, disabled: !trimmed, onPress: () => onSubmit(trimmed, furniture) }}
        />
      </View>
    </View>
  );
}
