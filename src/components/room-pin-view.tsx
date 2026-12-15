import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { FixedText, Text } from '@/components/text';
import Animated from 'react-native-reanimated';

import type { Room, Spot } from '@/lib/types';

import { hit, pinHalo, shadow } from '@/theme/tokens';

import { useDrop } from './pin-drop';
import { makeStyles, useColors } from '@/theme/theme';



type Props = {
  room: Room;
  spots: Spot[];
  /** 강조할 핀 (검색 결과, 선택한 위치) */
  highlightId?: string | null;
  onPressSpot?: (spot: Spot) => void;
  /** 사진 빈 곳을 눌렀을 때. x, y는 0~1 비율 */
  onPressPhoto?: (x: number, y: number) => void;
  /** 이름을 붙이는 중인 새 핀 자리 */
  draft?: { x: number; y: number } | null;
  /** 사진을 누를 때 읽어 줄 이름. 없으면 '핀 추가' */
  photoActionLabel?: string;
  /** 사진 위 오른쪽 아래에 얹을 것 (예: 크게 보기 표시) */
  corner?: React.ReactNode;
  /** 핀 옆에 이름표를 보여줄지 */
  showLabels?: boolean;
  style?: StyleProp<ViewStyle>;
};

const PIN = 30;
// 물방울 핀은 45도 돌린 네모라서, 중심에서 뾰족한 끝까지가 대각선의 절반이에요. 끝이 눌린 자리를 가리키게 맞춰요
const TIP = Math.round(PIN * Math.SQRT1_2);

// 사진은 항상 4:3, cover로 보여줘요. 그래야 어느 화면에서든 핀 좌표가 같은 자리를 가리켜요.
export function RoomPinView({ room, spots, highlightId, onPressSpot, onPressPhoto, photoActionLabel, corner, draft, showLabels = true, style }: Props) {
  const C = useColors();
  const s = useS();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const frameRef = useRef<React.ComponentRef<typeof View>>(null);

  return (
    <View
      ref={frameRef}
      style={[s.frame, style]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Pressable
        style={StyleSheet.absoluteFill}
        disabled={!onPressPhoto}
        accessibilityRole={onPressPhoto ? 'button' : undefined}
        accessibilityLabel={onPressPhoto ? (photoActionLabel ?? '사진에서 수납장 자리를 눌러 핀 추가') : undefined}
        onPress={(e) => {
          if (!onPressPhoto || !frameRef.current) return;
          // 누른 화면 좌표에서 사진의 화면 위치를 빼서 사진 안 비율을 구해요 (웹/앱 모두 같은 방식)
          const { pageX, pageY } = e.nativeEvent;
          frameRef.current.measureInWindow((fx, fy, w, h) => {
            if (!w || !h) return;
            const clamp = (v: number) => Math.min(1, Math.max(0, v));
            onPressPhoto(clamp((pageX - fx) / w), clamp((pageY - fy) / h));
          });
        }}>
        {room.photoUri ? (
          <Image source={{ uri: room.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <View style={s.empty}>
            <Text style={{ color: C.muted, fontSize: 13 }}>방 사진이 없어요</Text>
          </View>
        )}
      </Pressable>

      {size.w > 0
        ? spots.map((spot, i) => {
            if (spot.x === null || spot.y === null) return null;
            const active = spot.id === highlightId;
            // 누를 수 없는 보기용(검색 결과·기록 보기)에서는 핀이 버튼으로 읽히지 않게 해요.
            // 표시한 핀만 그림으로 읽어 주고, 나머지 핀은 숨겨요
            const pressable = !!onPressSpot;
            const hidden = !pressable && !active;
            return (
              <View
                key={spot.id}
                pointerEvents="box-none"
                aria-hidden={hidden || undefined}
                style={[s.pinWrap, { left: spot.x * size.w - hit.min / 2, top: spot.y * size.h - TIP - hit.min / 2 }]}>
                <Pressable
                  accessible={!hidden}
                  accessibilityRole={pressable ? 'button' : 'image'}
                  accessibilityLabel={pressable ? `${spot.name} 핀` : hidden ? undefined : `${spot.name} 핀, 여기 있어요`}
                  onPress={() => onPressSpot?.(spot)}
                  disabled={!pressable}
                  style={s.hit}>
                  <DroppingPin active={active}>
                    <View style={[s.pin, active && s.pinActive]}>
                      <FixedText style={s.pinText}>{i + 1}</FixedText>
                    </View>
                  </DroppingPin>
                </Pressable>
                {showLabels || active ? (
                  // 이름은 핀이 이미 읽어 줘서 두 번 읽지 않게 숨겨요
                  <View pointerEvents="none" aria-hidden style={[s.label, active && { backgroundColor: C.accent }]}>
                    <Text style={[s.labelText, active && { color: C.onAccent }]} numberOfLines={1}>
                      {spot.name}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        : null}

      {corner ? (
        <View pointerEvents="none" style={s.corner}>
          {corner}
        </View>
      ) : null}

      {draft && size.w > 0 ? (
        <View
          pointerEvents="none"
          style={[s.pin, s.pinDraft, { position: 'absolute', left: draft.x * size.w - PIN / 2, top: draft.y * size.h - TIP - PIN / 2 }]}>
          <FixedText style={s.pinText}>+</FixedText>
        </View>
      ) : null}
    </View>
  );
}

/** 강조한 핀은 처음 보일 때 위에서 떨어져 꽂혀요. 나머지 핀은 그대로 있어요 */
function DroppingPin({ active, children }: { active: boolean; children: React.ReactNode }) {
  const { pinStyle } = useDrop(active);
  return <Animated.View style={pinStyle}>{children}</Animated.View>;
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3, borderRadius: 20, overflow: 'hidden', backgroundColor: C.placeholder },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 10, bottom: 10 },
  pinWrap: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  hit: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  // 앱 아이콘과 같은 토마토색 물방울 핀. 뾰족한 끝이 아래를 가리켜요
  pin: {
    width: PIN,
    height: PIN,
    borderRadius: PIN / 2,
    borderBottomRightRadius: 0,
    transform: [{ rotate: '45deg' }],
    backgroundColor: C.pin,
    borderWidth: 2,
    borderColor: C.surface,
    boxShadow: shadow.pin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActive: { transform: [{ rotate: '45deg' }, { scale: 1.2 }], boxShadow: pinHalo },
  pinDraft: { opacity: 0.85 },
  // 핀을 돌린 만큼 글자는 다시 반대로 돌려요
  pinText: { color: C.onAccent, fontSize: 13, fontWeight: '700', transform: [{ rotate: '-45deg' }] },
  label: {
    marginLeft: -6,
    maxWidth: 120,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: C.surface,
  },
  labelText: { fontSize: 13, color: C.text, fontWeight: '600' },
  }),
);
