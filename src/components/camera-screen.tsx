import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { camera, hit } from '@/theme/tokens';

import { useCameraZoom, ZoomControl } from './camera-zoom';
import { StepBar, type RecordStep } from './step-bar';
import { Button, PressScale } from './ui';
import { makeStyles } from '@/theme/theme';

type Props = {
  title: string;
  /** 기록 세 단계(물건 → 넣기 → 위치) 중 지금 단계. 기록 흐름 밖(위치 옮기기)이면 없어요 */
  step?: RecordStep;
  hint: string;
  onClose: () => void;
  onCaptured: (uri: string) => Promise<void> | void;
  /** 카메라 위쪽 (예: 위치 선택) */
  top?: React.ReactNode;
  /** 셔터 아래 (예: 물건 먼저 찍기 토글) */
  bottom?: React.ReactNode;
  /** 셔터 오른쪽 버튼 (예: 건너뛰기) */
  right?: { label: string; onPress: () => void };
  /** 오른쪽 위 ? 를 누르면 여는 도움말 항목 */
  helpTopic?: string;
};

export function CameraScreen({ title, step, hint, onClose, onCaptured, top, bottom, right, helpTopic }: Props) {
  const s = useS();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const zoom = useCameraZoom();

  async function handle(uri: string) {
    setBusy(true);
    try {
      await onCaptured(uri);
    } finally {
      setBusy(false);
    }
  }

  async function shoot() {
    if (!cameraRef.current || !ready || busy) return;
    const pic = await cameraRef.current.takePictureAsync({ quality: 0.5 });
    if (pic?.uri) await handle(pic.uri);
  }

  async function pickFromLibrary() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (!result.canceled && result.assets?.[0]?.uri) await handle(result.assets[0].uri);
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <PressScale accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} scaleTo={0.92} style={s.iconBtn}>
          <Text style={s.close}>✕</Text>
        </PressScale>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Text style={s.title}>{title}</Text>
          {step ? <StepBar step={step} tone="camera" /> : null}
        </View>
        {helpTopic ? (
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="도움말"
            onPress={() => router.push({ pathname: '/help', params: { topic: helpTopic } })}
            scaleTo={0.92}
            style={s.iconBtn}>
            <View style={s.helpRing}>
              <Text style={s.helpGlyph}>?</Text>
            </View>
          </PressScale>
        ) : (
          <View style={s.iconBtn} />
        )}
      </View>
      {top}
      <View style={s.viewfinder} {...zoom.panHandlers}>
        {!permission ? null : permission.granted ? (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            zoom={zoom.zoom}
            onCameraReady={() => setReady(true)}
          />
        ) : (
          // 큰 글자에서는 좁은 카메라 영역을 넘칠 수 있어 스크롤되게 해요
          <ScrollView contentContainerStyle={s.permission}>
            <Text style={s.permissionText}>사진을 찍으려면 카메라 권한이 필요해요.</Text>
            <Button label="카메라 허용하기" variant="primary" onPress={requestPermission} />
            <Text style={s.permissionHint}>또는 아래 사진첩 버튼으로 골라도 돼요.</Text>
          </ScrollView>
        )}
        {/* 권한이 없을 때는 찍는 방법 안내가 필요 없고, 권한 안내와 겹쳐요 (#138) */}
        {permission?.granted ? <Text style={s.hint}>{hint}</Text> : null}
        {permission?.granted ? <ZoomControl level={zoom.level} onChange={zoom.setLevel} /> : null}
        {busy ? (
          <View style={s.busy}>
            <ActivityIndicator color={camera.text} />
          </View>
        ) : null}
      </View>
      {bottom}
      <View style={s.controls}>
        <PressScale accessibilityRole="button" onPress={pickFromLibrary} scaleTo={0.95} style={s.side}>
          <View style={s.sideIcon}>
            <Text style={s.sideGlyph}>▦</Text>
          </View>
          <Text style={s.sideText}>사진첩</Text>
        </PressScale>
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="찍기"
          onPress={shoot}
          disabled={!ready || busy}
          scaleTo={0.92}
          style={[s.shutter, (!ready || busy) && { opacity: 0.4 }]}>
          <View style={s.shutterInner} />
        </PressScale>
        {right ? (
          <PressScale accessibilityRole="button" onPress={right.onPress} scaleTo={0.95} style={s.side}>
            <View style={s.sideIcon}>
              <Text style={s.sideGlyph}>›</Text>
            </View>
            <Text style={s.sideText}>{right.label}</Text>
          </PressScale>
        ) : (
          <View style={s.side} />
        )}
      </View>
    </SafeAreaView>
  );
}

const useS = makeStyles((C) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: camera.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 },
  iconBtn: { width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  close: { color: camera.text, fontSize: 20 },
  helpRing: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: camera.textSub, alignItems: 'center', justifyContent: 'center' },
  helpGlyph: { color: camera.text, fontSize: 16, fontWeight: '700' },
  title: { color: camera.text, fontSize: 17, fontWeight: '700' },
  viewfinder: { flex: 1, marginHorizontal: 16, marginTop: 8, borderRadius: 20, overflow: 'hidden', backgroundColor: camera.viewfinder },
  hint: {
    position: 'absolute',
    top: 14,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: camera.text,
    fontSize: 15,
    textShadowColor: camera.textShadow,
    textShadowRadius: 4,
  },
  permission: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  permissionText: { color: camera.text, fontSize: 15, textAlign: 'center' },
  permissionHint: { color: camera.textSub, fontSize: 15, textAlign: 'center' },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: camera.scrim, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 32, paddingVertical: 20 },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: camera.text, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: camera.text },
  side: { width: 80, alignItems: 'center', gap: 6 },
  sideIcon: { width: 48, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: camera.track, alignItems: 'center', justifyContent: 'center' },
  sideGlyph: { color: camera.text, fontSize: 20 },
  sideText: { color: camera.text, fontSize: 13 },
  }),
);
