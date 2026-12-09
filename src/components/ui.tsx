import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useColors, type Colors } from '@/theme/theme';
import { hit, radius, type } from '@/theme/tokens';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'dark' | 'soft' | 'neutral' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'dark', disabled, style }: ButtonProps) {
  const C = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        buttonSkin(C)[variant],
        variant === 'primary' && pressed && { backgroundColor: C.accentPressed },
        { opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed && !disabled ? 0.97 : 1 }] },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: buttonText(C)[variant] }]}>{label}</Text>
    </Pressable>
  );
}

type Action = { label: string; onPress: () => void; disabled?: boolean };

/**
 * 버튼 두 개를 나란히 둘 때는 이걸 써요.
 * 사용자가 주로 누를 버튼(primary)은 항상 오른쪽 + 포인트 색, 빠져나가는 버튼(secondary)은 왼쪽 + 옅은 색.
 * 지우기·취소처럼 되돌릴 수 없는 일이 주 버튼이면 destructive를 켜요.
 */
export function ActionRow({
  secondary,
  primary,
  destructive,
  style,
}: {
  secondary: Action;
  primary: Action;
  destructive?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const C = useColors();
  return (
    <View style={[{ flexDirection: 'row', gap: 8 }, style]}>
      <Button label={secondary.label} variant="neutral" style={{ flex: 1 }} disabled={secondary.disabled} onPress={secondary.onPress} />
      <Button
        label={primary.label}
        variant="primary"
        style={[{ flex: 1.4 }, destructive && { backgroundColor: C.danger }]}
        disabled={primary.disabled}
        onPress={primary.onPress}
      />
    </View>
  );
}

const buttonSkin = (C: Colors): Record<NonNullable<ButtonProps['variant']>, ViewStyle> => ({
  primary: { backgroundColor: C.accent },
  dark: { backgroundColor: C.text },
  soft: { backgroundColor: C.accentSoft },
  neutral: { backgroundColor: C.sunk },
  ghost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.line },
  danger: { backgroundColor: 'transparent', minHeight: hit.min },
});

const buttonText = (C: Colors): Record<NonNullable<ButtonProps['variant']>, string> => ({
  primary: C.onAccent,
  dark: C.surface,
  soft: C.accentPressed,
  neutral: C.text,
  ghost: C.text,
  danger: C.danger,
});

export function Chip({
  label,
  onPress,
  onRemove,
  selected,
}: {
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
  selected?: boolean;
}) {
  const C = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onRemove ? `${label} 빼기` : label}
      onPress={onRemove ?? onPress}
      style={[
        styles.chip,
        selected && { backgroundColor: C.accentSoft, borderColor: C.accent },
      ]}>
      <Text style={[styles.chipText, selected && { color: C.accentPressed, fontWeight: '700' }]}>
        {label}
        {onRemove ? '  ×' : ''}
      </Text>
    </Pressable>
  );
}

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const C = useColors();
  const styles = useStyles();
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.wrap}>
        {tags.map((t) => (
          <Chip key={t} label={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />
        ))}
      </View>
      <TextInput
        placeholder="+ 태그 더하기 (적고 완료)"
        placeholderTextColor={C.muted}
        style={styles.input}
        returnKeyType="done"
        onSubmitEditing={(e) => {
          const v = e.nativeEvent.text.trim();
          if (v && !tags.includes(v)) onChange([...tags, v]);
        }}
        blurOnSubmit={false}
      />
    </View>
  );
}

export function Photo({ uri, label, size, style }: { uri: string | null; label?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const box = size ? { width: size, height: size } : null;
  return (
    <View style={[styles.photo, box, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}
      {label ? (
        <View style={styles.photoLabel}>
          <Text style={styles.photoLabelText}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.section}>{children}</Text>;
}

/** 여러 화면이 같이 쓰는 스타일. 컴포넌트 안에서 const styles = useStyles(); */
export const useStyles = makeStyles((C) =>
  StyleSheet.create({
  button: { minHeight: 56, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { ...type.label },
  chip: {
    minHeight: hit.min,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.surface,
    justifyContent: 'center',
  },
  chipText: { fontSize: 17, lineHeight: 24, fontWeight: '500', color: C.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: radius.control,
    paddingHorizontal: 16,
    fontSize: 17,
    color: C.text,
    backgroundColor: C.surface,
  },
  photo: { backgroundColor: C.sunk, borderRadius: 20, overflow: 'hidden' },
  photoLabel: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: 'rgba(42,33,27,0.78)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  photoLabelText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#FFFFFF' },
  section: { ...type.caption, fontWeight: '700', color: C.textSub },
  card: { backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, padding: 20, gap: 12 },
}),
);
