import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { FixedText, Text } from '@/components/text';

import { getFurniture } from '@/lib/furniture';
import {
  CANVAS_H,
  CANVAS_W,
  FLOOR_MARGIN,
  centerOf,
  clampBox,
  pxToUnits,
  resizeBox,
  resolveLayout,
  snapBox,
  snapResize,
  spotSize,
  type Box,
  type Guide,
} from '@/lib/room-layout';
import { useJustMoved } from '@/lib/moved';
import { roomMode, usePlaces } from '@/lib/places-context';
import { displayName } from '@/lib/search';
import { cellSummary, itemPins, type SpotContents } from '@/lib/stash-map';
import type { Spot, StashRecord } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, shadow } from '@/theme/tokens';

import { FurnitureView } from './furniture-view';
import { PinCard } from './pin-card';
import { Dropping, MOVED_DELAY } from './pin-drop';

/** 그림 방 배치 캔버스의 모든 수납장 상자. 홈·위치 고르기·수정 화면이 같은 배치를 보도록 여기서만 계산해요 */
export function layoutBoxes(spots: Spot[]): Record<string, Box> {
  return resolveLayout(
    spots.map((sp) => ({
      id: sp.id,
      ...spotSize(getFurniture(sp.furniture)?.aspect, sp.layoutW, sp.layoutH),
      cx: sp.layoutX,
      cy: sp.layoutY,
    })),
  );
}

/**
 * 그림 방을 고칠 수 있는 화면에서 불러요. 자리가 없는 수납장은 지금 보이는 자리를 저장해 둬요.
 * 안 그러면 다른 수납장을 옮길 때 자동 자리가 같이 움직여요.
 */
export function useFixAutoLayout(roomId: string | undefined) {
  const { rooms, spotsIn, updateSpot } = usePlaces();
  const room = rooms.find((r) => r.id === roomId);
  const drawing = room ? roomMode(room) === 'drawing' : false;
  useEffect(() => {
    if (!drawing || !roomId) return;
    const roomSpots = spotsIn(roomId);
    const need = roomSpots.filter((sp) => sp.layoutX == null || sp.layoutY == null);
    if (need.length === 0) return;
    const boxes = layoutBoxes(roomSpots);
    for (const sp of need) {
      const c = centerOf(boxes[sp.id]);
      updateSpot(sp.id, { layoutX: c.x, layoutY: c.y });
    }
  }, [drawing, roomId, spotsIn, updateSpot]);
}

type Props = {
  spots: Spot[];
  /** 끌어서 옮길 수 있는지 (수정 화면). 아니면 누르기만 돼요 */
  editable?: boolean;
  selectedId?: string | null;
  /** 누르면 (수정 화면에선 선택, 그 밖엔 열기) */
  onPressSpot?: (spot: Spot) => void;
  /** 다 옮겼을 때. x, y는 수납장 중심의 0~1 비율 */
  onMove?: (spotId: string, x: number, y: number) => void;
  /** 크기를 바꿨을 때. x, y는 중심, w, h는 캔버스 대비 비율 */
  onResize?: (spotId: string, rect: { x: number; y: number; w: number; h: number }) => void;
  /** 끄는 동안 true. 바깥 스크롤을 잠글 때 써요 */
  onDragChange?: (dragging: boolean) => void;
  /** 고른 수납장 왼쪽 위 X를 눌렀을 때 (수정 화면). 지우기 확인은 부르는 쪽에서 해요 */
  onDeleteSpot?: (spot: Spot) => void;
  /** 수납장에 넣어 둔 것들. 있으면 칸 안에 사진을 보여줘요 */
  contentsOf?: (spotId: string) => SpotContents | undefined;
  /** 수납장이 없는 빈 곳을 눌렀을 때 (홈: 크게 보기) */
  onPressCanvas?: () => void;
  canvasActionLabel?: string;
  /** 캔버스 오른쪽 위에 얹을 것 (예: 크게 보기 표시) */
  corner?: React.ReactNode;
  /**
   * 물건 핀을 누르면 열리는 카드에서 물건을 골랐을 때. 주면 칸마다 물건 핀을 꽂아요 (보기 화면 전용).
   * 오늘의집 사진 태그처럼, 핀 → 옆에 작은 카드 → 카드를 누르면 그 물건 기록으로 가요.
   */
  onPressRecord?: (record: StashRecord) => void;
  /** 카드의 '옮기기'. 주면 줄마다 옮기기 버튼이 생겨요 */
  onMoveRecord?: (record: StashRecord) => void;
};

/** 수납장 칸 그림의 테두리·여백. FurnitureView와 같은 값이어야 핀이 칸 가운데에 와요 */
function frameOf(w: number, h: number) {
  const compact = Math.max(w, h) < 170;
  return { compact, pad: compact ? 3 : 6, border: compact ? 1.5 : 2 };
}

const PIN = 22;
const PIN_HIT = 40;

/** 가이드 선이 붙는 거리 (화면 픽셀) */
const SNAP_PX = 6;
/** 이만큼 움직여야 "끌기"로 봐요. 그 안이면 누르기 */
const TAP_SLOP = 5;

/**
 * 방을 정면에서 본 그림. 수납장 그림을 벽 위에 늘어놓아요.
 * editable이면 끌어서 옮기고, 다른 수납장이나 벽에 맞는 순간 가로·세로 가이드 선이 나타나며 딱 붙어요.
 */
export function RoomLayoutView({
  spots,
  editable,
  selectedId,
  onPressSpot,
  onMove,
  onResize,
  onDragChange,
  onDeleteSpot,
  contentsOf,
  onPressCanvas,
  canvasActionLabel,
  corner,
  onPressRecord,
  onMoveRecord,
}: Props) {
  const C = useColors();
  const s = useS();
  const [width, setWidth] = useState(0);
  const scale = width / CANVAS_W;
  const boxes = useMemo(() => layoutBoxes(spots), [spots]);
  const [drag, setDrag] = useState<{ id: string; box: Box; guides: Guide[] } | null>(null);
  // 열려 있는 물건 핀 (수납장 id + 핀 key)
  const [openPin, setOpenPin] = useState<{ spotId: string; key: string } | null>(null);
  const pinsOn = !editable && !!onPressRecord && !!contentsOf && width > 0;
  const pins = useMemo(() => {
    if (!pinsOn) return [];
    return spots.flatMap((spot) => {
      const box = boxes[spot.id];
      if (!box) return [];
      const w = box.w * scale;
      const h = box.h * scale;
      const { pad, border } = frameOf(w, h);
      return itemPins(getFurniture(spot.furniture), contentsOf!(spot.id), { w, h, pad, border }).map((pin) => ({
        spot,
        pin,
        x: box.x * scale + pin.x,
        y: box.y * scale + pin.y,
      }));
    });
  }, [pinsOn, spots, boxes, scale, contentsOf]);
  const opened = openPin ? pins.find((p) => p.spot.id === openPin.spotId && p.pin.key === openPin.key) : undefined;

  // 물건을 옮기고 돌아오면 새 칸의 물건 핀이 다시 꽂히고 카드가 열려요 (사진 방과 같아요). 화면이 보일 때만 해요
  const moved = useJustMoved();
  const focused = useIsFocused();
  const [flash, setFlash] = useState<{ pin: string; recordId: string; at: number } | null>(null);
  const pinId = (spotId: string, key: string) => `${spotId}:${key}`;
  if (pinsOn && focused && moved && moved.at !== flash?.at) {
    const to = pins.find((p) => p.pin.records.some((r) => r.id === moved.recordId));
    if (to) {
      setFlash({ pin: pinId(to.spot.id, to.pin.key), recordId: moved.recordId, at: moved.at });
      setOpenPin({ spotId: to.spot.id, key: to.pin.key });
    }
  }
  // 카드를 닫거나 다른 핀을 열면 '방금 옮겼어요' 표시는 끝나요 (at은 남겨서 같은 옮기기를 다시 보여주지 않아요)
  const showCard = (next: { spotId: string; key: string } | null) => {
    setOpenPin(next);
    setFlash((f) => (f && (!next || f.pin !== pinId(next.spotId, next.key)) ? { ...f, pin: '' } : f));
  };
  const canvasH = width * (CANVAS_H / CANVAS_W);

  return (
    <View
      style={[s.canvas, { height: canvasH || undefined, aspectRatio: width ? undefined : CANVAS_W / CANVAS_H }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[s.floor, { height: FLOOR_MARGIN * scale }]} pointerEvents="none" />
      {onPressCanvas ? (
        // 수납장 아래에 깔린 빈 바닥. 수납장을 누르면 수납장이, 빈 곳을 누르면 이게 눌려요
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={canvasActionLabel}
          onPress={onPressCanvas}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {width > 0
        ? spots.map((spot) => {
            const box = drag?.id === spot.id ? drag.box : boxes[spot.id];
            if (!box) return null;
            const others = spots.filter((o) => o.id !== spot.id).map((o) => boxes[o.id]);
            return (
              <Piece
                key={spot.id}
                spot={spot}
                box={box}
                others={others}
                scale={scale}
                width={width}
                editable={!!editable}
                selected={spot.id === selectedId}
                dragging={drag?.id === spot.id}
                contents={contentsOf?.(spot.id)}
                pinsOn={pinsOn}
                onPress={() => onPressSpot?.(spot)}
                onDelete={onDeleteSpot ? () => onDeleteSpot(spot) : undefined}
                onDrag={(b, guides) => {
                  if (!drag) onDragChange?.(true);
                  setDrag({ id: spot.id, box: b, guides });
                }}
                onResizeEnd={(b) => {
                  setDrag(null);
                  onDragChange?.(false);
                  if (b) {
                    const c = centerOf(b);
                    onResize?.(spot.id, { x: c.x, y: c.y, w: b.w / CANVAS_W, h: b.h / CANVAS_H });
                  }
                }}
                onDrop={(b) => {
                  setDrag(null);
                  onDragChange?.(false);
                  if (b) {
                    const c = centerOf(b);
                    onMove?.(spot.id, c.x, c.y);
                    // 옮긴 수납장을 바로 선택해서, 이어서 방향 버튼으로 다듬을 수 있게 해요
                    onPressSpot?.(spot);
                  }
                }}
              />
            );
          })
        : null}

      {drag
        ? drag.guides.map((g) => (
            <View
              key={`${g.axis}${g.at}`}
              pointerEvents="none"
              style={[
                s.guide,
                g.axis === 'v'
                  ? { left: g.at * scale - 0.75, top: g.from * scale, width: 1.5, height: (g.to - g.from) * scale }
                  : { top: g.at * scale - 0.75, left: g.from * scale, height: 1.5, width: (g.to - g.from) * scale },
              ]}
            />
          ))
        : null}

      {opened ? (
        // 카드가 열려 있으면 바깥 어디를 눌러도 먼저 카드만 닫혀요
        <Pressable accessibilityLabel="물건 카드 닫기" onPress={() => showCard(null)} style={[StyleSheet.absoluteFill, { zIndex: 40 }]} />
      ) : null}

      {pins.map(({ spot, pin, x, y }) => {
        const isOpen = opened?.spot.id === spot.id && opened.pin.key === pin.key;
        const first = displayName(pin.records[0]) ?? '이름 없는 물건';
        const flashed = flash?.pin === pinId(spot.id, pin.key);
        return (
          <Pressable
            key={`${spot.id}:${pin.key}`}
            accessibilityRole="button"
            accessibilityLabel={`${spot.name}${pin.records.length > 1 ? `, ${first} 외 ${pin.records.length - 1}개` : `, ${first}`} 보기`}
            onPress={() => showCard(isOpen ? null : { spotId: spot.id, key: pin.key })}
            style={[s.pinHit, { left: x - PIN_HIT / 2, top: y - PIN_HIT / 2 }]}>
            {/* 옮긴 자리 핀은 옮길 때마다 새로 그려서 다시 떨어져요 */}
            <Dropping key={flashed ? flash!.at : 'pin'} active={flashed} delay={MOVED_DELAY}>
              <View style={[s.pin, isOpen && s.pinOpen]}>
                <FixedText style={s.pinText}>{pin.records.length > 1 ? String(pin.records.length) : '+'}</FixedText>
              </View>
            </Dropping>
          </Pressable>
        );
      })}

      {opened ? (
        <PinCard
          spot={opened.spot}
          records={opened.pin.records}
          x={opened.x}
          y={opened.y}
          gap={PIN / 2 + 6}
          canvasW={width}
          canvasH={canvasH}
          movedId={flash && flash.pin === pinId(opened.spot.id, opened.pin.key) ? flash.recordId : null}
          onPressRecord={(r) => {
            showCard(null);
            onPressRecord?.(r);
          }}
          onMoveRecord={
            onMoveRecord
              ? (r) => {
                  showCard(null);
                  onMoveRecord(r);
                }
              : undefined
          }
          onPressSpot={() => {
            showCard(null);
            onPressSpot?.(opened.spot);
          }}
        />
      ) : null}

      {corner ? (
        <View pointerEvents="none" style={s.corner}>
          {corner}
        </View>
      ) : null}

      {spots.length === 0 ? (
        <View style={s.empty} pointerEvents="none">
          <Text style={{ fontSize: 14, color: C.muted }}>수납장을 추가하면 여기에 놓여요</Text>
        </View>
      ) : null}
    </View>
  );
}

function Piece({
  spot,
  box,
  others,
  scale,
  width,
  editable,
  selected,
  dragging,
  contents,
  pinsOn,
  onPress,
  onDelete,
  onDrag,
  onDrop,
  onResizeEnd,
}: {
  spot: Spot;
  box: Box;
  others: Box[];
  scale: number;
  width: number;
  editable: boolean;
  selected: boolean;
  dragging: boolean;
  contents: SpotContents | undefined;
  /** 물건 핀이 개수를 보여주니 칸마다의 개수 표시는 빼요 */
  pinsOn: boolean;
  onPress: () => void;
  onDelete?: () => void;
  onDrag: (box: Box, guides: Guide[]) => void;
  onDrop: (box: Box | null) => void;
  onResizeEnd: (box: Box | null) => void;
}) {
  const C = useColors();
  const s = useS();
  // PanResponder는 한 번만 만들어서, 최신 값은 ref로 읽어요
  const latest = useRef({ box, others, scale, width, editable, onPress, onDrag, onDrop, onResizeEnd });
  useEffect(() => {
    latest.current = { box, others, scale, width, editable, onPress, onDrag, onDrop, onResizeEnd };
  });
  const start = useRef<Box>(box);
  const moved = useRef(false);

  // 핸들러는 터치 이벤트가 올 때만 ref를 읽어요 (렌더 중엔 안 읽어요)
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => latest.current.editable,
        onPanResponderTerminationRequest: () => !latest.current.editable,
        onPanResponderGrant: () => {
          start.current = latest.current.box;
          moved.current = false;
        },
        onPanResponderMove: (_e, g) => {
          if (!latest.current.editable) return;
          if (!moved.current && Math.hypot(g.dx, g.dy) < TAP_SLOP) return;
          moved.current = true;
          const { scale: sc, width: w, others: o } = latest.current;
          const next = clampBox({ ...start.current, x: start.current.x + g.dx / sc, y: start.current.y + g.dy / sc });
          const snapped = snapBox(next, o, pxToUnits(SNAP_PX, w));
          latest.current.onDrag(snapped.box, snapped.guides);
        },
        onPanResponderRelease: (_e, g) => {
          if (latest.current.editable && moved.current) {
            const { scale: sc, width: w, others: o } = latest.current;
            const next = clampBox({ ...start.current, x: start.current.x + g.dx / sc, y: start.current.y + g.dy / sc });
            latest.current.onDrop(snapBox(next, o, pxToUnits(SNAP_PX, w)).box);
          } else {
            latest.current.onPress();
          }
        },
        onPanResponderTerminate: () => {
          if (moved.current) latest.current.onDrop(null);
        },
      }),
  );

  // 오른쪽 아래 모서리 손잡이: 끌면 크기가 바뀌고, 오른쪽 끝·아래 끝이 가이드 선에 붙어요
  const resizeStart = useRef<Box>(box);
  // eslint-disable-next-line react-hooks/refs
  const [resizePan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        resizeStart.current = latest.current.box;
      },
      onPanResponderMove: (_e, g) => {
        const { scale: sc, width: wd, others: o } = latest.current;
        const next = resizeBox(resizeStart.current, g.dx / sc, g.dy / sc);
        const snapped = snapResize(next, o, pxToUnits(SNAP_PX, wd));
        latest.current.onDrag(snapped.box, snapped.guides);
      },
      onPanResponderRelease: (_e, g) => {
        const { scale: sc, width: wd, others: o } = latest.current;
        const next = resizeBox(resizeStart.current, g.dx / sc, g.dy / sc);
        latest.current.onResizeEnd(snapResize(next, o, pxToUnits(SNAP_PX, wd)).box);
      },
      onPanResponderTerminate: () => latest.current.onResizeEnd(null),
    }),
  );

  const furniture = getFurniture(spot.furniture);
  const w = box.w * scale;
  const h = box.h * scale;
  const { photos, counts } = cellSummary(contents);
  const total = contents?.total ?? 0;
  // 작게 그려지면 칸 이름은 빼요. 크게 키우면 칸 이름도 보여요
  const { compact } = frameOf(w, h);
  // TV장처럼 낮은 수납장도 손가락이 잡는 자리는 48px 이상이 되게, 그림 둘레로 투명하게 넓혀요.
  // hitSlop은 웹에서 안 먹고 PanResponder를 단 View에도 안 맞아서, 눌리는 상자 자체를 키우고 그림은 가운데 둬요
  const padX = Math.max(0, (hit.min - w) / 2);
  const padY = Math.max(0, (hit.min - h) / 2);

  return (
    <>
    <View
      {...pan.panHandlers}
      accessibilityRole="button"
      // 웹은 role=button의 선택 상태(aria-selected)를 안 읽어서 '선택됨'을 이름에 붙여요
      accessibilityLabel={`${spot.name}${total ? `, ${total}건` : ''}${selected ? ', 선택됨' : ''}`}
      style={[
        s.piece,
        { left: box.x * scale - padX, top: box.y * scale - padY, width: w + padX * 2, height: h + padY * 2 },
        selected && s.pieceSelected,
        dragging && s.pieceDragging,
      ]}>
      <View pointerEvents="box-none" style={[s.art, { left: padX, top: padY, width: w, height: h }, dragging && s.artDragging]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {furniture ? (
            <FurnitureView
              furnitureId={furniture.id}
              size={Math.max(w, h)}
              width={w}
              height={h}
              compact={compact}
              cellPhotos={photos}
              cellCounts={pinsOn ? undefined : counts}
            />
          ) : (
            <View style={s.plain}>
              {total > 0 ? <View style={s.plainDot} /> : null}
            </View>
          )}
        </View>
        <View pointerEvents="none" style={s.nameTag}>
          <View style={[s.nameChip, selected && { backgroundColor: C.accent, borderColor: C.accent }]}>
            <Text style={[s.nameText, selected && { color: C.onAccent }]} numberOfLines={1}>
              {spot.name}
            </Text>
          </View>
        </View>
        {editable && selected ? (
          <View {...resizePan.panHandlers} accessibilityRole="adjustable" accessibilityLabel={`${spot.name} 크기 조절`} style={s.handleHit}>
            <View style={s.handle}>
              <FixedText style={s.handleGlyph}>⤡</FixedText>
            </View>
          </View>
        ) : null}
        {total > 0 ? (
          <View pointerEvents="none" style={s.total}>
            <Text style={s.totalText}>{total}건</Text>
          </View>
        ) : null}
      </View>
    </View>
    {/* 수납장(버튼) 안에 버튼을 넣을 수 없어서 옆에 따로 놓고 왼쪽 위 모서리에 맞춰요 */}
    {editable && selected && onDelete ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spot.name} 삭제`}
        onPress={onDelete}
        style={[s.deleteHit, { left: box.x * scale - hit.min / 2 + 4, top: box.y * scale - hit.min / 2 + 4 }]}>
        {({ pressed }) => (
          <View style={[s.deleteBtn, pressed && { opacity: 0.7 }]}>
            <FixedText style={s.deleteGlyph}>✕</FixedText>
          </View>
        )}
      </Pressable>
    ) : null}
    </>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    canvas: {
      width: '100%',
      borderRadius: 20,
      overflow: 'hidden',
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
    },
    floor: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.sunk, borderTopWidth: 1, borderTopColor: C.line },
    guide: { position: 'absolute', backgroundColor: C.pin, zIndex: 20 },
    empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    corner: { position: 'absolute', right: 10, top: 10, zIndex: 25 },
    // 오늘의집 사진 태그처럼 작은 원 핀. 눌리는 자리는 더 넓게 잡아요
    pinHit: { position: 'absolute', width: PIN_HIT, height: PIN_HIT, alignItems: 'center', justifyContent: 'center', zIndex: 45 },
    pin: {
      minWidth: PIN,
      height: PIN,
      paddingHorizontal: 4,
      borderRadius: PIN / 2,
      backgroundColor: C.pin,
      borderWidth: 2,
      borderColor: C.onAccent,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: shadow.float,
    },
    pinOpen: { transform: [{ scale: 1.15 }], backgroundColor: C.accentPressed },
    pinText: { color: C.onAccent, fontSize: 13, lineHeight: 15, fontWeight: '800' },
    piece: { position: 'absolute' },
    pieceSelected: { zIndex: 5 },
    pieceDragging: { zIndex: 10 },
    // 눌리는 상자 안의 실제 그림 자리. 이름표·건수·크기 손잡이는 이 그림을 기준으로 붙어요
    art: { position: 'absolute' },
    artDragging: { boxShadow: shadow.float },
    plain: { flex: 1, borderWidth: 2, borderColor: C.stroke, borderRadius: 6, backgroundColor: C.cellDoor, alignItems: 'center', justifyContent: 'center' },
    plainDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
    nameTag: {
      position: 'absolute',
      left: -24,
      right: -24,
      top: '100%',
      marginTop: 2,
      alignItems: 'center',
    },
    nameChip: {
      maxWidth: '100%',
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 1,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
    },
    nameText: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: C.text },
    // 보이는 원은 36px, 손가락이 잡는 자리는 48px
    handleHit: { position: 'absolute', right: -20, bottom: -20, width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center', zIndex: 30 },
    handle: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accent, borderWidth: 2, borderColor: C.surface, alignItems: 'center', justifyContent: 'center' },
    // 왼쪽 위 지우기. 크기 손잡이처럼 보이는 원은 32px, 잡는 자리는 48px
    deleteHit: { position: 'absolute', width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center', zIndex: 30 },
    deleteBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.text, borderWidth: 2, borderColor: C.surface, alignItems: 'center', justifyContent: 'center' },
    deleteGlyph: { color: C.surface, fontSize: 14, lineHeight: 17, fontWeight: '800' },
    handleGlyph: { color: C.onAccent, fontSize: 17, lineHeight: 20, fontWeight: '800' },
    total: { position: 'absolute', top: -8, right: -6, borderRadius: 9, paddingHorizontal: 6, minHeight: 18, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
    totalText: { fontSize: 11, lineHeight: 14, fontWeight: '800', color: C.onAccent },
  }),
);
