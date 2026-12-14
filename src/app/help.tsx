import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MapPin } from '@/components/onboarding-art';
import { ScreenHeader } from '@/components/screen-header';
import { ArtStrip, ArtTile, type ArtKey } from '@/components/step-art';
import { Button, SectionTitle } from '@/components/ui';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, radius } from '@/theme/tokens';

type HelpTopic = 'record' | 'location' | 'later' | 'search' | 'places' | 'ai' | 'data';

type Step = { text: string; art: ArtKey };
/** art: 단계가 없는 항목 위에 보여줄 그림 */
type Section = { id: HelpTopic; q: string; steps?: Step[]; art?: ArtKey; a: string };

const SECTIONS: Section[] = [
  {
    id: 'record',
    q: '물건은 어떻게 기록해요?',
    steps: [
      { text: '홈 오른쪽 아래 + 를 눌러요', art: 'phone-fab' },
      { text: '넣을 물건을 찍어요', art: 'viewfinder' },
      { text: '물건을 넣은 다음, 넣은 곳을 한 장 더 찍어요', art: 'pin-cabinet' },
    ],
    a: '물건 사진은 건너뛰어도 돼요. 열린 선반처럼 한눈에 보이면 위치만 찍으면 돼요. 사진첩에 있는 사진을 골라도 돼요.',
  },
  {
    id: 'location',
    q: '위치는 어떻게 정해요?',
    steps: [
      { text: '위치 찍기 화면 위쪽 ‘위치’를 눌러요', art: 'picker' },
      { text: '방을 고르고, 수납장을 골라요', art: 'rooms' },
      { text: '서랍·선반·문 중 넣은 칸을 눌러요', art: 'cell' },
    ],
    a: '한 번 고른 위치는 다음부터 아래에 바로 나와서 누르기만 하면 돼요. 지금 정하기 어려우면 ‘위치 미정으로 두기’를 눌러도 돼요.',
  },
  {
    id: 'later',
    art: 'banner',
    q: '중간에 그만두고 싶어요',
    a: '물건만 찍고 ‘나중에’를 누르면 홈에 ‘넣은 곳 사진을 아직 안 찍었어요’로 남아서 언제든 이어서 찍을 수 있어요. 아예 그만두려면 ‘기록 취소’를 누르세요. 찍은 사진도 같이 지워져요.',
  },
  {
    id: 'search',
    q: '물건은 어떻게 찾아요?',
    steps: [
      { text: '홈의 ‘뭘 찾으세요?’에 물건 이름을 적어요', art: 'search' },
      { text: '“여기 있어요”에 나온 곳을 확인해요', art: 'pin-cabinet' },
      { text: '찾았으면 ‘여기 있었어요’를 눌러요', art: 'done' },
    ],
    a: '못 찾으면 ‘찾으면 알려주세요’를 눌러 두세요. 나중에 찾았을 때 홈에서 바로 찍어 남길 수 있어요.',
  },
  {
    id: 'places',
    art: 'room-canvas',
    q: '방과 수납장은 뭐예요?',
    a: '위치는 방 › 수납장 › 칸 순서로 적혀요. 방은 두 가지로 만들 수 있어요. 방 사진을 찍고 수납장 자리에 핀을 꽂거나, 사진 없이 수납장 그림만 골라도 돼요. 홈 위쪽 ‘방 · 핀 관리’에서 고칠 수 있어요.',
  },
  {
    id: 'ai',
    art: 'tags',
    q: '태그는 누가 달아요?',
    a: 'AI가 사진에 보이는 것만 보고 태그를 달아 줘요. 틀린 태그는 눌러서 빼고, 아래 칸에 적어서 더할 수 있어요. ‘내 플랜’에서 AI 태그를 끌 수도 있어요.',
  },
  {
    id: 'data',
    art: 'phone-lock',
    q: '사진은 어디에 저장돼요?',
    a: '기록과 사진은 이 휴대폰 안에만 저장돼요. AI 자동 태그를 켜 두면 태그를 달 때 사진이 서버로 전송되지만, 서버에는 저장하지 않아요.',
  },
];

/** 도움말. topic을 주면 그 항목을 펼쳐서 맨 위에 보여줘요 */
export default function Help() {
  const C = useColors();
  const s = useS();
  const { topic } = useLocalSearchParams<{ topic?: HelpTopic }>();
  const [open, setOpen] = useState<HelpTopic | null>(topic ?? null);
  const ordered = topic ? [...SECTIONS.filter((x) => x.id === topic), ...SECTIONS.filter((x) => x.id !== topic)] : SECTIONS;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="도움말" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20, paddingBottom: 40 }}>
        <View style={s.hero}>
          <MapPin size={30} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.heroTitle}>넣을 때 찍고, 찾을 때 검색해요</Text>
            <Text style={s.heroBody}>궁금한 걸 눌러 보세요.</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          {ordered.map((sec) => {
            const expanded = open === sec.id;
            return (
              <View key={sec.id} style={[s.item, expanded && s.itemOpen]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setOpen(expanded ? null : sec.id)}
                  style={s.q}>
                  <Text style={s.qText}>{sec.q}</Text>
                  <Text style={[s.chev, expanded && { transform: [{ rotate: '90deg' }] }]}>›</Text>
                </Pressable>
                {expanded ? (
                  <View style={s.answer}>
                    {sec.art ? <ArtStrip name={sec.art} /> : null}
                    {sec.steps ? (
                      <View style={{ gap: 12 }}>
                        {sec.steps.map((st, i) => (
                          <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                            <View style={s.num}>
                              <Text style={s.numText}>{i + 1}</Text>
                            </View>
                            <Text style={[s.aText, { flex: 1, color: C.text }]}>{st.text}</Text>
                            <ArtTile name={st.art} />
                          </View>
                        ))}
                      </View>
                    ) : null}
                    <Text style={s.aText}>{sec.a}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={{ gap: 10 }}>
          <SectionTitle>처음 안내</SectionTitle>
          <Button label="처음 안내 다시 보기" variant="soft" onPress={() => router.push('/onboarding')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 18,
      borderRadius: radius.card,
      backgroundColor: C.accentSoft,
    },
    heroTitle: { fontSize: 18, fontWeight: '700', color: C.text },
    heroBody: { fontSize: 15, color: C.text },
    item: { borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
    itemOpen: { borderColor: C.accent, borderWidth: 1.5 },
    q: { minHeight: hit.cta, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
    qText: { flex: 1, fontSize: 17, fontWeight: '700', color: C.text },
    chev: { fontSize: 24, color: C.textSub },
    answer: { paddingHorizontal: 18, paddingBottom: 18, gap: 14 },
    aText: { fontSize: 16, lineHeight: 25, color: C.textSub },
    num: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
    numText: { color: C.onAccent, fontSize: 15, fontWeight: '800' },
  }),
);
