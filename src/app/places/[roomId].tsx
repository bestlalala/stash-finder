import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardScrollView } from '@/components/keyboard-scroll';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FurnitureView } from '@/components/furniture-view';
import { MoreMenu } from '@/components/more-menu';
import { layoutBoxes, RoomLayoutView, useFixAutoLayout } from '@/components/room-layout-view';
import { RoomPinView } from '@/components/room-pin-view';
import { ScreenHeader } from '@/components/screen-header';
import { SpotNamer } from '@/components/spot-namer';
import { Button, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { askDeleteRoom, confirmDelete as confirm } from '@/lib/confirm';
import { findCell, placeLabel } from '@/lib/furniture';
import { goBack } from '@/lib/nav';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { centerOf, clampBox, CANVAS_H, CANVAS_W, scaleBox } from '@/lib/room-layout';
import { pickRoomPhoto } from '@/lib/room-photo';
import type { Spot } from '@/lib/types';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/** 방 하나: 수납장(핀) 추가, 이름·그림 바꾸기, 삭제 */
export default function RoomDetail() {
  const C = useColors();
  // spotId: 위치 고르기 화면에서 수납장 모양을 바꾸러 왔을 때 그 수납장을 바로 열어요
  const { roomId, spotId } = useLocalSearchParams<{ roomId: string; spotId?: string }>();
  const { rooms, spotsIn, addSpot, updateSpot, deleteSpot, updateRoom, deleteRoom } = usePlaces();
  const { records, relabelSpot, deleteRecord } = useRecords();
  const room = rooms.find((r) => r.id === roomId);
  // 새 수납장 자리. 그림 방이면 x, y가 null이에요
  const [draft, setDraft] = useState<{ x: number | null; y: number | null } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(spotId ?? null);
  // 수납장을 끄는 동안엔 바깥 스크롤을 잠가요
  const [scrollOn, setScrollOn] = useState(true);
  // 위치·크기 버튼은 끌기가 어려운 사람만 쓰니까 평소엔 접어 둬요
  const [nudgeOpen, setNudgeOpen] = useState(false);

  // 그림 방: 자리가 없는 수납장은 지금 보이는 자리를 저장해 둬요
  useFixAutoLayout(room?.id);

  if (!room) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>방을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    );
  }

  const isDrawing = roomMode(room) === 'drawing';
  const spots = spotsIn(room.id);
  const editing = spots.find((sp) => sp.id === editingId);
  const usedCount = (spotId: string) => records.filter((r) => r.spotId === spotId).length;
  const startEdit = (spot: Spot) => {
    setDraft(null);
    setEditingId(spot.id);
  };

  const unplaced = spots.filter((sp) => sp.x === null || sp.y === null).length;
  const subtitle = isDrawing
    ? '수납장을 끌어서 방처럼 배치해 보세요'
    : !room.photoUri
      ? '먼저 방 사진을 찍어 주세요'
      : unplaced > 0
        ? `사진에 자리가 없는 수납장 ${unplaced}개 · 아래 목록에서 골라 자리를 눌러 주세요`
        : '사진에서 수납장 자리를 누르면 핀이 생겨요';

  function setMode(mode: 'drawing' | 'photo') {
    if ((mode === 'drawing') === isDrawing) return;
    setDraft(null);
    setEditingId(null);
    // 핀 위치와 방 사진은 지우지 않아서, 다시 바꾸면 그대로 돌아와요
    updateRoom(room!.id, { mode });
  }

  async function askDelete() {
    // 이 방 수납장에 넣어 둔 물건 기록
    const spotIds = new Set(spots.map((sp) => sp.id));
    const inRoom = records.filter((r) => r.spotId && spotIds.has(r.spotId));
    const choice = await askDeleteRoom(room!.name, spots.length, inRoom.length);
    if (choice === 'cancel') return;
    if (choice === 'all') inRoom.forEach((r) => deleteRecord(r.id));
    // 기록을 남기면 지워질 수납장과의 연결만 끊어요. 위치 이름 글자는 그대로라 검색돼요
    else spots.forEach((sp) => relabelSpot(sp.id, null));
    deleteRoom(room!.id);
    if (router.canGoBack()) router.back();
    else router.replace('/places');
  }

  function askDeleteSpot(spot: Spot) {
    confirm(`'${spot.name}'을(를) 삭제할까요? 여기를 쓰던 기록은 위치 이름만 남아요.`, () => {
      relabelSpot(spot.id, null);
      deleteSpot(spot.id);
      setEditingId(null);
    });
  }

  const addSpotDraft = () => {
    setEditingId(null);
    setDraft({ x: null, y: null });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title={room.name}
        subtitle={subtitle}
        right={<MoreMenu label="방 메뉴" items={[{ label: '방 삭제', destructive: true, onPress: askDelete }]} />}
      />
      <KeyboardScrollView scrollEnabled={scrollOn} contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }} keyboardShouldPersistTaps="handled">
        <ModeSwitch drawing={isDrawing} onChange={setMode} />
        {isDrawing ? (
          <View style={{ gap: 10 }}>
            {/* 설명과 추가 버튼은 캔버스 위에 둬요. 캔버스에 걸치면 구석의 수납장을 가려요 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ flex: 1, fontSize: 13, color: C.muted, lineHeight: 19 }}>
                {spots.length > 0
                  ? '끌어서 옮겨요. 다른 수납장이나 벽에 맞으면 선이 나타나고 딱 붙어요.'
                  : '+ 수납장으로 집에 있는 수납장을 놓아 보세요.'}
              </Text>
              <PressScale
                accessibilityRole="button"
                accessibilityLabel="수납장 추가"
                onPress={addSpotDraft}
                style={(pressed) => [
                  {
                    minHeight: hit.min,
                    paddingHorizontal: 16,
                    borderRadius: hit.min / 2,
                    backgroundColor: pressed ? C.accentPressed : C.accent,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: C.onAccent }}>+ 수납장</Text>
              </PressScale>
            </View>
            {editing && !nudgeOpen ? (
              <PressScale
                accessibilityRole="button"
                onPress={() => setNudgeOpen(true)}
                scaleTo={0.95}
                style={{ minHeight: hit.min, alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', gap: 6 }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: C.textSub, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: C.textSub }}>?</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.textSub }}>끌기가 어려우세요? 버튼으로 옮기기</Text>
              </PressScale>
            ) : null}
            {editing && nudgeOpen ? (
              <NudgePad
                onClose={() => setNudgeOpen(false)}
                onNudge={(dx, dy) => {
                  const box = layoutBoxes(spots)[editing.id];
                  if (!box) return;
                  const c = centerOf(clampBox({ ...box, x: box.x + dx, y: box.y + dy }));
                  updateSpot(editing.id, { layoutX: c.x, layoutY: c.y });
                }}
                onScale={(factor) => {
                  const box = layoutBoxes(spots)[editing.id];
                  if (!box) return;
                  const b = scaleBox(box, factor);
                  const c = centerOf(b);
                  updateSpot(editing.id, { layoutX: c.x, layoutY: c.y, layoutW: b.w / CANVAS_W, layoutH: b.h / CANVAS_H });
                }}
                onResetSize={() => updateSpot(editing.id, { layoutW: null, layoutH: null })}
                resized={editing.layoutW != null}
              />
            ) : null}
            <RoomLayoutView
              spots={spots}
              editable
              selectedId={editingId}
              onPressSpot={startEdit}
              onMove={(id, x, y) => updateSpot(id, { layoutX: x, layoutY: y })}
              onResize={(id, r) => updateSpot(id, { layoutX: r.x, layoutY: r.y, layoutW: r.w, layoutH: r.h })}
              onDragChange={(dragging) => setScrollOn(!dragging)}
              onDeleteSpot={askDeleteSpot}
              contentsOf={undefined}
            />
          </View>
        ) : (
          <RoomPinView
            room={room}
            spots={spots}
            highlightId={editingId}
            draft={draft?.x != null && draft.y != null ? { x: draft.x, y: draft.y } : null}
            onPressPhoto={
              room.photoUri
                ? (x, y) => {
                    // 수정 중인 핀이 있으면 그 핀을 옮기고, 아니면 새 핀
                    if (editing) updateSpot(editing.id, { x, y });
                    else setDraft({ x, y });
                  }
                : undefined
            }
            onPressSpot={startEdit}
          />
        )}

        {draft ? (
          <SpotNamer
            key={`${draft.x}-${draft.y}`}
            title={isDrawing ? '새 수납장' : '이 자리에 있는 수납장'}
            submitLabel="추가"
            onCancel={() => setDraft(null)}
            onSubmit={(name, furniture) => {
              addSpot(room.id, { name, x: draft.x, y: draft.y, furniture });
              setDraft(null);
            }}
          />
        ) : editing ? (
          <>
          {!isDrawing && room.photoUri ? (
            <Text style={{ fontSize: 13, color: editing.x === null ? C.warnText : C.muted, textAlign: 'center' }}>
              {editing.x === null ? '사진에서 이 수납장 자리를 눌러 핀을 꽂아 주세요' : '사진을 누르면 핀이 그 자리로 옮겨져요'}
            </Text>
          ) : null}
          <SpotNamer
            key={editing.id}
            title={`수정 · 기록 ${usedCount(editing.id)}건`}
            initial={editing.name}
            initialFurniture={editing.furniture ?? null}
            submitLabel="완료"
            autoSave
            onCancel={() => setEditingId(null)}
            onSubmit={(name, furniture) => {
              updateSpot(editing.id, { name, furniture });
              relabelSpot(editing.id, placeLabel(room.name, name), furniture);
            }}
            warning={(furniture) => {
              // 새 모양에 없는 칸은 기록에서 지워져요. 닫기 전에 알려서 원래 모양으로 되돌릴 수 있게 해요
              const lost = records.filter((r) => r.spotId === editing.id && r.cellId && !findCell(furniture, r.cellId)).length;
              return lost > 0 ? `이 모양에는 없는 칸이 있어서, 물건 ${lost}개는 칸 이름이 지워져요.` : null;
            }}
            onDelete={() => askDeleteSpot(editing)}
          />
          </>
        ) : null}

        {!isDrawing && spots.length > 0 && !draft && !editing ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>핀 {spots.length}개</SectionTitle>
            {spots.map((sp, i) => (
              <PressScale
                key={sp.id}
                accessibilityRole="button"
                onPress={() => startEdit(sp)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: hit.min }}>
                {sp.furniture ? <FurnitureView furnitureId={sp.furniture} size={36} compact /> : null}
                <Text style={{ fontSize: 15, color: C.text, flex: 1 }}>
                  {sp.x === null ? '·' : `${i + 1}.`} {sp.name}{' '}
                  <Text style={{ color: sp.x === null ? C.warnText : C.muted, fontSize: 13 }}>
                    {sp.x === null ? '· 사진에 자리 없음' : `· 기록 ${usedCount(sp.id)}건`}
                  </Text>
                </Text>
              </PressScale>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8, marginTop: 8 }}>
          {!isDrawing ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                label={room.photoUri ? '방 사진 다시 찍기' : '방 사진 찍기'}
                variant="soft"
                style={{ flex: 1 }}
                onPress={async () => {
                  const uri = await pickRoomPhoto('camera');
                  if (uri) updateRoom(room.id, { photoUri: uri });
                }}
              />
              <Button
                label="사진첩에서"
                variant="soft"
                style={{ flex: 1 }}
                onPress={async () => {
                  const uri = await pickRoomPhoto('library');
                  if (uri) updateRoom(room.id, { photoUri: uri });
                }}
              />
            </View>
          ) : null}
        </View>
      </KeyboardScrollView>
      {/* 수납장을 추가·수정하는 중엔 그 카드의 버튼을 쓰니까 숨겨요 */}
      {!draft && !editing ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 }}>
          <Button label="완료" variant="primary" onPress={goBack} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/** 방을 보여주는 방식. 버튼 두 개짜리 고르기로, 지금 방식이 눌려 있어요 */
function ModeSwitch({ drawing, onChange }: { drawing: boolean; onChange: (mode: 'drawing' | 'photo') => void }) {
  const C = useColors();
  const option = (mode: 'drawing' | 'photo', label: string) => {
    const on = (mode === 'drawing') === drawing;
    return (
      <PressScale
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        // 웹은 radio의 선택 상태를 안 읽을 때가 있어서 이름에도 붙여요
        accessibilityLabel={`${label}${on ? ', 선택됨' : ''}`}
        onPress={() => onChange(mode)}
        style={{
          flex: 1,
          minHeight: hit.min,
          borderRadius: hit.min / 2 - 4,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 6,
          backgroundColor: on ? C.surface : 'transparent',
          borderWidth: on ? 1 : 0,
          borderColor: C.line,
        }}>
        {on ? <Text style={{ fontSize: 14, fontWeight: '800', color: C.accent }}>✓</Text> : null}
        <Text style={{ fontSize: 15, fontWeight: on ? '700' : '600', color: on ? C.text : C.textSub }}>{label}</Text>
      </PressScale>
    );
  };
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: C.textSub }}>방 보여주는 방식</Text>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: 4, gap: 4, borderRadius: hit.min / 2, backgroundColor: C.sunk }}>
        {option('drawing', '수납장 그림')}
        {option('photo', '방 사진 + 핀')}
      </View>
    </View>
  );
}

/** 끌기가 어려울 때 쓰는 방향 버튼. 한 번에 조금씩 옮겨요 */
function NudgePad({
  onNudge,
  onScale,
  onResetSize,
  resized,
  onClose,
}: {
  onClose: () => void;
  onNudge: (dx: number, dy: number) => void;
  onScale: (factor: number) => void;
  onResetSize: () => void;
  resized: boolean;
}) {
  const C = useColors();
  const styles = useStyles();
  const STEP = 16;
  const key = (label: string, name: string, dx: number, dy: number) => (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${name}으로 조금 옮기기`}
      onPress={() => onNudge(dx, dy)}
      scaleTo={0.92}
      style={(pressed) => [
        { width: 52, height: 52, borderRadius: 14, backgroundColor: pressed ? C.accentSoft : C.sunk, alignItems: 'center', justifyContent: 'center' },
      ]}>
      <Text style={{ fontSize: 22, color: C.text }}>{label}</Text>
    </PressScale>
  );
  const sizeKey = (label: string, name: string, onPress: () => void) => (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`수납장 ${name}`}
      onPress={onPress}
      scaleTo={0.92}
      style={(pressed) => [
        { width: 52, height: 48, borderRadius: 14, backgroundColor: pressed ? C.accentSoft : C.sunk, alignItems: 'center', justifyContent: 'center' },
      ]}>
      <Text style={{ fontSize: 20, color: C.text }}>{label}</Text>
    </PressScale>
  );
  return (
    <View style={[styles.card, { gap: 4 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }}>위치와 크기</Text>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="위치와 크기 버튼 접기"
          onPress={onClose}
          scaleTo={0.95}
          style={{ minHeight: hit.min, paddingHorizontal: 8, justifyContent: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: C.textSub }}>접기 ▴</Text>
        </PressScale>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>
          모서리의 ⤡ 를 끌어도 크기가 바뀌어요.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {sizeKey('－', '작게', () => onScale(0.9))}
          {sizeKey('＋', '크게', () => onScale(1.1))}
          {resized ? (
            <PressScale accessibilityRole="button" onPress={onResetSize} scaleTo={0.95} style={{ minHeight: hit.min, width: '100%', justifyContent: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: C.textSub }}>원래 크기로 ›</Text>
            </PressScale>
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        {key('▲', '위', 0, -STEP)}
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {key('◀', '왼쪽', -STEP, 0)}
          {key('▼', '아래', 0, STEP)}
          {key('▶', '오른쪽', STEP, 0)}
        </View>
      </View>
      </View>
    </View>
  );
}
