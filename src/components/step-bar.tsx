import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { makeStyles, useColors } from '@/theme/theme';
import { camera, type } from '@/theme/tokens';

/**
 * 기록은 세 단계예요: 물건 찍기 → 넣기 → 위치 찍기.
 * 위치 고르기(places/pick)는 위치 찍기 안에서 여는 화면이라 같은 3단계로 보여요. 저장 화면은 끝난 뒤라 단계가 없어요.
 */
export const RECORD_STEPS = ['물건', '넣기', '위치'] as const;
export type RecordStep = 1 | 2 | 3;

/**
 * 기록 흐름 맨 위의 단계 표시. 막대 색만이 아니라 "2/3 · 넣기"처럼 글자로도 알려줘요.
 * tone: camera는 늘 어두운 카메라 화면, paper는 종이색 화면
 */
export function StepBar({ step, tone }: { step: RecordStep; tone: 'camera' | 'paper' }) {
  const C = useColors();
  const s = useS();
  const done = tone === 'camera' ? camera.text : C.text;
  const todo = tone === 'camera' ? camera.track : C.line;
  const text = tone === 'camera' ? camera.textSub : C.textSub;
  return (
    <View
      style={s.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${RECORD_STEPS.length}단계 중 ${step}단계, ${RECORD_STEPS[step - 1]}`}>
      <View style={s.bars}>
        {RECORD_STEPS.map((name, i) => (
          <View key={name} style={[s.bar, { backgroundColor: i < step ? done : todo }]} />
        ))}
      </View>
      <Text style={[s.text, { color: text }]}>
        {step}/{RECORD_STEPS.length} · {RECORD_STEPS[step - 1]}
      </Text>
    </View>
  );
}

const useS = makeStyles(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    bars: { flexDirection: 'row', gap: 4 },
    bar: { width: 22, height: 4, borderRadius: 2 },
    text: { ...type.caption, fontWeight: '600' },
  }),
);
