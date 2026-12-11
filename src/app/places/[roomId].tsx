import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FurnitureView } from '@/components/furniture-view';
import { RoomPinView } from '@/components/room-pin-view';
import { ScreenHeader } from '@/components/screen-header';
import { SpotCard } from '@/components/spot-card';
import { SpotNamer } from '@/components/spot-namer';
import { Button, SectionTitle, useStyles } from '@/components/ui';
import { confirmDelete as confirm } from '@/lib/confirm';
import { placeLabel } from '@/lib/furniture';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { pickRoomPhoto } from '@/lib/room-photo';
import type { Spot } from '@/lib/types';
import { useColors } from '@/theme/theme';

/** 방 하나: 수납장(핀) 추가, 이름·그림 바꾸기, 삭제 */
export default function RoomDetail() {
  const C = useColors();
  const styles = useStyles();
  // spotId: 위치 고르기 화면에서 수납장 모양을 바꾸러 왔을 때 그 수납장을 바로 열어요
  const { roomId, spotId } = useLocalSearchParams<{ roomId: string; spotId?: string }>();
  const { rooms, spotsIn, addSpot, updateSpot, deleteSpot, updateRoom, deleteRoom } = usePlaces();
  const { records, relabelSpot } = useRecords();
  const room = rooms.find((r) => r.id === roomId);
  // 새 수납장 자리. 그림 방이면 x, y가 null이에요
  const [draft, setDraft] = useState<{ x: number | null; y: number | null } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(spotId ?? null);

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
    ? '집에 있는 수납장과 비슷한 그림을 골라 두세요'
    : !room.photoUri
      ? '먼저 방 사진을 찍어 주세요'
      : unplaced > 0
        ? `사진에 자리가 없는 수납장 ${unplaced}개 · 아래 목록에서 골라 자리를 눌러 주세요`
        : '사진에서 수납장 자리를 누르면 핀이 생겨요';

  function switchMode() {
    setDraft(null);
    setEditingId(null);
    // 핀 위치와 방 사진은 지우지 않아서, 다시 바꾸면 그대로 돌아와요
    updateRoom(room!.id, { mode: isDrawing ? 'photo' : 'drawing' });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={room.name} subtitle={subtitle} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }} keyboardShouldPersistTaps="handled">
        {isDrawing ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {spots.map((sp) => (
              <SpotCard
                key={sp.id}
                spot={sp}
                caption={`기록 ${usedCount(sp.id)}건`}
                selected={sp.id === editingId}
                onPress={() => startEdit(sp)}
              />
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setEditingId(null);
                setDraft({ x: null, y: null });
              }}
              style={[styles.card, s.addCard]}>
              <Text style={{ fontSize: 28, color: C.accent }}>+</Text>
              <Text style={{ fontSize: 13, fontWeight: '600', color: C.accent }}>수납장 추가</Text>
            </Pressable>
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
            placeholder="예: 안방 붙박이장"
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
            submitLabel="저장"
            onCancel={() => setEditingId(null)}
            onSubmit={(name, furniture) => {
              updateSpot(editing.id, { name, furniture });
              relabelSpot(editing.id, placeLabel(room.name, name), furniture);
              setEditingId(null);
            }}
            onDelete={() =>
              confirm(`'${editing.name}'을(를) 삭제할까요? 여기를 쓰던 기록은 위치 이름만 남아요.`, () => {
                relabelSpot(editing.id, null);
                deleteSpot(editing.id);
                setEditingId(null);
              })
            }
          />
          </>
        ) : null}

        {!isDrawing && spots.length > 0 && !draft && !editing ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>핀 {spots.length}개</SectionTitle>
            {spots.map((sp, i) => (
              <Pressable
                key={sp.id}
                accessibilityRole="button"
                onPress={() => startEdit(sp)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
                {sp.furniture ? <FurnitureView furnitureId={sp.furniture} size={36} compact /> : null}
                <Text style={{ fontSize: 15, color: C.text, flex: 1 }}>
                  {sp.x === null ? '·' : `${i + 1}.`} {sp.name}{' '}
                  <Text style={{ color: sp.x === null ? C.warnText : C.muted, fontSize: 13 }}>
                    {sp.x === null ? '· 사진에 자리 없음' : `· 기록 ${usedCount(sp.id)}건`}
                  </Text>
                </Text>
              </Pressable>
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
          <Button
            label={isDrawing ? '방 사진 + 핀으로 바꾸기' : '그림으로만 쓰기로 바꾸기'}
            variant="soft"
            onPress={switchMode}
          />
          <Button
            label="방 삭제"
            variant="danger"
            onPress={() =>
              confirm(`'${room.name}'과 수납장 ${spots.length}개를 삭제할까요? 기록은 위치 이름만 남아요.`, () => {
                spots.forEach((sp) => relabelSpot(sp.id, null));
                deleteRoom(room.id);
                router.back();
              })
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = {
  addCard: { width: '47%' as const, minHeight: 150, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 4 },
};
