import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FixedText, Text } from '@/components/text';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { FURNITURE, getFurniture, type CellKind, type FurnitureCell } from '@/lib/furniture';
import { makeStyles, useColors } from '@/theme/theme';
import { motion, shadow } from '@/theme/tokens';

import { DropPin } from './pin-drop';
import { PressScale, photoTransition } from './ui';

// 그리기 규칙(디자인 캔버스 '수납장 일러스트'): 몸통 2px · 칸 1.5px 선, 서랍/선반/문 색 3종, 그림자·나뭇결 없음 — 선은 C.stroke
// 열리는 그림(openCellId)일 때만 움직여요: 서랍은 앞으로 빠지고, 문은 경첩 쪽으로 돌아 열리고, 선반은 안쪽만 보여요.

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
  /**
   * 열어 둘 칸. 이 값을 넘기면(null 포함) 칸이 진짜 가구처럼 열리고 닫히는 그림이 돼요.
   * 넘기지 않으면 예전처럼 움직임 없는 그림이에요 (썸네일·온보딩 등).
   */
  openCellId?: string | null;
  /** 칸 id → 열었을 때 안에서 올라오는 사진 (최근 것부터, 3장까지 보여요) */
  openPhotos?: Record<string, string[]>;
  /** 이 칸 위로 핀이 떨어져 꽂혀요 (검색 결과) */
  pinCellId?: string | null;
  /**
   * 이 칸만 누를 수 있게 해요 (검색 결과에서 찾은 칸). 이 값을 넘기면(null 포함)
   * 다른 칸은 누를 수 없고 읽기 도구에서도 숨겨요. 눌러도 아무 일 없는 칸이 버튼으로 읽히지 않게요.
   * 넘기지 않으면 onPressCell이 있을 때 모든 칸을 누를 수 있어요 (칸 고르기 화면).
   */
  pressableCellId?: string | null;
};

/** 서랍을 열면 앞판이 칸 높이의 이만큼 내려가요 */
const DRAWER_PULL = 0.42;
/** 칸에 꽂는 핀 머리 크기 */
const PIN = 22;
/** 문이 열리는 각도 */
const DOOR_SWING = 68;
/** 열린 문·선반 위쪽 이름표 자리 */
const LABEL_ROOM = 24;
/** 칸 안 사진의 기울기. 같은 칸을 열 때마다 같은 모양이 되게 고정해요 */
const TILT = [-7, 5, -2];

/** 미리 그려둔 수납장 모양. 칸을 누를 수 있어요 */
export function FurnitureView({
  furnitureId,
  size,
  width,
  height,
  selectedCellId,
  onPressCell,
  compact,
  labels = 'selected',
  cellPhotos,
  cellCounts,
  openCellId,
  openPhotos,
  pinCellId,
  pressableCellId,
}: Props) {
  const s = useS();
  const preset = getFurniture(furnitureId);
  if (!preset) return null;
  const stretched = width !== undefined && height !== undefined;
  const w = stretched ? width : preset.aspect >= 1 ? size : size * preset.aspect;
  const h = stretched ? height : preset.aspect >= 1 ? size / preset.aspect : size;
  const pad = compact ? 3 : 6;
  const openable = openCellId !== undefined && !compact;

  return (
    <View style={[s.frame, { width: w, height: h, padding: pad, gap: pad, borderRadius: compact ? 4 : 10 }, compact && { borderWidth: 1.5 }]}>
      {preset.rows.map((row, ri) => {
        // 열린 칸·핀이 있는 줄은 이웃 줄 위로 올라와야 빠진 서랍이 안 가려져요
        const raised = row.cells.some((c) => c.id === openCellId || c.id === pinCellId);
        return (
          <View key={ri} style={{ flex: row.flex, flexDirection: 'row', gap: pad, zIndex: raised ? 2 : 1 }}>
            {row.cells.map((cell, ci) => {
              const selected = cell.id === selectedCellId;
              const showLabel = !compact && labels !== 'none' && (labels === 'all' || selected);
              const handleSide = row.cells.length === 2 ? (ci === 0 ? 'right' : 'left') : 'right';
              const onlyOne = pressableCellId !== undefined;
              const pressable = !!onPressCell && (!onlyOne || cell.id === pressableCellId);
              const common = {
                cell,
                selected,
                showLabel,
                handleSide,
                photo: cellPhotos?.[cell.id],
                count: cellCounts?.[cell.id] ?? 0,
                onPress: pressable ? () => onPressCell(cell) : undefined,
                hidden: onlyOne && cell.id !== pressableCellId,
              } as const;
              return openable ? (
                <OpeningCell
                  key={cell.id}
                  {...common}
                  open={cell.id === openCellId}
                  photos={openPhotos?.[cell.id] ?? []}
                  pin={cell.id === pinCellId}
                />
              ) : (
                <StillCell key={cell.id} {...common} compact={!!compact} />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

type CellProps = {
  cell: FurnitureCell;
  selected: boolean;
  showLabel: boolean;
  handleSide: 'left' | 'right';
  photo?: string;
  count: number;
  onPress?: () => void;
  /** 읽기 도구에서 숨겨요 (pressableCellId 참고) */
  hidden?: boolean;
};

/** 움직이지 않는 칸 (썸네일·고르기 화면) */
function StillCell({ cell, selected, showLabel, handleSide, photo, count, onPress, hidden, compact }: CellProps & { compact: boolean }) {
  const s = useS();
  return (
    <Pressable
      aria-hidden={hidden || undefined}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      // 웹은 role=button의 선택 상태(aria-selected)를 안 읽어서 '선택됨'을 이름에 붙여요
      accessibilityLabel={onPress ? `${cell.label}${selected ? ', 선택됨' : ''}` : !compact ? cell.label : undefined}
      style={[
        s.cell,
        { flex: cell.flex ?? 1, borderRadius: compact ? 2 : 5 },
        compact && { borderWidth: 1 },
        s[cell.kind],
        selected && s.selected,
      ]}>
      {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={photoTransition} /> : null}
      {/* 이름표를 쓰는 칸은 손잡이를 빼요. 작은 서랍에서 글자와 겹쳐요 */}
      {!photo ? <Hardware kind={cell.kind} compact={compact} selected={selected} handleSide={handleSide} hideHandle={showLabel} /> : null}
      {showLabel ? (
        photo ? (
          <View style={s.labelOnPhoto}>
            <Text style={[s.label, selected && s.labelSelected]} numberOfLines={1}>
              {cell.label}
            </Text>
          </View>
        ) : (
          // 글자를 크게 하면 좁은 칸에서 한 줄에 안 들어가요. 말줄임 대신 띄어쓰기에서 두 줄로 넘겨요
          <Text style={[s.label, s.labelWrap, selected && s.labelSelected]} numberOfLines={2}>
            {cell.label}
          </Text>
        )
      ) : null}
      <CountMark count={count} photo={!!photo} compact={compact} />
    </Pressable>
  );
}

/** 손잡이·문고리·선반 선 */
function Hardware({
  kind,
  compact,
  selected,
  handleSide,
  hideHandle,
}: {
  kind: CellKind;
  compact: boolean;
  selected: boolean;
  handleSide: 'left' | 'right';
  hideHandle?: boolean;
}) {
  const s = useS();
  if (kind === 'drawer') {
    return hideHandle ? null : <View style={[s.drawerHandle, compact && { width: 8, height: 2, top: '40%' }, selected && s.handleSelected]} />;
  }
  if (kind === 'door') {
    return (
      <View
        style={[s.doorKnob, { [handleSide]: compact ? 2 : 6 }, compact && { width: 3, height: 3 }, selected && s.handleSelected]}
      />
    );
  }
  return compact ? null : <View style={[s.shelfLine, selected && s.handleSelected]} />;
}

function CountMark({ count, photo, compact }: { count: number; photo: boolean; compact: boolean }) {
  const s = useS();
  // 큰 그림에서는 물건이 있는 칸에 핀을 꽂아요 (여러 개면 핀 안에 개수)
  if (!compact && count > 0) {
    return (
      <View style={s.cellPin} pointerEvents="none">
        <View style={s.cellPinHead}>
          <View style={s.cellPinInner}>
            {count > 1 ? <FixedText style={s.cellPinText}>{count}</FixedText> : <View style={s.cellPinDot} />}
          </View>
        </View>
      </View>
    );
  }
  if (count > 1) {
    return (
      <View style={[s.badge, compact && s.badgeSmall]} pointerEvents="none">
        <FixedText style={[s.badgeText, compact && { fontSize: 9, lineHeight: 11 }]}>{count}</FixedText>
      </View>
    );
  }
  return count === 1 && !photo ? <View style={s.dot} pointerEvents="none" /> : null;
}

/**
 * 열리고 닫히는 칸. 안쪽(그늘진 색)과 앞판을 따로 그려서 앞판만 움직여요.
 * - 서랍: 앞판이 아래로 빠지며 살짝 커져요(앞으로 당겨짐). 위로 드러난 안쪽에서 사진이 올라와요.
 * - 문: 경첩(문고리 반대편)을 축으로 돌아 열려요.
 * - 선반: 앞판이 없어서 겉색이 걷히고 안쪽에 사진이 놓여요.
 */
function OpeningCell({ cell, selected, showLabel, handleSide, photo, count, onPress, hidden, open, photos, pin }: CellProps & { open: boolean; photos: string[]; pin: boolean }) {
  const C = useColors();
  const s = useS();
  const reduced = useReducedMotion();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const p = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    // 동작 줄이기면 움직이지 않고 바로 열린·닫힌 모양이 돼요
    p.value = reduced ? (open ? 1 : 0) : withSpring(open ? 1 : 0, motion.open);
  }, [open, reduced, p]);

  const kind = cell.kind;
  const hinge = handleSide === 'right' ? 'left' : 'right';
  const h = box.h;
  const faceStyle = useAnimatedStyle(() => {
    if (kind === 'drawer') return { transform: [{ translateY: p.value * h * DRAWER_PULL }, { scale: 1 + 0.05 * p.value }] };
    if (kind === 'door') {
      const deg = (hinge === 'left' ? -1 : 1) * DOOR_SWING * p.value;
      return { transform: [{ perspective: 600 }, { rotateY: `${deg}deg` }] };
    }
    return { opacity: interpolate(p.value, [0, 1], [1, 0], 'clamp') };
  });

  const shown = photos.slice(0, 3);
  const ps = photoSize(kind, box.w, box.h, showLabel ? LABEL_ROOM : 0);
  const label = open ? `${cell.label}, 열림${shown.length ? `, 사진 ${photos.length}장` : ''}` : cell.label;

  return (
    <Pressable
      aria-hidden={hidden || undefined}
      disabled={!onPress}
      onPress={onPress}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityHint={onPress ? (open ? '누르면 닫혀요' : '누르면 열어서 안을 보여줘요') : undefined}
      // accessibilityState는 웹에 안 붙어요. aria-expanded는 웹·앱 모두에서 '펼침/접힘'으로 읽혀요
      aria-expanded={onPress ? open : undefined}
      style={[
        s.cell,
        s.openableCell,
        { flex: cell.flex ?? 1, borderRadius: 5, zIndex: open || pin ? 2 : 1 },
        (selected || open) && { borderColor: C.accent, borderWidth: 2 },
      ]}>
      {/* 안쪽에서 올라오는 사진. 서랍이면 아랫부분은 앞판 뒤에 숨어요 */}
      {box.h > 0 && shown.length > 0 ? (
        <View
          pointerEvents="none"
          style={[
            s.photoRow,
            kind === 'drawer'
              ? { bottom: box.h * (1 - DRAWER_PULL) - ps * 0.45 }
              : // 문·선반은 가운데쯤, 위쪽 이름표와 안 겹치게 조금 아래로
                { top: 0, bottom: 0, paddingTop: showLabel ? LABEL_ROOM : 0, alignItems: 'center' },
            kind === 'door' ? { [hinge === 'left' ? 'paddingLeft' : 'paddingRight']: box.w * 0.28 } : null,
          ]}>
          {shown.map((uri, i) => (
            <Print key={`${uri}-${i}`} uri={uri} index={i} size={ps} progress={p} overlap={shown.length > 1} />
          ))}
        </View>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[
          s.face,
          s[kind],
          kind === 'door' && { transformOrigin: hinge },
          selected && !open && s.selected,
          (selected || open) && { borderColor: C.accent },
          open && kind === 'drawer' && s.faceLifted,
          faceStyle,
        ]}>
        {photo ? <Image source={{ uri: photo }} style={[StyleSheet.absoluteFill, { borderRadius: 3 }]} contentFit="cover" /> : null}
        {!photo ? <Hardware kind={kind} compact={false} selected={selected || open} handleSide={handleSide} hideHandle={showLabel} /> : null}
      </Animated.View>

      {showLabel ? (
        <View pointerEvents="none" style={[s.labelPill, open ? (kind === 'drawer' ? s.labelPillBottom : s.labelPillTop) : null]}>
          <Text style={[s.label, s.labelSelected]} numberOfLines={1}>
            {cell.label}
          </Text>
        </View>
      ) : null}
      {!open && !pin ? <CountMark count={count} photo={!!photo} compact={false} /> : null}
      {/* 서랍은 가운데에서 사진이 올라오니 핀은 오른쪽에 꽂아 사진을 안 가려요 */}
      {pin && box.w > 0 ? <DropPin x={kind === 'drawer' ? box.w * 0.82 : box.w / 2} y={4} /> : null}
    </Pressable>
  );
}

/** 칸 안 사진 한 장 크기. 서랍은 낮고 넓어서 높이 기준, 문·선반은 짧은 쪽 기준 */
function photoSize(kind: CellKind, w: number, h: number, labelRoom: number) {
  const clamp = (v: number) => Math.max(26, Math.min(84, v));
  if (kind === 'drawer') return clamp(Math.min(h * 0.9, w * 0.34));
  // 문은 열린 문짝이 경첩 쪽을 가려서 남은 폭 기준
  if (kind === 'door') return clamp(Math.min(w * 0.5, (h - labelRoom) * 0.72));
  return clamp(Math.min(w * 0.4, (h - labelRoom) * 0.72));
}

/** 인화 사진처럼 흰 테두리를 두른 물건 사진. 열리는 만큼 아래에서 올라와요 (뒤의 사진일수록 조금 늦게) */
function Print({ uri, index, size, progress, overlap }: { uri: string; index: number; size: number; progress: SharedValue<number>; overlap: boolean }) {
  const s = useS();
  const from = 0.2 + index * 0.14;
  const to = Math.min(1, 0.8 + index * 0.08);
  const style = useAnimatedStyle(() => {
    const t = interpolate(progress.value, [from, to], [0, 1], 'clamp');
    return {
      opacity: t,
      transform: [{ translateY: (1 - t) * size * 0.5 }, { rotate: `${TILT[index] * t}deg` }],
    };
  });
  const frame = Math.max(2, Math.round(size * 0.07));
  return (
    <Animated.View
      style={[
        s.print,
        { width: size, height: size * 1.12, padding: frame, paddingBottom: frame * 2.4, marginLeft: overlap && index > 0 ? -size * 0.28 : 0, zIndex: 3 - index },
        style,
      ]}>
      <Image source={{ uri }} style={{ flex: 1, borderRadius: 2 }} contentFit="cover" />
    </Animated.View>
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
          <FixedText style={{ fontSize: 22, color: C.muted }}>–</FixedText>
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
    <PressScale
      onLayout={(e) => onLayoutX?.(e.nativeEvent.layout.x)}
      accessibilityRole="button"
      accessibilityLabel={`${label}${selected ? ', 선택됨' : ''}`}
      onPress={onPress}
      style={[s.tile, selected && s.tileSelected]}>
      <View style={s.tileArt}>{children}</View>
      <Text style={[s.tileLabel, selected && { color: C.accentPressed, fontWeight: '700' }]} numberOfLines={2}>
        {label}
      </Text>
    </PressScale>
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
  // 열리는 칸: 칸 자체는 그늘진 안쪽, 그 위에 앞판(face)을 따로 얹어요. 빠진 서랍이 칸 밖으로 나와도 보이게 안 잘라요
  openableCell: { overflow: 'visible', backgroundColor: C.cellInside },
  // 앞판은 칸 테두리 위에 정확히 겹쳐서, 닫혀 있을 땐 예전 그림과 똑같아 보여요
  face: { position: 'absolute', top: -1.5, left: -1.5, right: -1.5, bottom: -1.5, borderRadius: 5, borderWidth: 1.5, borderColor: C.stroke, alignItems: 'center', justifyContent: 'center' },
  faceLifted: { boxShadow: shadow.float },
  photoRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' },
  print: { backgroundColor: C.print, borderRadius: 3, boxShadow: shadow.pin },
  labelPill: { position: 'absolute', alignSelf: 'center', maxWidth: '94%', paddingHorizontal: 6, borderRadius: 6, backgroundColor: C.surface, zIndex: 4 },
  labelPillBottom: { bottom: 4 },
  labelPillTop: { top: 4 },
  labelOnPhoto: { position: 'absolute', left: 3, right: 3, bottom: 3, borderRadius: 6, backgroundColor: C.surface, opacity: 0.92, alignItems: 'center', paddingVertical: 1 },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { minWidth: 13, height: 13, paddingHorizontal: 2, borderRadius: 7, top: 1, right: 1 },
  dot: { position: 'absolute', top: 3, right: 3, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  // 칸 오른쪽 위에 꽂힌 물방울 핀. 끝이 아래를 향하게 45도 돌려요
  cellPin: { position: 'absolute', top: 4, right: 8, width: PIN, height: PIN, zIndex: 3 },
  cellPinHead: {
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderBottomRightRadius: 0,
    transform: [{ rotate: '45deg' }],
    backgroundColor: C.pin,
    borderWidth: 2,
    borderColor: C.surface,
    boxShadow: shadow.pin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellPinInner: { transform: [{ rotate: '-45deg' }], alignItems: 'center', justifyContent: 'center' },
  cellPinDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: C.surface },
  cellPinText: { color: C.onAccent, fontSize: 11, lineHeight: 13, fontWeight: '800' },
  badgeText: { color: C.onAccent, fontSize: 11, lineHeight: 14, fontWeight: '800' },
  label: { fontSize: 13, fontWeight: '600', color: C.text, paddingHorizontal: 2 },
  labelWrap: { lineHeight: 16, textAlign: 'center' },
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
