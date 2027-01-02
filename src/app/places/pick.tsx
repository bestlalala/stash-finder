import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { KeyboardScrollView } from '@/components/keyboard-scroll';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FurnitureView } from '@/components/furniture-view';
import { RoomLayoutView } from '@/components/room-layout-view';
import { RoomPinView } from '@/components/room-pin-view';
import { HelpButton, ScreenHeader } from '@/components/screen-header';
import { SpotNamer } from '@/components/spot-namer';
import { StepBar } from '@/components/step-bar';
import { Button, Chip, useStyles } from '@/components/ui';
import { UpsellNotice } from '@/components/upsell';
import { findCell, placeLabel } from '@/lib/furniture';
import { useEntitlements } from '@/lib/entitlements-context';
import { tapSuccess } from '@/lib/haptics';
import { markMoved } from '@/lib/moved';
import { goBack } from '@/lib/nav';
import { FREE_LIMITS } from '@/lib/plan';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { pickRoomPhoto } from '@/lib/room-photo';
import type { Spot } from '@/lib/types';
import { useColors } from '@/theme/theme';

/**
 * 기록의 위치 고르기: 방 → 수납장(핀이나 그림) → 그림이 있으면 칸.
 * notThere: '다른 곳에 있었어요'로 왔을 때. 적힌 위치가 틀린 거라 '그대로 두기' 대신 '위치 미정으로 두기'를 보여요
 */
export default function PickSpot() {
  const C = useColors();
  const styles = useStyles();
  const params = useLocalSearchParams<{ recordId: string; roomId?: string; afterShot?: string; notThere?: string }>();
  const { rooms, spotsIn, getSpot, addSpot, updateRoom } = usePlaces();
  const { records, updateRecord } = useRecords();
  const { roomLimit } = useEntitlements();
  // 무료 방 한도에서 '+ 방 추가'를 누르면 방 추가 화면으로 넘기지 않고 여기서 알려요 (기록 흐름이 끊기지 않게)
  const [limitNotice, setLimitNotice] = useState(false);
  const record = records.find((r) => r.id === params.recordId);
  const current = getSpot(record?.spotId);
  const [roomId, setRoomId] = useState(params.roomId ?? current?.roomId ?? rooms[0]?.id);
  const [draft, setDraft] = useState<{ x: number | null; y: number | null } | null>(null);
  // 칸 고르는 중인 수납장. 방 수정에서 모양을 바꾸고 돌아와도 최신 값을 보도록 id로 들고 있어요
  const [cellForId, setCellForId] = useState<string | null>(null);
  const cellFor = cellForId ? getSpot(cellForId) : undefined;
  // 방 수정에서 방을 지우고 돌아오면 남은 첫 방을 보여 줘요
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];
  const pickingCell = !!cellFor?.furniture;

  // 칸 고르는 중엔 뒤로(‹, 안드로이드 뒤로 버튼)가 위치 고르기를 빠져나가지 않고 수납장 목록으로 돌아가요
  useEffect(() => {
    if (!pickingCell) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setCellForId(null);
      return true;
    });
    return () => sub.remove();
  }, [pickingCell]);

  if (!record) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>기록을 찾을 수 없어요.</Text>
        <Button label="뒤로" onPress={goBack} />
      </SafeAreaView>
    );
  }

  function choose(spot: Spot, cellId: string | null) {
    const cell = findCell(spot.furniture, cellId);
    const nextCellId = cell ? cell.id : null;
    updateRecord(record!.id, {
      spotId: spot.id,
      cellId: nextCellId,
      location: placeLabel(room?.name, spot.name, cell?.label),
    });
    // 저장된 기록을 다른 자리로 옮겼으면, 돌아간 화면이 새 핀을 꽂고 카드를 열어 옮겨진 걸 보여줘요
    if (record!.status === 'complete' && (record!.spotId !== spot.id || record!.cellId !== nextCellId)) {
      markMoved(record!.id);
      tapSuccess();
    }
    goBack();
  }

  // 그림이 있는 수납장이면 칸을 한 번 더 물어봐요
  function pickSpot(spot: Spot) {
    setDraft(null);
    if (spot.furniture) setCellForId(spot.id);
    else choose(spot, null);
  }

  const isDrawing = room ? roomMode(room) === 'drawing' : false;
  const spots = room ? spotsIn(room.id) : [];
  // 그림 방에서 사진 방으로 바꾼 직후처럼, 사진 위 자리가 아직 없는 수납장
  const unplaced = !isDrawing ? spots.filter((sp) => sp.x === null || sp.y === null) : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title={cellFor?.furniture ? '어느 칸인가요?' : '어디에 넣었나요?'}
        subtitle={
          cellFor?.furniture
            ? `${room?.name ?? ''} › ${cellFor.name}`
            : params.afterShot
              ? '사진은 저장했어요. 수납장을 누르면 위치가 정해져요'
              : '수납장을 누르면 위치가 정해져요'
        }
        right={<HelpButton topic="location" />}
        onBack={pickingCell ? () => setCellForId(null) : undefined}
      />
      {/* 기록 중에 들어왔으면 위치 찍기(3단계)의 일부라는 걸 보여 줘요. 저장된 기록의 위치만 고칠 땐 숨겨요 */}
      {record.status !== 'complete' ? (
        <View style={{ alignItems: 'center', paddingBottom: 4 }}>
          <StepBar step={3} tone="paper" />
        </View>
      ) : null}
      <KeyboardScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }} keyboardShouldPersistTaps="handled">
        {cellFor?.furniture ? (
          <>
            <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
              <FurnitureView
                furnitureId={cellFor.furniture}
                size={260}
                // 고르는 화면이라 몇 번째 칸인지 세지 않게 칸 이름을 모두 써요. 물건 사진이 없어서 가릴 것도 없어요
                labels="all"
                selectedCellId={record.spotId === cellFor.id ? record.cellId : null}
                onPressCell={(cell) => choose(cellFor, cell.id)}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="‹ 다른 수납장" variant="soft" style={{ flex: 1 }} onPress={() => setCellForId(null)} />
              <Button label="칸은 안 정할게요" variant="soft" style={{ flex: 1 }} onPress={() => choose(cellFor, null)} />
            </View>
            <Button
              label="수납장 모양 바꾸기"
              variant="ghost"
              onPress={() =>
                router.push({ pathname: '/places/[roomId]', params: { roomId: cellFor.roomId, spotId: cellFor.id } })
              }
            />
          </>
        ) : (
          <>
            <View style={styles.wrap}>
              {rooms.map((r) => (
                <Chip
                  key={r.id}
                  label={r.name}
                  selected={r.id === room?.id}
                  onPress={() => {
                    setRoomId(r.id);
                    setDraft(null);
                  }}
                />
              ))}
              <Chip
                label="+ 방 추가"
                selected={limitNotice}
                onPress={() =>
                  rooms.length >= roomLimit
                    ? setLimitNotice((v) => !v)
                    : router.replace({ pathname: '/places/new', params: { recordId: record.id } })
                }
              />
              {room ? (
                <Chip
                  label={`${room.name} 수정 ›`}
                  onPress={() => router.push({ pathname: '/places/[roomId]', params: { roomId: room.id } })}
                />
              ) : null}
            </View>

            {limitNotice && rooms.length >= roomLimit ? (
              <View style={{ gap: 8 }}>
                <UpsellNotice
                  reason="rooms"
                  title={`방은 ${FREE_LIMITS.rooms}개까지 무료예요`}
                  body="지금 있는 방에 수납장을 더해서 넣을 수 있어요. 수납장 추가는 무료예요. 기록은 그대로 이어서 하면 돼요."
                />
                <Button label="있는 방에서 고를게요" variant="ghost" onPress={() => setLimitNotice(false)} />
              </View>
            ) : null}

            {!room ? (
              <View style={styles.card}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>먼저 방을 등록해 주세요</Text>
                <Text style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>
                  방 사진에 핀을 꽂거나, 사진 없이 수납장 그림만 골라 둘 수 있어요. 다음부터는 누르기만 하면 돼요.
                </Text>
                <Button
                  label="방 추가하기"
                  variant="primary"
                  onPress={() => router.replace({ pathname: '/places/new', params: { recordId: record.id } })}
                />
              </View>
            ) : isDrawing ? (
              <View style={{ gap: 10 }}>
                {spots.length > 0 ? (
                  <RoomLayoutView spots={spots} selectedId={record.spotId} onPressSpot={pickSpot} />
                ) : null}
                <Button label="+ 수납장 추가" variant="soft" onPress={() => setDraft({ x: null, y: null })} />
              </View>
            ) : !room.photoUri ? (
              <View style={styles.card}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>{room.name} 사진이 없어요</Text>
                <Text style={{ fontSize: 13, color: C.muted }}>방 전체를 한 장 찍으면 그 위에 핀을 꽂을 수 있어요.</Text>
                <Button
                  label="방 사진 찍기"
                  onPress={async () => {
                    const uri = await pickRoomPhoto('camera');
                    if (uri) updateRoom(room.id, { photoUri: uri });
                  }}
                />
              </View>
            ) : (
              <RoomPinView
                room={room}
                spots={spots}
                highlightId={record.spotId}
                draft={draft?.x != null && draft.y != null ? { x: draft.x, y: draft.y } : null}
                onPressSpot={pickSpot}
                onPressPhoto={(x, y) => setDraft({ x, y })}
              />
            )}

            {room && unplaced.length > 0 && !draft ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 13, color: C.muted }}>사진에 자리가 없는 수납장</Text>
                <View style={styles.wrap}>
                  {unplaced.map((sp) => (
                    <Chip key={sp.id} label={sp.name} selected={sp.id === record.spotId} onPress={() => pickSpot(sp)} />
                  ))}
                </View>
              </View>
            ) : null}

            {room && draft ? (
              <SpotNamer
                key={`${draft.x}-${draft.y}`}
                title={isDrawing ? '새 수납장' : '이 자리에 있는 수납장'}
                submitLabel={'여기에 넣었어요'}
                onCancel={() => setDraft(null)}
                onSubmit={(name, furniture) => pickSpot(addSpot(room.id, { name, x: draft.x, y: draft.y, furniture }))}
              />
            ) : room && (room.photoUri || isDrawing) ? (
              <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>
                {isDrawing
                  ? spots.length > 0
                    ? '맞는 수납장이 없으면 + 를 눌러 추가해요.'
                    : '+ 를 눌러 첫 수납장을 골라 주세요.'
                  : spots.length > 0
                    ? '맞는 핀이 없으면 사진의 그 자리를 눌러 새 핀을 만들어요.'
                    : '사진에서 수납장 자리를 눌러 첫 핀을 만들어 주세요.'}
              </Text>
            ) : null}

            {record.location && !params.notThere ? (
              // 이미 정한 위치를 한 번에 지우지 않아요. 비우기는 기록 보기의 ⋯ 메뉴에 있어요
              <Button label="그대로 두기" variant="ghost" onPress={goBack} />
            ) : (
              <Button
                label="위치 미정으로 두기"
                variant="ghost"
                onPress={() => {
                  updateRecord(record.id, { spotId: null, cellId: null, location: '' });
                  goBack();
                }}
              />
            )}
          </>
        )}
      </KeyboardScrollView>
    </SafeAreaView>
  );
}
