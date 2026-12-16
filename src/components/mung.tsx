import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

import { tapPin } from '@/lib/haptics';
import { createMung, DUST_COUNT, RAY_COUNT, STEP, type MungFrame } from '@/lib/mung-engine';
import { mung as M } from '@/theme/tokens';

/*
 * 마스코트 뭉치. 매 프레임 엔진(lib/mung-engine.ts)이 계산한 모양을 SVG로 그려요.
 * - 처음 보일 때 데굴데굴 굴러와서 뿅 하고 일어나요. 그다음엔 숨 쉬고 깜빡이고 두리번거려요.
 * - 누르면 웅크렸다 콩 뛰어요.
 * - 화면이 안 보이거나 앱이 뒤로 가면 멈춰요. 가만히 있을 땐 초당 30번만 다시 그려요.
 * - 동작 줄이기가 켜져 있으면 움직이지 않고 서 있는 모습만 보여요.
 * 꾸밈 그림이라 읽기 도구에서는 숨겨요. 하는 말은 옆 말풍선 글자로 읽어 줘요.
 */

type Props = { width: number; height: number };

const IDLE_FPS = 30;

export function Mung({ width, height }: Props) {
  const reduced = useReducedMotion();
  // 몸 크기와 서 있을 자리. 위로 뛸 자리와 더듬이 자리를 남겨요
  const R = Math.round(Math.min(width * 0.32, height * 0.28));
  const ground = height - R * 0.12;
  const [m] = useState(() => {
    const e = createMung({ R, ground, x: width / 2 });
    if (reduced) e.run(1);
    else e.hello(-R * 1.6);
    return e;
  });
  const [frame, setFrame] = useState<MungFrame>(() => m.frame());

  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  const playing = !reduced && focused && foreground;
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) {
      last.current = null;
      return;
    }
    let raf = 0;
    let acc = 0;
    let sinceDraw = 0;
    const loop = (now: number) => {
      if (last.current == null) last.current = now;
      // 오래 멈췄다 돌아와도 한꺼번에 몰아서 계산하지 않아요
      const dt = Math.min(0.1, (now - last.current) / 1000);
      last.current = now;
      acc += dt;
      sinceDraw += dt;
      while (acc >= STEP) {
        m.tick(STEP);
        acc -= STEP;
      }
      if (!m.settled() || sinceDraw >= 1 / IDLE_FPS) {
        setFrame(m.frame());
        sinceDraw = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, m]);

  const poke = () => {
    if (reduced) return;
    m.poke();
    tapPin();
  };

  // 선 두께는 몸 크기에 맞춰요. 너무 가늘면 작은 화면에서 흐려 보여요
  const k = Math.max(0.42, R / 60);
  const a = (key: string) => frame[key] as object;

  return (
    <Pressable
      onPress={poke}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {Array.from({ length: RAY_COUNT }, (_, i) => (
          <Line key={`r${i}`} {...a(`ray${i}`)} stroke={M.ray} strokeWidth={5 * k} strokeLinecap="round" />
        ))}
        <Ellipse {...a('shadow')} fill={M.shadow} />
        <Ellipse {...a('footL')} fill={M.furShade} stroke={M.ink} strokeWidth={2.6 * k} />
        <Ellipse {...a('footR')} fill={M.furShade} stroke={M.ink} strokeWidth={2.6 * k} />
        <Path {...a('armL')} fill="none" stroke={M.ink} strokeWidth={3.2 * k} strokeLinecap="round" />
        <Circle {...a('handL')} fill={M.fur} stroke={M.ink} strokeWidth={2.2 * k} />
        <Path {...a('armR')} fill="none" stroke={M.ink} strokeWidth={3.2 * k} strokeLinecap="round" />
        <G {...a('pin')}>
          <Path
            d="M0 8 C-3 -2 -10 -7 -10 -16 A10 10 0 1 1 10 -16 C10 -7 3 -2 0 8 Z"
            fill={M.pin}
            stroke={M.ink}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={0} cy={-16} r={3.6} fill={M.pinDot} />
        </G>
        <Circle {...a('handR')} fill={M.fur} stroke={M.ink} strokeWidth={2.2 * k} />
        <Path {...a('furBack')} fill={M.furShade} />
        <Path {...a('fur')} fill={M.fur} stroke={M.ink} strokeWidth={3 * k} strokeLinejoin="round" />
        <Ellipse {...a('light')} fill={M.furLight} />
        {[0, 1, 2].map((i) => (
          <Path key={`m${i}`} {...a(`mark${i}`)} fill="none" stroke={M.furShade} strokeWidth={2 * k} strokeLinecap="round" />
        ))}
        {(['L', 'R'] as const).map((e) => (
          <G key={e}>
            <Ellipse {...a(`eye${e}`)} fill={M.eye} />
            <Ellipse {...a(`hl${e}`)} fill="#FFFFFF" />
            <Path {...a(`lid${e}`)} fill="none" stroke={M.eye} strokeWidth={2.8 * k} strokeLinecap="round" />
          </G>
        ))}
        <Path {...a('mouthW')} fill="none" stroke={M.eye} strokeWidth={2.4 * k} strokeLinecap="round" strokeLinejoin="round" />
        <Path {...a('mouthO')} fill={M.mouth} stroke={M.eye} strokeWidth={2.2 * k} strokeLinejoin="round" />
        <Ellipse {...a('chL')} fill={M.cheek} fillOpacity={0.9} />
        <Ellipse {...a('chR')} fill={M.cheek} fillOpacity={0.9} />
        <Path {...a('ant')} fill="none" stroke={M.ink} strokeWidth={2.8 * k} strokeLinecap="round" />
        {Array.from({ length: DUST_COUNT }, (_, i) => (
          <Circle key={`d${i}`} {...a(`d${i}`)} fill={M.dust} />
        ))}
      </Svg>
    </Pressable>
  );
}
