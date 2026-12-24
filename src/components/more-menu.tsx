import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FixedText, Text } from '@/components/text';
import { makeStyles, useColors } from '@/theme/theme';
import { hit, motion, shadow } from '@/theme/tokens';

import { usePopup } from './use-popup';
import { PressScale } from './ui';

export type MenuItem = {
  label: string;
  onPress: () => void;
  /** 지우기처럼 되돌릴 수 없는 일 (빨강 + 휴지통) */
  destructive?: boolean;
};

/**
 * 헤더 오른쪽 ⋯ 버튼. 자주 안 쓰는 일(삭제 등)을 화면 아래 큰 버튼 대신 여기에 모아요.
 * 누르면 ⋯ 쪽(오른쪽 위)에서 작은 메뉴가 펼쳐져요. 바깥을 누르면 닫혀요.
 */
export function MoreMenu({ items, label = '더 보기' }: { items: MenuItem[]; label?: string }) {
  const C = useColors();
  const s = useS();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  // 고른 일은 메뉴가 다 닫힌 뒤에 해요. 삭제 확인 창이 메뉴와 겹쳐 뜨지 않게요
  const picked = useRef<(() => void) | null>(null);
  const popup = usePopup(open, {
    from: motion.popup.menuScale,
    onClosed: () => {
      const run = picked.current;
      picked.current = null;
      run?.();
    },
  });
  return (
    <>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          picked.current = null;
          setOpen(true);
        }}
        scaleTo={0.92}
        style={s.trigger}>
        <FixedText style={{ fontSize: 22, fontWeight: '800', color: C.text, lineHeight: 24 }}>⋯</FixedText>
      </PressScale>
      <Modal {...popup.modal} onRequestClose={() => setOpen(false)}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="메뉴 닫기" onPress={() => setOpen(false)} />
        <Animated.View style={[s.menu, { top: insets.top + 52 }, popup.fade, popup.pop]} {...popup.box} accessibilityRole="menu">
          {items.map((item) => (
            <PressScale
              key={item.label}
              accessibilityRole="menuitem"
              onPress={() => {
                picked.current = item.onPress;
                setOpen(false);
              }}
              style={(pressed) => [s.item, pressed && { backgroundColor: C.sunk }]}>
              {item.destructive ? <TrashIcon color={C.danger} /> : null}
              <Text style={[s.itemText, item.destructive && { color: C.danger }]}>{item.label}</Text>
            </PressScale>
          ))}
        </Animated.View>
      </Modal>
    </>
  );
}

/** 휴지통 그림 (뚜껑 + 손잡이 + 몸통). 글꼴·이모지에 따라 모양이 바뀌지 않게 직접 그려요 */
export function TrashIcon({ color, size = 18 }: { color: string; size?: number }) {
  const w = size * 0.72;
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ width: size * 0.3, height: size * 0.12, borderTopLeftRadius: 2, borderTopRightRadius: 2, borderWidth: 1.5, borderBottomWidth: 0, borderColor: color }} />
      <View style={{ width: size * 0.9, height: 1.8, borderRadius: 1, backgroundColor: color }} />
      <View
        style={{
          marginTop: size * 0.06,
          width: w,
          flex: 1,
          borderWidth: 1.5,
          borderTopWidth: 0,
          borderColor: color,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          flexDirection: 'row',
          justifyContent: 'space-evenly',
          paddingVertical: size * 0.1,
        }}>
        <View style={{ width: 1.5, backgroundColor: color }} />
        <View style={{ width: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    trigger: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, alignItems: 'center', justifyContent: 'center' },
    menu: {
      position: 'absolute',
      right: 12,
      transformOrigin: 'top right',
      minWidth: 200,
      padding: 6,
      borderRadius: 16,
      backgroundColor: C.surface,
      borderWidth: 1,
      borderColor: C.line,
      boxShadow: shadow.float,
    },
    item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: hit.min + 4, paddingHorizontal: 12, borderRadius: 10 },
    itemText: { fontSize: 16, fontWeight: '600', color: C.text },
  }),
);
