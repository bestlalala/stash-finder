import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View, useColorScheme } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { tapPin, tapSuccess } from '@/lib/haptics';
import {
  SPARKLE_SPECS,
  footAnchorOffsetY,
  groundShadow,
  nextBlinkDelay,
  nextComboCount,
  squashScaleX,
  type MungExpression,
  type MungMood,
  type SparkleSpec,
} from '@/lib/mung-mood';
import { mung as M } from '@/theme/tokens';

/*
 * 3D 마스코트 뭉치.
 * 펠트 양모 질감의 3D 뭉치(표정 4종) + 독립적으로 떠서 반응하는 3D 토마토 핀을
 * Reanimated UI 스레드에서 움직여요 (프레임마다 React 리렌더 없음).
 * - 처음 보일 때 통통 뛰어 들어와 뿅 하고 인사해요 (핀도 위에서 톡 떨어져요).
 * - 가만히 있을 땐 엇박자 호흡·살짝 갸웃·자연스러운 눈 깜빡임·말풍선 쪽 곁눈질이 이어져요.
 * - 누르는 순간 폭신하게 눌렸다가 떼면 콩 뛰며 웃고, 3연타하면 빙그르르 돌아요. 길게 누르면 쓰다듬기에 부비부비해요.
 * - 화면이 안 보이거나 앱이 뒤로 가면 루프를 멈추고, 동작 줄이기가 켜져 있으면 정지 모습만 보여요.
 */

const IMG_IDLE = require('../../assets/images/mung/mung-idle.png');
const IMG_BLINK = require('../../assets/images/mung/mung-blink.png');
const IMG_HAPPY = require('../../assets/images/mung/mung-happy.png');
const IMG_CURIOUS = require('../../assets/images/mung/mung-curious.png');
const IMG_PIN = require('../../assets/images/mung/mung-pin.png');

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const SPRING_BOUNCE = { duration: 480, dampingRatio: 0.56 };
const SPRING_SETTLE = { duration: 400, dampingRatio: 0.78 };
const SPRING_PIN = { duration: 520, dampingRatio: 0.52 };

type Props = {
  size?: number;
  mood?: MungMood;
};

export function Mung({ size = 96, mood = 'calm' }: Props) {
  const reduced = useReducedMotion();
  const dark = useColorScheme() === 'dark';

  // 화면 포커스·포그라운드가 아닐 땐 무한 애니메이션과 타이머를 멈춰 배터리를 아껴요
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
  const active = !reduced && focused && foreground;

  const baseExpr: MungExpression = mood === 'curious' ? 'curious' : 'idle';
  const [face, setFace] = useState<MungExpression>(baseExpr);
  const baseExprRef = useRef<MungExpression>(baseExpr);

  // --- UI 스레드 공유 값들 ---
  const enterOpacity = useSharedValue(reduced ? 1 : 0);
  const enterX = useSharedValue(reduced ? 0 : -52);
  const enterRot = useSharedValue(reduced ? 0 : -22);
  const jumpY = useSharedValue(0);
  const sqY = useSharedValue(1);
  const spinDeg = useSharedValue(0);
  const petTilt = useSharedValue(0);
  const breath = useSharedValue(0);
  const sway = useSharedValue(0);
  const glanceLean = useSharedValue(mood === 'curious' ? 3.5 : 0);

  // 독립 3D 토마토 핀
  const pinFloat = useSharedValue(0);
  const pinDropY = useSharedValue(reduced ? 0 : -28);
  const pinOpacity = useSharedValue(reduced ? 1 : 0);
  const pinKickY = useSharedValue(0);
  const pinKickRot = useSharedValue(0);
  const pinKickScale = useSharedValue(1);
  const pinAura = useSharedValue(0);

  // 반짝이·먼지 파티클 (0 → 1)
  const fx = useSharedValue(0);
  const fxBoost = useSharedValue(1);
  // 동작 줄이기 탭 피드백용 투명도
  const reducedDim = useSharedValue(1);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);
  const later = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current = timers.current.filter((t) => t !== id);
      fn();
    }, ms);
    timers.current.push(id);
    return id;
  }, []);

  const exprLockUntil = useRef(0);
  const holdHappy = useCallback(
    (ms: number) => {
      exprLockUntil.current = Date.now() + ms;
      setFace('happy');
      later(ms, () => {
        if (Date.now() >= exprLockUntil.current - 16) {
          setFace(baseExprRef.current);
        }
      });
    },
    [later],
  );

  const burstFx = useCallback(
    (boost = 1) => {
      fxBoost.set(boost);
      fx.set(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: 560, easing: EASE_OUT }),
        ),
      );
    },
    [fx, fxBoost],
  );

  // 기분이 바뀌면 기본 표정과 고개 기울기를 맞춰요
  useEffect(() => {
    baseExprRef.current = baseExpr;
    if (Date.now() >= exprLockUntil.current) {
      setFace(baseExpr);
    }
    glanceLean.set(
      reduced ? 0 : withSpring(mood === 'curious' ? 3.8 : 0, SPRING_SETTLE),
    );
  }, [baseExpr, mood, reduced, glanceLean]);

  // --- 최초 등장: 왼쪽에서 통통 뛰어 들어와 착지 스쿼시 → 뿅 인사 + 토마토 핀 드롭 ---
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current) return;
    entered.current = true;
    if (reduced) {
      enterOpacity.set(1);
      enterX.set(0);
      enterRot.set(0);
      pinDropY.set(0);
      pinOpacity.set(1);
      return;
    }

    enterOpacity.set(withTiming(1, { duration: 180, easing: EASE_OUT }));
    enterX.set(withSpring(0, { duration: 540, dampingRatio: 0.72 }));
    enterRot.set(
      withSequence(
        withTiming(11, { duration: 220, easing: EASE_OUT }),
        withTiming(-5, { duration: 160, easing: EASE_IN_OUT }),
        withSpring(0, SPRING_SETTLE),
      ),
    );
    // 첫 작은 깡총 → 착지 스쿼시 → 뿅 인사 점프!
    jumpY.set(
      withSequence(
        withTiming(-16, { duration: 150, easing: EASE_OUT }),
        withTiming(0, { duration: 150, easing: EASE_IN_OUT }),
        withDelay(
          90,
          withSequence(
            withTiming(-22, { duration: 185, easing: EASE_OUT }),
            withSpring(0, SPRING_BOUNCE),
          ),
        ),
      ),
    );
    sqY.set(
      withSequence(
        withDelay(270, withTiming(0.84, { duration: 110, easing: EASE_OUT })),
        withTiming(1.13, { duration: 160, easing: EASE_OUT }),
        withTiming(0.87, { duration: 140, easing: EASE_IN_OUT }),
        withSpring(1, SPRING_BOUNCE),
      ),
    );
    // 3D 토마토 핀: 뭉치가 뿅 뛰는 박자에 맞춰 위에서 톡 떨어져요
    pinOpacity.set(withDelay(320, withTiming(1, { duration: 160, easing: EASE_OUT })));
    pinDropY.set(withDelay(320, withSpring(0, SPRING_PIN)));
    pinKickRot.set(
      withDelay(
        340,
        withSequence(
          withTiming(16, { duration: 140, easing: EASE_OUT }),
          withSpring(0, SPRING_PIN),
        ),
      ),
    );

    later(380, () => {
      holdHappy(760);
      burstFx(1);
    });
  }, [
    reduced,
    enterOpacity,
    enterX,
    enterRot,
    jumpY,
    sqY,
    pinOpacity,
    pinDropY,
    pinKickRot,
    later,
    holdHappy,
    burstFx,
  ]);

  // --- 살아있는 대기 모션 (호흡 · 갸웃 · 토마토 핀 플로팅 · 계절 반짝임) ---
  useEffect(() => {
    if (!active) {
      cancelAnimation(breath);
      cancelAnimation(sway);
      cancelAnimation(pinFloat);
      cancelAnimation(pinAura);
      breath.set(0);
      sway.set(0);
      pinFloat.set(0);
      pinAura.set(0);
      return;
    }

    breath.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1550, easing: EASE_IN_OUT }),
          withTiming(0, { duration: 1550, easing: EASE_IN_OUT }),
        ),
        -1,
        false,
      ),
    );
    // 호흡(3.1초)과 다른 주기(4.4초)로 흔들려 기계적이지 않아요
    sway.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2200, easing: EASE_IN_OUT }),
          withTiming(-1, { duration: 2200, easing: EASE_IN_OUT }),
        ),
        -1,
        false,
      ),
    );
    pinFloat.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1250, easing: EASE_IN_OUT }),
          withTiming(0, { duration: 1250, easing: EASE_IN_OUT }),
        ),
        -1,
        false,
      ),
    );
    if (mood === 'season') {
      pinAura.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1200, easing: EASE_IN_OUT }),
            withTiming(0, { duration: 1200, easing: EASE_IN_OUT }),
          ),
          -1,
          false,
        ),
      );
    } else {
      pinAura.set(0);
    }

    return () => {
      cancelAnimation(breath);
      cancelAnimation(sway);
      cancelAnimation(pinFloat);
      cancelAnimation(pinAura);
    };
  }, [active, mood, breath, sway, pinFloat, pinAura]);

  // --- 자연스러운 눈 깜빡임 & 가끔 말풍선 쪽으로 곁눈질 ---
  useEffect(() => {
    if (!active) {
      clearTimers();
      return;
    }
    let alive = true;
    let blinkCount = 0;

    const scheduleNext = () => {
      if (!alive) return;
      const { delayMs, doubleBlink } = nextBlinkDelay(Math.random);
      later(delayMs, () => {
        if (!alive) return;
        if (Date.now() < exprLockUntil.current) {
          scheduleNext();
          return;
        }
        blinkCount += 1;
        // 가끔 말풍선 쪽을 호기심 있게 힐끗 쳐다봐요
        if (baseExprRef.current === 'idle' && blinkCount % 3 === 0) {
          setFace('curious');
          glanceLean.set(withSpring(4.2, SPRING_SETTLE));
          later(1350, () => {
            if (!alive) return;
            if (Date.now() >= exprLockUntil.current) setFace(baseExprRef.current);
            glanceLean.set(withSpring(0, SPRING_SETTLE));
            scheduleNext();
          });
          return;
        }

        setFace('blink');
        later(125, () => {
          if (!alive) return;
          if (Date.now() >= exprLockUntil.current) setFace(baseExprRef.current);
          if (doubleBlink) {
            later(110, () => {
              if (!alive || Date.now() < exprLockUntil.current) {
                scheduleNext();
                return;
              }
              setFace('blink');
              later(115, () => {
                if (!alive) return;
                if (Date.now() >= exprLockUntil.current) setFace(baseExprRef.current);
                scheduleNext();
              });
            });
          } else {
            scheduleNext();
          }
        });
      });
    };

    scheduleNext();
    return () => {
      alive = false;
      clearTimers();
    };
  }, [active, glanceLean, later, clearTimers]);

  // --- 터치 인터랙션: 누를 때 폭신 스쿼시 → 떼면 콩 점프(3연타 빙그르르) / 길게 누르면 쓰다듬기 ---
  const comboRef = useRef({ count: 0, at: 0 });
  const pettingRef = useRef(false);

  const onPressIn = () => {
    if (reduced) {
      reducedDim.set(withTiming(0.82, { duration: 100 }));
      return;
    }
    pettingRef.current = false;
    sqY.set(withTiming(0.85, { duration: 100, easing: EASE_OUT }));
  };

  const onLongPress = () => {
    if (reduced) {
      holdHappy(850);
      tapPin();
      return;
    }
    pettingRef.current = true;
    tapPin();
    exprLockUntil.current = Date.now() + 2500;
    setFace('happy');
    sqY.set(withSpring(0.87, SPRING_SETTLE));
    petTilt.set(
      withRepeat(
        withSequence(
          withTiming(-6.5, { duration: 130, easing: EASE_IN_OUT }),
          withTiming(6.5, { duration: 130, easing: EASE_IN_OUT }),
        ),
        -1,
        true,
      ),
    );
    pinKickRot.set(
      withRepeat(
        withSequence(
          withTiming(12, { duration: 140, easing: EASE_IN_OUT }),
          withTiming(-10, { duration: 140, easing: EASE_IN_OUT }),
        ),
        -1,
        true,
      ),
    );
  };

  const onPressOut = () => {
    if (reduced) {
      reducedDim.set(withTiming(1, { duration: 120 }));
      return;
    }
    if (pettingRef.current) {
      pettingRef.current = false;
      cancelAnimation(petTilt);
      cancelAnimation(pinKickRot);
      petTilt.set(withSpring(0, SPRING_SETTLE));
      pinKickRot.set(withSpring(0, SPRING_PIN));
      sqY.set(withSpring(1, SPRING_BOUNCE));
      holdHappy(480);
      burstFx(0.9);
      return;
    }
    // 손가락이 영역 밖으로 밀려 취소된 경우에도 원래 크기로 복원해요
    sqY.set(withSpring(1, SPRING_SETTLE));
  };

  const onPress = () => {
    if (pettingRef.current) return;
    if (reduced) {
      holdHappy(720);
      tapPin();
      return;
    }
    const now = Date.now();
    const next = nextComboCount(comboRef.current.count, comboRef.current.at, now);
    comboRef.current = { count: next.count, at: now };

    if (next.triggered) {
      // 3연타 이스터에그: 높이 뿅 + 360도 빙그르르 + 큰 반짝이 + 성공 햅틱!
      tapSuccess();
      holdHappy(1050);
      burstFx(1.35);
      jumpY.set(
        withSequence(
          withTiming(-28, { duration: 220, easing: EASE_OUT }),
          withSpring(0, SPRING_BOUNCE),
        ),
      );
      sqY.set(
        withSequence(
          withTiming(1.16, { duration: 170, easing: EASE_OUT }),
          withTiming(0.84, { duration: 160, easing: EASE_IN_OUT }),
          withSpring(1, SPRING_BOUNCE),
        ),
      );
      spinDeg.set(0);
      spinDeg.set(withTiming(360, { duration: 480, easing: EASE_OUT }));
      pinKickY.set(
        withDelay(
          45,
          withSequence(
            withTiming(-24, { duration: 200, easing: EASE_OUT }),
            withSpring(0, SPRING_PIN),
          ),
        ),
      );
      pinKickScale.set(
        withDelay(
          45,
          withSequence(
            withTiming(1.25, { duration: 160, easing: EASE_OUT }),
            withSpring(1, SPRING_PIN),
          ),
        ),
      );
      pinKickRot.set(
        withDelay(
          45,
          withSequence(
            withTiming(-32, { duration: 190, easing: EASE_OUT }),
            withSpring(0, SPRING_PIN),
          ),
        ),
      );
      return;
    }

    // 일반 탭: 콩 점프 + 웃음 + 토마토 핀 팔로우스루
    tapPin();
    holdHappy(780);
    burstFx(1);
    jumpY.set(
      withSequence(
        withTiming(-20, { duration: 175, easing: EASE_OUT }),
        withSpring(0, SPRING_BOUNCE),
      ),
    );
    sqY.set(
      withSequence(
        withTiming(1.13, { duration: 140, easing: EASE_OUT }),
        withTiming(0.87, { duration: 145, easing: EASE_IN_OUT }),
        withSpring(1, SPRING_BOUNCE),
      ),
    );
    pinKickY.set(
      withDelay(
        50,
        withSequence(
          withTiming(-16, { duration: 175, easing: EASE_OUT }),
          withSpring(0, SPRING_PIN),
        ),
      ),
    );
    pinKickScale.set(
      withDelay(
        50,
        withSequence(
          withTiming(1.16, { duration: 150, easing: EASE_OUT }),
          withSpring(1, SPRING_PIN),
        ),
      ),
    );
    pinKickRot.set(
      withDelay(
        50,
        withSequence(
          withTiming(18, { duration: 155, easing: EASE_OUT }),
          withSpring(0, SPRING_PIN),
        ),
      ),
    );
  };

  // --- UI 스레드 애니메이션 스타일 ---
  const charSize = Math.round(size * 0.94);
  const stageHeight = Math.round(size * 1.1);
  const pinSize = Math.round(size * 0.36);

  const bodyStyle = useAnimatedStyle(() => {
    const sy = sqY.get() * (1 + breath.get() * 0.038);
    const sx = squashScaleX(sy);
    const anchorY = footAnchorOffsetY(charSize, sy, 0.94);
    const deg = enterRot.get() + sway.get() * 2.4 + glanceLean.get() + petTilt.get() + spinDeg.get();
    return {
      opacity: enterOpacity.get() * reducedDim.get(),
      transform: [
        { translateX: enterX.get() },
        { translateY: jumpY.get() + anchorY },
        { rotate: `${deg}deg` },
        { scaleX: sx },
        { scaleY: sy },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const sy = sqY.get() * (1 + breath.get() * 0.038);
    const sx = squashScaleX(sy);
    const sh = groundShadow(jumpY.get(), sx);
    return {
      opacity: enterOpacity.get() * sh.opacity,
      transform: [{ translateX: enterX.get() }, { scaleX: sh.scaleX }],
    };
  });

  // 토마토 핀: 뭉치 머리 오른쪽 위에 콕! 꽂혀 같이 움직이면서 한 박자 늦게 통통 반응해요
  const pinStyle = useAnimatedStyle(() => {
    const floatY = interpolate(pinFloat.get(), [0, 1], [-1.8, 1.2]);
    const floatRot = interpolate(pinFloat.get(), [0, 1], [19, 25]);
    return {
      opacity: pinOpacity.get(),
      transform: [
        { translateY: pinDropY.get() + floatY + pinKickY.get() },
        { rotate: `${floatRot + pinKickRot.get()}deg` },
        { scale: pinKickScale.get() },
      ],
    };
  });

  const pinAuraStyle = useAnimatedStyle(() => ({
    opacity: mood === 'season' ? interpolate(pinAura.get(), [0, 1], [0.18, 0.55]) : 0,
    transform: [{ scale: interpolate(pinAura.get(), [0, 1], [0.85, 1.32]) }],
  }));

  const haloSize = Math.round(size * 0.84);

  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={320}
      pressRetentionOffset={18}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[s.stage, { width: size, height: stageHeight }]}>
      {/* 은은한 따뜻한 배경 원 */}
      <View
        pointerEvents="none"
        style={[
          s.halo,
          {
            width: haloSize,
            height: haloSize,
            borderRadius: haloSize / 2,
            bottom: 8,
            backgroundColor: dark ? M.haloDark : M.haloLight,
          },
        ]}
      />

      {/* 반짝이·먼지 파티클 (UI 스레드) */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {SPARKLE_SPECS.map((spec, idx) => (
          <SparkleParticle
            key={idx}
            spec={spec}
            progress={fx}
            boost={fxBoost}
            originX={size * 0.5}
            originY={stageHeight * 0.48}
            radius={size * 0.62}
          />
        ))}
      </View>

      {/* 바닥 접촉 그림자 */}
      <Animated.View
        pointerEvents="none"
        style={[
          s.shadow,
          {
            width: size * 0.56,
            height: 9,
            borderRadius: 5,
            bottom: 5,
            backgroundColor: dark ? M.shadowDark : M.shadowLight,
          },
          shadowStyle,
        ]}
      />

      {/* 뭉치 본체 + 머리 오른쪽 위에 콕! 꽂히는 토마토 핀 (한 몸처럼 움직이며 핀은 스프링 팔로우스루) */}
      <Animated.View pointerEvents="none" style={[{ width: charSize, height: charSize, marginBottom: 6, overflow: 'visible' }, bodyStyle]}>
        {/* 토마토 핀을 본체 뒤에 살짝 끼워 넣어 머리 솜털 사이에 콕 꽂힌 느낌을 만들어요 */}
        <Animated.View
          pointerEvents="none"
          style={[
            s.pinWrap,
            {
              width: pinSize,
              height: pinSize,
              right: Math.round(charSize * 0.04),
              top: -Math.round(charSize * 0.08),
            },
            pinStyle,
          ]}>
          <Animated.View
            style={[
              s.pinAura,
              {
                width: pinSize * 1.18,
                height: pinSize * 1.18,
                borderRadius: pinSize * 0.59,
                backgroundColor: M.sparkleGold,
              },
              pinAuraStyle,
            ]}
          />
          <Image source={IMG_PIN} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} cachePolicy="memory" />
        </Animated.View>

        <Image source={IMG_IDLE} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} cachePolicy="memory" />
        <View style={[StyleSheet.absoluteFill, { opacity: face === 'blink' ? 1 : 0 }]}>
          <Image source={IMG_BLINK} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} cachePolicy="memory" />
        </View>
        <View style={[StyleSheet.absoluteFill, { opacity: face === 'happy' ? 1 : 0 }]}>
          <Image source={IMG_HAPPY} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} cachePolicy="memory" />
        </View>
        <View style={[StyleSheet.absoluteFill, { opacity: face === 'curious' ? 1 : 0 }]}>
          <Image source={IMG_CURIOUS} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} cachePolicy="memory" />
        </View>
      </Animated.View>
    </Pressable>
  );
}

function SparkleParticle({
  spec,
  progress,
  boost,
  originX,
  originY,
  radius,
}: {
  spec: SparkleSpec;
  progress: SharedValue<number>;
  boost: SharedValue<number>;
  originX: number;
  originY: number;
  radius: number;
}) {
  const rad = (spec.angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * radius * spec.distance;
  const dy = Math.sin(rad) * radius * spec.distance;
  const fill =
    spec.tint === 'gold' ? M.sparkleGold : spec.tint === 'pin' ? M.sparklePin : M.sparkleCream;

  const animStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const b = boost.get();
    const opacity = p <= 0.01 || p >= 0.99 ? 0 : interpolate(p, [0, 0.16, 0.65, 1], [0, 1, 0.85, 0], 'clamp');
    const travel = interpolate(p, [0, 1], [0.22, 1.05 * b], 'clamp');
    const sc = interpolate(p, [0, 0.28, 1], [0.4, 1.08 * b, 0.45], 'clamp');
    const rot = interpolate(p, [0, 1], [-18, 42], 'clamp');
    return {
      opacity,
      transform: [
        { translateX: dx * travel },
        { translateY: dy * travel },
        { rotate: `${rot}deg` },
        { scale: sc },
      ],
    };
  });

  const half = spec.size / 2;
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: originX - half,
          top: originY - half,
          width: spec.size,
          height: spec.size,
        },
        animStyle,
      ]}>
      {spec.kind === 'star' ? (
        <Svg width={spec.size} height={spec.size} viewBox="0 0 24 24">
          <Path
            d="M12 1.5 C13.1 8.1 15.9 10.9 22.5 12 C15.9 13.1 13.1 15.9 12 22.5 C10.9 15.9 8.1 13.1 1.5 12 C8.1 10.9 10.9 8.1 12 1.5 Z"
            fill={fill}
          />
        </Svg>
      ) : (
        <View style={{ width: spec.size, height: spec.size, borderRadius: half, backgroundColor: fill }} />
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  halo: {
    position: 'absolute',
  },
  shadow: {
    position: 'absolute',
  },
  pinWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinAura: {
    position: 'absolute',
  },
});
