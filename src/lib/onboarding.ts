import AsyncStorage from '@react-native-async-storage/async-storage';

/** 처음 안내(온보딩)를 봤는지. 기기 안에만 저장해요 */
const KEY = 'stash/onboarded/v1';

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return true; // 저장소를 못 읽으면 막지 않고 그냥 넘어가요
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // 다음에 한 번 더 보여도 괜찮아요
  }
}
