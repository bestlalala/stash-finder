import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArtCapture, ArtPlace, ArtRooms, ArtSearch } from '@/components/onboarding-art';
import { ActionRow } from '@/components/ui';
import { markOnboardingSeen } from '@/lib/onboarding';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, type } from '@/theme/tokens';

const PAGES = [
  {
    art: ArtCapture,
    title: '넣을 때\n한 장만 찍어요',
    body: '계절옷, 이불, 선풍기처럼 오래 넣어둘 물건을 찍어 두세요. 글자는 안 써도 돼요.',
  },
  {
    art: ArtPlace,
    title: '어디에 넣었는지\n한 장 더',
    body: '서랍이나 상자를 찍고, 방 › 수납장 › 칸을 누르기만 하면 돼요.',
  },
  {
    art: ArtSearch,
    title: '몇 달 뒤엔\n검색만 하세요',
    body: '“뭘 찾으세요?”에 적으면 어디 있는지 사진과 함께 보여 드려요.',
  },
  {
    art: ArtRooms,
    title: '우리집 공간은\n천천히 채워요',
    body: '처음 기록할 때 방과 수납장을 하나씩 만들면 돼요. 미리 다 등록할 필요 없어요.',
  },
] as const;

/** 처음 안내. 도움말에서 다시 볼 수 있어요 */
export default function Onboarding() {
  const C = useColors();
  const s = useS();
  const { width } = useWindowDimensions();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  // [다음]·[이전]으로 넘기는 중엔 중간 위치로 점이 되돌아가지 않게 목표 쪽을 기억해요
  const target = useRef<number | null>(null);
  const last = page === PAGES.length - 1;

  function goTo(i: number) {
    target.current = i;
    setPage(i);
    scroller.current?.scrollTo({ x: i * width, animated: true });
  }

  async function finish(next?: '/record/item') {
    await markOnboardingSeen();
    if (next) router.replace(next);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.top}>
        <Text style={s.count} accessibilityLabel={`${PAGES.length}장 중 ${page + 1}장`}>
          {page + 1} / {PAGES.length}
        </Text>
        {!last ? (
          <Pressable accessibilityRole="button" onPress={() => finish()} style={s.skip}>
            <Text style={s.skipText}>건너뛰기</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        // 손가락으로 넘겨도 쪽수·점이 따라오게, 스크롤할 때마다 지금 쪽을 맞춰요 (웹은 onMomentumScrollEnd가 안 와요)
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          target.current = null;
        }}
        onScroll={(e) => {
          const x = e.nativeEvent.contentOffset.x;
          const next = Math.round(x / width);
          if (target.current !== null) {
            if (Math.abs(x - target.current * width) < 2) target.current = null;
            return;
          }
          if (next !== page && next >= 0 && next < PAGES.length) setPage(next);
        }}
        style={{ flex: 1 }}>
        {PAGES.map((p, i) => {
          const Art = p.art;
          return (
            <View key={i} style={[s.page, { width }]} accessibilityElementsHidden={i !== page} importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}>
              <View style={s.artBox}>
                <Art />
              </View>
              <View style={{ gap: 12 }}>
                <Text style={s.title}>{p.title}</Text>
                <Text style={s.body}>{p.body}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={s.bottom}>
        <View style={s.dots}>
          {PAGES.map((_, i) => (
            <View key={i} style={[s.dot, i === page && s.dotOn]} />
          ))}
        </View>
        {last ? (
          <ActionRow
            secondary={{ label: '둘러보기', onPress: () => finish() }}
            primary={{ label: '첫 물건 찍기', onPress: () => finish('/record/item') }}
          />
        ) : (
          <ActionRow
            secondary={{ label: '이전', onPress: () => goTo(page - 1), disabled: page === 0 }}
            primary={{ label: '다음', onPress: () => goTo(page + 1) }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: hit.min },
    count: { fontSize: 15, fontWeight: '600', color: C.textSub },
    skip: { minHeight: hit.min, paddingHorizontal: 8, justifyContent: 'center' },
    skipText: { fontSize: 16, fontWeight: '600', color: C.textSub },
    page: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', gap: 28 },
    artBox: { alignItems: 'center' },
    title: { ...type.title, color: C.text },
    body: { ...type.body, color: C.textSub },
    bottom: { padding: 20, gap: 18 },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line },
    dotOn: { width: 24, backgroundColor: C.accent },
  }),
);
