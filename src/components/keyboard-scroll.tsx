import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

/** 입력칸에서 쓰는 건 화면 위치 재기뿐이에요 */
type InputNode = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

/** 입력칸 아래로 이만큼은 보이게 둬요 (입력칸 바로 밑 추가 버튼·안내 글이 같이 보이게) */
const MARGIN = 24;

type Reveal = (input: InputNode | null) => void;
const KeyboardScrollContext = createContext<Reveal | null>(null);

/** 입력칸이 포커스를 받을 때 불러요. KeyboardScrollView 안에 있으면 키보드 위로 끌어올려요 */
export function useRevealOnFocus() {
  return useContext(KeyboardScrollContext);
}

/**
 * 입력칸이 있는 화면의 세로 스크롤. ScrollView 대신 써요.
 * 키보드가 올라오면 스크롤 영역이 키보드 위까지로 줄어들고, 지금 적는 입력칸이 키보드 바로 위에 오도록 스크롤해요.
 * Expo Go에서도 되도록 react-native 기본 기능(KeyboardAvoidingView + 측정)만 써요.
 * 안드로이드도 화면 끝까지 그리는 방식(edge-to-edge)이라 창이 저절로 줄지 않아서 behavior를 꼭 줘요.
 */
export function KeyboardScrollView({ children, onScroll, ...props }: React.ComponentProps<typeof ScrollView>) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const focused = useRef<InputNode | null>(null);

  const scrollToFocused = useCallback(() => {
    const input = focused.current;
    const scroll = scrollRef.current;
    if (!input || !scroll) return;
    // 스크롤 영역이 키보드만큼 줄어든 뒤에 재요
    requestAnimationFrame(() => {
      scroll.measureInWindow((_sx, sy, _sw, sh) => {
        input.measureInWindow((_ix, iy, _iw, ih) => {
          const below = iy + ih + MARGIN - (sy + sh);
          const above = sy - iy;
          if (below > 0) scroll.scrollTo({ y: offset.current + below, animated: true });
          else if (above > 0) scroll.scrollTo({ y: Math.max(0, offset.current - above - MARGIN), animated: true });
        });
      });
    });
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', scrollToFocused);
    return () => sub.remove();
  }, [scrollToFocused]);

  const reveal = useMemo<Reveal>(
    () => (input) => {
      focused.current = input;
      // 키보드가 이미 떠 있으면(다른 칸에서 넘어왔을 때) 바로 맞춰요
      if (Keyboard.isVisible()) scrollToFocused();
    },
    [scrollToFocused],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <KeyboardScrollContext.Provider value={reveal}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          {...props}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.y;
            onScroll?.(e);
          }}>
          {children}
        </ScrollView>
      </KeyboardScrollContext.Provider>
    </KeyboardAvoidingView>
  );
}
