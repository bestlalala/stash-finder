import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';

import { findCell } from '@/lib/furniture';
import { displayName } from '@/lib/search';
import { photoOf } from '@/lib/stash-map';
import type { Spot, StashRecord } from '@/lib/types';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, shadow } from '@/theme/tokens';

import { Photo, PressScale } from './ui';

const CARD_MAX_W = 300;
const CARD_ROWS = 3;
/** 카드 한 줄·'외 N개' 줄·카드 안쪽 여백 높이. 아래 스타일과 맞춰요 */
const ROW_H = hit.min + 4;
const MORE_H = hit.min;
const CARD_PAD = 10;
/** 사진 아래 펼침에 머리 줄·줄 2개·'열기' 줄이 들어가는 높이. 이보다 좁으면 사진 안 카드로 보여줘요 */
export const PIN_SHEET_MIN_H = 44 + ROW_H * 2 + MORE_H + 16;

type Props = {
  spot: Spot;
  /** 보여줄 물건 (최근에 넣은 것이 앞) */
  records: StashRecord[];
  /** 핀 가운데 (캔버스·사진 왼쪽 위 기준 픽셀) */
  x: number;
  y: number;
  /** 핀 가운데에서 카드까지 띄울 거리 */
  gap: number;
  canvasW: number;
  canvasH: number;
  onPressRecord: (r: StashRecord) => void;
  onMoveRecord?: (r: StashRecord) => void;
  onPressSpot: () => void;
  /** 다 보여도 맨 아래에 '수납장 열기' 줄을 둘지 (사진 방은 핀이 곧 수납장이라 늘 둬요) */
  alwaysShowOpen?: boolean;
  /** 방금 이 자리로 옮긴 물건. 맨 위에 두고 '방금 옮겼어요'를 붙여요 */
  movedId?: string | null;
  /** 지금 화면이 보여주고 있는 물건. 맨 위에 두고, 눌러도 같은 화면을 또 열지 않아요 */
  currentId?: string | null;
};

/**
 * 핀을 누르면 핀 옆에 뜨는 작은 물건 카드. 그림 방(칸마다 물건 핀)과 사진 방(수납장 핀)이 같이 써요.
 * 오늘의집 사진 태그처럼, 핀 → 옆에 작은 카드 → 줄을 누르면 그 물건 기록으로 가요.
 * 여러 개면 최근 것부터 들어가는 만큼만 보여주고 나머지는 수납장에서 봐요.
 */
export function PinCard({ spot, records: all, x, y, gap, canvasW, canvasH, onPressRecord, onMoveRecord, onPressSpot, alwaysShowOpen, movedId, currentId }: Props) {
  const C = useColors();
  const s = useS();
  const { moved, records } = movedFirst(all, movedId, currentId);
  const cardW = Math.min(CARD_MAX_W, canvasW - 16);
  const left = Math.min(Math.max(8, x - cardW / 2), canvasW - cardW - 8);
  // 핀 위·아래 중 자리가 더 넓은 쪽으로 펼치고, 들어가는 만큼만 줄을 보여줘요 (홈의 작은 캔버스에서도 안 잘리게)
  const roomBelow = canvasH - y - gap - 6;
  const roomAbove = y - gap - 6;
  const below = roomBelow >= roomAbove;
  const space = Math.max(roomBelow, roomAbove) - CARD_PAD;
  const n = records.length;
  const openRow = alwaysShowOpen ? MORE_H : 0;
  let rows = Math.min(n, CARD_ROWS, Math.floor((space - openRow) / ROW_H));
  if (rows < n) rows = Math.min(rows, Math.floor((space - MORE_H) / ROW_H));
  rows = Math.max(n > 0 ? 1 : 0, rows);
  const shown = records.slice(0, rows);
  const more = n - shown.length;
  return (
    <View style={[s.card, { left, width: cardW }, below ? { top: y + gap } : { bottom: canvasH - y + gap }]}>
      {n === 0 ? (
        <View style={s.cardEmpty}>
          <Text style={s.cardEmptyText}>{spot.name}에 넣은 물건이 아직 없어요</Text>
        </View>
      ) : null}
      {shown.map((r) => (
        <RecordRow key={r.id} record={r} where={whereOf(spot, r)} moved={r === moved} current={r.id === currentId} onPress={onPressRecord} onMove={onMoveRecord} />
      ))}
      {more > 0 || alwaysShowOpen ? (
        <PressScale accessibilityRole="button" onPress={onPressSpot} style={(pressed) => [s.cardMore, pressed && { backgroundColor: C.sunk }]}>
          <Text style={s.cardMoreText}>
            {more > 0 ? `외 ${more}개 · ` : ''}
            {spot.name} 열기 ›
          </Text>
        </PressScale>
      ) : null}
    </View>
  );
}

const whereOf = (spot: Spot, r: StashRecord) => {
  const cell = r.cellId ? findCell(spot.furniture, r.cellId) : null;
  return cell ? `${spot.name} › ${cell.label}` : spot.name;
};

/** 옮긴 물건과 지금 보는 물건이 '외 N개'에 묻히지 않게 맨 위로 올려요 */
function movedFirst(all: StashRecord[], movedId?: string | null, currentId?: string | null) {
  const moved = movedId ? all.find((r) => r.id === movedId) : undefined;
  const current = currentId ? all.find((r) => r.id === currentId) : undefined;
  return { moved, records: [...new Set([moved, current, ...all])].filter((r) => r !== undefined) };
}

/** 물건 한 줄: 누르면 기록 보기, 옆의 '옮기기'. 핀 카드와 사진 아래 펼침이 같이 써요 */
function RecordRow({
  record: r,
  where,
  moved,
  current,
  onPress,
  onMove,
}: {
  record: StashRecord;
  where: string;
  moved: boolean;
  current?: boolean;
  onPress: (r: StashRecord) => void;
  onMove?: (r: StashRecord) => void;
}) {
  const C = useColors();
  const s = useS();
  return (
    <View style={[s.cardRowWrap, moved && s.movedRow]}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${displayName(r) ?? '이름 없는 물건'}, ${moved ? '방금 옮겼어요, ' : ''}${where}, ${current ? '지금 보는 물건' : '기록 보기'}`}
        disabled={current}
        onPress={() => onPress(r)}
        style={(pressed) => [s.cardRow, pressed && { backgroundColor: C.sunk }]}>
        <Photo uri={photoOf(r)} size={44} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[s.cardName, !displayName(r) && { color: C.warnText }]} numberOfLines={1}>
            {displayName(r) ?? '이름 없는 물건'}
          </Text>
          <Text style={s.cardSub} numberOfLines={1}>
            {/* 색만으로 구분하지 않게 글자로도 적어요 */}
            {moved ? <Text style={s.movedText}>✓ 방금 옮겼어요 · </Text> : null}
            {current ? <Text style={s.currentText}>지금 보는 물건 · </Text> : null}
            {where}
          </Text>
        </View>
        {onMove || current ? null : <Text style={s.cardChevron}>›</Text>}
      </PressScale>
      {onMove ? (
        <PressScale
          accessibilityRole="button"
          accessibilityLabel={`${displayName(r) ?? '이 물건'} 다른 곳으로 옮기기`}
          onPress={() => onMove(r)}
          style={(pressed) => [s.moveBtn, pressed && { backgroundColor: C.accentSoft }]}>
          <Text style={s.moveText}>옮기기</Text>
        </PressScale>
      ) : null}
    </View>
  );
}

/**
 * 사진 아래 남는 자리에 펼치는 물건 목록 (사진 방 크게 보기). 사진 안 카드와 달리 줄 수를 줄이지 않고
 * 그 자리 물건을 다 보여줘서, 급하게 찾을 때 수납장 화면까지 한 번 더 들어가지 않아도 돼요.
 * 핀을 안 골랐으면 이 자리에 무엇이 펼쳐지는지 알려줘요.
 */
export function PinSheet({
  spot,
  records: all,
  movedId,
  onPressRecord,
  onMoveRecord,
  onPressSpot,
  onClose,
}: {
  spot: Spot | null;
  records: StashRecord[];
  movedId?: string | null;
  onPressRecord: (r: StashRecord) => void;
  onMoveRecord?: (r: StashRecord) => void;
  onPressSpot: () => void;
  onClose: () => void;
}) {
  const s = useS();
  if (!spot) {
    return (
      <View style={s.sheetHint}>
        <Text style={s.cardEmptyText}>핀을 누르면 그 자리 물건이 여기에 펼쳐져요</Text>
      </View>
    );
  }
  const { moved, records } = movedFirst(all, movedId);
  return (
    <View style={s.sheet}>
      <View style={s.sheetHead}>
        <Text accessibilityRole="header" style={s.sheetTitle} numberOfLines={1}>
          {spot.name} · 물건 {records.length}개
        </Text>
        <PressScale accessibilityRole="button" accessibilityLabel="물건 목록 닫기" onPress={onClose} scaleTo={0.92} style={s.sheetClose}>
          <Text style={s.sheetCloseText}>✕</Text>
        </PressScale>
      </View>
      <ScrollView contentContainerStyle={{ padding: 4, paddingTop: 0 }}>
        {records.length === 0 ? (
          <View style={s.cardEmpty}>
            <Text style={s.cardEmptyText}>{spot.name}에 넣은 물건이 아직 없어요</Text>
          </View>
        ) : null}
        {records.map((r) => (
          <RecordRow key={r.id} record={r} where={whereOf(spot, r)} moved={r === moved} onPress={onPressRecord} onMove={onMoveRecord} />
        ))}
        <PressScale accessibilityRole="button" onPress={onPressSpot} style={(pressed) => [s.cardMore, pressed && s.pressed]}>
          <Text style={s.cardMoreText}>{spot.name} 열기 ›</Text>
        </PressScale>
      </ScrollView>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    card: {
      position: 'absolute',
      zIndex: 50,
      borderRadius: 14,
      padding: 4,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
      boxShadow: shadow.float,
    },
    cardEmpty: { minHeight: ROW_H, justifyContent: 'center', paddingHorizontal: 8 },
    cardEmptyText: { fontSize: 14, color: C.textSub },
    cardRowWrap: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10 },
    movedRow: { backgroundColor: C.accentSoft },
    movedText: { fontWeight: '800', color: C.accentPressed },
    currentText: { fontWeight: '700', color: C.textSub },
    cardRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: ROW_H, paddingHorizontal: 4, borderRadius: 10 },
    moveBtn: { minHeight: hit.min, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.sunk },
    moveText: { fontSize: 13, fontWeight: '700', color: C.text },
    cardName: { fontSize: 15, fontWeight: '700', color: C.text },
    cardSub: { fontSize: 12, color: C.muted },
    cardChevron: { fontSize: 20, color: C.muted, paddingHorizontal: 4 },
    cardMore: { minHeight: MORE_H, justifyContent: 'center', alignItems: 'center', borderRadius: 10 },
    cardMoreText: { fontSize: 13, fontWeight: '700', color: C.textSub },
    pressed: { backgroundColor: C.sunk },
    sheet: { flex: 1, marginTop: 10, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
    sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 4 },
    sheetTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: C.text },
    sheetClose: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
    sheetCloseText: { fontSize: 18, color: C.textSub },
    sheetHint: { flex: 1, alignItems: 'center', paddingTop: 16, paddingHorizontal: 12 },
  }),
);
