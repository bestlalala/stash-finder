import Constants, { ExecutionEnvironment } from 'expo-constants';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

/** Expo Go 안에서 돌고 있는지. Expo Go엔 RevenueCat·AdMob 네이티브 모듈이 없어요 */
export const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** 이 빌드에 네이티브 모듈이 들어 있는지 (새 아키텍처·옛 브리지 둘 다 확인) */
export function hasNativeModule(name: string) {
  if (Platform.OS === 'web') return false;
  try {
    return TurboModuleRegistry.get(name) != null || NativeModules[name] != null;
  } catch {
    return false;
  }
}
