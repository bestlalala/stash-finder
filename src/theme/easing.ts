import { Easing, cubicBezier } from 'react-native-reanimated';

import { motion } from './tokens';

/** 등장·퇴장 */
export const EASE_OUT = Easing.bezier(...motion.easeOut);
/** 화면 안에서 자리를 옮길 때 */
export const EASE_IN_OUT = Easing.bezier(...motion.easeInOut);
/** CSS 트랜지션용 EASE_OUT */
export const CSS_EASE_OUT = cubicBezier(...motion.easeOut);
