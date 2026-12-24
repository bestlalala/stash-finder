import { useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/*
 * 화면 전환 규칙 (네이티브 Stack 옵션만 써요)
 * - 안으로 들어가기(방·칸·기록·설정): 기본 push. 옆에서 들어오고 옆으로 돌아가요
 * - 새 작업 시작(기록하기·이어서 찍기·다시 넣기): 아래에서 올라와요
 * - 같은 작업의 다음 단계(replace): 기본 push. 한 흐름으로 이어져요
 * - 작업이 끝나거나 취소: 어느 단계에서든 아래로 내려가요 (useLeaveDown)
 * - 동작 줄이기: 전부 짧은 페이드
 */

/** 새 작업을 여는 화면의 전환. 닫힐 때도 같은 값으로 내려가요 */
export function useTaskAnimation() {
  return useReducedMotion() ? ('fade' as const) : ('slide_from_bottom' as const);
}

/**
 * 옆에서 들어왔지만(다음 단계) 나갈 때는 아래로 내려가야 하는 화면에서 불러요.
 * 네이티브 스택은 들어올 때와 나갈 때 모두 '그 화면'의 animation을 봐요.
 * 그래서 다 들어온 뒤에 바꿔 두면, 들어온 방향은 그대로고 나갈 때만 아래로 가요.
 */
export function useLeaveDown(enabled = true) {
  const navigation = useNavigation();
  const animation = useTaskAnimation();
  useEffect(() => {
    if (!enabled) return;
    // transitionEnd는 네이티브 스택에만 있어요 (웹은 화면 전환 애니메이션이 없어서 안 불려요)
    const nav = navigation as unknown as {
      addListener: (type: 'transitionEnd', cb: (e: { data?: { closing?: boolean } }) => void) => () => void;
    };
    return nav.addListener('transitionEnd', (e) => {
      if (!e.data?.closing) navigation.setOptions({ animation });
    });
  }, [navigation, enabled, animation]);
}
