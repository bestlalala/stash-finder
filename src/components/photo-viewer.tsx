import { Image } from 'expo-image';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { camera, hit, type } from '@/theme/tokens';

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
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Modal 안은 화면 바깥 트리라서 안전 영역을 다시 알려줘야 해요 */}
      <SafeAreaProvider>
        <SafeAreaView style={s.backdrop}>
          <View style={s.top}>
            <Text style={s.title} numberOfLines={1}>
              {title ?? ''}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="크게 보기 닫기" onPress={onClose} style={s.close}>
              <Text style={s.closeText}>✕</Text>
            </Pressable>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1 }}
            maximumZoomScale={4}
            minimumZoomScale={1}
            centerContent
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}>
            <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={title ? `${title} 사진` : '사진'}>
              {uri ? <Image source={{ uri }} style={{ flex: 1 }} contentFit="contain" /> : null}
            </Pressable>
          </ScrollView>
          <Text style={s.hint}>사진을 누르면 닫혀요</Text>
        </SafeAreaView>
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
