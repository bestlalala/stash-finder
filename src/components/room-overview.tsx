import { router, useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/text';

import { useJustMoved } from '@/lib/moved';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { spotContents, type SpotContents } from '@/lib/stash-map';
import type { Spot, StashRecord } from '@/lib/types';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

import { RoomLayoutView } from './room-layout-view';
import { RoomPinView } from './room-pin-view';
import { Button, Chip, PressScale, SectionTitle, chipRowInset, useStyles } from './ui';

/** 홈의 "우리집 한눈에": 방을 골라 수납장 전체를 보고, 수납장을 누르면 안에 뭐가 있는지 봐요 */
export function RoomOverview() {
  const C = useColors();
  const styles = useStyles();
  const { rooms, spots } = usePlaces();
  const { records } = useRecords();
  const [roomId, setRoomId] = useState<string | null>(null);
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];

  // 다른 방으로 옮기고 돌아오면 그 방을 펼쳐요. 새 핀을 꽂고 카드를 여는 건 방 그림이 해요
  const moved = useJustMoved();
  const focused = useIsFocused();
  const [seenMove, setSeenMove] = useState(0);
  if (focused && moved && moved.at !== seenMove) {
    const spotId = records.find((r) => r.id === moved.recordId)?.spotId;
    const to = spots.find((sp) => sp.id === spotId);
    if (to) {
      setSeenMove(moved.at);
      if (to.roomId !== room?.id) setRoomId(to.roomId);
    }
  }

  const roomSpots = useMemo(() => (room ? spots.filter((sp) => sp.roomId === room.id) : []), [spots, room]);
  const contents = useMemo(() => {
    const map: Record<string, SpotContents> = {};
    for (const sp of roomSpots) map[sp.id] = spotContents(records, sp.id);
    return map;
  }, [roomSpots, records]);

  if (!room) {
    return (
      <View style={styles.card}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>우리집 방을 만들어 두세요</Text>
        <Text style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>
          수납장 그림을 방처럼 늘어놓으면, 어디에 뭐가 있는지 한눈에 보고 수납장을 눌러 바로 기록할 수 있어요.
        </Text>
        <Button label="방 만들기" variant="soft" onPress={() => router.push('/places/new')} />
      </View>
    );
  }

  const drawing = roomMode(room) === 'drawing';
  const open = (spot: Spot) => router.push({ pathname: '/spot/[spotId]', params: { spotId: spot.id } });
  const placedSpots = drawing ? roomSpots : roomSpots.filter((sp) => sp.x !== null && sp.y !== null);
  const edit = () => router.push({ pathname: '/places/[roomId]', params: { roomId: room.id } });
  // 그림 방·사진 방 모두 빈 곳을 누르면 방 크게 보기, 핀을 누르면 그 자리 물건 카드예요
  const openRoom = () => router.push({ pathname: '/room/[roomId]', params: { roomId: room.id } });
  const openRecord = (r: StashRecord) => router.push({ pathname: '/record/saved', params: { id: r.id } });
  const moveRecord = (r: StashRecord) => router.push({ pathname: '/places/pick', params: { recordId: r.id } });
  const bigLabel = `${room.name} 크게 보기`;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SectionTitle>우리집 한눈에</SectionTitle>
        <PressScale accessibilityRole="button" onPress={edit} scaleTo={0.95} style={{ minHeight: hit.min, justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: C.textSub }}>{room.name} 고치기 ›</Text>
        </PressScale>
      </View>

      {rooms.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, ...chipRowInset }}>
          {rooms.map((r) => (
            <Chip key={r.id} label={r.name} selected={r.id === room.id} onPress={() => setRoomId(r.id)} />
          ))}
        </ScrollView>
      ) : null}

      {drawing ? (
        roomSpots.length > 0 ? (
          <RoomLayoutView
            spots={roomSpots}
            onPressSpot={open}
            contentsOf={(id) => contents[id]}
            onPressCanvas={openRoom}
            canvasActionLabel={bigLabel}
            corner={<BigBadge />}
            onPressRecord={openRecord}
            onMoveRecord={moveRecord}
          />
        ) : (
          <EmptyRoom text="수납장 그림을 골라 방을 꾸며 보세요." action="수납장 놓으러 가기" onPress={edit} />
        )
      ) : room.photoUri ? (
        <RoomPinView
          room={room}
          spots={placedSpots}
          onPressSpot={open}
          onPressPhoto={openRoom}
          photoActionLabel={bigLabel}
          corner={<BigBadge />}
          contentsOf={(id) => contents[id]}
          onPressRecord={openRecord}
          onMoveRecord={moveRecord}
        />
      ) : (
        <EmptyRoom text="방 사진을 찍으면 그 위에 수납장 핀을 꽂을 수 있어요." action="방 사진 찍으러 가기" onPress={edit} />
      )}

      {roomSpots.length > 0 ? (
        <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>
          {ROOM_HINT}
        </Text>
      ) : null}
    </View>
  );
}

/** 그림 방·사진 방이 같은 안내 문구를 써요 */
const ROOM_HINT = '핀을 누르면 그 자리 물건을 봐요. 빈 곳을 누르면 방을 크게 봐요.';

/** 캔버스·사진 위 '크게 보기' 표시. 눌리는 건 그 아래 캔버스예요 */
export function BigBadge() {
  const C = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, minHeight: 30, borderRadius: 15, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: C.text }}>⤢ 크게 보기</Text>
    </View>
  );
}

function EmptyRoom({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const C = useColors();
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Text style={{ fontSize: 14, color: C.text, lineHeight: 21 }}>{text}</Text>
      <Button label={action} variant="soft" onPress={onPress} />
    </View>
  );
}
