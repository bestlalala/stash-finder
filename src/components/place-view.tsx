import { View } from 'react-native';

import { Text } from '@/components/text';

import { findCell } from '@/lib/furniture';
import { roomMode, usePlaces } from '@/lib/places-context';

import { FurnitureView } from './furniture-view';
import { RecordRoomPhoto } from './record-room-photo';
import { PressScale } from './ui';
import { useColors } from '@/theme/theme';


/**
 * 기록의 위치를 그림으로: 방 사진 + 핀, 그리고 수납장 그림이 있으면 칸까지 강조.
 * onPress를 주면 수납장 그림을 눌러 위치를 바꾸러 가요.
 */
export function PlaceView({
  recordId,
  spotId,
  cellId,
  onPress,
}: {
  recordId: string;
  spotId: string | null | undefined;
  cellId: string | null | undefined;
  onPress?: () => void;
}) {
  const C = useColors();
  const { getSpot, getRoom } = usePlaces();
  const spot = getSpot(spotId);
  const room = spot ? getRoom(spot.roomId) : undefined;
  if (!spot || !room) return null;

  const showPhoto = roomMode(room) === 'photo' && !!room.photoUri && spot.x !== null;
  const cell = findCell(spot.furniture, cellId);

  return (
    <View style={{ gap: 10 }}>
      {showPhoto ? <RecordRoomPhoto room={room} spot={spot} recordId={recordId} viewingRecord /> : null}
      {spot.furniture ? (
        <PressScale
          disabled={!onPress}
          onPress={onPress}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={onPress ? `${spot.name} ${cell ? cell.label : ''}, 위치 바꾸기` : undefined}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <FurnitureView furnitureId={spot.furniture} size={showPhoto ? 120 : 170} selectedCellId={cellId} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 13, color: C.muted }}>{spot.name}</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: cell ? C.accentPressed : C.muted }}>
              {cell ? cell.label : '칸은 안 정했어요'}
            </Text>
            {onPress ? <Text style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>눌러서 바꾸기 ›</Text> : null}
          </View>
        </PressScale>
      ) : null}
    </View>
  );
}
