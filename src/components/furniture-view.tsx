import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FURNITURE, getFurniture, type FurnitureCell } from '@/lib/furniture';

import { C } from './ui';

const WOOD = { frame: '#9C7B58', face: '#D2B892', shelf: '#EDE2D0', line: '#6E5238', text: '#4A3826' };

type Props = {
  furnitureId: string;
  /** 긴 쪽 길이(px) */
  size: number;
  selectedCellId?: string | null;
  onPressCell?: (cell: FurnitureCell) => void;
  /** 칸 이름 숨기기 (작은 썸네일용) */
  compact?: boolean;
};

/** 미리 그려둔 수납장 모양. 칸을 누를 수 있어요 */
export function FurnitureView({ furnitureId, size, selectedCellId, onPressCell, compact }: Props) {
  const preset = getFurniture(furnitureId);
  if (!preset) return null;
  const w = preset.aspect >= 1 ? size : size * preset.aspect;
  const h = preset.aspect >= 1 ? size / preset.aspect : size;
  const pad = compact ? 3 : 6;

  return (
    <View style={[s.frame, { width: w, height: h, padding: pad, gap: pad, borderRadius: compact ? 4 : 8 }]}>
      {preset.rows.map((row, ri) => (
        <View key={ri} style={{ flex: row.flex, flexDirection: 'row', gap: pad }}>
          {row.cells.map((cell, ci) => {
            const selected = cell.id === selectedCellId;
            const handleSide = row.cells.length === 2 ? (ci === 0 ? 'right' : 'left') : 'right';
            return (
              <Pressable
                key={cell.id}
                disabled={!onPressCell}
                onPress={() => onPressCell?.(cell)}
                accessibilityRole={onPressCell ? 'button' : undefined}
                accessibilityLabel={onPressCell ? cell.label : undefined}
                accessibilityState={onPressCell ? { selected } : undefined}
                style={[
                  s.cell,
                  { flex: cell.flex ?? 1, borderRadius: compact ? 2 : 4 },
                  cell.kind === 'shelf' ? s.shelf : s.face,
                  selected && s.selected,
                ]}>
                {cell.kind === 'drawer' ? (
                  <View style={[s.drawerHandle, compact && { width: 8, height: 2, top: '40%' }, selected && s.handleSelected]} />
                ) : null}
                {cell.kind === 'door' ? (
                  <View
                    style={[
                      s.doorKnob,
                      { [handleSide]: compact ? 2 : 6 },
                      compact && { width: 2, height: 6 },
                      selected && s.handleSelected,
                    ]}
                  />
                ) : null}
                {cell.kind === 'shelf' && !compact ? <View style={[s.shelfLine, selected && s.handleSelected]} /> : null}
                {!compact ? (
                  <Text
                    style={[s.label, cell.kind === 'drawer' && { marginTop: 8 }, selected && { color: '#FFFFFF' }]}
                    numberOfLines={1}>
                    {cell.label}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** 집에 있는 것과 비슷한 모양 고르기. "그림 없이"도 고를 수 있어요 */
export function FurniturePicker({
  value,
  onChange,
  allowNone = true,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  allowNone?: boolean;
}) {
  // 처음 열 때 이미 고른 그림이 화면 밖에 있으면 보이게 스크롤해요
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const didScroll = useRef(false);
  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {allowNone ? (
        <PickerTile label="그림 없이" selected={value === null} onPress={() => onChange(null)}>
          <Text style={{ fontSize: 22, color: C.muted }}>–</Text>
        </PickerTile>
      ) : null}
      {FURNITURE.map((f) => (
        <PickerTile
          key={f.id}
          label={f.name}
          selected={value === f.id}
          onPress={() => onChange(f.id)}
          onLayoutX={(x) => {
            if (value !== f.id || didScroll.current) return;
            didScroll.current = true;
            scrollRef.current?.scrollTo({ x: Math.max(0, x - 92), animated: false });
          }}>
          <FurnitureView furnitureId={f.id} size={56} compact />
        </PickerTile>
      ))}
    </ScrollView>
  );
}

function PickerTile({
  label,
  selected,
  onPress,
  onLayoutX,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  onLayoutX?: (x: number) => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onLayout={(e) => onLayoutX?.(e.nativeEvent.layout.x)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.tile, selected && s.tileSelected]}>
      <View style={s.tileArt}>{children}</View>
      <Text style={[s.tileLabel, selected && { color: C.accent }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  frame: { backgroundColor: WOOD.frame },
  cell: { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  face: { backgroundColor: WOOD.face },
  shelf: { backgroundColor: WOOD.shelf, borderWidth: 1, borderColor: WOOD.line + '33' },
  selected: { backgroundColor: C.accent, borderColor: C.accent },
  drawerHandle: { position: 'absolute', top: 5, width: 22, height: 4, borderRadius: 2, backgroundColor: WOOD.line },
  doorKnob: { position: 'absolute', top: '45%', width: 4, height: 16, borderRadius: 2, backgroundColor: WOOD.line },
  shelfLine: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, backgroundColor: WOOD.line + '55' },
  handleSelected: { backgroundColor: '#FFFFFF' },
  label: { fontSize: 11, fontWeight: '600', color: WOOD.text, paddingHorizontal: 2 },
  tile: {
    width: 84,
    padding: 6,
    gap: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  tileSelected: { borderColor: C.accent },
  tileArt: { height: 60, justifyContent: 'center', alignItems: 'center' },
  tileLabel: { fontSize: 11, color: C.text, textAlign: 'center', lineHeight: 14 },
});
