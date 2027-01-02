import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Text } from '@/components/text';

import { makeStyles, useColors } from '@/theme/theme';
import { camera, radius, type } from '@/theme/tokens';

import { Button } from './ui';
import { useLast, usePopup } from './use-popup';

export type DialogAction<T> = {
  label: string;
  value: T;
  /** cancel: 빠져나가기(옅은 색) · destructive: 지우기(빨강) · 없으면 주 버튼(포인트 색) */
  kind?: 'cancel' | 'destructive';
};

type Request = {
  title: string;
  message?: string;
  actions: DialogAction<unknown>[];
  /** 바깥을 누르거나 뒤로 가기로 닫을 때 돌려줄 값 */
  dismissValue: unknown;
  resolve: (value: unknown) => void;
};

let enqueue: ((r: Request) => void) | null = null;

/**
 * 앱 안에서 그리는 확인 창을 띄우고, 누른 버튼의 value를 돌려줘요.
 * 웹 브라우저의 기본 확인 창(window.confirm)은 인앱 브라우저나 '대화상자 막기'에서 아예 안 뜨고,
 * 버튼 이름도 바꿀 수 없어서 이걸 써요.
 */
export function showDialog<T>(title: string, message: string | undefined, actions: DialogAction<T>[], dismissValue: T): Promise<T> {
  return new Promise<T>((resolve) => {
    if (!enqueue) {
      // 창을 그릴 곳이 아직 없으면 막지 않고 그냥 '아니요'로 봐요
      resolve(dismissValue);
      return;
    }
    enqueue({ title, message, actions, dismissValue, resolve: resolve as (v: unknown) => void });
  });
}

/** 뿌리 레이아웃에 한 번만 둬요 */
export function DialogHost() {
  const C = useColors();
  const s = useS();
  const [queue, setQueue] = useState<Request[]>([]);

  useEffect(() => {
    enqueue = (r) => setQueue((q) => [...q, r]);
    return () => {
      enqueue = null;
    };
  }, []);

  const current = queue[0];
  const popup = usePopup(!!current);
  // 닫히는 동안에도 글과 버튼이 남아서 배경과 함께 사라져요
  const request = useLast(current);
  const close = (value: unknown) => {
    if (!current) return;
    current.resolve(value);
    setQueue((q) => q.slice(1));
  };

  const actions = request?.actions ?? [];
  // 두 개이고 이름이 짧으면 나란히 (빠져나가기 왼쪽, 주 버튼 오른쪽).
  // 세 개 이상이거나 이름이 길면 위아래로 놓고, 주 버튼을 위에 둬요 (글자가 두 줄로 꺾이지 않게)
  const row = actions.length <= 2 && actions.every((a) => a.label.length <= 6);
  const ordered = row ? actions : [...actions.filter((a) => a.kind !== 'cancel'), ...actions.filter((a) => a.kind === 'cancel')];

  return (
    <Modal {...popup.modal} onRequestClose={() => close(current?.dismissValue)}>
      <Animated.View style={[s.backdrop, popup.fade]} {...popup.box}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="닫기" onPress={() => close(current?.dismissValue)} />
        {request ? (
          <Animated.View style={[s.card, popup.pop]} accessibilityViewIsModal accessibilityRole="alert">
            <View style={{ gap: 8 }}>
              <Text style={s.title}>{request.title}</Text>
              {request.message ? <Text style={s.message}>{request.message}</Text> : null}
            </View>
            <View style={[{ gap: 8 }, row && { flexDirection: 'row' }]}>
              {ordered.map((a) => (
                <Button
                  key={a.label}
                  label={a.label}
                  variant={a.kind === 'cancel' ? 'neutral' : 'primary'}
                  style={[
                    row && { flex: a.kind === 'cancel' ? 1 : 1.4 },
                    a.kind === 'destructive' && { backgroundColor: C.danger },
                  ]}
                  onPress={() => close(a.value)}
                />
              ))}
            </View>
          </Animated.View>
        ) : null}
      </Animated.View>
    </Modal>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: camera.scrim },
    card: { width: '100%', maxWidth: 420, gap: 20, padding: 24, borderRadius: radius.sheet, backgroundColor: C.surface },
    title: { ...type.heading, color: C.text },
    message: { ...type.body, color: C.textSub },
  }),
);
