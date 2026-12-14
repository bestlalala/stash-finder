import { Image } from 'expo-image';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FURNITURE, getFurniture, type FurnitureCell } from '@/lib/furniture';
import { makeStyles, useColors } from '@/theme/theme';



// 그리기 규칙(디자인 캔버스 '수납장 일러스트'): 몸통 2px · 칸 1.5px 선, 서랍/선반/문 색 3종, 그림자·나뭇결 없음 — 선은 C.stroke

type Props = {
  furnitureId: string;
  /** 긴 쪽 길이(px) */
  size: number;
  /** 둘 다 주면 그림 모양 비율 대신 이 크기로 늘여서 그려요 (배치 캔버스에서 크기를 바꾼 수납장) */
  width?: number;
  height?: number;
  selectedCellId?: string | null;
  onPressCell?: (cell: FurnitureCell) => void;
  /** 칸 이름 숨기기 (작은 썸네일용) */
  compact?: boolean;
  /**
   * 칸 이름을 어디에 쓸지. 기본은 고른 칸에만 써요.
   * 칸마다 글자가 붙으면 읽기 피곤하고 사진을 가려서, 그림의 위치만으로 알아보게 해요.
   * none: 칸 이름을 그림 밖에 크게 따로 쓸 때 (검색 결과)
   */
  labels?: 'selected' | 'all' | 'none';
  /** 칸 id → 그 칸에 넣은 물건 사진. 있으면 칸 안에 사진을 보여줘요 */
  cellPhotos?: Record<string, string>;
  /** 칸 id → 넣은 개수. 2개 이상이면 숫자 표시 */
  cellCounts?: Record<string, number>;
};

/** 미리 그려둔 수납장 모양. 칸을 누를 수 있어요 */
export function FurnitureView({ furnitureId, size, width, height, selectedCellId, onPressCell, compact, labels = 'selected', cellPhotos, cellCounts }: Props) {
  const s = useS();
  const preset = getFurniture(furnitureId);
  if (!preset) return null;
  const stretched = width !== undefined && height !== undefined;
  const w = stretched ? width : preset.aspect >= 1 ? size : size * preset.aspect;
  const h = stretched ? height : preset.aspect >= 1 ? size / preset.aspect : size;
  const pad = compact ? 3 : 6;

  return (
    <View style={[s.frame, { width: w, height: h, padding: pad, gap: pad, borderRadius: compact ? 4 : 10 }, compact && { borderWidth: 1.5 }]}>
      {preset.rows.map((row, ri) => (
        <View key={ri} style={{ flex: row.flex, flexDirection: 'row', gap: pad }}>
          {row.cells.map((cell, ci) => {
            const selected = cell.id === selectedCellId;
            const photo = cellPhotos?.[cell.id];
            const count = cellCounts?.[cell.id] ?? 0;
            const showLabel = !compact && labels !== 'none' && (labels === 'all' || selected);
            const handleSide = row.cells.length === 2 ? (ci === 0 ? 'right' : 'left') : 'right';
            return (
              <Pressable
                key={cell.id}
                disabled={!onPressCell}
                onPress={() => onPressCell?.(cell)}
                accessibilityRole={onPressCell ? 'button' : undefined}
                accessibilityLabel={onPressCell || !compact ? cell.label : undefined}
                accessibilityState={onPressCell ? { selected } : undefined}
                style={[
                  s.cell,
                  { flex: cell.flex ?? 1, borderRadius: compact ? 2 : 5 },
                  compact && { borderWidth: 1 },
                  s[cell.kind],
                  selected && s.selected,
                ]}>
                {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                {/* 이름표를 쓰는 칸은 손잡이를 빼요. 작은 서랍에서 글자와 겹쳐요 */}
                {cell.kind === 'drawer' && !photo && !showLabel ? (
                  <View style={[s.drawerHandle, compact && { width: 8, height: 2, top: '40%' }, selected && s.handleSelected]} />
                ) : null}
                {cell.kind === 'door' && !photo ? (
                  <View
                    style={[
                      s.doorKnob,
                      { [handleSide]: compact ? 2 : 6 },
                      compact && { width: 3, height: 3 },
                      selected && s.handleSelected,
                    ]}
                  />
                ) : null}
                {cell.kind === 'shelf' && !compact && !photo ? <View style={[s.shelfLine, selected && s.handleSelected]} /> : null}
                {showLabel ? (
                  photo ? (
                    <View style={s.labelOnPhoto}>
                      <Text style={[s.label, selected && s.labelSelected]} numberOfLines={1}>
                        {cell.label}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[s.label, selected && s.labelSelected]}
                      numberOfLines={1}>
                      {cell.label}
                    </Text>
                  )
                ) : null}
                {count > 1 ? (
                  <View style={[s.badge, compact && s.badgeSmall]} pointerEvents="none">
                    <Text style={[s.badgeText, compact && { fontSize: 9, lineHeight: 11 }]}>{count}</Text>
                  </View>
                ) : null}
                {count === 1 && !photo ? <View style={s.dot} pointerEvents="none" /> : null}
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
      {FURNITURE.filter((f) => !f.legacy || f.id === value).map((f) => (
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
  labelOnPhoto: { position: 'absolute', left: 3, right: 3, bottom: 3, borderRadius: 6, backgroundColor: C.surface, opacity: 0.92, alignItems: 'center', paddingVertical: 1 },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { minWidth: 13, height: 13, paddingHorizontal: 2, borderRadius: 7, top: 1, right: 1 },
  dot: { position: 'absolute', top: 3, right: 3, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  badgeText: { color: C.onAccent, fontSize: 11, lineHeight: 14, fontWeight: '800' },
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
