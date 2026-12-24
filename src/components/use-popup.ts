import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';
import { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { EASE_OUT } from '@/theme/easing';
import { motion } from '@/theme/tokens';

/**
 * 팝업(확인 창·⋯ 메뉴·사진 크게 보기)이 뜨고 닫히는 움직임. 셋이 똑같이 움직이게 여기 한 곳에만 둬요.
 *
 * Modal의 animationType="fade"는 닫는 순간 내용이 먼저 비고 배경만 흐려져요.
 * 그래서 Modal은 애니메이션 없이 쓰고, 다 흐려진 뒤에 내려요. 여는 중에 닫거나 닫는 중에 다시 열면
 * 지금 보이는 값에서 이어서 움직여요 (처음부터 다시 시작하지 않음).
 *
 * - modal: <Modal>에 펼쳐 넣어요
 * - box: 배경과 내용을 함께 감싼 Animated.View에 펼쳐 넣어요 (닫히는 동안엔 두 번 눌리지 않게 눌림도 꺼요)
 * - fade: 같은 뷰의 style에
 * - pop: 커지며 나타날 카드에
 * - onClosed: 다 닫힌 뒤에 할 일 (다음 창을 열 때 두 창이 겹치지 않게)
 */
export function usePopup(visible: boolean, { from = motion.popup.scale, onClosed }: { from?: number; onClosed?: () => void } = {}) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  // 창이 실제로 화면에 올라온 뒤에 움직여야 앞부분이 잘리지 않아요
  const shown = useRef(false);
  const latest = useRef({ visible, onClosed });
  useEffect(() => {
    latest.current = { visible, onClosed };
  });

  const unmount = useCallback(() => {
    // 흐려지는 끝에 다시 열렸으면 내리지 않아요
    if (latest.current.visible) return;
    shown.current = false;
    setMounted(false);
  }, []);

  const run = useCallback(
    (open: boolean) => {
      // 동작 줄이기에서도 짧은 페이드는 남겨요. 크기 변화는 pop에서 빼요
      const config = { duration: open ? motion.popup.in : motion.popup.out, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
      progress.set(
        withTiming(open ? 1 : 0, config, (finished) => {
          'worklet';
          if (finished && !open) scheduleOnRN(unmount);
        }),
      );
    },
    [progress, unmount],
  );

  useEffect(() => {
    if (!mounted) return;
    if (!visible) run(false);
    else if (shown.current) run(true);
  }, [visible, mounted, run]);

  const wasMounted = useRef(mounted);
  useEffect(() => {
    if (wasMounted.current && !mounted) latest.current.onClosed?.();
    wasMounted.current = mounted;
  }, [mounted]);

  const onShow = useCallback(() => {
    shown.current = true;
    if (latest.current.visible) run(true);
  }, [run]);

  // 웹의 Modal은 투명한 판이 화면 전체를 덮고 있어서, 흐려지는 동안 뒤 화면이 안 눌려요.
  // 닫기 시작하면 그 판까지 눌림을 꺼서 바로 다음 버튼을 누를 수 있게 해요
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !mounted) return;
    let node = ref.current as unknown as HTMLElement | null;
    while (node?.parentElement && node.parentElement !== document.body) node = node.parentElement;
    if (node) node.style.pointerEvents = visible ? '' : 'none';
  }, [visible, mounted]);

  const fade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: reduced ? 1 : from + (1 - from) * progress.get() }] }));

  return {
    modal: { visible: mounted, transparent: true, animationType: 'none' as const, onShow },
    fade,
    pop,
    box: { ref, pointerEvents: visible ? ('auto' as const) : ('none' as const) },
  };
}

/** 닫히는 동안에도 보여줄 마지막 내용. 값이 비면 바로 전 값을 돌려줘요 */
export function useLast<T>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null);
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}
