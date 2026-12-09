import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

export const C = {
  bg: '#F6F6F4',
  surface: '#FFFFFF',
  text: '#1A1A1A',
  muted: '#5F5F5F',
  line: '#DADAD6',
  placeholder: '#E4E4E0',
  chip: '#F0F0EC',
  accent: '#2457E6',
  accentSoft: '#EEF2FD',
  warnSoft: '#FFF3E0',
  warnText: '#8A4B00',
  danger: '#C62828',
  dark: '#161616',
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'dark' | 'soft' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'dark', disabled, style }: ButtonProps) {
  const bg = { primary: C.accent, dark: C.text, soft: C.chip, ghost: 'transparent', danger: 'transparent' }[variant];
  const fg =
    variant === 'primary' || variant === 'dark'
      ? '#FFFFFF'
      : variant === 'ghost'
        ? C.muted
        : variant === 'danger'
          ? C.danger
          : C.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onRemove ? `${label} 빼기` : label}
      onPress={onRemove ?? onPress}
      style={[
        styles.chip,
        selected && { backgroundColor: C.accentSoft, borderColor: C.accent },
      ]}>
      <Text style={[styles.chipText, selected && { color: C.accent, fontWeight: '600' }]}>
        {label}
        {onRemove ? '  ×' : ''}
      </Text>
    </Pressable>
  );
}

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.wrap}>
        {tags.map((t) => (
          <Chip key={t} label={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />
        ))}
      </View>
      <TextInput
        placeholder="+ 태그 추가 (입력 후 완료)"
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
  const box = size ? { width: size, height: size } : null;
  return (
    <View style={[styles.photo, box, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}
      {label ? (
        <View style={styles.photoLabel}>
          <Text style={{ fontSize: 11, color: C.text }}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

export const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.bg,
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, color: C.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: C.text,
    backgroundColor: C.surface,
  },
  photo: { backgroundColor: C.placeholder, borderRadius: 12, overflow: 'hidden' },
  photoLabel: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  section: { fontSize: 14, fontWeight: '500', color: C.muted },
  card: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 },
});
