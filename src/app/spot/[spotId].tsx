import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/text';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FurnitureView } from '@/components/furniture-view';
import { ScreenHeader } from '@/components/screen-header';
import { Button, Photo, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { findCell } from '@/lib/furniture';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { displayName, timeAgo } from '@/lib/search';
import { cellSummary, photoOf, spotContents } from '@/lib/stash-map';
import { useColors } from '@/theme/theme';
import { motion } from '@/theme/tokens';

/** 수납장 하나: 칸마다 뭐가 들어 있는지 보고, 여기에 바로 넣을 물건을 찍어요 */
export default function SpotDetail() {
  const C = useColors();
  const styles = useStyles();
  const { spotId } = useLocalSearchParams<{ spotId: string }>();
  const { ready, getSpot, getRoom } = usePlaces();
  const { records } = useRecords();
  const spot = getSpot(spotId);
  const room = spot ? getRoom(spot.roomId) : undefined;
  const [cellId, setCellId] = useState<string | null>(null);
  const contents = useMemo(() => (spot ? spotContents(records, spot.id) : undefined), [records, spot]);

  // 저장소에서 장소를 불러오기 전에는 '찾을 수 없어요'를 띄우지 않아요
  if (!ready) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} />;

  if (!spot || !contents) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>수납장을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    );
  }

  const { counts } = cellSummary(contents);
  // 칸을 열면 안에서 올라오는 사진들 (최근 것부터)
  const inside: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(contents.byCell)) {
    inside[id] = list.map(photoOf).filter((u): u is string => !!u);
  }
  const cell = findCell(spot.furniture, cellId);
  const list = cell ? (contents.byCell[cell.id] ?? []) : contents.all;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title={spot.name}
        subtitle={room?.name}
        right={
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="수납장 고치기"
            onPress={() => router.push({ pathname: '/places/[roomId]', params: { roomId: spot.roomId, spotId: spot.id } })}
            scaleTo={0.95}
            style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: C.textSub }}>고치기</Text>
          </PressScale>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }}>
        {spot.furniture ? (
          <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
            <FurnitureView
              furnitureId={spot.furniture}
              size={280}
              selectedCellId={cellId}
              openCellId={cellId}
              openPhotos={inside}
              cellCounts={counts}
              onPressCell={(c) => setCellId((cur) => (cur === c.id ? null : c.id))}
            />
            <Text style={{ fontSize: 15, color: C.textSub, marginTop: 20, textAlign: 'center' }}>
              {cell ? `‘${cell.label}’ 열림 · 다시 누르면 닫혀요.` : '칸을 누르면 열어서 안에 넣은 걸 볼 수 있어요.'}
            </Text>
          </View>
        ) : null}

        {/* 처음 열 때는 목록이 그냥 있고, 칸을 바꿀 때만 바뀐 만큼 움직여요 */}
        <LayoutAnimationConfig skipEntering>
          <View style={{ gap: 10 }}>
            <SectionTitle>
              {cell ? `${cell.label} · ${list.length}건` : `여기에 넣은 것 ${contents.total}건`}
            </SectionTitle>
            {list.length === 0 ? (
              <View style={styles.card}>
                <Text style={{ fontSize: 15, color: C.text, lineHeight: 22 }}>
                  {cell ? '이 칸은 아직 비어 있어요.' : '아직 넣은 물건이 없어요.'}
                </Text>
                <Text style={{ fontSize: 13, color: C.muted }}>아래 버튼으로 물건을 찍으면 여기에 쌓여요.</Text>
              </View>
            ) : (
              list.map((r) => (
                <Animated.View key={r.id} entering={FadeIn.duration(motion.fade)} exiting={FadeOut.duration(motion.rowOut)} layout={LinearTransition.duration(motion.reflow)}>
                  <PressScale
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                    style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }]}>
                    <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={56} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: C.text }} numberOfLines={1}>
                        {displayName(r) ?? '이름 없음'}
                      </Text>
                      <Text style={{ fontSize: 13, color: C.muted }} numberOfLines={1}>
                        {findCell(spot.furniture, r.cellId)?.label ?? (spot.furniture ? '칸 미정' : '')}
                        {spot.furniture ? ' · ' : ''}
                        {timeAgo(r.createdAt)}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 20, color: C.muted }}>›</Text>
                  </PressScale>
                </Animated.View>
              ))
            )}
          </View>
        </LayoutAnimationConfig>
      </ScrollView>
      <View style={{ padding: 20 }}>
        <Button
          label={cell ? `‘${cell.label}’에 넣을 물건 찍기` : '여기에 넣을 물건 찍기'}
          variant="primary"
          onPress={() =>
            router.push({
              pathname: '/record/item',
              params: { spotId: spot.id, ...(cell ? { cellId: cell.id } : {}) },
            })
          }
        />
      </View>
    </SafeAreaView>
  );
}
