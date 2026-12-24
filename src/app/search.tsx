import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoundCard } from '@/components/found-card';
import { FoundChoice, foundDoneText, type FoundOutcome } from '@/components/found-choice';
import { GuessSection } from '@/components/guess-section';
import { Swap } from '@/components/swap';
import { ActionRow, Button, Photo, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { tapSuccess } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { useRecords } from '@/lib/records-context';
import { isStale, lastSeen, needsName, searchRecords, timeAgo } from '@/lib/search';
import { isTakenOut, takenOutLabel } from '@/lib/take-out';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, type } from '@/theme/tokens';

export default function Search() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const params = useLocalSearchParams<{ q?: string }>();
  const [input, setInput] = useState(params.q ?? '');
  const [query, setQuery] = useState((params.q ?? '').trim());
  // '찾았어요'를 누른 기록 (꺼내 가요 / 그대로 둬요를 물어요)
  const [found, setFound] = useState<string | null>(null);
  // 찾은 뒤 고른 것. 아래에 한 줄로 알려줘요
  const [outcome, setOutcome] = useState<{ id: string; o: FoundOutcome } | null>(null);
  // '못 찾았어요'를 누른 기록
  const [missing, setMissing] = useState<string | null>(null);
  const { records, addWanted, removeWanted, wanted } = useRecords();

  const hits = useMemo(
    () => searchRecords(records.filter((r) => r.status === 'complete'), query),
    [records, query],
  );
  const top = hits[0];
  const others = hits.slice(1);
  const alreadyWanted = wanted.some((w) => w.query === query);
  // 꺼내 쓰던 걸 다시 넣고 돌아왔으면, 찾기 버튼 대신 다시 넣었다고 한 줄 보여줘요
  const [back, setBack] = useState<string | null>(null);
  // 0건일 때 '여기 있었어요'로 새로 기록한 것. 다음부터 바로 찾는다고 알려줘요
  const [learned, setLearned] = useState<{ id: string; message: string } | null>(null);
  const topOut = top ? isTakenOut(top.record) : false;
  const seen = useRef<{ id: string; out: boolean } | null>(null);
  useEffect(() => {
    if (!top) return;
    const prev = seen.current;
    if (prev?.id === top.record.id && prev.out && !topOut) setBack(top.record.id);
    seen.current = { id: top.record.id, out: topOut };
  }, [top, topOut]);

  // 아래쪽 버튼 자리에 지금 보여줄 것
  const step = !top
    ? 'ask'
    : learned?.id === top.record.id
      ? 'learned'
      : back === top.record.id
        ? 'back'
        : outcome?.id === top.record.id
          ? 'done'
          : topOut
            ? 'takenOut'
            : found === top.record.id
              ? 'choice'
              : missing === top.record.id
                ? 'missing'
                : 'ask';

  // 이름이 없어서 검색에 안 걸리는 기록. 못 찾았을 때 사진으로 훑어보게 해요
  const unnamed = records.filter((r) => r.status === 'complete' && r.aiStatus !== 'pending' && needsName(r));

  function run(q: string) {
    // 빈 검색어면 결과 대신 홈(보관한 물건 전체)으로 돌아가요
    if (!q.trim()) {
      goBack();
      return;
    }
    setInput(q);
    setQuery(q.trim());
    setFound(null);
    setOutcome(null);
    setMissing(null);
    setBack(null);
    setLearned(null);
  }

  function onPressFound(id: string) {
    tapSuccess();
    setFound(id);
  }

  // 못 찾았으면 카메라 대신 바로 '찾으면 알려주세요'로 남겨요. 찾으면 새 기록 대신 이 기록을 고쳐요
  function notFound(id: string) {
    addWanted(query, id);
    setMissing(id);
  }

  function onFound(id: string, o: FoundOutcome) {
    if (alreadyWanted) removeWanted(query);
    setFound(null);
    setOutcome({ id, o });
  }

  // 검색어 없이 열렸을 때도 홈을 보여줘요
  if (!query) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.header}>
        <PressScale accessibilityRole="button" accessibilityLabel="뒤로" onPress={goBack} scaleTo={0.92} style={s.back}>
          <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
        </PressScale>
        <TextInput
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => run(input)}
          returnKeyType="search"
          placeholder="뭘 찾으세요?"
          placeholderTextColor={C.muted}
          accessibilityLabel="물건 검색"
          style={[styles.input, { flex: 1, minHeight: hit.min }]}
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 12, gap: 20 }}>
        {top ? (
          <>
            <FoundCard key={top.record.id} record={top.record} matchedTags={top.matchedTags} />

            {others.length > 0 ? (
              <View style={{ gap: 8 }}>
                <SectionTitle>다른 결과 {others.length}건</SectionTitle>
                {others.map((h) => (
                  <PressScale
                    key={h.record.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/record/saved', params: { id: h.record.id } })}
                    style={s.row}>
                    <Photo uri={h.record.itemPhotoUri ?? h.record.locationPhotoUri} size={56} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.rowTitle} numberOfLines={1}>
                        {h.matchedTags[0] ?? h.record.tags[0] ?? query}
                      </Text>
                      <Text style={s.rowSub} numberOfLines={2}>
                        {h.record.takenOutAt
                          ? `꺼내 쓰는 중 · ${takenOutLabel(h.record.takenOutAt)}`
                          : h.record.location || '위치 미정'}
                      </Text>
                      <AgeLine ts={lastSeen(h.record)} stale={isStale(h.record)} />
                    </View>
                    <Text style={{ fontSize: 20, color: C.muted }}>›</Text>
                  </PressScale>
                ))}
              </View>
            ) : null}
          </>
        ) : query ? (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 6 }}>
              <Text style={s.emptyTitle}>‘{query}’ 기록이 아직 없어요</Text>
              <Text style={s.sub}>비슷한 이름과 같은 종류 물건이 있는 곳을 찾아봤어요.</Text>
            </View>
            <GuessSection query={query} onSearch={run} onLearned={(id, message) => setLearned({ id, message })} />
            {unnamed.length > 0 ? (
              <View style={styles.card}>
                <View style={{ gap: 4 }}>
                  <Text style={{ ...type.label, color: C.text }}>이름 없는 기록 {unnamed.length}건이 있어요</Text>
                  <Text style={s.sub}>이름이 없어서 검색에 안 나왔을 수 있어요. 사진을 눌러 확인하고 이름을 적어 주세요.</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {unnamed.map((r) => (
                    <PressScale
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`이름 없는 기록 · ${r.location || '위치 미정'}`}
                      onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                      style={{ width: 112, gap: 4 }}>
                      <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={112} />
                      <Text style={s.sub} numberOfLines={2}>
                        {r.location || '위치 미정'}
                      </Text>
                    </PressScale>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {alreadyWanted ? (
              <Text style={s.done}>✓ 홈에 ‘{query} 찾으셨어요?’ 카드를 남겨뒀어요.</Text>
            ) : (
              <Button label="찾으면 알려주세요" variant="primary" onPress={() => addWanted(query)} />
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* 찾았을 때 1차 행동은 엄지가 닿는 아래에 늘 보여요 */}
      {top ? (
        <View style={s.footer}>
          <Swap id={step}>
            {step === 'learned' && learned ? (
              <View>
                <Text style={s.done} accessibilityLiveRegion="polite">
                  {learned.message}
                </Text>
                <Button label="홈으로" variant="primary" onPress={goBack} />
              </View>
            ) : step === 'back' ? (
              <View>
                <Text style={s.done} accessibilityLiveRegion="polite">
                  ✓ 다시 넣었어요. 다음에도 여기서 찾으면 돼요.
                </Text>
                <Button label="홈으로" variant="primary" onPress={goBack} />
              </View>
            ) : step === 'done' && outcome ? (
              // 할 일은 끝났어요. 뒤로 가기를 찾지 않게 엄지 자리에 바로 돌아가는 버튼을 둬요
              <View>
                <Text style={s.done} accessibilityLiveRegion="polite">
                  {foundDoneText(outcome.o)}
                </Text>
                <Button label="홈으로" variant="primary" onPress={goBack} />
              </View>
            ) : step === 'takenOut' ? (
              // 꺼내 쓰는 중: 찾을 게 아니라 다시 넣을 차례예요
              <Button
                label="다시 넣기"
                variant="primary"
                onPress={() => router.push({ pathname: '/record/put-back', params: { id: top.record.id } })}
              />
            ) : step === 'choice' ? (
              <FoundChoice record={top.record} onDone={(o) => onFound(top.record.id, o)} />
            ) : step === 'missing' ? (
              <View>
                <Text style={s.done}>✓ 홈에 ‘{query} 찾으셨어요?’ 카드를 남겨뒀어요.</Text>
                <Button label="홈으로" variant="primary" onPress={goBack} />
              </View>
            ) : (
              <ActionRow
                secondary={{ label: '못 찾았어요', onPress: () => notFound(top.record.id) }}
                primary={{ label: '✓ 찾았어요', onPress: () => onPressFound(top.record.id) }}
              />
            )}
          </Swap>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/** 기록한 지 얼마나 됐는지. 1년 넘으면 색과 함께 글자로도 '확인 필요'라고 적어요 */
function AgeLine({ ts, stale }: { ts: number; stale: boolean }) {
  const s = useS();
  if (!stale) return <Text style={s.rowSub}>{timeAgo(ts)} 기록</Text>;
  return (
    <View style={s.staleBadge}>
      <Text style={s.staleText}>⚠ {timeAgo(ts)} 기록 · 확인 필요</Text>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
    back: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: C.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: C.line,
      padding: 12,
    },
    rowTitle: { ...type.label, color: C.text },
    rowSub: { ...type.caption, color: C.textSub },
    staleBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 1, borderRadius: 8, backgroundColor: C.pendingBg },
    staleText: { ...type.caption, fontWeight: '700', color: C.pendingFg },
    emptyTitle: { ...type.heading, color: C.text },
    sub: { ...type.caption, color: C.textSub },
    done: { ...type.caption, color: C.text, textAlign: 'center', paddingVertical: 14 },
    footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
  }),
);
