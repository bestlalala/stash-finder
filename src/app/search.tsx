import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoundCard } from '@/components/found-card';
import { ActionRow, Button, Chip, Photo, SectionTitle, useStyles } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { useRecords } from '@/lib/records-context';
import { isStale, lastSeen, needsName, relatedNames, searchRecords, timeAgo } from '@/lib/search';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, type } from '@/theme/tokens';

export default function Search() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const params = useLocalSearchParams<{ q?: string }>();
  const [input, setInput] = useState(params.q ?? '');
  const [query, setQuery] = useState((params.q ?? '').trim());
  const [confirmed, setConfirmed] = useState<string | null>(null);
  // '없었어요'를 누른 기록. 찾았는지 아직인지 한 번 더 물어요
  const [missing, setMissing] = useState<string | null>(null);
  const { records, confirmRecord, addWanted, wanted } = useRecords();

  const hits = useMemo(
    () => searchRecords(records.filter((r) => r.status === 'complete'), query),
    [records, query],
  );
  const top = hits[0];
  const others = hits.slice(1);
  const alreadyWanted = wanted.some((w) => w.query === query);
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
    setConfirmed(null);
    setMissing(null);
  }

  // 아직 못 찾았으면 카메라 대신 '찾으면 알려주세요'로 남겨요
  function stillLooking() {
    if (!alreadyWanted) addWanted(query);
  }

  // 다른 곳에서 찾았으면 새 기록 대신 이 기록의 위치를 고쳐요
  function moveTo(id: string) {
    router.push({ pathname: '/record/move', params: { id, ...(alreadyWanted ? { wanted: query } : {}) } });
  }

  // 검색어 없이 열렸을 때도 홈을 보여줘요
  if (!query) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={goBack} style={s.back}>
          <Text style={{ fontSize: 26, color: C.text }}>‹</Text>
        </Pressable>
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
                  <Pressable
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
                        {h.record.location || '위치 미정'}
                      </Text>
                      <AgeLine ts={lastSeen(h.record)} stale={isStale(h.record)} />
                    </View>
                    <Text style={{ fontSize: 20, color: C.muted }}>›</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        ) : query ? (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 6 }}>
              <Text style={s.emptyTitle}>‘{query}’ 기록이 아직 없어요</Text>
              <Text style={s.sub}>다른 이름으로 찾아보거나, 찾은 다음에 한 장 남겨 주세요.</Text>
            </View>
            {relatedNames(query).length > 0 ? (
              <View style={{ gap: 8 }}>
                <SectionTitle>다른 이름으로 찾아보기</SectionTitle>
                <View style={styles.wrap}>
                  {relatedNames(query).map((n) => (
                    <Chip key={n} label={n} onPress={() => run(n)} />
                  ))}
                </View>
              </View>
            ) : null}
            {unnamed.length > 0 ? (
              <View style={styles.card}>
                <View style={{ gap: 4 }}>
                  <Text style={{ ...type.label, color: C.text }}>이름 없는 기록 {unnamed.length}건이 있어요</Text>
                  <Text style={s.sub}>이름이 없어서 검색에 안 나왔을 수 있어요. 사진을 눌러 확인하고 이름을 적어 주세요.</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {unnamed.map((r) => (
                    <Pressable
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`이름 없는 기록 · ${r.location || '위치 미정'}`}
                      onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                      style={{ width: 112, gap: 4 }}>
                      <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={112} />
                      <Text style={s.sub} numberOfLines={2}>
                        {r.location || '위치 미정'}
                      </Text>
                    </Pressable>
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
          {confirmed === top.record.id ? (
            <Text style={s.done}>✓ 확인했어요. 기록 날짜를 오늘로 바꿨어요.</Text>
          ) : missing === top.record.id ? (
            alreadyWanted ? (
              <View>
                <Text style={s.done}>✓ 홈에 ‘{query} 찾으셨어요?’ 카드를 남겨뒀어요.</Text>
                <Button label="찾았어요 · 찾은 자리 찍기" variant="neutral" onPress={() => moveTo(top.record.id)} />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <Text style={s.ask}>그럼 어떻게 됐나요?</Text>
                <ActionRow
                  secondary={{ label: '아직 못 찾았어요', onPress: stillLooking }}
                  primary={{ label: '다른 곳에서 찾았어요', onPress: () => moveTo(top.record.id) }}
                />
              </View>
            )
          ) : top.record.location ? (
            <ActionRow
              secondary={{ label: '없었어요', onPress: () => setMissing(top.record.id) }}
              primary={{
                label: '✓ 여기 있었어요',
                onPress: () => {
                  confirmRecord(top.record.id);
                  setConfirmed(top.record.id);
                },
              }}
            />
          ) : (
            // 위치 미정 기록: 사진을 보고 찾았으면 그 자리를 바로 정해요
            <ActionRow
              secondary={{
                label: '못 찾았어요',
                onPress: () => {
                  stillLooking();
                  setMissing(top.record.id);
                },
              }}
              primary={{
                label: '위치 정하기',
                onPress: () => {
                  confirmRecord(top.record.id);
                  setConfirmed(top.record.id);
                  router.push({ pathname: '/places/pick', params: { recordId: top.record.id } });
                },
              }}
            />
          )}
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
    ask: { ...type.label, color: C.text, textAlign: 'center' },
    footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
  }),
);
