import { useRef } from 'react';
import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type TextStyle } from 'react-native';

import { useRevealOnFocus } from '@/components/keyboard-scroll';

import { scaleFont } from '@/lib/text-scale';
import { useTextScale } from '@/lib/text-size';

/**
 * 한글이 단어 중간에서 끊기지 않게 해요 ("3 / 단 오른쪽", "주세 / 요" 같은 줄바꿈).
 * 웹은 keep-all로 띄어쓰기 단위로 넘기고, 한 단어가 줄보다 길 때만 글자 단위로 끊어요.
 * iOS는 lineBreakStrategyIOS="hangul-word"로 같은 일을 해요 (아래 Text 기본값).
 */
const keepWords = Platform.OS === 'web' ? ({ wordBreak: 'keep-all', overflowWrap: 'break-word' } as unknown as TextStyle) : null;

/** react-native Text 대신 써요. 설정의 글자 크기(보통·크게)를 따라가고, 한글은 단어 단위로 줄을 바꿔요 */
export function Text({ style, ...props }: React.ComponentProps<typeof RNText>) {
  const k = useTextScale();
  return <RNText lineBreakStrategyIOS="hangul-word" {...props} style={[keepWords, style, scaleFont(StyleSheet.flatten(style), k)]} />;
}

/**
 * react-native TextInput 대신 써요. 설정의 글자 크기(보통·크게)를 따라가요.
 * KeyboardScrollView 안에 있으면 적는 동안 키보드에 안 가리게 스크롤돼요.
 */
export function TextInput({ style, ref, onFocus, ...props }: React.ComponentProps<typeof RNTextInput>) {
  const k = useTextScale();
  const reveal = useRevealOnFocus();
  const own = useRef<React.ComponentRef<typeof RNTextInput> | null>(null);
  return (
    <RNTextInput
      {...props}
      ref={(node) => {
        own.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      onFocus={(e) => {
        reveal?.(own.current);
        onFocus?.(e);
      }}
      style={[style, scaleFont(StyleSheet.flatten(style), k)]}
    />
  );
}

/**
 * 글자 크기 설정을 따르지 않는 글자. 그림의 일부라서 커지면 모양이 깨지는 곳에만 써요.
 * - 크기가 정해진 도형 안 기호·숫자 (핀 번호, 칸 개수 배지, 손잡이 ⤡ 등)
 * - 장식용 작은 그림(도움말·온보딩 그림) 안 글자. 스크린리더에서 숨기고, 같은 내용은 옆 글로 따로 보여줘요
 * 사람이 읽어야 하는 글은 Text를 써요.
 */
export const FixedText = RNText;
