import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/text';

import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { spotContents, type SpotContents } from '@/lib/stash-map';
import type { Spot } from '@/lib/types';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

import { PhotoViewer } from './photo-viewer';
import { RoomLayoutView } from './room-layout-view';
import { RoomPinView } from './room-pin-view';
import { Button, Chip, SectionTitle, useStyles } from './ui';

/** 홈의 "우리집 한눈에": 방을 골라 수납장 전체를 보고, 수납장을 누르면 안에 뭐가 있는지 봐요 */
export function RoomOverview() {
  const C = useColors();
  const styles = useStyles();
  const { rooms, spots } = usePlaces();
  const { records } = useRecords();
  const [roomId, setRoomId] = useState<string | null>(null);
  // 방 사진 크게 보기
  const [viewing, setViewing] = useState(false);
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0];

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

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SectionTitle>우리집 한눈에</SectionTitle>
        <Pressable accessibilityRole="button" onPress={edit} style={{ minHeight: hit.min, justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: C.textSub }}>{room.name} 고치기 ›</Text>
        </Pressable>
      </View>

      {rooms.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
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
            onPressCanvas={() => router.push({ pathname: '/room/[roomId]', params: { roomId: room.id } })}
            canvasActionLabel={`${room.name} 크게 보기`}
            corner={<BigBadge />}
            onPressRecord={(r) => router.push({ pathname: '/record/saved', params: { id: r.id } })}
            onMoveRecord={(r) => router.push({ pathname: '/places/pick', params: { recordId: r.id } })}
          />
        ) : (
          <EmptyRoom text="수납장 그림을 골라 방을 꾸며 보세요." action="수납장 놓으러 가기" onPress={edit} />
        )
      ) : room.photoUri ? (
        <RoomPinView
          room={room}
          spots={placedSpots}
          onPressSpot={open}
          onPressPhoto={() => setViewing(true)}
          photoActionLabel={`${room.name} 사진 크게 보기`}
          corner={<BigBadge />}
        />
      ) : (
        <EmptyRoom text="방 사진을 찍으면 그 위에 수납장 핀을 꽂을 수 있어요." action="방 사진 찍으러 가기" onPress={edit} />
      )}

      {roomSpots.length > 0 ? (
        <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 19 }}>
          {drawing
            ? '핀을 누르면 물건을, 수납장을 누르면 안을 봐요. 빈 곳을 누르면 크게 봐요.'
            : '수납장을 누르면 칸마다 뭐가 있는지 보고, 바로 넣을 수 있어요.'}
        </Text>
      ) : null}

      <PhotoViewer uri={viewing && !drawing ? room.photoUri : null} title={room.name} onClose={() => setViewing(false)} />
    </View>
  );
}

/** 캔버스·사진 위 '크게 보기' 표시. 눌리는 건 그 아래 캔버스예요 */
function BigBadge() {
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
