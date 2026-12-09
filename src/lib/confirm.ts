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

/** 두 갈래 선택을 묻고 고른 쪽을 돌려줘요. 창을 그냥 닫으면 no로 봐요 */
export function askYesNo(title: string, message: string, yesLabel: string, noLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: noLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: yesLabel, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** 짧은 안내 한 줄 */
export function notify(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert(message);
}

/** 기록 중간에 그만둘지 물어요. 지우는 쪽이 주 버튼(오른쪽)이에요 */
export function confirmDiscardRecord(onYes: () => void) {
  const title = '이 기록을 취소할까요?';
  const message = '방금 찍은 사진이 지워지고 되돌릴 수 없어요.';
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: '계속하기', style: 'cancel' },
    { text: '기록 취소', style: 'destructive', onPress: onYes },
  ]);
}

/**
 * 물건 사진만 있고 위치를 아직 안 찍었을 때 닫으면 물어요.
 * later: 홈에 '위치 사진 남음'으로 남겨요 · discard: 기록을 지워요 · stay: 계속 찍어요
 */
export function askLeaveRecord(): Promise<'later' | 'discard' | 'stay'> {
  const title = '위치 사진을 나중에 찍을까요?';
  const message = '나중에 찍으면 홈에 ‘위치 사진 남음’으로 남아요. 기록을 아예 취소할 수도 있어요.';
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}\n\n[확인] 나중에 찍기`)) return Promise.resolve('later');
    return Promise.resolve(
      window.confirm('이 기록을 취소할까요?\n\n방금 찍은 사진이 지워지고 되돌릴 수 없어요.') ? 'discard' : 'stay',
    );
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: '계속 찍기', style: 'cancel', onPress: () => resolve('stay') },
        { text: '기록 취소', style: 'destructive', onPress: () => resolve('discard') },
        { text: '나중에 찍기', onPress: () => resolve('later') },
      ],
      { cancelable: true, onDismiss: () => resolve('stay') },
    );
  });
}
