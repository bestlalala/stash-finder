import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ad-slot';
import { FoundChoice } from '@/components/found-choice';
import { Mung } from '@/components/mung';
import { Text, TextInput } from '@/components/text';
import { Reflow, ReflowSignal } from '@/components/reflow';
import { ArtStrip } from '@/components/step-art';
import { RoomOverview } from '@/components/room-overview';
import { ActionRow, Button, Photo, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { MUNG_HIDE_MS, pickMungLine } from '@/lib/mung-say';
import { moodForLine } from '@/lib/mung-mood';
import { displayName, findWantedMatch, lastSeen, needsName, timeAgo } from '@/lib/search';
import { loadMungHidden, saveMungHidden } from '@/lib/storage';
import { takenOutLabel } from '@/lib/take-out';
import type { StashRecord, WantedItem } from '@/lib/types';
import { SNOOZE_MS, visibleWanted } from '@/lib/wanted';
import { EASE_IN_OUT, EASE_OUT } from '@/theme/easing';
import { hit, motion, shadow } from '@/theme/tokens';
import { makeStyles, useColors } from '@/theme/theme';

const EXAMPLES = ['계절옷 · 이불', '선풍기 · 전기장판', '캠핑 · 여행용품', '명절 · 연말 장식', '보증서 · 서류', '여분 부품 · 공구'];

/*
 * 홈의 움직임은 "뭔가 생기고 없어질 때"만이에요. 홈은 하루에도 여러 번 여는 화면이라
 * 열 때마다 카드가 차례로 들어오는 연출은 하지 않아요 (LayoutAnimationConfig skipEntering).
 * - 새로 생긴 것(방금 남긴 기록, 찾는 중 카드, 넣은 곳 사진 안 찍은 배너): 아래에서 살짝 떠오르며 나타남
 * - 없어진 것(맞아요·아직요로 닫은 카드, 다 찍은 배너): 흐려지며 사라짐
 * - 그 밑에 있던 것들은 빈자리로 미끄러져 올라와요. 툭 끊겨 점프하지 않게요.
 * 동작 줄이기가 켜져 있으면 움직임은 빼고 흐려지고 나타나는 것만 남겨요.
 */
const enterRise = FadeInDown.duration(motion.rise.duration).easing(EASE_OUT).withInitialValues({ opacity: 0, transform: [{ translateY: motion.rise.distance }] });
const enterFade = FadeIn.duration(motion.fade).reduceMotion(ReduceMotion.Never);
const exitFade = FadeOut.duration(motion.fadeOut).reduceMotion(ReduceMotion.Never);
const reflow = LinearTransition.duration(motion.reflow).easing(EASE_IN_OUT);

function useEnter() {
  return useReducedMotion() ? enterFade : enterRise;
}

export default function Home() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const enter = useEnter();
  const { ready, records, wanted } = useRecords();
  const { rooms } = usePlaces();
  const [query, setQuery] = useState('');
  // 검색하고 돌아오면 검색칸을 비워요. 예전 검색어가 남아 있으면 지우고 다시 적어야 해요
  useFocusEffect(useCallback(() => setQuery(''), []));
  // 물건 사진만 찍고 위치 사진을 아직 안 찍은 기록
  const pending = records.filter((r) => r.status === 'pending_location' && r.itemPhotoUri);
  // 넣은 날 순서. 다시 넣은 기록은 넣은 날이 바뀌어서 앞으로 와요
  const complete = records.filter((r) => r.status === 'complete').sort((a, b) => b.createdAt - a.createdAt);
  const undecided = complete.filter((r) => !r.location.trim() && !r.takenOutAt);
  // 꺼내 쓰는 중인 것. 다 쓰면 눌러서 바로 다시 넣어요
  const takenOut = complete.filter((r) => r.takenOutAt);
  // 뭉치가 "나중에"로 숨긴 말. 불러오기 전엔 뭉치 카드를 안 그려요
  const [mungHidden, setMungHidden] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    loadMungHidden()
      .then(setMungHidden)
      .catch(() => setMungHidden({}));
  }, []);
  // 홈에 보이는 걸 정하는 값들. 하나라도 바뀌면 자리 이동 애니메이션이 다시 재요 (Reflow 참고)
  const reflowSignal = useMemo(() => [records, wanted, rooms, mungHidden], [records, wanted, rooms, mungHidden]);

  function search(q: string) {
    const v = q.trim();
    if (!v) return;
    router.push({ pathname: '/search', params: { q: v } });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      {/* 광고는 아래에 고정이라, 넣기 버튼은 광고 위 영역 안에서 떠 있어요 */}
      <View style={{ flex: 1 }}>
      {/* 저장된 기록과 뭉치 상태를 다 불러온 뒤 한 번 다시 그려요. 처음 보이는 것들은 나타나는 연출 없이 그냥 있어요 */}
      <LayoutAnimationConfig skipEntering key={ready && mungHidden ? 'ready' : 'loading'}>
        <ReflowSignal.Provider value={reflowSignal}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 22, fontWeight: '700', color: C.text }}>우리집</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PressScale accessibilityRole="button" accessibilityLabel="도움말" onPress={() => router.push('/help')} scaleTo={0.92} style={[s.placesBtn, s.helpBtn]}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: C.text }}>?</Text>
                </PressScale>
                <PressScale accessibilityRole="button" onPress={() => router.push('/places')} scaleTo={0.95} style={s.placesBtn}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>우리집 공간</Text>
                </PressScale>
                <PressScale accessibilityRole="button" onPress={() => router.push('/settings')} scaleTo={0.95} style={s.placesBtn}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>설정</Text>
                </PressScale>
              </View>
            </View>

            <View>
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => search(query)}
                returnKeyType="search"
                placeholder="뭘 찾으세요?"
                placeholderTextColor={C.muted}
                accessibilityLabel="물건 검색"
                style={[s.search, query.trim() ? { paddingRight: 92 } : null]}
              />
              {/* 키보드의 검색 키를 못 찾는 사람도 바로 누르게, 적기 시작하면 '찾기'가 보여요 */}
              {query.trim() ? (
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel={`${query.trim()} 찾기`}
                  onPress={() => search(query)}
                  scaleTo={0.95}
                  style={s.searchGo}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: C.onAccent }}>찾기</Text>
                </PressScale>
              ) : null}
            </View>

            {ready && mungHidden ? <MungSection hidden={mungHidden} onHide={setMungHidden} /> : null}

            <WantedSection />

            {takenOut.length > 0 ? (
              <Reflow entering={enter} exiting={exitFade} layout={reflow} style={{ gap: 8 }}>
                <SectionTitle>꺼내 쓰는 중 {takenOut.length}개</SectionTitle>
                {takenOut.map((r) => (
                  <Reflow key={r.id} entering={enter} exiting={exitFade} layout={reflow}>
                    <PressScale
                      accessibilityRole="button"
                      accessibilityLabel={`${displayName(r) ?? '물건'}, ${takenOutLabel(r.takenOutAt!)}, 다시 넣기`}
                      onPress={() => router.push({ pathname: '/record/put-back', params: { id: r.id } })}
                      style={[s.banner, { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line }]}>
                      <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={40} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>
                          {displayName(r) ?? '이름 없음'}
                        </Text>
                        <Text style={s.cardBody} numberOfLines={1}>
                          {takenOutLabel(r.takenOutAt!)}
                          {r.location ? ` · 원래 자리 ${r.location}` : ''}
                        </Text>
                      </View>
                      <Text style={{ color: C.accentPressed, fontWeight: '700' }}>다시 넣기 ›</Text>
                    </PressScale>
                  </Reflow>
                ))}
              </Reflow>
            ) : null}

            {pending.map((r) => (
              <Reflow key={r.id} entering={enter} exiting={exitFade} layout={reflow}>
                <PressScale
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/record/location', params: { id: r.id, start: '1' } })}
                  style={[s.banner, { backgroundColor: C.accentSoft }]}>
                  <Photo uri={r.itemPhotoUri} size={40} />
                  {/* "사진이 남아 있다(저장됐다)"로 읽히지 않게, 아직 안 한 일이라는 걸 문장으로 적어요 */}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={2}>
                      {/* "아직 안 찍었어요"는 한 덩어리로 줄을 넘겨요 ("안 / 찍었어요"처럼 갈라지지 않게) */}
                      {'넣은 곳 사진을 아직\u00A0안\u00A0찍었어요'}
                    </Text>
                    <Text style={{ fontSize: 13, color: C.textSub }} numberOfLines={1}>
                      {r.tags.slice(0, 2).join(', ') || '물건'}
                    </Text>
                  </View>
                  <Text style={{ color: C.accentPressed, fontWeight: '700' }}>이어서 찍기 ›</Text>
                </PressScale>
              </Reflow>
            ))}

            {undecided.length > 0 ? (
              <Reflow entering={enter} exiting={exitFade} layout={reflow}>
                <PressScale
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/places/pick', params: { recordId: undecided[0].id } })}
                  style={[s.banner, { backgroundColor: C.warnSoft }]}>
                  <Photo uri={undecided[0].itemPhotoUri ?? undecided[0].locationPhotoUri} size={40} />
                  <Text style={{ flex: 1, fontSize: 15, color: C.text }} numberOfLines={2}>
                    <Text style={{ fontWeight: '700' }}>위치 미정 {undecided.length}건</Text> · 핀으로 정해 주세요
                  </Text>
                  <Text style={{ color: C.warnText, fontWeight: '700' }}>정하기 ›</Text>
                </PressScale>
              </Reflow>
            ) : null}

            {complete.length > 0 || pending.length > 0 || rooms.length > 0 ? (
              <Reflow entering={enter} layout={reflow}>
                <RoomOverview />
              </Reflow>
            ) : null}

            {complete.length === 0 && pending.length === 0 ? (
              <Reflow key="empty" entering={enterFade} exiting={exitFade} layout={reflow} style={styles.card}>
                <ArtStrip name="room-canvas" />
                <Text style={s.cardTitle}>오래 넣어둘 물건, 한 장 찍어두세요</Text>
                <Text style={s.cardBody}>몇 달 뒤에 검색하면 어디 있는지 찾아드려요. 이럴 때 찍어두면 좋아요.</Text>
                <View style={styles.wrap}>
                  {EXAMPLES.map((e) => (
                    <View key={e} style={s.example}>
                      <Text style={{ fontSize: 13, color: C.text }}>{e}</Text>
                    </View>
                  ))}
                </View>
                <Button label="넣어둘 물건 찍기" variant="primary" onPress={() => router.push('/record/item')} />
              </Reflow>
            ) : complete.length > 0 ? (
              // 위치 사진만 남은 기록은 위 배너로 보여줘요. 다 끝난 기록이 없으면 빈 제목만 남으니 숨겨요
              <Reflow key="recent" entering={enterFade} layout={reflow} style={{ gap: 12 }}>
                <SectionTitle>최근 기록</SectionTitle>
                <View style={s.grid}>
                  {complete.slice(0, 12).map((r) => (
                    <Reflow key={r.id} entering={enter} exiting={exitFade} layout={reflow} style={s.cell}>
                      <PressScale
                        accessibilityRole="button"
                        onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                        style={s.cellInner}>
                        <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} style={{ height: 96 }} />
                        <RecordName record={r} />
                        {/* 위치는 이 앱의 핵심 정보라 두 줄까지 보여줘요 */}
                        <Text style={{ fontSize: 12, lineHeight: 17, color: C.muted }} numberOfLines={2}>
                          {/* "· 4개월 전"은 한 덩어리로 다음 줄에 넘겨요 ("4개월 / 전"처럼 갈라지지 않게) */}
                          {r.takenOutAt ? '꺼내 쓰는 중' : r.location || '위치 미정'}{' '}
                          {`·\u00A0${timeAgo(r.createdAt).replace(/ /g, '\u00A0')}`}
                        </Text>
                      </PressScale>
                    </Reflow>
                  ))}
                </View>
              </Reflow>
            ) : null}
          </ScrollView>
        </ReflowSignal.Provider>
      </LayoutAnimationConfig>

      <PressScale
        accessibilityRole="button"
        accessibilityLabel="넣어둘 물건 찍기"
        onPress={() => router.push('/record/item')}
        scaleTo={0.92}
        style={s.fab}>
        {/* + 만 두면 뭘 하는 버튼인지 알기 어려워서 글자를 같이 둬요 */}
        <Text style={{ color: C.onAccent, fontSize: 26, lineHeight: 30, fontWeight: '600' }}>+</Text>
        <Text style={{ color: C.onAccent, fontSize: 18, fontWeight: '700' }}>넣기</Text>
      </PressScale>
      </View>
      <AdSlot />
    </SafeAreaView>
  );
}

const MUNG_DEPS = { name: displayName, ago: (ts: number, now: number) => timeAgo(ts, now), seen: lastSeen };

/**
 * 뭉치가 먼저 건네는 한마디 (lib/mung-say.ts). 앱을 열면 데굴데굴 굴러와서 말을 걸어요.
 * "나중에"를 누르면 그 말은 며칠 숨기고 다음 말을 해요. 할 말이 없으면 카드가 빠져요.
 * 뭉치는 카드가 있는 동안 그대로라서, 말이 바뀌어도 다시 굴러오지 않아요.
 */
function MungSection({ hidden, onHide }: { hidden: Record<string, number>; onHide: (next: Record<string, number>) => void }) {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const { records } = useRecords();
  // 홈을 연 시각 기준으로 골라요. 다시 그릴 때마다 말이 바뀌지 않게요
  const [openedAt] = useState(() => Date.now());
  const line = pickMungLine(records, MUNG_DEPS, openedAt, hidden);
  if (!line) return null;

  const { mood, badge } = moodForLine(line.id);
  const badgeStyle =
    mood === 'season'
      ? { bg: C.accentSoft, fg: C.accentPressed, dot: C.accent }
      : mood === 'curious'
        ? { bg: C.pendingBg, fg: C.pendingFg, dot: C.pendingFg }
        : { bg: C.sunk, fg: C.textSub, dot: C.pin };

  function later(id: string) {
    const now = Date.now();
    // 지난 숨김은 지우고 새로 숨겨요
    const next = Object.fromEntries(Object.entries(hidden).filter(([, until]) => until > now));
    next[id] = now + MUNG_HIDE_MS;
    onHide(next);
    saveMungHidden(next).catch(() => {});
  }

  return (
    // 뭉치가 통통 뛰어 들어오니 카드는 흐려졌다 나타나기만 해요.
    // (웹 Reanimated는 직접 만든 등장 애니메이션이 끝나면 카드를 그 자리에 고정해서 밑 카드와 겹쳐요)
    <Reflow key="mung" entering={enterFade} exiting={exitFade} layout={reflow} style={[styles.card, s.mungCard]}>
      <View style={s.mungRow}>
        <Mung size={98} mood={mood} />
        <View style={s.bubbleCol}>
          <View style={s.bubbleWrap}>
            <View style={s.bubbleTail} />
            <View style={s.bubble}>
              <View style={[s.mungBadge, { backgroundColor: badgeStyle.bg }]}>
                <View style={[s.mungBadgeDot, { backgroundColor: badgeStyle.dot }]} />
                <Text style={[s.mungBadgeText, { color: badgeStyle.fg }]}>{badge}</Text>
              </View>
              <Text style={s.bubbleText}>{line.text}</Text>
            </View>
          </View>
          {/* 닫기만 있을 땐 말풍선 아래에 둬요. 따로 한 줄을 쓰면 뭉치 밑이 텅 비어 보여요 */}
          {line.recordId ? null : <Button label="알겠어요" variant="neutral" onPress={() => later(line.id)} style={s.mungOk} />}
        </View>
      </View>
      {line.recordId ? (
        <ActionRow
          secondary={{ label: '나중에', onPress: () => later(line.id) }}
          primary={{
            label: line.actionLabel ?? '보기',
            onPress: () => router.push({ pathname: '/record/saved', params: { id: line.recordId! } }),
          }}
        />
      ) : null}
    </Reflow>
  );
}

/**
 * "찾으셨어요?" 카드.
 * 찾는 중인 물건 같은 기록이 새로 생겼으면 먼저 "이 물건이 맞나요?"로 물어요 (접어 뒀어도요. 새 소식이라서요).
 * 카드는 물건마다 key가 달라서, 하나를 닫으면 흐려지며 빠지고 다음 카드가 떠올라요.
 */
function WantedSection() {
  const styles = useStyles();
  const s = useS();
  const enter = useEnter();
  const { records, wanted, removeWanted, snoozeWanted, rejectWantedMatch } = useRecords();

  const matched = wanted
    .map((item) => ({ item, record: findWantedMatch(records, item) }))
    .find((m): m is { item: (typeof wanted)[number]; record: StashRecord } => m.record !== null);
  const visible = visibleWanted(wanted);

  if (matched) {
    const { item, record } = matched;
    return (
      <Reflow entering={enter} exiting={exitFade} layout={reflow} style={{ gap: 10 }}>
        <Reflow key={`match:${item.query}:${record.id}`} entering={enterFade} exiting={exitFade} layout={reflow} style={styles.card}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Photo uri={record.itemPhotoUri ?? record.locationPhotoUri} size={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.cardTitle}>이 물건이 맞나요?</Text>
              <Text style={s.cardBody} numberOfLines={2}>
                찾던 {item.query} · {displayName(record) ?? item.query}, {record.location || '위치 미정'}
              </Text>
            </View>
          </View>
          <ActionRow
            secondary={{ label: '아니에요', onPress: () => rejectWantedMatch(item.query, record.id) }}
            primary={{ label: '맞아요', onPress: () => removeWanted(item.query) }}
          />
        </Reflow>
        <MoreWanted items={visible.filter((w) => w.query !== item.query)} />
      </Reflow>
    );
  }

  const [first, ...rest] = visible;
  if (!first) return null;
  // 검색에 나왔지만 그 자리에 없던 기록이면, 찾았을 때 새로 찍지 않고 그 기록을 고쳐요
  const linked = first.recordId ? records.find((r) => r.id === first.recordId && !r.takenOutAt) : undefined;
  if (linked) {
    return (
      <Reflow entering={enter} exiting={exitFade} layout={reflow} style={{ gap: 10 }}>
        <LinkedWantedCard key={`linked:${first.query}`} item={first} record={linked} />
        <MoreWanted items={rest} />
      </Reflow>
    );
  }
  return (
    <Reflow entering={enter} exiting={exitFade} layout={reflow} style={{ gap: 10 }}>
      <Reflow key={`wanted:${first.query}`} entering={enterFade} exiting={exitFade} layout={reflow} style={styles.card}>
        <View style={{ gap: 2 }}>
          <Text style={s.cardTitle}>{first.query} 찾으셨어요?</Text>
          <Text style={s.cardBody}>검색했는데 기록이 없었어요. 찾은 곳을 한 장 남겨두세요.</Text>
        </View>
        <ActionRow
          secondary={{ label: '아직요', onPress: () => snoozeWanted(first.query, Date.now() + SNOOZE_MS) }}
          primary={{
            label: '찍어서 남기기',
            onPress: () => router.push({ pathname: '/record/item', params: { wanted: first.query } }),
          }}
        />
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`${first.query} 그만 찾기`}
          onPress={() => removeWanted(first.query)}
          style={s.quietBtn}>
          <Text style={s.quietText}>그만 찾을래요</Text>
        </PressScale>
      </Reflow>
      <MoreWanted items={rest} />
    </Reflow>
  );
}

/** 기록은 있는데 그 자리에 없던 물건의 '찾으셨어요?' 카드. 찾았어요 → 꺼내 가요 / 그대로 둬요 */
function LinkedWantedCard({ item, record }: { item: WantedItem; record: StashRecord }) {
  const styles = useStyles();
  const s = useS();
  const { removeWanted, snoozeWanted } = useRecords();
  const [asking, setAsking] = useState(false);
  return (
    <Reflow entering={enterFade} exiting={exitFade} layout={reflow} style={styles.card}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Photo uri={record.itemPhotoUri ?? record.locationPhotoUri} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.cardTitle}>{item.query} 찾으셨어요?</Text>
          <Text style={s.cardBody} numberOfLines={2}>
            {record.location ? `${record.location}에 없었던 물건이에요.` : '어디 뒀는지 몰랐던 물건이에요.'}
          </Text>
        </View>
      </View>
      {asking ? (
        <FoundChoice record={record} onDone={() => removeWanted(item.query)} />
      ) : (
        <ActionRow
          secondary={{ label: '아직요', onPress: () => snoozeWanted(item.query, Date.now() + SNOOZE_MS) }}
          primary={{ label: '찾았어요', onPress: () => setAsking(true) }}
        />
      )}
      {asking ? null : (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`${item.query} 그만 찾기`}
          onPress={() => removeWanted(item.query)}
          style={s.quietBtn}>
          <Text style={s.quietText}>그만 찾을래요</Text>
        </PressScale>
      )}
    </Reflow>
  );
}

/** 카드로 보여준 것 말고 더 찾는 중인 것들. 누르면 다시 검색해요 */
function MoreWanted({ items }: { items: WantedItem[] }) {
  const s = useS();
  if (items.length === 0) return null;
  return (
    <Reflow entering={enterFade} exiting={exitFade} layout={reflow} style={{ gap: 6 }}>
      <Text style={s.cardBody}>그 밖에 찾는 중 {items.length}개</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map((w) => (
          <Reflow key={w.query} entering={enterFade} exiting={exitFade} layout={reflow}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`${w.query} 다시 검색`}
              onPress={() => router.push({ pathname: '/search', params: { q: w.query } })}
              style={s.wantedChip}>
              <Text style={s.wantedChipText}>{w.query}</Text>
            </PressScale>
          </Reflow>
        ))}
      </View>
    </Reflow>
  );
}

/** 최근 기록 카드의 이름 줄. 이름이 없으면 적어 달라는 표시를 해요 */
function RecordName({ record: r }: { record: StashRecord }) {
  const C = useColors();
  const s = useS();
  if (needsName(r)) {
    const pending = r.aiStatus === 'pending';
    return (
      <View style={[s.nameTag, pending && { backgroundColor: C.chip }]}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: pending ? C.muted : C.warnText }} numberOfLines={1}>
          {pending ? 'AI가 보는 중' : '✎ 이름 적기'}
        </Text>
      </View>
    );
  }
  return (
    <Text style={{ fontSize: 14, fontWeight: '500', color: C.text }} numberOfLines={1}>
      {displayName(r)}
      {r.tags.length > 1 ? ` 외 ${r.tags.length - 1}` : ''}
    </Text>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  search: {
    height: 64,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: C.text,
    backgroundColor: C.surface,
    paddingHorizontal: 16,
    fontSize: 19,
    fontWeight: '500',
    color: C.text,
  },
  searchGo: {
    position: 'absolute',
    right: 8,
    top: 8,
    height: hit.min,
    minWidth: 72,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  cardBody: { fontSize: 13, color: C.muted, lineHeight: 19 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  placesBtn: { minHeight: hit.min, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, justifyContent: 'center' },
  helpBtn: { width: hit.min, paddingHorizontal: 0, alignItems: 'center' },
  example: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: C.chip },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47%' },
  cellInner: { gap: 6 },
  wantedChip: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, justifyContent: 'center' },
  wantedChipText: { fontSize: 15, fontWeight: '600', color: C.text },
  quietBtn: { alignSelf: 'center', minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' },
  quietText: { fontSize: 14, fontWeight: '600', color: C.muted, textDecorationLine: 'underline' },
  mungCard: { paddingTop: 14, paddingBottom: 14, paddingLeft: 12, paddingRight: 14, gap: 10, overflow: 'visible' },
  mungOk: { alignSelf: 'flex-end', minHeight: 48, paddingHorizontal: 24 },
  mungRow: { flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'visible' },
  bubbleCol: { flex: 1, gap: 8 },
  bubbleWrap: { position: 'relative', justifyContent: 'center' },
  bubbleTail: {
    position: 'absolute',
    left: -5,
    top: '50%',
    marginTop: -6,
    width: 12,
    height: 12,
    backgroundColor: C.bg,
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.line,
    transform: [{ rotate: '45deg' }],
    zIndex: 1,
  },
  bubble: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  mungBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  mungBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  mungBadgeText: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  bubbleText: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: C.text },
  nameTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: C.warnSoft },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 36,
    minHeight: 60,
    paddingHorizontal: 22,
    borderRadius: 30,
    backgroundColor: C.accent,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadow.float,
  },
  }),
);
