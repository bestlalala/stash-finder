import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardScrollView } from '@/components/keyboard-scroll';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { UpsellNotice } from '@/components/upsell';
import { Button, Chip, Photo, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { useEntitlements } from '@/lib/entitlements-context';
import { goBack } from '@/lib/nav';
import { FREE_LIMITS } from '@/lib/plan';
import { usePlaces } from '@/lib/places-context';
import { pickRoomPhoto } from '@/lib/room-photo';
import type { RoomMode } from '@/lib/types';
import { useColors } from '@/theme/theme';

const ROOM_NAMES = ['원룸', '안방', '작은방', '거실', '주방', '드레스룸', '베란다', '창고', '현관', '세탁실'];

/** 방 추가: 이름 + 방식(사진/그림). recordId가 있으면 위치 고르기 중에 들어온 거예요 */
export default function NewRoom() {
  const C = useColors();
  const styles = useStyles();
  const { recordId } = useLocalSearchParams<{ recordId?: string }>();
  const { rooms, addRoom } = usePlaces();
  const { roomLimit } = useEntitlements();
  const [name, setName] = useState('');
  const [mode, setMode] = useState<RoomMode>('photo');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const trimmed = name.trim();
  const taken = rooms.some((r) => r.name === trimmed);

  async function choose(source: 'camera' | 'library') {
    const uri = await pickRoomPhoto(source);
    if (uri) setPhotoUri(uri);
  }

  function save() {
    const room = addRoom(trimmed, mode, mode === 'photo' ? photoUri : null);
    if (recordId) {
      router.replace({ pathname: '/places/pick', params: { recordId, roomId: room.id } });
    } else {
      router.replace({ pathname: '/places/[roomId]', params: { roomId: room.id } });
    }
  }

  if (rooms.length >= roomLimit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <ScreenHeader title="방 추가" />
        <View style={{ padding: 20, paddingTop: 8, gap: 16 }}>
          <UpsellNotice
            reason="rooms"
            title={`방은 ${FREE_LIMITS.rooms}개까지 무료예요`}
            body="플러스로 방을 마음껏 늘릴 수 있어요. 지금 있는 방에 수납장 핀을 더 꽂는 건 무료예요."
          />
          <Button label="돌아가기" variant="ghost" onPress={goBack} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="방 추가" />
      <KeyboardScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 10 }}>
          <SectionTitle>방 이름</SectionTitle>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="예: 안방"
            placeholderTextColor={C.muted}
            style={styles.input}
            accessibilityLabel="방 이름"
          />
          <View style={styles.wrap}>
            {ROOM_NAMES.filter((n) => !rooms.some((r) => r.name === n)).map((n) => (
              <Chip key={n} label={n} selected={n === trimmed} onPress={() => setName(n)} />
            ))}
          </View>
          {taken ? <Text style={{ fontSize: 12, color: C.warnText }}>같은 이름의 방이 이미 있어요.</Text> : null}
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>어떻게 표시할까요?</SectionTitle>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <ModeCard
              selected={mode === 'photo'}
              title="방 사진 + 핀"
              body="방을 한 장 찍고 수납장 자리에 핀을 꽂아요"
              onPress={() => setMode('photo')}
            />
            <ModeCard
              selected={mode === 'drawing'}
              title="그림으로만"
              body="사진 없이 비슷한 수납장 그림을 골라요"
              onPress={() => setMode('drawing')}
            />
          </View>
        </View>

        {mode === 'photo' ? (
        <View style={{ gap: 10 }}>
          <SectionTitle>방 전체 사진</SectionTitle>
          <Text style={{ fontSize: 13, color: C.muted }}>수납장이 한눈에 보이게 가로로 넓게 찍어 주세요. 나중에 찍어도 돼요.</Text>
          {photoUri ? <Photo uri={photoUri} style={{ width: '100%', aspectRatio: 4 / 3 }} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label={photoUri ? '다시 찍기' : '사진 찍기'} variant="soft" style={{ flex: 1 }} onPress={() => choose('camera')} />
            <Button label="사진첩에서" variant="soft" style={{ flex: 1 }} onPress={() => choose('library')} />
          </View>
        </View>
        ) : null}
      </KeyboardScrollView>
      <View style={{ padding: 20 }}>
        <Button variant="primary" label={mode === 'drawing' ? '저장하고 수납장 고르기' : photoUri ? '저장하고 핀 꽂기' : '저장'} disabled={!trimmed || taken} onPress={save} />
      </View>
    </SafeAreaView>
  );
}

function ModeCard({ selected, title, body, onPress }: { selected: boolean; title: string; body: string; onPress: () => void }) {
  const C = useColors();
  const styles = useStyles();
  return (
    <PressScale
      accessibilityRole="radio"
      aria-checked={selected}
      onPress={onPress}
      style={[
        styles.card,
        { flex: 1, gap: 4, padding: 14, borderWidth: 1.5, borderColor: selected ? C.accent : C.line },
      ]}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: selected ? C.accentPressed : C.text }}>{title}</Text>
      <Text style={{ fontSize: 12, color: C.muted, lineHeight: 17 }}>{body}</Text>
    </PressScale>
  );
}
