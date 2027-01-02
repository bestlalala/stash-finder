import { useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { FixedText } from '@/components/text';
import { cameraZoomFor, clampZoom, pinchZoom, ZOOM_STEP } from '@/lib/camera-zoom';
import { camera, hit } from '@/theme/tokens';

import { PressScale } from './ui';

/** 웹 브라우저는 카메라 확대를 못 하는 곳이 많아서, 눌러도 안 변하는 버튼을 두지 않아요 */
const SUPPORTED = Platform.OS !== 'web';

const distanceOf = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : null;
};

/** 카메라 확대·축소: 두 손가락으로 벌리거나, 한 손일 때는 − / + 버튼으로 */
export function useCameraZoom() {
  const [level, setLevel] = useState(0);
  // PanResponder는 한 번만 만들어서, 최신 값은 ref로 읽어요
  const latest = useRef(level);
  useEffect(() => {
    latest.current = level;
  });
  const start = useRef<{ level: number; distance: number } | null>(null);

  // 핸들러는 터치 이벤트가 올 때만 ref를 읽어요 (렌더 중엔 안 읽어요)
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const two = (e: GestureResponderEvent) => e.nativeEvent.touches.length === 2;
    const end = () => {
      start.current = null;
    };
    return PanResponder.create({
      // 손가락이 − / + 버튼 위에서 시작해도 벌리기가 먼저예요
      onMoveShouldSetPanResponderCapture: two,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (e) => {
        const distance = two(e) ? distanceOf(e) : null;
        // 한 손가락을 떼면 끝. 다시 대면 그때 거리부터 새로 재요
        if (!distance) return end();
        if (!start.current) start.current = { level: latest.current, distance };
        setLevel(pinchZoom(start.current.level, start.current.distance, distance));
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  });

  return {
    level,
    setLevel,
    zoom: cameraZoomFor(level, Platform.OS),
    panHandlers: SUPPORTED ? pan.panHandlers : undefined,
  };
}

/** 카메라 영역 아래쪽 가운데의 − ▬▬ + */
export function ZoomControl({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  if (!SUPPORTED) return null;
  const now = `지금 ${Math.round(level * 100)}%`;
  const button = (glyph: string, label: string, delta: number, disabled: boolean) => (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${now}`}
      disabled={disabled}
      onPress={() => onChange(clampZoom(level + delta))}
      scaleTo={0.92}
      style={[s.button, disabled && { opacity: 0.4 }]}>
      <FixedText style={s.glyph}>{glyph}</FixedText>
    </PressScale>
  );
  return (
    <View pointerEvents="box-none" style={s.wrap}>
      <View style={s.pill}>
        {button('－', '축소', -ZOOM_STEP, level <= 0)}
        <View aria-hidden style={s.track}>
          <View style={[s.fill, { width: `${level * 100}%` }]} />
        </View>
        {button('＋', '확대', ZOOM_STEP, level >= 1)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 12, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', borderRadius: hit.min / 2, backgroundColor: camera.tag },
  button: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  glyph: { color: camera.text, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  track: { width: 72, height: 4, borderRadius: 2, backgroundColor: camera.track, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: camera.text },
});
