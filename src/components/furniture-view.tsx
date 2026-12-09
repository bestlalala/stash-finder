import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FURNITURE, getFurniture, type FurnitureCell } from '@/lib/furniture';
import { makeStyles, useColors } from '@/theme/theme';



// 그리기 규칙(디자인 캔버스 '수납장 일러스트'): 몸통 2px · 칸 1.5px 선, 서랍/선반/문 색 3종, 그림자·나뭇결 없음 — 선은 C.stroke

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
  const s = useS();
  const preset = getFurniture(furnitureId);
  if (!preset) return null;
  const w = preset.aspect >= 1 ? size : size * preset.aspect;
  const h = preset.aspect >= 1 ? size / preset.aspect : size;
  const pad = compact ? 3 : 6;

  return (
    <View style={[s.frame, { width: w, height: h, padding: pad, gap: pad, borderRadius: compact ? 4 : 10 }, compact && { borderWidth: 1.5 }]}>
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
                  { flex: cell.flex ?? 1, borderRadius: compact ? 2 : 5 },
                  compact && { borderWidth: 1 },
                  s[cell.kind],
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
                      compact && { width: 3, height: 3 },
                      selected && s.handleSelected,
                    ]}
                  />
                ) : null}
                {cell.kind === 'shelf' && !compact ? <View style={[s.shelfLine, selected && s.handleSelected]} /> : null}
                {!compact ? (
                  <Text
                    style={[s.label, cell.kind === 'drawer' && { marginTop: 8 }, selected && s.labelSelected]}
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
  const C = useColors();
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
  const C = useColors();
  const s = useS();
  return (
    <Pressable
      onLayout={(e) => onLayoutX?.(e.nativeEvent.layout.x)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.tile, selected && s.tileSelected]}>
      <View style={s.tileArt}>{children}</View>
      <Text style={[s.tileLabel, selected && { color: C.accentPressed, fontWeight: '700' }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  frame: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.stroke },
  cell: { justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1.5, borderColor: C.stroke },
  drawer: { backgroundColor: C.cellDrawer },
  shelf: { backgroundColor: C.cellShelf },
  door: { backgroundColor: C.cellDoor },
  selected: { backgroundColor: C.accentSoft, borderColor: C.accent, borderWidth: 2 },
  drawerHandle: { position: 'absolute', top: 6, width: 22, height: 4, borderRadius: 2, backgroundColor: C.stroke },
  doorKnob: { position: 'absolute', top: '45%', width: 5, height: 5, borderRadius: 3, backgroundColor: C.stroke },
  shelfLine: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 1.5, backgroundColor: C.stroke },
  handleSelected: { backgroundColor: C.accent },
  label: { fontSize: 13, fontWeight: '600', color: C.text, paddingHorizontal: 2 },
  labelSelected: { color: C.accentPressed, fontWeight: '800' },
  tile: {
    width: 84,
    padding: 6,
    gap: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: 'center',
  },
  tileSelected: { borderColor: C.accent, borderWidth: 2, backgroundColor: C.accentSoft },
  tileArt: { height: 60, justifyContent: 'center', alignItems: 'center' },
  tileLabel: { fontSize: 13, color: C.text, textAlign: 'center', lineHeight: 17 },
  }),
);
