import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/*
 * 찾는 순간에만 쓰는 짧은 진동. 웹이나 진동이 안 되는 기기에서는 조용히 넘어가요.
 * (동작 줄이기와는 별개예요. 진동은 화면 움직임이 아니라서 그대로 줘요)
 */
const on = Platform.OS === 'ios' || Platform.OS === 'android';

/** 핀이 꽂히는 순간. 가볍게 톡 */
export function tapPin() {
  if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** 찾았어요 · 다시 넣었어요 */
export function tapSuccess() {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
