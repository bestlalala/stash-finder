import { StyleSheet, View } from 'react-native';

// 장식용 작은 그림이라 안 글자는 글자 크기 설정을 따르지 않아요 (커지면 그림이 깨져요)
import { FixedText as Text } from '@/components/text';

import { makeStyles, useColors } from '@/theme/theme';

import { FurnitureView } from './furniture-view';
import { MapPin } from './onboarding-art';

/**
 * 도움말·빈 화면용 작은 그림. 사진 대신 앱의 시각 언어(수납장 그림·핀·종이 카드)로 그려요.
 * 색은 모두 테마에서 와서 라이트/다크에서 같이 바뀌어요. 그림은 장식이라 스크린리더에는 읽히지 않아요.
 */

export type ArtKey =
  | 'phone-fab'
  | 'viewfinder'
  | 'pin-cabinet'
  | 'picker'
  | 'rooms'
  | 'cell'
  | 'search'
  | 'done'
  | 'room-canvas'
  | 'tags'
  | 'banner'
  | 'phone-lock';

/** 단계 옆에 두는 정사각 타일 */
export function ArtTile({ name }: { name: ArtKey }) {
  const s = useS();
  return (
    <View style={s.tile} accessible={false} importantForAccessibility="no-hide-descendants">
      <Art name={name} />
    </View>
  );
}

/** 질문 설명 위에 두는 가로로 넓은 그림 */
export function ArtStrip({ name }: { name: ArtKey }) {
  const s = useS();
  return (
    <View style={s.strip} accessible={false} importantForAccessibility="no-hide-descendants">
      <Art name={name} wide />
    </View>
  );
}

function Art({ name, wide }: { name: ArtKey; wide?: boolean }) {
  switch (name) {
    case 'phone-fab':
      return <PhoneFab />;
    case 'viewfinder':
      return <Viewfinder />;
    case 'pin-cabinet':
      return <PinCabinet />;
    case 'picker':
      return <Picker />;
    case 'rooms':
      return <Rooms />;
    case 'cell':
      return <Cell />;
    case 'search':
      return <Search />;
    case 'done':
      return <Done />;
    case 'room-canvas':
      return <RoomCanvas wide={wide} />;
    case 'tags':
      return <Tags />;
    case 'banner':
      return <Banner />;
    case 'phone-lock':
      return <PhoneLock />;
  }
}

/** 홈 오른쪽 아래 + 버튼 */
function PhoneFab() {
  const s = useS();
  return (
    <View style={s.phone}>
      <View style={s.bar} />
      <View style={[s.bar, { width: '60%' }]} />
      <View style={s.fab}>
        <Text style={s.fabPlus}>+</Text>
      </View>
    </View>
  );
}

/** 사진 찍기 (네 모서리 + 물건) */
function Viewfinder() {
  const s = useS();
  const corner = (pos: object, sides: object) => <View style={[s.corner, pos, sides]} />;
  return (
    <View style={s.finder}>
      {corner({ top: 0, left: 0 }, { borderTopWidth: 3, borderLeftWidth: 3 })}
      {corner({ top: 0, right: 0 }, { borderTopWidth: 3, borderRightWidth: 3 })}
      {corner({ bottom: 0, left: 0 }, { borderBottomWidth: 3, borderLeftWidth: 3 })}
      {corner({ bottom: 0, right: 0 }, { borderBottomWidth: 3, borderRightWidth: 3 })}
      <View style={s.item} />
    </View>
  );
}

/** 넣은 곳 = 핀 + 수납장 */
function PinCabinet() {
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ marginBottom: -6, zIndex: 1 }}>
        <MapPin size={16} />
      </View>
      <FurnitureView furnitureId="drawers-3" size={38} compact />
    </View>
  );
}

/** 위치 고르는 줄 */
function Picker() {
  const s = useS();
  const C = useColors();
  return (
    <View style={s.pill}>
      <Text style={s.pillLabel}>위치</Text>
      <View style={[s.bar, { flex: 1, marginVertical: 0 }]} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: C.accent }}>›</Text>
    </View>
  );
}

/** 방 고르기 + 수납장 */
function Rooms() {
  const s = useS();
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <View style={[s.chip, s.chipOn]} />
        <View style={s.chip} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
        <FurnitureView furnitureId="closet" size={26} compact />
        <FurnitureView furnitureId="shelf-3" size={26} compact />
      </View>
    </View>
  );
}

/** 칸 하나 고르기 */
function Cell() {
  return <FurnitureView furnitureId="closet" size={44} compact selectedCellId="left" />;
}

/** 검색창 */
function Search() {
  const s = useS();
  const C = useColors();
  return (
    <View style={[s.pill, { borderColor: C.text, borderWidth: 2 }]}>
      <View style={[s.bar, { flex: 1, marginVertical: 0 }]} />
      <View style={s.lens} />
    </View>
  );
}

/** 확인 눌렀어요 */
function Done() {
  const s = useS();
  return (
    <View style={s.doneBtn}>
      <Text style={s.doneText}>✓</Text>
    </View>
  );
}

/** 벽에 수납장을 늘어놓은 방 그림. 가이드 선이 하나 보여요 */
function RoomCanvas({ wide }: { wide?: boolean }) {
  const s = useS();
  const k = wide ? 1.25 : 0.7;
  return (
    <View style={[s.wall, wide ? { width: 190, height: 96 } : { width: 58, height: 52 }]}>
      <View style={{ position: 'absolute', left: 10 * k, top: 10 * k }}>
        <FurnitureView furnitureId="closet" size={38 * k} compact />
      </View>
      <View style={{ position: 'absolute', left: 56 * k, top: 10 * k }}>
        <FurnitureView furnitureId="drawers-3" size={34 * k} compact />
      </View>
      <View style={{ position: 'absolute', left: 56 * k, top: 46 * k }}>
        <FurnitureView furnitureId="shelf-2" size={24 * k} compact />
      </View>
      {/* 두 수납장의 왼쪽 끝을 맞춘 가이드 선 */}
      <View style={[s.guide, { left: 56 * k - 1, top: 4 * k, bottom: 8 * k }]} />
      <View style={s.floor} />
    </View>
  );
}

/** 태그 칩 */
function Tags() {
  const s = useS();
  return (
    <View style={{ gap: 4, alignItems: 'center' }}>
      {[30, 40, 26].map((w, i) => (
        <View key={i} style={[s.tagChip, i === 1 && s.tagChipOn]}>
          <View style={[s.tagBar, { width: w * 0.5 }]} />
        </View>
      ))}
    </View>
  );
}

/** 홈의 "넣은 곳 사진을 아직 안 찍었어요" 줄 */
function Banner() {
  const s = useS();
  return (
    <View style={s.banner}>
      <View style={s.bannerThumb} />
      <View style={[s.bar, { flex: 1, marginVertical: 0 }]} />
      <View style={s.bannerBtn} />
    </View>
  );
}

/** 폰 안에만 저장 */
function PhoneLock() {
  const s = useS();
  return (
    <View style={s.phone}>
      <View style={s.lockShackle} />
      <View style={s.lockBody} />
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    tile: { width: 64, height: 64, borderRadius: 16, backgroundColor: C.sunk, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    strip: { height: 112, borderRadius: 18, backgroundColor: C.sunk, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    bar: { height: 4, width: '80%', borderRadius: 2, backgroundColor: C.line, marginVertical: 3 },
    phone: { width: 34, height: 50, borderRadius: 8, borderWidth: 2, borderColor: C.stroke, backgroundColor: C.surface, paddingTop: 8, paddingHorizontal: 5, alignItems: 'center' },
    fab: { position: 'absolute', right: 3, bottom: 3, width: 14, height: 14, borderRadius: 7, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
    fabPlus: { color: C.onAccent, fontSize: 12, lineHeight: 13, fontWeight: '800' },
    finder: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
    corner: { position: 'absolute', width: 11, height: 11, borderColor: C.accent, borderRadius: 2 },
    item: { width: 20, height: 14, borderRadius: 4, backgroundColor: C.cellDoor, borderWidth: 1.5, borderColor: C.stroke },
    pill: { width: 52, height: 22, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, gap: 3 },
    pillLabel: { fontSize: 8, fontWeight: '700', color: C.textSub },
    chip: { width: 16, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.surface },
    chipOn: { borderColor: C.accent, backgroundColor: C.accentSoft },
    lens: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: C.textSub },
    doneBtn: { minWidth: 46, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
    doneText: { color: C.onAccent, fontSize: 15, fontWeight: '800' },
    wall: { borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
    floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, backgroundColor: C.sunk, borderTopWidth: 1, borderTopColor: C.line },
    guide: { position: 'absolute', width: 1.5, backgroundColor: C.pin },
    tagChip: { minWidth: 44, height: 14, borderRadius: 7, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
    tagChipOn: { borderColor: C.accent, backgroundColor: C.accentSoft },
    tagBar: { height: 3, borderRadius: 2, backgroundColor: C.textSub },
    banner: { width: 54, height: 24, borderRadius: 8, backgroundColor: C.accentSoft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 3 },
    bannerThumb: { width: 14, height: 14, borderRadius: 4, backgroundColor: C.cellDoor, borderWidth: 1, borderColor: C.stroke },
    bannerBtn: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
    lockShackle: { width: 12, height: 10, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 2, borderBottomWidth: 0, borderColor: C.accent, marginTop: 4 },
    lockBody: { width: 18, height: 13, borderRadius: 3, backgroundColor: C.accent },
  }),
);
