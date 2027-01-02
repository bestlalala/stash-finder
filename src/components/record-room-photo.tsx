import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import type { Moved } from '@/lib/moved';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { spotContents, type SpotContents } from '@/lib/stash-map';
import type { Room, Spot, StashRecord } from '@/lib/types';

import { BigBadge } from './room-overview';
import { RoomPinView } from './room-pin-view';

/**
 * 기록 하나가 어디 있는지 방 사진에서 보여줘요 (검색 결과·기록 보기).
 * 이 기록의 핀을 크게 표시하고, 누를 때 반응은 홈 "우리집 한눈에"와 같아요:
 * 핀을 누르면 그 자리 물건 카드, 빈 곳을 누르면 방 크게 보기.
 */
export function RecordRoomPhoto({
  room,
  spot,
  recordId,
  viewingRecord,
}: {
  room: Room;
  spot: Spot;
  recordId: string;
  /** 이 기록 화면 안에서 쓸 때. 카드에서 같은 기록을 또 열지 않게 '지금 보는 물건'으로 표시해요 */
  viewingRecord?: boolean;
}) {
  const { spotsIn } = usePlaces();
  const { records } = useRecords();
  // 핀 번호가 홈과 같게, 사진에 자리가 있는 수납장만 세요
  const placed = spotsIn(room.id).filter((sp) => sp.x !== null && sp.y !== null);
  const contents = useMemo(() => {
    const map: Record<string, SpotContents> = {};
    for (const r of records) if (r.spotId && !map[r.spotId]) map[r.spotId] = spotContents(records, r.spotId);
    return map;
  }, [records]);

  // 카드에서 다른 물건을 옮기고 돌아왔을 때만 새 자리 카드를 열어요. 이 기록을 옮긴 거면 표시한 핀이 이미
  // 새 자리를 알려 주고, 이 화면을 열기 전에 옮긴 건 여기서 찾는 것과 상관없어요
  const [openedAt] = useState(() => Date.now());
  const followMove = (m: Moved) => m.recordId !== recordId && m.at > openedAt;

  const openSpot = (sp: Spot) => router.push({ pathname: '/spot/[spotId]', params: { spotId: sp.id } });
  const openRoom = () => router.push({ pathname: '/room/[roomId]', params: { roomId: room.id } });
  const openRecord = (r: StashRecord) => router.push({ pathname: '/record/saved', params: { id: r.id } });
  const moveRecord = (r: StashRecord) => router.push({ pathname: '/places/pick', params: { recordId: r.id } });

  return (
    <RoomPinView
      room={room}
      spots={placed}
      highlightId={spot.id}
      showLabels={false}
      onPressSpot={openSpot}
      onPressPhoto={openRoom}
      photoActionLabel={`${room.name} 크게 보기`}
      corner={<BigBadge />}
      contentsOf={(id) => contents[id]}
      onPressRecord={openRecord}
      onMoveRecord={moveRecord}
      currentRecordId={viewingRecord ? recordId : null}
      followMove={followMove}
    />
  );
}
