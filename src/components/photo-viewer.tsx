import { Image } from 'expo-image';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import Animated from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { camera, hit, type } from '@/theme/tokens';

import { useLast, usePopup } from './use-popup';
import { PressScale } from './ui';

type Props = {
  /** 크게 볼 사진. null이면 닫혀 있어요 */
  uri: string | null;
  /** 위에 보여줄 이름 (예: 안방, 겨울 이불 · 물건) */
  title?: string;
  onClose: () => void;
};

/**
 * 사진 한 장을 화면 가득 크게 봐요. 카메라 화면처럼 늘 어두운 바탕이에요.
 * 앱에서는 두 손가락으로 벌려 더 키울 수 있고, 사진이나 ✕를 누르면 닫혀요.
 */
export function PhotoViewer({ uri, title, onClose }: Props) {
  const popup = usePopup(!!uri);
  // 닫히는 동안에도 사진과 이름이 남아서 배경과 함께 사라져요
  const photo = useLast(uri);
  const name = useLast(title);
  return (
    <Modal {...popup.modal} onRequestClose={onClose} statusBarTranslucent>
      {/* Modal 안은 화면 바깥 트리라서 안전 영역을 다시 알려줘야 해요 */}
      <SafeAreaProvider>
        <Animated.View style={[{ flex: 1 }, popup.fade]} {...popup.box}>
          <SafeAreaView style={s.backdrop}>
            <View style={s.top}>
              <Text style={s.title} numberOfLines={1}>
                {name ?? ''}
              </Text>
              <PressScale accessibilityRole="button" accessibilityLabel="크게 보기 닫기" onPress={onClose} scaleTo={0.92} style={s.close}>
                <Text style={s.closeText}>✕</Text>
              </PressScale>
            </View>
            <Animated.View style={[{ flex: 1 }, popup.pop]}>
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1 }}
                maximumZoomScale={4}
                minimumZoomScale={1}
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}>
                <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={name ? `${name} 사진` : '사진'}>
                  {photo ? <Image source={{ uri: photo }} style={{ flex: 1 }} contentFit="contain" /> : null}
                </Pressable>
              </ScrollView>
            </Animated.View>
            <Text style={s.hint}>사진을 누르면 닫혀요</Text>
          </SafeAreaView>
        </Animated.View>
      </SafeAreaProvider>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: camera.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, minHeight: hit.min + 8 },
  title: { ...type.label, flex: 1, color: camera.text },
  close: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: camera.panel },
  closeText: { fontSize: 20, fontWeight: '700', color: camera.text },
  hint: { ...type.caption, color: camera.textSub, textAlign: 'center', paddingVertical: 12 },
});
