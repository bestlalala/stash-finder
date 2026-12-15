import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoomLayoutView, useFixAutoLayout } from '@/components/room-layout-view';
import { Text } from '@/components/text';
import { Button } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { CANVAS_H, CANVAS_W } from '@/lib/room-layout';
import { spotContents, type SpotContents } from '@/lib/stash-map';
import type { Spot } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/**
 * 그림 방 크게 보기 (홈 "우리집 한눈에"에서 캔버스를 눌렀을 때).
 * - 보기: 처음엔 방 전체가 한 화면에 들어와요. '크게 보기'로 키워서 옆으로 밀어 볼 수도 있어요
 * - 수정: 그 자리에서 끌어서 옮기고 모서리 ⤡로 크기를 바꿔요. 이름·모양은 방 화면에서 고쳐요
 */
export default function RoomCanvas() {
  const C = useColors();
  const s = useS();
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { ready, rooms, spotsIn, updateSpot } = usePlaces();
  const { records } = useRecords();
  const room = rooms.find((r) => r.id === roomId);
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 처음엔 방 전체가 한 화면에 들어오게 보여줘요. '크게 보기'를 누르면 화면 높이에 맞춰 키우고 옆으로 밀어서 봐요
  const [big, setBig] = useState(false);
  const [area, setArea] = useState({ w: 0, h: 0 });
  // 수납장을 끄는 동안엔 옆으로 밀기를 잠가요
  const [scrollOn, setScrollOn] = useState(true);

  // 수정하다가 옮긴 수납장 때문에 다른 수납장의 자동 자리가 움직이지 않게요
  useFixAutoLayout(editing ? room?.id : undefined);

  const spots = useMemo(() => (room ? spotsIn(room.id) : []), [room, spotsIn]);
  const contents = useMemo(() => {
    const map: Record<string, SpotContents> = {};
    for (const sp of spots) map[sp.id] = spotContents(records, sp.id);
    return map;
  }, [spots, records]);

  if (!ready) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} />;

  if (!room || roomMode(room) !== 'drawing') {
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
    if (editing) setSelectedId(spot.id);
    else router.push({ pathname: '/spot/[spotId]', params: { spotId: spot.id } });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={goBack} style={s.iconBtn}>
          <Text style={{ fontSize: 22, color: C.text }}>✕</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>
            {room.name}
          </Text>
          <Text style={s.subtitle} numberOfLines={2}>
            {editing ? '끌어서 옮기고, 모서리 ⤡ 를 끌면 크기가 바뀌어요' : '핀을 누르면 물건을, 수납장을 누르면 안을 봐요'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setEditing(!editing);
            setSelectedId(null);
          }}
          style={[s.modeBtn, editing && { backgroundColor: C.accent }]}>
          <Text style={[s.modeText, editing && { color: C.onAccent }]}>{editing ? '완료' : '✎ 수정'}</Text>
        </Pressable>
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
                onPressRecord={(r) => router.push({ pathname: '/record/saved', params: { id: r.id } })}
            onMoveRecord={(r) => router.push({ pathname: '/places/pick', params: { recordId: r.id } })}
              />
            </View>
          </ScrollView>
        ) : null}
      </View>

      <View style={s.footer}>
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
              <Button label="+ 수납장 추가" variant="soft" onPress={() => editRoom()} />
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
