import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceView } from '@/components/place-view';
import { ActionRow, Button, Chip, Photo, SectionTitle, useStyles } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { useRecords } from '@/lib/records-context';
import { isStale, lastSeen, needsName, relatedNames, searchRecords, timeAgo } from '@/lib/search';
import { makeStyles, useColors } from '@/theme/theme';

export default function Search() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const params = useLocalSearchParams<{ q?: string }>();
  const [input, setInput] = useState(params.q ?? '');
  const [query, setQuery] = useState((params.q ?? '').trim());
  const [confirmed, setConfirmed] = useState<string | null>(null);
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
          style={[styles.input, { flex: 1, minHeight: 48 }]}
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16 }}>
        {top ? (
          <>
            <View style={styles.card}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 13, color: C.muted }}>여기 있어요</Text>
                <Text style={{ fontSize: 20, fontWeight: '700', color: C.text }}>
                  {top.record.location || '위치 미정'}
                </Text>
              </View>
              <PlaceView spotId={top.record.spotId} cellId={top.record.cellId} />
              {top.record.itemPhotoUri ? (
                <>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Photo uri={top.record.itemPhotoUri} label="물건 사진" size={88} />
                    <TagsAndDate hit={top} />
                  </View>
                  {top.record.locationPhotoUri ? (
                    <>
                      <Text style={{ fontSize: 12, color: C.muted }}>↓ 이 물건을 여기에 넣었어요</Text>
                      <Photo uri={top.record.locationPhotoUri} label="위치 사진" style={{ height: 180 }} />
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  <Photo uri={top.record.locationPhotoUri} label="위치 사진" style={{ height: 200 }} />
                  <TagsAndDate hit={top} />
                </>
              )}
              {confirmed === top.record.id ? (
                <Text style={{ fontSize: 14, color: C.text, textAlign: 'center', paddingVertical: 14 }}>
                  ✓ 확인했어요. 기록 날짜를 오늘로 바꿨어요.
                </Text>
              ) : (
                <ActionRow
                  secondary={{
                    label: '없었어요',
                    onPress: () => router.push({ pathname: '/record/item', params: { wanted: query } }),
                  }}
                  primary={{
                    label: '✓ 여기 있었어요',
                    onPress: () => {
                      confirmRecord(top.record.id);
                      setConfirmed(top.record.id);
                    },
                  }}
                />
              )}
              <Text style={{ fontSize: 12, color: C.muted }}>‘없었어요’를 누르면 찾은 곳을 바로 찍어 남겨요.</Text>
            </View>

            {others.length > 0 ? (
              <View style={{ gap: 8 }}>
                <SectionTitle>다른 결과 {others.length}건</SectionTitle>
                {others.map((h) => (
                  <Pressable
                    key={h.record.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/record/saved', params: { id: h.record.id } })}
                    style={s.row}>
                    <Photo uri={h.record.itemPhotoUri ?? h.record.locationPhotoUri} size={48} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 15, fontWeight: '500', color: C.text }} numberOfLines={1}>
                        {h.matchedTags[0] ?? h.record.tags[0] ?? query}
                      </Text>
                      <Text style={{ fontSize: 12, color: C.muted }} numberOfLines={1}>
                        {h.record.location || '위치 미정'}
                      </Text>
                    </View>
                    <AgeBadge ts={lastSeen(h.record)} stale={isStale(h.record)} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        ) : query ? (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: C.text }}>‘{query}’ 기록이 아직 없어요</Text>
              <Text style={{ fontSize: 14, color: C.muted }}>다른 이름으로 찾아보거나, 찾은 다음에 한 장 남겨 주세요.</Text>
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
                  <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>이름 없는 기록 {unnamed.length}건이 있어요</Text>
                  <Text style={{ fontSize: 14, color: C.muted, lineHeight: 20 }}>
                    이름이 없어서 검색에 안 나왔을 수 있어요. 사진을 눌러 확인하고 이름을 적어 주세요.
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {unnamed.map((r) => (
                    <Pressable
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={`이름 없는 기록 · ${r.location || '위치 미정'}`}
                      onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                      style={{ width: 96, gap: 4 }}>
                      <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={96} />
                      <Text style={{ fontSize: 12, color: C.muted }} numberOfLines={1}>
                        {r.location || '위치 미정'}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {alreadyWanted ? (
              <Text style={{ fontSize: 14, color: C.text, textAlign: 'center', paddingVertical: 12 }}>
                ✓ 홈에 ‘{query} 찾으셨어요?’ 카드를 남겨뒀어요.
              </Text>
            ) : (
              <Button label="찾으면 알려주세요" variant="primary" onPress={() => addWanted(query)} />
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function TagsAndDate({ hit }: { hit: ReturnType<typeof searchRecords>[number] }) {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const r = hit.record;
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={styles.wrap}>
        {r.tags.map((t) => (
          <View
            key={t}
            style={[s.tag, hit.matchedTags.includes(t) && { backgroundColor: C.accentSoft }]}>
            <Text style={{ fontSize: 13, color: hit.matchedTags.includes(t) ? C.accentPressed : C.text }}>{t}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <AgeBadge ts={lastSeen(r)} stale={isStale(r)} />
        {r.memo ? <Text style={{ fontSize: 13, color: C.muted }}>메모: {r.memo}</Text> : null}
      </View>
    </View>
  );
}

function AgeBadge({ ts, stale }: { ts: number; stale: boolean }) {
  const C = useColors();
  const s = useS();
  return (
    <View style={[s.badge, stale && { backgroundColor: C.warnSoft }]}>
      <Text style={{ fontSize: 12, color: stale ? C.warnText : C.muted }}>{timeAgo(ts)} 기록</Text>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    padding: 10,
  },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: C.chip },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: C.chip },
  }),
);
