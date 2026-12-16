import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles } from '@/theme/theme';
import { motion, shadow } from '@/theme/tokens';

/** 물건을 옮기고 돌아온 화면에서 새 핀이 떨어지기 전 기다리는 시간 (뒤로 가는 전환이 거의 끝날 때) */
export const MOVED_DELAY = 250;

/** 핀이 떨어지기 시작하는 높이 (px, 꽂힐 자리 기준 위로) */
const FALL = 72;

/**
 * 핀이 위에서 떨어져 꽂히는 움직임. 0 → 1로 가요.
 * 동작 줄이기가 켜져 있으면 떨어지지 않고 흐려졌다 나타나기만 해요. fall은 떨어지는 높이(px)예요.
 */
export function useDrop(active: boolean, delay = 0, fall = FALL) {
  const reduced = useReducedMotion();
  const p = useSharedValue(active ? 0 : 1);
  useEffect(() => {
    if (!active) {
      p.value = 1;
      return;
    }
    p.value = 0;
    p.value = reduced
      ? withDelay(delay, withTiming(1, { duration: motion.fade }))
      : withDelay(delay, withSpring(1, motion.drop));
  }, [active, delay, reduced, p]);

  const pinStyle = useAnimatedStyle(() => ({
    opacity: reduced ? p.value : interpolate(p.value, [0, 0.25], [0, 1], 'clamp'),
    transform: reduced ? [] : [{ translateY: (p.value - 1) * fall }],
  }));
  // 바닥 그림자: 핀이 가까워질수록 진해지고 커져요
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 1], [0, 1], 'clamp'),
    transform: [{ scaleX: reduced ? 1 : interpolate(p.value, [0, 1], [0.3, 1], 'clamp') }],
  }));
  return { pinStyle, shadowStyle };
}

/**
 * 안에 든 핀을 떨어져 꽂히게 해요. active가 켜지는 순간(또는 key가 바뀌어 새로 그려질 때) 한 번 떨어져요.
 * delay는 화면이 돌아오는 전환이 끝난 뒤 보이게 할 때 써요.
 */
export function Dropping({ active, delay = 0, children }: { active: boolean; delay?: number; children: React.ReactNode }) {
  const { pinStyle } = useDrop(active, delay);
  return <Animated.View style={pinStyle}>{children}</Animated.View>;
}

const SIZE = 26;
// 45도 돌린 네모라서 중심에서 뾰족한 끝까지가 대각선의 절반이에요
const TIP = Math.round(SIZE * Math.SQRT1_2);

/**
 * 그림 위 한 점에 떨어져 꽂히는 토마토 핀. 부모 안에서 (x, y)에 핀 끝이 오도록 놓여요.
 * 누를 수 없는 표시라서 읽기 도구에서는 숨겨요 (위치는 글자로 따로 읽어 줘요).
 */
export function DropPin({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  const s = useS();
  const { pinStyle, shadowStyle } = useDrop(true, delay);
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[s.anchor, { left: x, top: y }]}>
      <Animated.View style={[s.shadow, shadowStyle]} />
      <Animated.View style={[s.pinBox, pinStyle]}>
        <View style={s.pin}>
          <View style={s.dot} />
        </View>
      </Animated.View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  // 크기 0인 점. 핀과 그림자를 이 점 기준으로 놓아요
  anchor: { position: 'absolute', width: 0, height: 0, zIndex: 10 },
  shadow: {
    position: 'absolute',
    left: -9,
    top: -3,
    width: 18,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.pinShadow,
  },
  pinBox: { position: 'absolute', left: -SIZE / 2, top: -TIP - SIZE / 2, width: SIZE, height: SIZE },
  pin: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderBottomRightRadius: 0,
    transform: [{ rotate: '45deg' }],
    backgroundColor: C.pin,
    borderWidth: 2,
    borderColor: C.surface,
    boxShadow: shadow.pin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.surface },
  }),
);
