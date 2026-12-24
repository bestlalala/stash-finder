import { router, Stack, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardScrollView } from '@/components/keyboard-scroll';
import { PhotoViewer } from '@/components/photo-viewer';
import { RoomLayoutView, useFixAutoLayout } from '@/components/room-layout-view';
import { PIN_SHEET_MIN_H } from '@/components/pin-card';
import { RoomPinView } from '@/components/room-pin-view';
import { SpotNamer } from '@/components/spot-namer';
import { Text } from '@/components/text';
import { Button, Chip, PressScale, chipRowInset } from '@/components/ui';
import { useJustMoved } from '@/lib/moved';
import { goBack } from '@/lib/nav';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { CANVAS_H, CANVAS_W } from '@/lib/room-layout';
import { spotContents, type SpotContents } from '@/lib/stash-map';
import type { Room, Spot, StashRecord } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

const openSpot = (spot: Spot) => router.push({ pathname: '/spot/[spotId]', params: { spotId: spot.id } });
const openRecord = (r: StashRecord) => router.push({ pathname: '/record/saved', params: { id: r.id } });
const moveRecord = (r: StashRecord) => router.push({ pathname: '/places/pick', params: { recordId: r.id } });

/**
 * 방 크게 보기 (홈 "우리집 한눈에"에서 캔버스·사진 빈 곳을 눌렀을 때). 사진 방은 PhotoRoom에서 보여줘요.
 * - 보기: 처음엔 방 전체가 한 화면에 들어와요. '크게 보기'로 키워서 옆으로 밀어 볼 수도 있어요
 * - 수정: 그 자리에서 끌어서 옮기고 모서리 ⤡로 크기를 바꿔요. 이름·모양은 방 화면에서 고쳐요
 */
export default function RoomCanvas() {
  const C = useColors();
  const s = useS();
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { ready, rooms, spotsIn, updateSpot, addSpot } = usePlaces();
  const { records } = useRecords();
  const room = rooms.find((r) => r.id === roomId);
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 새 수납장 고르는 중 (그 자리에서 추가)
  const [adding, setAdding] = useState(false);
  // 처음엔 방 전체가 한 화면에 들어오게 보여줘요. '크게 보기'를 누르면 화면 높이에 맞춰 키우고 옆으로 밀어서 봐요
  const [big, setBig] = useState(false);
  const [area, setArea] = useState({ w: 0, h: 0 });
  // 수납장을 끄는 동안엔 옆으로 밀기를 잠가요
  const [scrollOn, setScrollOn] = useState(true);

  // 수정하다가 옮긴 수납장 때문에 다른 수납장의 자동 자리가 움직이지 않게요
  useFixAutoLayout(editing ? room?.id : undefined);

  // 여기서 다른 방으로 옮기고 돌아오면 그 방으로 넘어가요. 새 핀을 꽂고 카드를 여는 건 방 그림이 해요
  // (옮기기는 보기 중 카드에서만 시작해서 수정 상태는 따로 풀 게 없어요)
  const moved = useJustMoved();
  const focused = useIsFocused();
  const { getSpot } = usePlaces();
  const movedRoomId = focused && moved ? getSpot(records.find((r) => r.id === moved.recordId)?.spotId)?.roomId : undefined;
  useEffect(() => {
    if (!movedRoomId || movedRoomId === roomId) return;
    router.setParams({ roomId: movedRoomId });
  }, [movedRoomId, roomId]);

  const spots = useMemo(() => (room ? spotsIn(room.id) : []), [room, spotsIn]);
  const contents = useMemo(() => {
    const map: Record<string, SpotContents> = {};
    for (const sp of spots) map[sp.id] = spotContents(records, sp.id);
    return map;
  }, [spots, records]);

  if (!ready) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} />;

  if (room && roomMode(room) === 'photo') return <PhotoRoom room={room} contents={contents} />;

  if (!room) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16, backgroundColor: C.bg }}>
        <Text style={{ color: C.text }}>방을 찾을 수 없어요.</Text>
        <Button label="닫기" onPress={goBack} />
      </SafeAreaView>
    );
  }

  const fitW = Math.min(area.w, (area.h * CANVAS_W) / CANVAS_H);
  const fillW = (area.h * CANVAS_W) / CANVAS_H;
  // 화면이 이미 넉넉하면 크게 볼 게 없어요
  const canZoom = fillW > area.w + 8;
  const canvasW = big && canZoom ? fillW : fitW;
  const selected = spots.find((sp) => sp.id === selectedId);
  const editRoom = (spotId?: string) =>
    router.push({ pathname: '/places/[roomId]', params: spotId ? { roomId: room.id, spotId } : { roomId: room.id } });

  function onPressSpot(spot: Spot) {
    if (editing) {
      setAdding(false);
      setSelectedId(spot.id);
    }
    else openSpot(spot);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* 수정 중엔 왼쪽 끝에서 끌어도 뒤로 가지 않게 해요 (수납장·핀을 끌다가 화면이 닫히지 않게) */}
      <Stack.Screen options={{ gestureEnabled: !editing }} />
      <View style={s.header}>
        <PressScale accessibilityRole="button" accessibilityLabel="뒤로" onPress={goBack} scaleTo={0.92} style={s.iconBtn}>
          <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
        </PressScale>
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>
            {room.name}
          </Text>
          <Text style={s.subtitle} numberOfLines={2}>
            {adding ? '새 수납장 모양을 골라요' : editing ? '끌어서 옮기고, 모서리 ⤡ 를 끌면 크기가 바뀌어요' : VIEW_HINT}
          </Text>
        </View>
        <PressScale
          accessibilityRole="button"
          onPress={() => {
            setEditing(!editing);
            setSelectedId(null);
            setAdding(false);
          }}
          style={[s.modeBtn, editing && { backgroundColor: C.accent }]}>
          <Text style={[s.modeText, editing && { color: C.onAccent }]}>{editing ? '완료' : '✎ 수정'}</Text>
        </PressScale>
      </View>

      <View style={{ flex: 1, paddingVertical: 4 }} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width - 24, h: e.nativeEvent.layout.height - 8 })}>
        {area.w > 0 ? (
          <ScrollView
            horizontal
            scrollEnabled={scrollOn && canvasW > area.w}
            contentContainerStyle={{ minWidth: area.w + 24, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' }}
            showsHorizontalScrollIndicator>
            <View style={{ width: canvasW }}>
              <RoomLayoutView
                spots={spots}
                editable={editing}
                selectedId={editing ? selectedId : null}
                onPressSpot={onPressSpot}
                onMove={(id, x, y) => updateSpot(id, { layoutX: x, layoutY: y })}
                onResize={(id, r) => updateSpot(id, { layoutX: r.x, layoutY: r.y, layoutW: r.w, layoutH: r.h })}
                onDragChange={(dragging) => setScrollOn(!dragging)}
                contentsOf={editing ? undefined : (id) => contents[id]}
                onPressRecord={openRecord}
                onMoveRecord={moveRecord}
              />
            </View>
          </ScrollView>
        ) : null}
      </View>

      {adding ? (
        <AddSpotPanel
          title="새 수납장"
          onCancel={() => setAdding(false)}
          onSubmit={(name, furniture) => {
            // 자리는 비워 두면 빈 곳에 알아서 놓여요. 놓인 뒤 끌어서 옮겨요
            const spot = addSpot(room.id, { name, x: null, y: null, furniture });
            setAdding(false);
            setSelectedId(spot.id);
          }}
        />
      ) : null}

      <View style={[s.footer, adding && { display: 'none' }]}>
        {editing ? (
          selected ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Text style={[s.footerText, { flex: 1 }]} numberOfLines={1}>
                {selected.name}
              </Text>
              <Button label="이름·모양 고치기" variant="soft" onPress={() => editRoom(selected.id)} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Text style={[s.footerText, { flex: 1 }]}>옮길 수납장을 누르거나 끌어 보세요</Text>
              <Button label="+ 수납장 추가" variant="soft" onPress={() => setAdding(true)} />
            </View>
          )
        ) : spots.length === 0 ? (
          <Button label="수납장 놓으러 가기" variant="soft" onPress={() => setEditing(true)} />
        ) : canZoom ? (
          <Button label={big ? '한 화면에 다 보기' : '크게 보기'} variant="soft" onPress={() => setBig(!big)} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/** 보기 화면 안내. 그림 방·사진 방이 같아요 */
const VIEW_HINT = '핀을 누르면 그 자리 물건을 봐요';

/**
 * 사진 방 크게 보기. 방 사진을 화면에 맞춰 크게 보여주고, 그림 방처럼 핀을 누르면 그 자리 물건 카드가 떠요.
 * - 수정: 그 자리에서 핀을 끌어서 옮겨요. 핀을 고른 뒤 사진을 눌러도 그 자리로 옮겨져요.
 *   사진에 자리가 없는 수납장은 아래에서 골라 사진을 누르면 핀이 꽂혀요.
 *   핀을 안 고르고 빈 곳을 누르면 그 자리에 새 수납장을 바로 추가해요. 이름·모양 바꾸기는 방 화면에서 해요
 * - 사진만 더 키워 보고 싶으면 '사진만 크게 보기'로 봐요
 */
function PhotoRoom({ room, contents }: { room: Room; contents: Record<string, SpotContents> }) {
  const C = useColors();
  const s = useS();
  const { spotsIn, updateSpot, addSpot } = usePlaces();
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [viewing, setViewing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 새 수납장 핀 자리 (그 자리에서 추가). 이름·모양을 고를 동안 사진을 누르면 자리가 옮겨져요
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null);
  const allSpots = useMemo(() => spotsIn(room.id), [room.id, spotsIn]);
  const placed = allSpots.filter((sp) => sp.x !== null && sp.y !== null);
  const unplaced = allSpots.filter((sp) => sp.x === null || sp.y === null);
  const selected = allSpots.find((sp) => sp.id === selectedId);
  const editRoom = (spotId?: string) =>
    router.push({ pathname: '/places/[roomId]', params: spotId ? { roomId: room.id, spotId } : { roomId: room.id } });
  // 사진은 늘 4:3이라 화면 안에 다 들어오는 가장 큰 크기로 보여줘요
  const photoW = Math.min(area.w, (area.h * 4) / 3);
  const canEdit = !!room.photoUri;
  // 세로 화면은 사진 아래가 비어요. 그 자리에 핀 물건을 다 펼쳐서, 사진 안 작은 카드(1~3줄)에 갇히지 않게 해요.
  // 가로 화면처럼 아래 자리가 좁으면 예전처럼 사진 안 카드로 봐요
  const sheetBelow = area.h - (photoW * 3) / 4 >= PIN_SHEET_MIN_H;

  const subtitle = draft
    ? '사진을 누르면 새 핀 자리가 옮겨져요'
    : editing
    ? selected
      ? selected.x === null
        ? '사진에서 이 수납장 자리를 눌러요'
        : '끌거나 사진을 눌러서 옮겨요. 핀을 다시 누르면 풀려요'
      : '핀을 끌어 옮기고, 빈 곳을 눌러 추가해요'
    : room.photoUri && placed.length > 0
      ? VIEW_HINT
      : '수정을 누르고 사진 위에 수납장 핀을 꽂아요';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* 수정 중엔 왼쪽 끝에서 끌어도 뒤로 가지 않게 해요 (수납장·핀을 끌다가 화면이 닫히지 않게) */}
      <Stack.Screen options={{ gestureEnabled: !editing }} />
      <View style={s.header}>
        <PressScale accessibilityRole="button" accessibilityLabel="뒤로" onPress={goBack} scaleTo={0.92} style={s.iconBtn}>
          <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
        </PressScale>
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>
            {room.name}
          </Text>
          <Text style={s.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
        <PressScale
          accessibilityRole="button"
          onPress={() => {
            if (!canEdit) return editRoom();
            setEditing(!editing);
            setSelectedId(null);
            setDraft(null);
          }}
          style={[s.modeBtn, editing && { backgroundColor: C.accent }]}>
          <Text style={[s.modeText, editing && { color: C.onAccent }]}>{editing ? '완료' : '✎ 수정'}</Text>
        </PressScale>
      </View>

      <View
        // 아래에 펼칠 자리가 있으면 사진을 위에 붙여요. 수정할 때도 같은 자리라 오갈 때 사진이 안 튀어요
        style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center', justifyContent: sheetBelow ? 'flex-start' : 'center' }}
        onLayout={(e) => setArea({ w: e.nativeEvent.layout.width - 24, h: e.nativeEvent.layout.height - 8 })}>
        {room.photoUri && photoW > 0 ? (
          <View style={[{ width: photoW }, sheetBelow && { flex: 1 }]}>
            {editing ? (
              <RoomPinView
                room={room}
                spots={allSpots}
                selectedId={selectedId}
                draft={draft}
                onPressSpot={(sp) => {
                  // 고른 핀을 다시 누르면 풀려요. 풀어야 빈 곳을 눌러 새 수납장을 또 추가할 수 있어요
                  setDraft(null);
                  setSelectedId((cur) => (cur === sp.id ? null : sp.id));
                }}
                onMovePin={(id, x, y) => {
                  // 옮긴 핀은 골라 둬서 이어서 이름을 고치거나 한 번 더 옮길 수 있게 해요
                  updateSpot(id, { x, y });
                  setDraft(null);
                  setSelectedId(id);
                }}
                onPressPhoto={(x, y) => {
                  // 고른 핀이 있으면 옮기고, 없으면 그 자리에 새 수납장
                  if (selected) updateSpot(selected.id, { x, y });
                  else setDraft({ x, y });
                }}
                photoActionLabel={selected ? `${selected.name} 핀을 이 자리로 옮기기` : '이 자리에 새 수납장 추가'}
              />
            ) : (
              <RoomPinView
                room={room}
                spots={placed}
                onPressSpot={openSpot}
                contentsOf={(id) => contents[id]}
                onPressRecord={openRecord}
                onMoveRecord={moveRecord}
                sheetBelow={sheetBelow}
              />
            )}
          </View>
        ) : null}
      </View>

      {draft ? (
        <AddSpotPanel
          title="이 자리에 있는 수납장"
          onCancel={() => setDraft(null)}
          onSubmit={(name, furniture) => {
            const spot = addSpot(room.id, { name, x: draft.x, y: draft.y, furniture });
            setDraft(null);
            setSelectedId(spot.id);
          }}
        />
      ) : null}

      <View style={[s.footer, !!draft && { display: 'none' }]}>
        {!room.photoUri ? (
          <Button label="방 사진 찍으러 가기" variant="soft" onPress={() => editRoom()} />
        ) : editing ? (
          <View style={{ gap: 8 }}>
            {unplaced.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={[s.footerText, { color: C.warnText }]}>사진에 자리 없는 수납장 · 골라서 사진을 눌러요</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, ...chipRowInset }}>
                  {unplaced.map((sp) => (
                    <Chip key={sp.id} label={sp.name} selected={sp.id === selectedId} onPress={() => setSelectedId((cur) => (cur === sp.id ? null : sp.id))} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {selected ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={[s.footerText, { flex: 1 }]} numberOfLines={1}>
                  {selected.name}
                </Text>
                <Button label="이름·모양 고치기" variant="soft" onPress={() => editRoom(selected.id)} />
                {/* 고른 채로 두면 빈 곳을 눌러도 새 수납장 대신 이 핀이 옮겨져요. 바로 풀 수 있게 해요 */}
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel={`${selected.name} 고르기 취소`}
                  onPress={() => setSelectedId(null)}
                  scaleTo={0.92}
                  style={[s.iconBtn, { backgroundColor: C.sunk }]}>
                  <Text style={{ fontSize: 18, color: C.text }}>✕</Text>
                </PressScale>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={[s.footerText, { flex: 1 }]}>빈 곳을 누르면 새 수납장 핀이 생겨요</Text>
                <Button label="+ 수납장 추가" variant="soft" onPress={() => setDraft({ x: 0.5, y: 0.5 })} />
              </View>
            )}
          </View>
        ) : placed.length === 0 ? (
          <Button label="수납장 핀 꽂기" variant="soft" onPress={() => setEditing(true)} />
        ) : (
          <Button label="사진만 크게 보기" variant="soft" onPress={() => setViewing(true)} />
        )}
      </View>

      <PhotoViewer uri={viewing ? room.photoUri : null} title={room.name} onClose={() => setViewing(false)} />
    </SafeAreaView>
  );
}

/**
 * 크게 보기 화면 아래에 펼치는 새 수납장 고르기. 방 그림·사진은 위에 그대로 보여서, 어디에 놓는지 보면서 골라요.
 * 방 화면의 수납장 추가와 같은 SpotNamer를 써요
 */
function AddSpotPanel({ title, onSubmit, onCancel }: { title: string; onSubmit: (name: string, furniture: string | null) => void; onCancel: () => void }) {
  return (
    <View style={{ flex: 1.3 }}>
      <KeyboardScrollView contentContainerStyle={{ padding: 12, paddingTop: 4 }}>
        <SpotNamer title={title} submitLabel="추가" onCancel={onCancel} onSubmit={onSubmit} />
      </KeyboardScrollView>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 6 },
    iconBtn: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 20, fontWeight: '700', color: C.text },
    subtitle: { fontSize: 13, color: C.muted, lineHeight: 18 },
    modeBtn: {
      minHeight: hit.min,
      paddingHorizontal: 16,
      borderRadius: hit.min / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
    },
    modeText: { fontSize: 15, fontWeight: '700', color: C.text },
    footer: { padding: 16, paddingBottom: 8, minHeight: hit.min + 24, justifyContent: 'center' },
    footerText: { fontSize: 14, color: C.textSub },
  }),
);
