import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Button, Chip, Photo, PressScale, SectionTitle, useStyles } from '@/components/ui';
import { tapSuccess } from '@/lib/haptics';
import { categoryLabel, eul, guessPlaces, learnedRecord, learnIntoBundle, ro, similarNames, type HomeSpot, type PlaceGuess } from '@/lib/guess';
import { splitPlace } from '@/lib/place-text';
import { usePlaces } from '@/lib/places-context';
import { useRecords } from '@/lib/records-context';
import { relatedNames } from '@/lib/search';
import { takenOutLabel } from '@/lib/take-out';
import { makeStyles } from '@/theme/theme';
import { type } from '@/theme/tokens';

/**
 * 검색 결과가 0건일 때 막히지 않게 "혹시?"를 보여줘요. AI 없이 기기 안 기록만 봐요.
 * - 혹시 이 이름인가요? (오타·초성·동의어)
 * - 여기 있지 않을까요? (묶어 넣은 자리, 같은 종류·같이 두는 종류가 모인 자리, 보통 그 종류를 두는 우리 집 수납장)
 *   → 맞으면 검색어를 기록해서 다음엔 바로 찾아요
 * - 꺼내 쓰고 아직 안 넣었어요 (같은 종류)
 * - 보통 두는 곳·정리 팁 (수납 지식, lib/guess.ts CATEGORIES)
 */
export function GuessSection({
  query,
  onSearch,
  onLearned,
}: {
  query: string;
  /** 다른 이름으로 다시 찾기 */
  onSearch: (name: string) => void;
  /** "여기 있었어요"로 기록했을 때. 그 기록과 알려 줄 한 줄 */
  onLearned: (recordId: string, message: string) => void;
}) {
  const s = useS();
  const styles = useStyles();
  const { records, createRecord, updateRecord, removeWanted, wanted } = useRecords();
  const { rooms, spots } = usePlaces();
  // "아니에요"를 누른 자리. 이 검색 화면에서만 기억해요
  const [rejected, setRejected] = useState<string[]>([]);

  const names = useMemo(() => {
    const complete = records.filter((r) => r.status === 'complete');
    return [...new Set([...similarNames(complete, query), ...relatedNames(query)])].slice(0, 6);
  }, [records, query]);
  const home = useMemo<HomeSpot[]>(() => {
    const roomName = new Map(rooms.map((r) => [r.id, r.name]));
    return spots.map((sp) => ({ id: sp.id, name: sp.name, roomName: roomName.get(sp.roomId) ?? '', furniture: sp.furniture }));
  }, [rooms, spots]);
  const guesses = useMemo(() => guessPlaces(records, query, rejected, home), [records, query, rejected, home]);
  const kind = guesses.categories[0] ? categoryLabel(guesses.categories[0]) : null;
  const onlyTypical = guesses.places.length > 0 && guesses.places.every((p) => p.kind === 'typical');

  function confirm(place: PlaceGuess) {
    tapSuccess();
    if (wanted.some((w) => w.query === query)) removeWanted(query);
    const q = query.trim();
    if (place.bundle) {
      // 묶음 안에 있었으면 새 기록 대신 묶음에 이름을 더해요 ('수영용품'에 '물안경')
      const name = place.bundle.tags[0] ?? '묶음';
      updateRecord(place.bundle.id, learnIntoBundle(place.bundle, q));
      onLearned(place.bundle.id, `✓ ‘${name}’에 ‘${q}’도 적어 뒀어요. 다음부터 바로 찾아요.`);
      return;
    }
    const record = createRecord(learnedRecord(q, place));
    onLearned(record.id, `✓ 여기 있다고 적어 뒀어요. 다음부터 ‘${q}’${ro(q)} 바로 찾아요.`);
  }

  return (
    <View style={{ gap: 20 }}>
      {names.length > 0 ? (
        <View style={{ gap: 8 }}>
          <SectionTitle>혹시 이 이름인가요?</SectionTitle>
          <View style={styles.wrap}>
            {names.map((n) => (
              <Chip key={n} label={n} onPress={() => onSearch(n)} />
            ))}
          </View>
        </View>
      ) : null}

      {guesses.places.length > 0 ? (
        <View style={{ gap: 10 }}>
          <View style={{ gap: 4 }}>
            <SectionTitle>여기 있지 않을까요?</SectionTitle>
            <Text style={s.sub}>
              {onlyTypical
                ? `기록은 없지만 우리 집에서 ${kind}${eul(kind ?? '')} 보통 두는 곳이에요. 찾아보고 알려 주세요.`
                : '넣어 둔 기록과 수납 습관으로 골라 봤어요. 찾아보고 알려 주세요.'}
            </Text>
          </View>
          {guesses.places.map((p) => (
            <PlaceCard
              key={p.key}
              place={p}
              onReject={() => setRejected((r) => [...r, p.key])}
              onConfirm={() => confirm(p)}
            />
          ))}
        </View>
      ) : kind && guesses.usualPlaces.length > 0 ? (
        <View style={{ gap: 4 }}>
          <SectionTitle>보통 이런 곳에 둬요</SectionTitle>
          <Text style={s.reason}>
            {kind}{eul(kind)} 보통 {guesses.usualPlaces.join('·')}에 둬요.
          </Text>
        </View>
      ) : null}

      {guesses.takenOut.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={{ gap: 4 }}>
            <SectionTitle>꺼내 쓰고 아직 안 넣었어요</SectionTitle>
            <Text style={s.sub}>같이 꺼냈다가 다른 곳에 두셨을 수도 있어요.</Text>
          </View>
          {guesses.takenOut.map((r) => (
            <PressScale
              key={r.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/record/saved', params: { id: r.id } })}
              style={s.row}>
              <Photo uri={r.itemPhotoUri ?? r.locationPhotoUri} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.rowTitle} numberOfLines={1}>
                  {r.tags[0] ?? r.memo}
                </Text>
                <Text style={s.sub} numberOfLines={2}>
                  꺼내 쓰는 중 · {takenOutLabel(r.takenOutAt!)}
                </Text>
              </View>
              <Text style={s.chevron}>›</Text>
            </PressScale>
          ))}
        </View>
      ) : null}

      {guesses.tip ? (
        <View style={s.tip}>
          <Text style={s.tipLabel}>정리 팁</Text>
          <Text style={s.sub}>{guesses.tip}</Text>
        </View>
      ) : null}
    </View>
  );
}

function PlaceCard({ place, onReject, onConfirm }: { place: PlaceGuess; onReject: () => void; onConfirm: () => void }) {
  const s = useS();
  const styles = useStyles();
  const split = splitPlace(place.location);
  const photos = place.records.map((r) => r.itemPhotoUri ?? r.locationPhotoUri).filter(Boolean).slice(0, 3);

  // 핀이 있으면 그 수납장 화면에서 다른 물건과 함께 보고, 없으면 그 자리 기록을 열어요
  function open() {
    if (place.spotId) router.push({ pathname: '/spot/[spotId]', params: { spotId: place.spotId } });
    else router.push({ pathname: '/record/saved', params: { id: place.records[0].id } });
  }

  return (
    <View style={styles.card}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${place.location}, ${place.reason}, 자세히 보기`}
        onPress={open}
        style={{ gap: 6 }}>
        {split?.path ? <Text style={s.path}>{split.path}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={s.place} numberOfLines={2}>
            {split?.last ?? place.location}
          </Text>
          <Text style={s.chevron}>›</Text>
        </View>
        <Text style={s.reason}>{place.reason}</Text>
        {photos.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
            {photos.map((uri) => (
              <Photo key={uri} uri={uri} size={56} />
            ))}
          </View>
        ) : null}
      </PressScale>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="아니에요" variant="neutral" style={{ flex: 1 }} onPress={onReject} />
        <Button label="여기 있었어요" variant="soft" style={{ flex: 1.4 }} onPress={onConfirm} />
      </View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    sub: { ...type.caption, color: C.textSub },
    path: { ...type.caption, color: C.textSub },
    place: { ...type.heading, color: C.text, flexShrink: 1 },
    reason: { ...type.body, color: C.text },
    chevron: { fontSize: 20, color: C.muted },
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
    tip: { gap: 2, backgroundColor: C.surface, borderRadius: 16, padding: 14 },
    tipLabel: { ...type.label, color: C.text },
  }),
);
