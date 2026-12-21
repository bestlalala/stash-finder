import { router, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';


import { isLegalPath } from '@/lib/legal';
import { isLicensesPath } from '@/lib/oss-licenses';
import { hasSeenOnboarding, markOnboardingSeen } from '@/lib/onboarding';
import { EntitlementsProvider } from '@/lib/entitlements-context';
import { PlacesProvider, usePlaces } from '@/lib/places-context';
import { RecordsProvider, useRecords } from '@/lib/records-context';
import { loadTextSize } from '@/lib/text-size';
import { useColors } from '@/theme/theme';
import { DialogHost } from '@/components/dialog';

SplashScreen.preventAutoHideAsync();

function HideSplashWhenReady() {
  const { ready, records } = useRecords();
  const places = usePlaces();
  const pathname = usePathname();
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    // 글자 크기 설정을 먼저 읽어서, 스플래시가 걷힌 뒤 글자가 커지지 않게 해요
    Promise.all([hasSeenOnboarding(), loadTextSize()]).then(([v]) => setSeen(v));
  }, []);
  const handled = useRef(false);
  useEffect(() => {
    if (!ready || !places.ready || seen === null || handled.current) return;
    handled.current = true;
    if (!seen) {
      // 이미 기록이 있는 사람(앱 업데이트)에게는 안 보여줘요
      if (records.length > 0) markOnboardingSeen();
      // 주소로 온보딩을 바로 연 경우엔 이미 떠 있으니 한 번 더 쌓지 않아요.
      // 약관 링크로 온 사람에게도 띄우지 않아요 (다음에 앱을 열 때 보여요)
      else if (pathname !== '/onboarding' && !isLegalPath(pathname) && !isLicensesPath(pathname)) router.push('/onboarding');
    }
    SplashScreen.hideAsync();
  }, [ready, places.ready, seen, records.length, pathname]);
  return null;
}

/**
 * 웹은 서버가 먼저 그린 HTML(라이트 색)에 앱을 이어 붙여요. 다크 모드면 글자색만 바뀌고
 * 배경은 서버가 그린 라이트 색으로 남아서 화면마다 색이 섞여요. 그래서 웹에서는 브라우저에 올라온 뒤에 그려요.
 */
const noSubscribe = () => () => {};
function useMountedOnWeb() {
  // 서버 렌더와 첫 하이드레이션 때는 false, 브라우저에서 다시 그릴 때부터 true
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

export default function RootLayout() {
  const C = useColors();
  const mounted = useMountedOnWeb();
  // 키보드·모달 전환 때 비치는 뿌리 배경도 지금 모드 색으로
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg);
  }, [C.bg]);
  if (!mounted) return null;
  return (
    <SafeAreaProvider>
      <EntitlementsProvider>
      <RecordsProvider>
        <PlacesProvider>
        <HideSplashWhenReady />
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="search" />
          <Stack.Screen name="record/item" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="record/waiting" />
          <Stack.Screen name="record/location" />
          <Stack.Screen name="record/saved" />
          <Stack.Screen name="places/index" />
          <Stack.Screen name="places/new" />
          <Stack.Screen name="places/[roomId]" />
          <Stack.Screen name="places/pick" />
          <Stack.Screen name="spot/[spotId]" />
          {/* 모달로 열면 그 위로 여는 수납장·기록·위치 고르기도 모달이 돼서(경고가 떠요) 보통 화면으로 열고 아래에서 올라오게만 해요 */}
          <Stack.Screen name="room/[roomId]" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="plus" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="licenses" />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        </Stack>
        <DialogHost />
        </PlacesProvider>
      </RecordsProvider>
      </EntitlementsProvider>
    </SafeAreaProvider>
  );
}
