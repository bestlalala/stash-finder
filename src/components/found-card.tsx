import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { getFurniture } from '@/lib/furniture';
import { roomMode, usePlaces } from '@/lib/places-context';
import { splitPlace } from '@/lib/place-text';
import { tapPin } from '@/lib/haptics';
import { isStale, lastSeen, timeAgo } from '@/lib/search';
import { takenOutLabel } from '@/lib/take-out';
import type { StashRecord } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, motion, radius, type } from '@/theme/tokens';

import { FurnitureView } from './furniture-view';
import { PhotoViewer } from './photo-viewer';
import { RoomPinView } from './room-pin-view';
import { Photo, PressScale } from './ui';

/** 토마토색 물방울 핀. 앱 아이콘·방 사진 핀과 같은 모양 */
export function PinMark({ size = 18 }: { size?: number }) {
  const C = useColors();
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderBottomRightRadius: 0,
        transform: [{ rotate: '45deg' }],
        backgroundColor: C.pin,
      }}
    />
  );
}

/**
 * 찾은 기록의 위치를 가장 크게 보여줘요 (나의 찾기처럼 "어디"가 먼저).
 * 방 › 수납장은 위에 작게, 칸은 아래에 크게. 그 아래 위치 그림·사진, 물건, 접어 둔 메모·날짜.
 */
export function FoundCard({ record, matchedTags = [] }: { record: StashRecord; matchedTags?: string[] }) {
  const C = useColors();
  const s = useS();
  const { getSpot, getRoom, spotsIn } = usePlaces();
  const [more, setMore] = useState(false);
  const [viewing, setViewing] = useState<{ uri: string; title: string } | null>(null);

  const place = splitPlace(record.location);
  const spot = getSpot(record.spotId);
  const room = spot ? getRoom(spot.roomId) : undefined;
  // 꺼내 쓰는 중이면 위치 대신 그 상태를 보여줘요. 원래 자리 그림은 지금 거기 없으니 빼요
  const takenOut = record.takenOutAt ?? null;
  const pinPhoto = !takenOut && !!room && roomMode(room) === 'photo' && !!room.photoUri && spot?.x != null;
  const drawing = !takenOut && spot?.furniture && getFurniture(spot.furniture) ? spot.furniture : null;
  const stale = isStale(record);
  const seen = lastSeen(record);
  const confirmedLast = !!record.confirmedAt && record.confirmedAt > record.createdAt;
  // 찾는 말과 맞은 태그를 앞에 보여줘요
  const names = [...matchedTags, ...record.tags.filter((t) => !matchedTags.includes(t))];
  // 맨 위에 '어디'를 크게: 사진 방은 방 전체 사진(핀), 그림 방은 수납장 그림(칸 표시).
  // 그 아래에 넣은 곳 사진과 물건 사진을 두 칸 나란히 보여줘요
  const tiles = [
    record.locationPhotoUri
      ? { kind: 'location' as const, uri: record.locationPhotoUri, title: takenOut ? '원래 자리 사진' : '넣은 곳 사진' }
      : null,
    record.itemPhotoUri ? { kind: 'item' as const, uri: record.itemPhotoUri, title: '물건 사진' } : null,
  ].filter((t) => t !== null);
  // 핀이 칸 위로 떨어져 꽂힌 뒤 그 칸이 열려요. 이 화면에서 단 한 번의 연출이에요
  const reduced = useReducedMotion();
  // 어느 기록의 칸을 열어 뒀는지. 다른 결과로 바뀌면 다시 닫힌 채로 핀부터 떨어져요
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const opened = openedFor === record.id;
  const insidePhoto = record.itemPhotoUri ?? record.locationPhotoUri;
  useEffect(() => {
    if (!record.cellId) return;
    const t = setTimeout(() => setOpenedFor(record.id), reduced ? 0 : motion.drop.duration + 120);
    return () => clearTimeout(t);
  }, [record.id, record.cellId, reduced]);
  // 핀이 꽂히는 순간 가볍게 톡. 글보다 먼저 손으로 '여기!'를 알려줘요 (결과가 바뀔 때마다 한 번)
  const located = !takenOut && !!place;
  useEffect(() => {
    if (!located) return;
    const t = setTimeout(tapPin, reduced ? 0 : PIN_LAND);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 다시 넣고 돌아왔을 때는 다시 넣기 쪽이 진동을 줘요
  }, [record.id]);
  const date = (ts: number) => new Date(ts).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <View style={{ gap: 16 }}>
      <View
        style={{ gap: 4 }}
        accessible
        accessibilityRole="header"
        accessibilityLabel={
          takenOut
            ? `꺼내 쓰는 중이에요. ${takenOutLabel(takenOut)}`
            : place
              ? `여기 있어요. ${record.location}`
              : '어디 뒀는지 안 정했어요'
        }>
        {takenOut ? (
          <>
            <Text style={s.eyebrow}>꺼내 쓰는 중</Text>
            <Text style={s.undecided}>꺼내 쓰는 중이에요 ({takenOutLabel(takenOut)})</Text>
            <Text style={s.sub}>
              {record.location ? `원래 자리 · ${record.location}. ` : ''}다 쓰면 ‘다시 넣기’를 눌러 주세요.
            </Text>
          </>
        ) : place ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <PinMark />
              <Text style={s.eyebrow}>여기 있어요</Text>
            </View>
            {place.path ? <Text style={s.path}>{place.path}</Text> : null}
            <Text style={s.last}>{place.last}</Text>
          </>
        ) : (
          <>
            <Text style={[s.eyebrow, { color: C.warnText }]}>위치 미정</Text>
            <Text style={s.undecided}>어디 뒀는지 안 정했어요</Text>
            <Text style={s.sub}>사진을 보고 찾아보세요. 찾으면 위치를 정해 두세요.</Text>
          </>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          <Text style={s.sub}>
            {timeAgo(seen)} {confirmedLast ? '확인' : '넣음'}
          </Text>
          {stale ? (
            <View style={s.staleBadge}>
              <Text style={s.staleText}>⚠ 오래됨 · 확인 필요</Text>
            </View>
          ) : null}
        </View>
      </View>

      {pinPhoto && room && spot ? (
        <View>
          <RoomPinView room={room} spots={spotsIn(room.id)} highlightId={spot.id} showLabels={false} />
          <Text style={s.caption}>{room.name} 전체 사진</Text>
        </View>
      ) : null}

      {!pinPhoto && drawing ? (
        <View>
          <View style={[s.panel, { height: 200 }]} role="group" aria-label={`${spot?.name ?? '수납장'} 그림`}>
            <FurnitureView
              key={record.id}
              furnitureId={drawing}
              size={180}
              selectedCellId={record.cellId}
              labels="none"
              pinCellId={record.cellId}
              openCellId={opened ? record.cellId : null}
              openPhotos={record.cellId && insidePhoto ? { [record.cellId]: [insidePhoto] } : undefined}
              // 찾은 칸만 눌러서 열고 닫아요. 다른 칸은 이 화면에서 볼 게 없어서 버튼으로 읽히지 않게 숨겨요
              pressableCellId={record.cellId ?? null}
              onPressCell={() => setOpenedFor((v) => (v === record.id ? null : record.id))}
            />
          </View>
          <Text style={s.caption}>{spot?.name ?? '수납장'} 그림</Text>
        </View>
      ) : null}

      {tiles.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {tiles.map((t) => (
            <PressScale
              key={t.kind}
              accessibilityRole="button"
              accessibilityLabel={`${t.title} 크게 보기`}
              onPress={() => setViewing({ uri: t.uri, title: t.kind === 'item' ? (names[0] ?? t.title) : t.title })}
              style={{ flex: 1 }}>
              <Photo uri={t.uri} style={{ height: TILE_H }} />
              <Text style={s.caption}>{t.title}</Text>
            </PressScale>
          ))}
          {/* 사진이 하나뿐이어도 칸 크기는 같게 */}
          {tiles.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ) : null}

      <View style={s.itemRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.caption}>넣은 물건</Text>
          <Text style={s.names} numberOfLines={2}>
            {names.length > 0 ? names.join(' · ') : '이름 없음'}
          </Text>
        </View>
      </View>

      <PressScale
        accessibilityRole="button"
        aria-expanded={more}
        onPress={() => setMore((v) => !v)}
        scaleTo={0.95}
        style={s.moreBtn}>
        <Text style={s.moreText}>{more ? '▾ 접기' : '▸ 메모·날짜 더 보기'}</Text>
      </PressScale>
      {more ? (
        <View style={{ gap: 6 }}>
          {record.memo.trim() ? <Text style={s.body}>메모 · {record.memo.trim()}</Text> : <Text style={s.sub}>메모 없음</Text>}
          {record.labelText ? <Text style={s.sub}>상자에 적힌 글씨 · {record.labelText}</Text> : null}
          <Text style={s.sub}>넣은 날 · {date(record.createdAt)}</Text>
          <Text style={s.sub}>{record.confirmedAt ? `마지막으로 확인한 날 · ${date(record.confirmedAt)}` : '아직 확인한 적 없어요'}</Text>
        </View>
      ) : null}

      <PhotoViewer uri={viewing?.uri ?? null} title={viewing?.title} onClose={() => setViewing(null)} />
    </View>
  );
}

/** 핀 스프링이 바닥에 처음 닿는 때 (ms). 진동을 여기 맞춰요 */
const PIN_LAND = Math.round(motion.drop.duration * 0.45);

/** 위치 그림·사진 칸 높이 */
const TILE_H = 160;

const useS = makeStyles((C) =>
  StyleSheet.create({
    eyebrow: { ...type.caption, fontWeight: '700', color: C.accentPressed },
    path: { ...type.heading, fontWeight: '600', color: C.textSub },
    last: { ...type.display, color: C.text },
    undecided: { ...type.title, color: C.text },
    sub: { ...type.caption, color: C.textSub },
    body: { ...type.body, color: C.text },
    caption: { ...type.caption, color: C.textSub, marginTop: 4 },
    names: { ...type.label, color: C.text },
    staleBadge: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.chip, backgroundColor: C.pendingBg },
    staleText: { ...type.caption, fontWeight: '700', color: C.pendingFg },
    panel: {
      height: TILE_H,
      borderRadius: 20,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 10,
    },
    itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    moreBtn: { minHeight: hit.min, justifyContent: 'center', alignSelf: 'flex-start' },
    moreText: { ...type.caption, fontWeight: '700', color: C.textSub },
  }),
);
