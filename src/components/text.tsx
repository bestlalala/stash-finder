import { StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';

import { scaleFont } from '@/lib/text-scale';
import { useTextScale } from '@/lib/text-size';

/** react-native Text 대신 써요. 설정의 글자 크기(보통·크게)를 따라가요 */
export function Text({ style, ...props }: React.ComponentProps<typeof RNText>) {
  const k = useTextScale();
  return <RNText {...props} style={[style, scaleFont(StyleSheet.flatten(style), k)]} />;
}

/** react-native TextInput 대신 써요. 설정의 글자 크기(보통·크게)를 따라가요 */
export function TextInput({ style, ...props }: React.ComponentProps<typeof RNTextInput>) {
  const k = useTextScale();
  return <RNTextInput {...props} style={[style, scaleFont(StyleSheet.flatten(style), k)]} />;
}
