import { StyleSheet, View } from 'react-native';

// 장식용 작은 그림이라 안 글자는 글자 크기 설정을 따르지 않아요 (커지면 그림이 깨져요)
import { FixedText as Text } from '@/components/text';

import { FurnitureView } from '@/components/furniture-view';
import { makeStyles } from '@/theme/theme';
import { radius, shadow } from '@/theme/tokens';

/** 온보딩 그림들. 사진 대신 앱의 시각 언어(핀·수납장 그림·종이 카드)로 그려요 */

export function MapPin({ size = 36 }: { size?: number }) {
  const s = useS();
  return (
    <View style={{ width: size, height: size * 1.25, alignItems: 'center' }} accessible={false}>
      <View style={[s.pinHead, { width: size, height: size, borderRadius: size / 2, borderBottomRightRadius: 0 }]}>
        <View style={[s.pinDot, { width: size * 0.34, height: size * 0.34, borderRadius: size * 0.17 }]} />
      </View>
    </View>
  );
}

function Crumb({ text }: { text: string }) {
  const s = useS();
  return (
    <View style={s.crumb}>
      <Text style={s.crumbText}>{text}</Text>
    </View>
  );
}

/** 1. 넣을 물건 한 장 찍기 */
export function ArtCapture() {
  const s = useS();
  return (
    <View style={s.stage}>
      <View style={s.photo}>
        <View style={[s.corner, { top: 12, left: 12, borderTopWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[s.corner, { top: 12, right: 12, borderTopWidth: 3, borderRightWidth: 3 }]} />
        <View style={[s.corner, { bottom: 12, left: 12, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[s.corner, { bottom: 12, right: 12, borderBottomWidth: 3, borderRightWidth: 3 }]} />
        <View style={s.blanket}>
          <View style={s.fold} />
          <View style={[s.fold, { top: '62%' }]} />
        </View>
      </View>
      <View style={s.chips}>
        {['겨울 이불', '극세사', '퀸 사이즈'].map((t) => (
          <View key={t} style={s.tag}>
            <Text style={s.tagText}>{t}</Text>
          </View>
        ))}
      </View>
      <Text style={s.note}>AI가 사진을 보고 태그를 달아 줘요</Text>
    </View>
  );
}

/** 2. 어디에 넣었는지 한 장 더 */
export function ArtPlace() {
  const s = useS();
  return (
    <View style={s.stage}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ marginBottom: -10, zIndex: 1 }}>
          <MapPin size={40} />
        </View>
        <View style={s.paper}>
          <FurnitureView furnitureId="drawers-3" size={170} selectedCellId="d2" />
        </View>
      </View>
      <Crumb text="안방 › 서랍장 › 2단" />
    </View>
  );
}

/** 3. 몇 달 뒤엔 검색만 */
export function ArtSearch() {
  const s = useS();
  return (
    <View style={s.stage}>
      <View style={s.searchBar}>
        <Text style={s.searchText}>겨울 이불</Text>
        <View style={s.caret} />
      </View>
      <View style={s.result}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MapPin size={26} />
          <Text style={s.resultTitle}>여기 있어요</Text>
        </View>
        <Text style={s.resultPlace}>안방 › 서랍장 › 2단</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[s.thumb, s.thumbItem]} />
          <View style={[s.thumb, s.thumbPlace]} />
        </View>
      </View>
    </View>
  );
}

/** 4. 우리집 공간: 방 › 수납장 › 칸 */
export function ArtRooms() {
  const s = useS();
  return (
    <View style={s.stage}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
        <View style={s.paperSmall}>
          <FurnitureView furnitureId="closet" size={78} compact />
        </View>
        <View style={s.paperSmall}>
          <FurnitureView furnitureId="shelf-3" size={78} compact />
        </View>
        <View style={s.paperSmall}>
          <FurnitureView furnitureId="drawers-5" size={78} compact selectedCellId="d3" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Crumb text="방" />
        <Text style={s.arrow}>›</Text>
        <Crumb text="수납장" />
        <Text style={s.arrow}>›</Text>
        <Crumb text="칸" />
      </View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    stage: { alignItems: 'center', justifyContent: 'center', gap: 18, minHeight: 300 },
    pinHead: {
      backgroundColor: C.pin,
      transform: [{ rotate: '45deg' }],
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: C.surface,
      boxShadow: shadow.pin,
    },
    pinDot: { backgroundColor: C.surface },
    photo: {
      width: 240,
      height: 190,
      borderRadius: radius.card,
      backgroundColor: C.sunk,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    corner: { position: 'absolute', width: 22, height: 22, borderColor: C.textSub, borderRadius: 4 },
    blanket: {
      width: 150,
      height: 96,
      borderRadius: 18,
      backgroundColor: C.cellDrawer,
      borderWidth: 2,
      borderColor: C.stroke,
      transform: [{ rotate: '-4deg' }],
    },
    fold: { position: 'absolute', left: 12, right: 12, top: '32%', height: 2, borderRadius: 1, backgroundColor: C.stroke, opacity: 0.35 },
    chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
    tag: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line },
    tagText: { fontSize: 16, fontWeight: '600', color: C.text },
    note: { fontSize: 14, color: C.textSub },
    paper: { padding: 18, paddingTop: 22, borderRadius: radius.card, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, boxShadow: shadow.float },
    paperSmall: { padding: 10, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
    crumb: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: C.accentSoft },
    crumbText: { fontSize: 17, fontWeight: '700', color: C.accentPressed },
    arrow: { fontSize: 20, color: C.textSub },
    searchBar: {
      width: 280,
      height: 60,
      borderRadius: 22,
      borderWidth: 2,
      borderColor: C.text,
      backgroundColor: C.surface,
      paddingHorizontal: 18,
      flexDirection: 'row',
      alignItems: 'center',
    },
    searchText: { fontSize: 19, fontWeight: '500', color: C.text },
    caret: { width: 2, height: 24, marginLeft: 2, backgroundColor: C.accent },
    result: { width: 280, padding: 18, gap: 10, borderRadius: radius.card, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, boxShadow: shadow.float },
    resultTitle: { fontSize: 15, fontWeight: '700', color: C.accentPressed },
    resultPlace: { fontSize: 21, fontWeight: '800', color: C.text },
    thumb: { flex: 1, height: 64, borderRadius: 14 },
    thumbItem: { backgroundColor: C.cellDrawer },
    thumbPlace: { backgroundColor: C.cellDoor },
  }),
);
