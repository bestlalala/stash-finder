import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig, ReduceMotion } from 'react-native-reanimated';

import { EASE_OUT } from '@/theme/easing';
import { motion } from '@/theme/tokens';

// 투명도만 바뀌니 동작 줄이기에서도 남겨요
const fadeIn = FadeIn.duration(motion.fade).easing(EASE_OUT).reduceMotion(ReduceMotion.Never);

/**
 * 한 자리에서 내용이 통째로 바뀔 때(찾기 버튼 → 고르기 → 완료 문구, 보기 ↔ 수정) 새 내용만 흐릿하게 나타나요.
 * 전 내용이 사라지길 기다리지 않아서 새 버튼은 바로 눌려요. 높이는 움직이지 않아요.
 * 화면을 처음 열 때는 그냥 있어요 (화면 전환과 겹쳐 두 번 움직이지 않게).
 */
export function Swap({ id, style, children }: { id: string; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      <Animated.View key={id} entering={fadeIn} style={style}>
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
