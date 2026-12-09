import { useColorScheme } from 'react-native';

import { dark, light, type Palette } from './tokens';

/** 화면 코드가 쓰는 색 이름: 토큰 + 예전 이름(muted, chip, warnSoft …)을 같은 역할로 이어 둔 것 */
function withAliases(p: Palette) {
  return {
    ...p,
    muted: p.textSub,
    placeholder: p.sunk,
    chip: p.sunk,
    // 지금 앱에서 warn*은 '위치 미정·아직 안 정함' 뜻이라 pending 색을 쓴다
    warnSoft: p.pendingBg,
    warnText: p.pendingFg,
    danger: p.warnFg,
  };
}

export type Colors = ReturnType<typeof withAliases>;
export type Scheme = 'light' | 'dark';

const COLORS: Record<Scheme, Colors> = { light: withAliases(light), dark: withAliases(dark) };

export function useScheme(): Scheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** 지금 시스템 설정(라이트/다크)에 맞는 색 */
export function useColors(): Colors {
  return COLORS[useScheme()];
}

/**
 * 라이트·다크 스타일을 한 번씩만 만들어 두고, 지금 모드에 맞는 쪽을 돌려주는 훅을 만든다.
 *   const useS = makeStyles((C) => ({ box: { backgroundColor: C.surface } }));
 *   function Foo() { const s = useS(); ... }
 */
export function makeStyles<T>(build: (C: Colors) => T): () => T {
  const built: Record<Scheme, T> = { light: build(COLORS.light), dark: build(COLORS.dark) };
  return function useThemedStyles() {
    return built[useScheme()];
  };
}
