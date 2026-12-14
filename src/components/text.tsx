import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type TextStyle } from 'react-native';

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

/** react-native TextInput 대신 써요. 설정의 글자 크기(보통·크게)를 따라가요 */
export function TextInput({ style, ...props }: React.ComponentProps<typeof RNTextInput>) {
  const k = useTextScale();
  return <RNTextInput {...props} style={[style, scaleFont(StyleSheet.flatten(style), k)]} />;
}
