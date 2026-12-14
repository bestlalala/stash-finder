import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdSlot } from '@/components/ad-slot';
import { ArtStrip } from '@/components/step-art';
import { RoomOverview } from '@/components/room-overview';
import { ActionRow, Button, Photo, SectionTitle, useStyles } from '@/components/ui';
import { useEntitlements } from '@/lib/entitlements-context';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { displayName, findWantedMatch, needsName, timeAgo } from '@/lib/search';
import type { StashRecord, WantedItem } from '@/lib/types';
import { SNOOZE_MS, visibleWanted } from '@/lib/wanted';
import { hit, shadow } from '@/theme/tokens';
import { makeStyles, useColors } from '@/theme/theme';

const EXAMPLES = ['계절옷 · 이불', '선풍기 · 전기장판', '캠핑 · 여행용품', '명절 · 연말 장식', '보증서 · 서류', '여분 부품 · 공구'];

export default function Home() {
  const C = useColors();
  const styles = useStyles();
  const s = useS();
  const { records } = useRecords();
  const { rooms } = usePlaces();
  const { isPlus } = useEntitlements();
  const [query, setQuery] = useState('');
  // 물건 사진만 찍고 위치 사진을 아직 안 찍은 기록
  const pending = records.filter((r) => r.status === 'pending_location' && r.itemPhotoUri);
  const complete = records.filter((r) => r.status === 'complete');
  const undecided = complete.filter((r) => !r.location.trim());

  function search(q: string) {
    const v = q.trim();
    if (!v) return;
    router.push({ pathname: '/search', params: { q: v } });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: C.text }}>우리집</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="도움말" onPress={() => router.push('/help')} style={[s.placesBtn, s.helpBtn]}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: C.text }}>?</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/places')} style={s.placesBtn}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.text }}>방 · 핀 관리</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={s.placesBtn}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: isPlus ? C.accentPressed : C.text }}>{isPlus ? '플러스' : '내 플랜'}</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => search(query)}
          returnKeyType="search"
          placeholder="뭘 찾으세요?"
          placeholderTextColor={C.muted}
          accessibilityLabel="물건 검색"
          style={s.search}
        />

        <WantedSection />

        {pending.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/record/location', params: { id: r.id } })}
            style={[s.banner, { backgroundColor: C.accentSoft }]}>
            <Photo uri={r.itemPhotoUri} size={40} />
            <Text style={{ flex: 1, fontSize: 15, color: C.text }} numberOfLines={1}>
              <Text style={{ fontWeight: '700' }}>위치 사진 남음</Text> · {r.tags.slice(0, 2).join(', ') || '물건'}
            </Text>
            <Text style={{ color: C.accentPressed, fontWeight: '700' }}>찍기 ›</Text>
          </Pressable>
        ))}

        {undecided.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/places/pick', params: { recordId: undecided[0].id } })}
            style={[s.banner, { backgroundColor: C.warnSoft }]}>
            <Photo uri={undecided[0].itemPhotoUri ?? undecided[0].locationPhotoUri} size={40} />
            <Text style={{ flex: 1, fontSize: 15, color: C.text }} numberOfLines={1}>
              <Text style={{ fontWeight: '700' }}>위치 미정 {undecided.length}건</Text> · 핀으로 정해 주세요
            </Text>
            <Text style={{ color: C.warnText, fontWeight: '700' }}>정하기 ›</Text>
          </Pressable>
        ) : null}

        {complete.length > 0 || pending.length > 0 || rooms.length > 0 ? <RoomOverview /> : null}

        {complete.length === 0 && pending.length === 0 ? (
          <View style={styles.card}>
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
          </View>
        ) : complete.length > 0 ? (
          // 위치 사진만 남은 기록은 위 배너로 보여줘요. 다 끝난 기록이 없으면 빈 제목만 남으니 숨겨요
          <View style={{ gap: 12 }}>
            <SectionTitle>최근 기록</SectionTitle>
            <View style={s.grid}>
              {complete.slice(0, 12).map((r) => (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
                  style={s.cell}>
                  <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} style={{ height: 96 }} />
                  <RecordName record={r} />
                  {/* 위치는 이 앱의 핵심 정보라 두 줄까지 보여줘요 */}
                  <Text style={{ fontSize: 12, lineHeight: 17, color: C.muted }} numberOfLines={2}>
                    {/* "· 4개월 전"은 한 덩어리로 다음 줄에 넘겨요 ("4개월 / 전"처럼 갈라지지 않게) */}
                    {r.location || '위치 미정'} {`·\u00A0${timeAgo(r.createdAt).replace(/ /g, '\u00A0')}`}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <AdSlot />
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="넣어둘 물건 찍기"
        onPress={() => router.push('/record/item')}
        style={s.fab}>
        <Text style={{ color: C.onAccent, fontSize: 30, lineHeight: 32 }}>+</Text>
      </Pressable>
    </SafeAreaView>
  );
}

/**
 * "찾으셨어요?" 카드.
 * 찾는 중인 물건 같은 기록이 새로 생겼으면 먼저 "이 물건이 맞나요?"로 물어요 (접어 뒀어도요. 새 소식이라서요).
 */
function WantedSection() {
  const styles = useStyles();
  const s = useS();
  const { records, wanted, removeWanted, snoozeWanted, rejectWantedMatch } = useRecords();

  const matched = wanted
    .map((item) => ({ item, record: findWantedMatch(records, item) }))
    .find((m): m is { item: (typeof wanted)[number]; record: StashRecord } => m.record !== null);
  const visible = visibleWanted(wanted);

  if (matched) {
    const { item, record } = matched;
    return (
      <View style={{ gap: 10 }}>
        <View style={styles.card}>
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
        </View>
        <MoreWanted items={visible.filter((w) => w.query !== item.query)} />
      </View>
    );
  }

  const [first, ...rest] = visible;
  if (!first) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.card}>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${first.query} 그만 찾기`}
          onPress={() => removeWanted(first.query)}
          style={s.quietBtn}>
          <Text style={s.quietText}>그만 찾을래요</Text>
        </Pressable>
      </View>
      <MoreWanted items={rest} />
    </View>
  );
}

/** 카드로 보여준 것 말고 더 찾는 중인 것들. 누르면 다시 검색해요 */
function MoreWanted({ items }: { items: WantedItem[] }) {
  const s = useS();
  if (items.length === 0) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.cardBody}>그 밖에 찾는 중 {items.length}개</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map((w) => (
          <Pressable
            key={w.query}
            accessibilityRole="button"
            accessibilityLabel={`${w.query} 다시 검색`}
            onPress={() => router.push({ pathname: '/search', params: { q: w.query } })}
            style={s.wantedChip}>
            <Text style={s.wantedChipText}>{w.query}</Text>
          </Pressable>
        ))}
      </View>
    </View>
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
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  cardBody: { fontSize: 13, color: C.muted, lineHeight: 19 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  placesBtn: { minHeight: hit.min, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, justifyContent: 'center' },
  helpBtn: { width: hit.min, paddingHorizontal: 0, alignItems: 'center' },
  example: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: C.chip },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47%', gap: 6 },
  wantedChip: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, justifyContent: 'center' },
  wantedChipText: { fontSize: 15, fontWeight: '600', color: C.text },
  quietBtn: { alignSelf: 'center', minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' },
  quietText: { fontSize: 14, fontWeight: '600', color: C.muted, textDecorationLine: 'underline' },
  nameTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: C.warnSoft },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 36,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadow.float,
  },
  }),
);
