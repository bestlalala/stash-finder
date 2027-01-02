import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion, type CSSStyle } from 'react-native-reanimated';

import { Text, TextInput } from '@/components/text';

import { makeStyles, useColors, type Colors } from '@/theme/theme';
import { CSS_EASE_OUT } from '@/theme/easing';
import { camera, hit, motion, radius, type } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  /** 누르는 중인지에 따라 스타일을 바꾸려면 함수로 넘겨요 */
  style?: StyleProp<ViewStyle> | ((pressed: boolean) => StyleProp<ViewStyle>);
  /** 눌렀을 때 줄어드는 정도. 작은 버튼일수록 조금 더 줄여야 보여요 */
  scaleTo?: number;
  children?: React.ReactNode;
};

/**
 * 누르는 순간 살짝 줄어드는 Pressable. 손을 대자마자 반응해야 눌린 느낌이 나요.
 * 애니메이션은 Reanimated CSS 트랜지션이라 UI 스레드에서 돌아요 (상태는 누를 때·뗄 때 두 번만 바뀜).
 * 동작 줄이기가 켜져 있으면 크기 대신 살짝 흐려지는 걸로만 알려요.
 */
export function PressScale({ style, scaleTo = 0.97, disabled, onPressIn, onPressOut, children, ...rest }: PressScaleProps) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const on = pressed && !disabled;
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={[
        pressMotion.base,
        typeof style === 'function' ? style(on) : style,
        on && (reduced ? pressMotion.dim : { transform: [{ scale: scaleTo }] }),
      ]}>
      {children}
    </AnimatedPressable>
  );
}

const pressMotion: { base: CSSStyle; dim: ViewStyle } = {
  base: {
    transform: [{ scale: 1 }],
    transitionProperty: ['transform', 'opacity', 'backgroundColor'],
    transitionDuration: motion.press,
    transitionTimingFunction: CSS_EASE_OUT,
  },
  dim: { opacity: 0.7 },
};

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
    <PressScale
      accessibilityRole="button"
      aria-disabled={disabled}
      onPress={onPress}
      disabled={disabled}
      style={(pressed) => [
        styles.button,
        buttonSkin(C)[variant],
        variant === 'primary' && pressed && { backgroundColor: C.accentPressed },
        { opacity: disabled ? 0.4 : 1 },
        style,
      ]}>
      <Text style={[styles.buttonText, { color: buttonText(C)[variant] }]}>{label}</Text>
    </PressScale>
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

/** 칩의 보이는 높이 */
const CHIP_H = 40;
const CHIP_SLOP = { top: (hit.min - CHIP_H) / 2, bottom: (hit.min - CHIP_H) / 2 };
/**
 * 칩을 가로 스크롤에 늘어놓을 때 contentContainerStyle에 넣어요.
 * 스크롤 영역이 칩 높이(40px)에 딱 맞으면 위아래로 넓힌 누르는 자리가 잘려서, 그만큼 여백을 둬 48px을 지켜요
 */
export const chipRowInset = { paddingVertical: (hit.min - CHIP_H) / 2 };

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
    <PressScale
      accessibilityRole="button"
      // 고르는 칩은 버튼이라 웹에서 aria-selected를 안 읽어요. '선택됨'을 이름에 붙여요
      accessibilityLabel={onRemove ? `${label} 빼기` : `${label}${selected ? ', 선택됨' : ''}`}
      onPress={onRemove ?? onPress}
      // 보이는 칩은 40px로 날씬하게, 누르는 자리는 위아래로 넓혀 48px을 지켜요
      hitSlop={CHIP_SLOP}
      style={[
        styles.chip,
        selected && { backgroundColor: C.accentSoft, borderColor: C.accent },
      ]}>
      <Text style={[styles.chipText, selected && { color: C.accentPressed, fontWeight: '700' }]}>
        {label}
        {onRemove ? '  ×' : ''}
      </Text>
    </PressScale>
  );
}

/**
 * 태그 칩 + 더하기 칸.
 * 적어 둔 글자는 [추가]·완료 키뿐 아니라 칸을 벗어나거나 화면을 떠날 때도 태그로 들어가요.
 * (적고 바로 다음 버튼을 눌러도 잃어버리지 않게)
 */
export function TagEditor({
  tags,
  onChange,
  placeholder = '물건 이름 적기 (예: 선풍기)',
  autoFocus,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  /** 열자마자 입력칸에 커서를 둬요 (이름을 적으러 들어왔을 때) */
  autoFocus?: boolean;
}) {
  const C = useColors();
  const styles = useStyles();
  const [draft, setDraft] = useState('');
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  // 화면을 떠날 때(언마운트) 마지막 값으로 넣으려고 최신 값을 들고 있어요
  const latest = useRef({ draft, tags, onChange });
  useEffect(() => {
    latest.current = { draft, tags, onChange };
  });

  function commit() {
    const { draft: text, tags: current, onChange: change } = latest.current;
    const v = text.trim();
    latest.current.draft = '';
    setDraft('');
    // 한글 조합 중인 글자가 남지 않게 입력칸도 직접 비워요
    inputRef.current?.clear();
    if (v && !current.includes(v)) change([...current, v]);
  }

  useEffect(() => () => commit(), []);

  return (
    <View style={{ gap: 8 }}>
      {tags.length > 0 ? (
        <View style={styles.wrap}>
          {tags.map((t) => (
            <Chip key={t} label={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          ref={inputRef}
          value={draft}
          onChangeText={(text) => {
            latest.current.draft = text;
            setDraft(text);
          }}
          placeholder={placeholder}
          placeholderTextColor={C.muted}
          autoFocus={autoFocus}
          accessibilityLabel="태그 더하기"
          style={[styles.input, { flex: 1, minHeight: hit.min }]}
          returnKeyType="done"
          onSubmitEditing={commit}
          onBlur={commit}
          // 엔터: 태그로 넣고 키보드를 내려요
          submitBehavior="blurAndSubmit"
        />
        <Button label="추가" variant="soft" disabled={!draft.trim()} onPress={commit} style={{ minHeight: hit.min, paddingHorizontal: 18 }} />
      </View>
    </View>
  );
}

/**
 * 사진이 늦게 읽히면 툭 나타나지 않게 짧게 흐려지며 보여요. 이미 메모리에 있으면 바로 보여요.
 * 웹은 expo-image가 '메모리에 있으면 건너뛰기'를 몰라서 볼 때마다 흐려져요. 그래서 웹에서는 안 써요.
 */
export const photoTransition =
  Platform.OS === 'web' ? null : ({ duration: motion.photo, effect: 'cross-dissolve', skipOnCacheHit: 'memory' } as const);

export function Photo({ uri, label, size, style }: { uri: string | null; label?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const box = size ? { width: size, height: size } : null;
  return (
    <View style={[styles.photo, box, style]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={photoTransition} />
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
    minHeight: CHIP_H,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.surface,
    justifyContent: 'center',
  },
  chipText: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: C.text },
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
    backgroundColor: camera.tag,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  photoLabelText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: camera.text },
  section: { ...type.caption, fontWeight: '700', color: C.textSub },
  card: { backgroundColor: C.surface, borderRadius: radius.card, borderWidth: 1, borderColor: C.line, padding: 20, gap: 12 },
}),
);
