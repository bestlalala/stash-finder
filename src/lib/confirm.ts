import { Alert, Platform } from 'react-native';

import { showDialog } from '@/components/dialog';

// 웹은 브라우저 기본 창(window.confirm) 대신 앱 안에서 그린 창(showDialog)을 써요.
// 기본 창은 인앱 브라우저나 '대화상자 막기'에서 아예 안 뜨고, 버튼 이름도 못 바꿔요.

/** 삭제처럼 되돌릴 수 없는 일 전에 한 번 더 물어봐요 */
export function confirmDelete(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    // "삭제할까요? 설명…"이면 묻는 말은 제목, 나머지는 설명으로 나눠요
    const cut = message.indexOf('? ');
    const title = cut > 0 ? message.slice(0, cut + 1) : message;
    const detail = cut > 0 ? message.slice(cut + 2) : undefined;
    showDialog(title, detail, [{ label: '취소', value: false, kind: 'cancel' }, { label: '삭제', value: true, kind: 'destructive' }], false).then(
      (yes) => yes && onYes(),
    );
    return;
  }
  Alert.alert(message, undefined, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: onYes },
  ]);
}

/**
 * 방을 지우기 전에 물어요. 그 방에 넣어 둔 물건이 있으면, 물건 기록까지 함께 지울지 고르게 해요.
 * true면 방·수납장과 그 안의 물건 기록을 모두 지워요.
 */
export function askDeleteRoom(roomName: string, spotCount: number, recordCount: number): Promise<boolean> {
  const title = `‘${roomName}’을(를) 삭제할까요?`;
  const message =
    recordCount > 0
      ? `여기에 넣어 둔 물건 기록 ${recordCount}개도 사진과 함께 모두 지워져요. 되돌릴 수 없어요.`
      : spotCount > 0
        ? `수납장 ${spotCount}개도 같이 지워져요.`
        : undefined;
  const yesLabel = recordCount > 0 ? '물건까지 모두 삭제' : '방 삭제';
  if (Platform.OS === 'web') {
    return showDialog(title, message, [{ label: '삭제 안 함', value: false, kind: 'cancel' }, { label: yesLabel, value: true, kind: 'destructive' }], false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: '삭제 안 함', style: 'cancel', onPress: () => resolve(false) },
        { text: yesLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** 두 갈래 선택을 묻고 고른 쪽을 돌려줘요. 창을 그냥 닫으면 no로 봐요 */
export function askYesNo(title: string, message: string, yesLabel: string, noLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return showDialog(title, message, [{ label: noLabel, value: false, kind: 'cancel' }, { label: yesLabel, value: true }], false);
  }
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
  if (Platform.OS === 'web') {
    showDialog(message, undefined, [{ label: '확인', value: true }], true);
    return;
  }
  Alert.alert(message);
}

/** 기록 중간에 그만둘지 물어요. 지우는 쪽이 주 버튼(오른쪽)이에요 */
export function confirmDiscardRecord(onYes: () => void) {
  const title = '이 기록을 취소할까요?';
  const message = '방금 찍은 사진이 지워지고 되돌릴 수 없어요.';
  if (Platform.OS === 'web') {
    showDialog(title, message, [{ label: '계속하기', value: false, kind: 'cancel' }, { label: '기록 취소', value: true, kind: 'destructive' }], false).then(
      (yes) => yes && onYes(),
    );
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
    return showDialog<'later' | 'discard' | 'stay'>(
      title,
      message,
      [
        { label: '나중에 찍기', value: 'later' },
        { label: '기록 취소', value: 'discard', kind: 'destructive' },
        { label: '계속 찍기', value: 'stay', kind: 'cancel' },
      ],
      'stay',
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
