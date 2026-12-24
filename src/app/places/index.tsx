import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HelpButton, ScreenHeader } from '@/components/screen-header';
import { Button, Photo, PressScale, useStyles } from '@/components/ui';
import { FurnitureView } from '@/components/furniture-view';
import { roomMode, usePlaces } from '@/lib/places-context';
import { useColors } from '@/theme/theme';

/** 우리집 공간: 방 목록 */
export default function Places() {
  const C = useColors();
  const styles = useStyles();
  const { rooms, spotsIn } = usePlaces();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="우리집 공간" subtitle="방 사진에 핀을 꽂거나, 수납장 그림을 골라 둬요" right={<HelpButton topic="places" />} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 12 }}>
        {rooms.length === 0 ? (
          <View style={styles.card}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>아직 등록한 방이 없어요</Text>
            <Text style={{ fontSize: 13, color: C.muted, lineHeight: 19 }}>
              방 사진에 수납장 핀을 꽂거나, 사진 없이 비슷한 수납장 그림을 골라 두세요. 다음부터는 누르기만 하면 위치가 정해져요.
            </Text>
          </View>
        ) : null}
        {rooms.map((room) => {
          const roomSpots = spotsIn(room.id);
          const count = roomSpots.length;
          const drawing = roomMode(room) === 'drawing';
          const thumb = roomSpots.find((sp) => sp.furniture)?.furniture;
          return (
            <PressScale
              key={room.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/places/[roomId]', params: { roomId: room.id } })}
              style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }]}>
              {drawing ? (
                <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
                  {thumb ? <FurnitureView furnitureId={thumb} size={48} compact /> : null}
                </View>
              ) : (
                <Photo uri={room.photoUri} size={64} />
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>{room.name}</Text>
                <Text style={{ fontSize: 13, color: C.muted }}>{drawing
                    ? count > 0
                      ? `그림 · 수납장 ${count}개`
                      : '수납장 그림을 골라 주세요'
                    : count > 0
                      ? `사진 · 핀 ${count}개`
                      : '핀을 꽂아 주세요'}</Text>
              </View>
              <Text style={{ fontSize: 20, color: C.muted }}>›</Text>
            </PressScale>
          );
        })}
        <Button label="+ 방 추가" variant="primary" onPress={() => router.push('/places/new')} />
      </ScrollView>
    </SafeAreaView>
  );
}
