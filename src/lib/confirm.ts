import { Alert, Platform } from 'react-native';

/** 삭제처럼 되돌릴 수 없는 일 전에 한 번 더 물어봐요 */
export function confirmDelete(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: onYes },
  ]);
}
