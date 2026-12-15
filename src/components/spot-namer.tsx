import { useState } from 'react';
import { View } from 'react-native';

import { Text, TextInput } from '@/components/text';

import { getFurniture } from '@/lib/furniture';

import { FurniturePicker } from './furniture-view';
import { ActionRow, Button, Chip, useStyles } from './ui';
import { useColors } from '@/theme/theme';

const SUGGESTIONS = ['붙박이장', '서랍장', '옷장', '선반', '책장', '수납장', '침대 밑', '창고 선반'];

/**
 * 새 핀(또는 기존 핀)의 수납장 그림과 이름 고르기.
 * 그림을 먼저 고르면 이름은 그림 이름으로 채워지고, 바꾸고 싶을 때만 '이름 바꾸기'를 열어요.
 * 그림이 있어야 칸까지 기록할 수 있어서, 새 수납장은 그림 없이 만들 수 없어요.
 */
export function SpotNamer({
  title,
  initial = '',
  initialFurniture = null,
  placeholder = '예: 큰 서랍장, 아이 옷장',
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: {
  title: string;
  initial?: string;
  initialFurniture?: string | null;
  placeholder?: string;
  submitLabel: string;
  onSubmit: (name: string, furniture: string | null) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const C = useColors();
  const styles = useStyles();
  const [name, setName] = useState(initial);
  const [furniture, setFurniture] = useState<string | null>(initialFurniture);
  const [renaming, setRenaming] = useState(false);
  const trimmed = name.trim();
  // 예전에 그림 없이 만든 수납장만 '그림 없이'를 그대로 둘 수 있어요
  const legacyNoPicture = !!initial && initialFurniture === null;
  const ready = !!trimmed && (furniture !== null || legacyNoPicture);

  function pickFurniture(id: string | null) {
    // 이름을 안 적었거나 이전 그림 이름 그대로면 새 그림 이름으로 채워요
    const prevName = getFurniture(furniture)?.name;
    if (!trimmed || trimmed === prevName) setName(getFurniture(id)?.name ?? '');
    setFurniture(id);
  }
  function submit() {
    if (ready) onSubmit(trimmed, furniture);
  }

  return (
    <View style={[styles.card, { gap: 12 }]}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>{title}</Text>
      <Text style={{ fontSize: 13, color: C.muted }}>집에 있는 것과 비슷한 모양을 고르면 칸까지 기록할 수 있어요.</Text>
      <FurniturePicker value={furniture} onChange={pickFurniture} allowNone={legacyNoPicture} />

      {renaming ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={placeholder}
            placeholderTextColor={C.muted}
            style={styles.input}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="수납장 이름"
          />
          <View style={styles.wrap}>
            {SUGGESTIONS.map((sug) => (
              <Chip key={sug} label={sug} selected={sug === trimmed} onPress={() => setName(sug)} />
            ))}
          </View>
        </View>
      ) : trimmed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, color: C.muted }}>이름</Text>
            <Text style={{ fontSize: 17, fontWeight: '700', color: C.text }} numberOfLines={2}>
              {trimmed}
            </Text>
          </View>
          <Button label="이름 바꾸기" variant="neutral" onPress={() => setRenaming(true)} />
        </View>
      ) : (
        <Text style={{ fontSize: 13, color: C.muted }}>먼저 위에서 비슷한 모양을 하나 골라 주세요.</Text>
      )}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {onDelete ? <Button label="삭제" variant="ghost" onPress={onDelete} /> : null}
        <ActionRow
          style={{ flex: 1 }}
          secondary={{ label: '취소', onPress: onCancel }}
          primary={{ label: submitLabel, disabled: !ready, onPress: submit }}
        />
      </View>
    </View>
  );
}
