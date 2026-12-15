import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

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
import { cellSummary, type SpotContents } from '@/lib/stash-map';
import type { Spot } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, shadow } from '@/theme/tokens';

import { FurnitureView } from './furniture-view';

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
  /** 수납장에 넣어 둔 것들. 있으면 칸 안에 사진을 보여줘요 */
  contentsOf?: (spotId: string) => SpotContents | undefined;
};

/** 가이드 선이 붙는 거리 (화면 픽셀) */
const SNAP_PX = 6;
/** 이만큼 움직여야 "끌기"로 봐요. 그 안이면 누르기 */
const TAP_SLOP = 5;

/**
 * 방을 정면에서 본 그림. 수납장 그림을 벽 위에 늘어놓아요.
 * editable이면 끌어서 옮기고, 다른 수납장이나 벽에 맞는 순간 가로·세로 가이드 선이 나타나며 딱 붙어요.
 */
export function RoomLayoutView({ spots, editable, selectedId, onPressSpot, onMove, onResize, onDragChange, contentsOf }: Props) {
  const C = useColors();
  const s = useS();
  const [width, setWidth] = useState(0);
  const scale = width / CANVAS_W;
  const boxes = useMemo(() => layoutBoxes(spots), [spots]);
  const [drag, setDrag] = useState<{ id: string; box: Box; guides: Guide[] } | null>(null);

  return (
    <View
      style={[s.canvas, { height: width * (CANVAS_H / CANVAS_W) || undefined, aspectRatio: width ? undefined : CANVAS_W / CANVAS_H }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[s.floor, { height: FLOOR_MARGIN * scale }]} pointerEvents="none" />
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
                onPress={() => onPressSpot?.(spot)}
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
  onPress,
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
  onPress: () => void;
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
  const compact = Math.max(w, h) < 170;

  return (
    <View
      {...pan.panHandlers}
      accessibilityRole="button"
      // 웹은 role=button의 선택 상태(aria-selected)를 안 읽어서 '선택됨'을 이름에 붙여요
      accessibilityLabel={`${spot.name}${total ? `, ${total}건` : ''}${selected ? ', 선택됨' : ''}`}
      style={[
        s.piece,
        { left: box.x * scale, top: box.y * scale, width: w, height: h },
        selected && s.pieceSelected,
        dragging && s.pieceDragging,
      ]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {furniture ? (
          <FurnitureView
            furnitureId={furniture.id}
            size={Math.max(w, h)}
            width={w}
            height={h}
            compact={compact}
            cellPhotos={photos}
            cellCounts={counts}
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
    piece: { position: 'absolute' },
    pieceSelected: { zIndex: 5 },
    pieceDragging: { zIndex: 10, boxShadow: shadow.float },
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
    handleGlyph: { color: C.onAccent, fontSize: 17, lineHeight: 20, fontWeight: '800' },
    total: { position: 'absolute', top: -8, right: -6, borderRadius: 9, paddingHorizontal: 6, minHeight: 18, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
    totalText: { fontSize: 11, lineHeight: 14, fontWeight: '800', color: C.onAccent },
  }),
);
