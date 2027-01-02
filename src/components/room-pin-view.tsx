import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useIsFocused } from 'expo-router';

import { FixedText, Text } from '@/components/text';

import { useJustMoved, type Moved } from '@/lib/moved';
import type { SpotContents } from '@/lib/stash-map';
import type { Room, Spot, StashRecord } from '@/lib/types';

import { hit, pinHalo, shadow } from '@/theme/tokens';

import { PinCard, PinSheet } from './pin-card';
import { Dropping, MOVED_DELAY } from './pin-drop';
import { makeStyles, useColors } from '@/theme/theme';
import { photoTransition } from './ui';



type Props = {
  room: Room;
  spots: Spot[];
  /** 강조할 핀 (검색 결과, 선택한 위치) */
  highlightId?: string | null;
  onPressSpot?: (spot: Spot) => void;
  /** 사진 빈 곳을 눌렀을 때. x, y는 0~1 비율 */
  onPressPhoto?: (x: number, y: number) => void;
  /** 이름을 붙이는 중인 새 핀 자리 */
  draft?: { x: number; y: number } | null;
  /** 사진을 누를 때 읽어 줄 이름. 없으면 '핀 추가' */
  photoActionLabel?: string;
  /** 사진 위 오른쪽 아래에 얹을 것 (예: 크게 보기 표시) */
  corner?: React.ReactNode;
  /** 핀 옆에 이름표를 보여줄지 */
  showLabels?: boolean;
  style?: StyleProp<ViewStyle>;
  /** 수납장에 넣어 둔 것들. onPressRecord와 같이 주면 핀을 눌렀을 때 그 자리 물건 카드가 떠요 (그림 방과 같은 동작) */
  contentsOf?: (spotId: string) => SpotContents | undefined;
  /** 물건 카드에서 물건을 골랐을 때. 카드 맨 아래 '열기'는 onPressSpot으로 가요 */
  onPressRecord?: (record: StashRecord) => void;
  /** 카드의 '옮기기'. 주면 줄마다 옮기기 버튼이 생겨요 */
  onMoveRecord?: (record: StashRecord) => void;
  /** 핀을 끌어서 옮길 수 있게 해요 (그 자리 수정). 끝까지 끌면 x, y(0~1 비율)로 알려줘요. 그냥 누르면 onPressSpot */
  onMovePin?: (spotId: string, x: number, y: number) => void;
  /** 고른 핀 (수정 중). highlightId와 달리 떨어지는 움직임 없이 크게만 보여요 */
  selectedId?: string | null;
  /**
   * 물건 카드를 사진 안에 띄우지 않고 사진 아래에 펼쳐요 (크게 보기). 사진 아래 형제로 목록을 그리니
   * 부모는 사진 아래에 남는 높이를 줘야 해요 (flex: 1인 세로 상자).
   */
  sheetBelow?: boolean;
  /** 이 사진이 있는 화면이 이미 보여주고 있는 기록. 카드에서 '지금 보는 물건'으로 표시해요 */
  currentRecordId?: string | null;
  /** 물건을 옮긴 뒤 새 자리 카드를 열지. 없으면 늘 열어요 */
  followMove?: (moved: Moved) => boolean;
};

const PIN = 30;
// 물방울 핀은 45도 돌린 네모라서, 중심에서 뾰족한 끝까지가 대각선의 절반이에요. 끝이 눌린 자리를 가리키게 맞춰요
const TIP = Math.round(PIN * Math.SQRT1_2);

// 사진은 항상 4:3, cover로 보여줘요. 그래야 어느 화면에서든 핀 좌표가 같은 자리를 가리켜요.
export function RoomPinView({
  room,
  spots,
  highlightId,
  onPressSpot,
  onPressPhoto,
  photoActionLabel,
  corner,
  draft,
  showLabels = true,
  style,
  contentsOf,
  onPressRecord,
  onMoveRecord,
  onMovePin,
  selectedId,
  sheetBelow,
  currentRecordId,
  followMove,
}: Props) {
  const C = useColors();
  const s = useS();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const frameRef = useRef<React.ComponentRef<typeof View>>(null);
  // 물건 카드가 열린 핀 (수납장 id)
  const [openId, setOpenId] = useState<string | null>(null);
  const cardsOn = !!contentsOf && !!onPressRecord && !onMovePin;
  // 끄는 중인 핀의 자리 (0~1 비율)
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const opened = cardsOn && size.w > 0 ? spots.find((sp) => sp.id === openId && sp.x !== null && sp.y !== null) : undefined;

  // 카드를 닫거나 다른 핀을 열면 '방금 옮겼어요' 표시는 끝나요 (at은 남겨서 같은 옮기기를 다시 보여주지 않아요)
  const showCard = (id: string | null) => {
    setOpenId(id);
    setFlash((f) => (f && f.spotId !== id ? { ...f, spotId: '' } : f));
  };

  // 물건을 옮기고 돌아오면 새 자리 핀이 다시 꽂히고 그 자리 카드가 열려요. 화면이 보일 때만 (뒤에 깔려 있을 때 끝나 버리지 않게)
  const moved = useJustMoved();
  const focused = useIsFocused();
  const [flash, setFlash] = useState<{ spotId: string; recordId: string; at: number } | null>(null);
  if (cardsOn && focused && moved && moved.at !== flash?.at && (!followMove || followMove(moved))) {
    const to = spots.find((sp) => sp.x !== null && sp.y !== null && contentsOf!(sp.id)?.all.some((r) => r.id === moved.recordId));
    if (to) {
      setFlash({ spotId: to.id, recordId: moved.recordId, at: moved.at });
      setOpenId(to.id);
    }
  }

  const closeCard = () => showCard(null);
  const pickRecord = (r: StashRecord) => {
    showCard(null);
    onPressRecord!(r);
  };
  const moveRecord = onMoveRecord
    ? (r: StashRecord) => {
        showCard(null);
        onMoveRecord(r);
      }
    : undefined;
  const openSpot = () => {
    showCard(null);
    if (opened) onPressSpot?.(opened);
  };

  const frame = (
    <View
      ref={frameRef}
      style={[s.frame, style]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Pressable
        style={StyleSheet.absoluteFill}
        disabled={!onPressPhoto}
        accessibilityRole={onPressPhoto ? 'button' : undefined}
        accessibilityLabel={onPressPhoto ? (photoActionLabel ?? '사진에서 수납장 자리를 눌러 핀 추가') : undefined}
        onPress={(e) => {
          if (!onPressPhoto || !frameRef.current) return;
          // 누른 화면 좌표에서 사진의 화면 위치를 빼서 사진 안 비율을 구해요 (웹/앱 모두 같은 방식)
          const { pageX, pageY } = e.nativeEvent;
          frameRef.current.measureInWindow((fx, fy, w, h) => {
            if (!w || !h) return;
            const clamp = (v: number) => Math.min(1, Math.max(0, v));
            onPressPhoto(clamp((pageX - fx) / w), clamp((pageY - fy) / h));
          });
        }}>
        {room.photoUri ? (
          <Image source={{ uri: room.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={photoTransition} />
        ) : (
          <View style={s.empty}>
            <Text style={{ color: C.muted, fontSize: 13 }}>방 사진이 없어요</Text>
          </View>
        )}
      </Pressable>

      {opened ? (
        // 카드가 열려 있으면 사진 어디를 눌러도 먼저 카드만 닫혀요. 핀은 이 위에 있어서 다른 핀으로 바로 넘어가요
        <Pressable accessibilityRole="button" accessibilityLabel="물건 카드 닫기" onPress={() => showCard(null)} style={StyleSheet.absoluteFill} />
      ) : null}

      {size.w > 0
        ? spots.map((spot, i) => {
            if (spot.x === null || spot.y === null) return null;
            if (onMovePin) {
              const at = drag?.id === spot.id ? drag : { x: spot.x, y: spot.y };
              return (
                <DragPin
                  key={spot.id}
                  spot={spot}
                  index={i}
                  x={at.x}
                  y={at.y}
                  size={size}
                  selected={spot.id === selectedId}
                  dragging={drag?.id === spot.id}
                  onTap={() => onPressSpot?.(spot)}
                  onDrag={(x, y) => setDrag({ id: spot.id, x, y })}
                  onDrop={(x, y) => {
                    setDrag(null);
                    if (x !== null && y !== null) {
                      // 옮긴 핀을 고를지는 부르는 쪽이 정해요 (누르기는 고르기·풀기를 오가서 여기서 부르면 풀려 버려요)
                      onMovePin(spot.id, x, y);
                    }
                  }}
                />
              );
            }
            const active = spot.id === highlightId;
            // 누를 수 없는 보기용(검색 결과·기록 보기)에서는 핀이 버튼으로 읽히지 않게 해요.
            // 표시한 핀만 그림으로 읽어 주고, 나머지 핀은 숨겨요
            const pressable = !!onPressSpot || cardsOn;
            const isOpen = opened?.id === spot.id;
            const count = cardsOn ? (contentsOf!(spot.id)?.total ?? 0) : 0;
            const hidden = !pressable && !active;
            return (
              <View
                key={spot.id}
                pointerEvents="box-none"
                aria-hidden={hidden || undefined}
                style={[s.pinWrap, { left: spot.x * size.w - hit.min / 2, top: spot.y * size.h - TIP - hit.min / 2 }]}>
                <Pressable
                  accessible={!hidden}
                  accessibilityRole={pressable ? 'button' : 'image'}
                  accessibilityLabel={
                    cardsOn
                      ? `${spot.name}, ${active ? '여기 있어요, ' : ''}${count > 0 ? `물건 ${count}개` : '빈 자리'} 보기`
                      : pressable
                        ? `${spot.name} 핀`
                        : hidden
                          ? undefined
                          : `${spot.name} 핀, 여기 있어요`
                  }
                  onPress={() => (cardsOn ? showCard(isOpen ? null : spot.id) : onPressSpot?.(spot))}
                  disabled={!pressable}
                  style={s.hit}>
                  {/* 옮긴 자리 핀은 옮길 때마다 새로 그려서 다시 떨어져요. 돌아오는 전환이 끝날 즈음 꽂혀요 */}
                  <Dropping
                    key={flash?.spotId === spot.id ? flash.at : 'pin'}
                    active={active || flash?.spotId === spot.id}
                    delay={flash?.spotId === spot.id ? MOVED_DELAY : 0}>
                    <View style={[s.pin, (active || isOpen) && s.pinActive]}>
                      <FixedText style={s.pinText}>{i + 1}</FixedText>
                    </View>
                  </Dropping>
                </Pressable>
                {showLabels || active ? (
                  // 이름은 핀이 이미 읽어 줘서 두 번 읽지 않게 숨겨요
                  <View pointerEvents="none" aria-hidden style={[s.label, active && { backgroundColor: C.accent }]}>
                    <Text style={[s.labelText, active && { color: C.onAccent }]} numberOfLines={1}>
                      {spot.name}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        : null}

      {opened && !sheetBelow ? (
        <PinCard
          spot={opened}
          records={contentsOf!(opened.id)?.all ?? []}
          x={opened.x! * size.w}
          y={opened.y! * size.h - TIP}
          gap={TIP + 6}
          canvasW={size.w}
          canvasH={size.h}
          alwaysShowOpen
          movedId={flash?.spotId === opened.id ? flash.recordId : null}
          currentId={currentRecordId}
          onPressRecord={pickRecord}
          onMoveRecord={moveRecord}
          onPressSpot={openSpot}
        />
      ) : null}

      {corner ? (
        <View pointerEvents="none" style={s.corner}>
          {corner}
        </View>
      ) : null}

      {draft && size.w > 0 ? (
        <View
          pointerEvents="none"
          style={[s.pin, s.pinDraft, { position: 'absolute', left: draft.x * size.w - PIN / 2, top: draft.y * size.h - TIP - PIN / 2 }]}>
          <FixedText style={s.pinText}>+</FixedText>
        </View>
      ) : null}
    </View>
  );

  if (!sheetBelow || !cardsOn) return frame;
  return (
    <>
      {frame}
      <PinSheet
        spot={opened ?? null}
        records={opened ? (contentsOf!(opened.id)?.all ?? []) : []}
        movedId={opened && flash?.spotId === opened.id ? flash.recordId : null}
        onPressRecord={pickRecord}
        onMoveRecord={moveRecord}
        onPressSpot={openSpot}
        onClose={closeCard}
      />
    </>
  );
}

/** 이만큼 움직여야 "끌기"로 봐요. 그 안이면 누르기 */
const TAP_SLOP = 5;

/** 끌어서 옮기는 핀 (사진 방 그 자리 수정). 그림 방 수납장 끌기와 같은 방식이에요 */
function DragPin({
  spot,
  index,
  x,
  y,
  size,
  selected,
  dragging,
  onTap,
  onDrag,
  onDrop,
}: {
  spot: Spot;
  index: number;
  x: number;
  y: number;
  size: { w: number; h: number };
  selected: boolean;
  dragging: boolean;
  onTap: () => void;
  onDrag: (x: number, y: number) => void;
  onDrop: (x: number | null, y: number | null) => void;
}) {
  const C = useColors();
  const s = useS();
  // PanResponder는 한 번만 만들어서, 최신 값은 ref로 읽어요
  const latest = useRef({ x, y, size, onTap, onDrag, onDrop });
  useEffect(() => {
    latest.current = { x, y, size, onTap, onDrag, onDrop };
  });
  const start = useRef({ x, y });
  const moved = useRef(false);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const posOf = (dx: number, dy: number) => {
    const { size: sz } = latest.current;
    return { x: clamp(start.current.x + dx / sz.w), y: clamp(start.current.y + dy / sz.h) };
  };

  // 핸들러는 터치 이벤트가 올 때만 ref를 읽어요 (렌더 중엔 안 읽어요)
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start.current = { x: latest.current.x, y: latest.current.y };
        moved.current = false;
      },
      onPanResponderMove: (_e, g) => {
        if (!moved.current && Math.hypot(g.dx, g.dy) < TAP_SLOP) return;
        moved.current = true;
        const p = posOf(g.dx, g.dy);
        latest.current.onDrag(p.x, p.y);
      },
      onPanResponderRelease: (_e, g) => {
        if (moved.current) {
          const p = posOf(g.dx, g.dy);
          latest.current.onDrop(p.x, p.y);
        } else latest.current.onTap();
      },
      onPanResponderTerminate: () => {
        if (moved.current) latest.current.onDrop(null, null);
      },
    }),
  );

  return (
    <View
      pointerEvents="box-none"
      style={[s.pinWrap, { left: x * size.w - hit.min / 2, top: y * size.h - TIP - hit.min / 2 }, (selected || dragging) && { zIndex: 5 }]}>
      <View
        {...pan.panHandlers}
        accessibilityRole="button"
        // 웹은 role=button의 선택 상태를 안 읽어서 '선택됨'을 이름에 붙여요
        accessibilityLabel={`${spot.name} 핀${selected ? ', 선택됨' : ''}`}
        style={s.hit}>
        <View pointerEvents="none" style={[s.pin, (selected || dragging) && s.pinActive]}>
          <FixedText style={s.pinText}>{index + 1}</FixedText>
        </View>
      </View>
      <View pointerEvents="none" aria-hidden style={[s.label, selected && { backgroundColor: C.accent }]}>
        <Text style={[s.labelText, selected && { color: C.onAccent }]} numberOfLines={1}>
          {spot.name}
        </Text>
      </View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3, borderRadius: 20, overflow: 'hidden', backgroundColor: C.placeholder },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 10, bottom: 10 },
  pinWrap: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  hit: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  // 앱 아이콘과 같은 토마토색 물방울 핀. 뾰족한 끝이 아래를 가리켜요
  pin: {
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
  pinActive: { transform: [{ rotate: '45deg' }, { scale: 1.2 }], boxShadow: pinHalo },
  pinDraft: { opacity: 0.85 },
  // 핀을 돌린 만큼 글자는 다시 반대로 돌려요
  pinText: { color: C.onAccent, fontSize: 13, fontWeight: '700', transform: [{ rotate: '-45deg' }] },
  label: {
    marginLeft: -6,
    maxWidth: 120,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: C.surface,
  },
  labelText: { fontSize: 13, color: C.text, fontWeight: '600' },
  }),
);
