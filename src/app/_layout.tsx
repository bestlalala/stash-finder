import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';


import { hasSeenOnboarding, markOnboardingSeen } from '@/lib/onboarding';
import { EntitlementsProvider } from '@/lib/entitlements-context';
import { PlacesProvider, usePlaces } from '@/lib/places-context';
import { RecordsProvider, useRecords } from '@/lib/records-context';
import { useColors } from '@/theme/theme';
import { DialogHost } from '@/components/dialog';

SplashScreen.preventAutoHideAsync();

function HideSplashWhenReady() {
  const { ready, records } = useRecords();
  const places = usePlaces();
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    hasSeenOnboarding().then(setSeen);
  }, []);
  const handled = useRef(false);
  useEffect(() => {
    if (!ready || !places.ready || seen === null || handled.current) return;
    handled.current = true;
    if (!seen) {
      // 이미 기록이 있는 사람(앱 업데이트)에게는 안 보여줘요
      if (records.length > 0) markOnboardingSeen();
      else router.push('/onboarding');
    }
    SplashScreen.hideAsync();
  }, [ready, places.ready, seen, records.length]);
  return null;
}

export default function RootLayout() {
  const C = useColors();
  // 키보드·모달 전환 때 비치는 뿌리 배경도 지금 모드 색으로
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg);
  }, [C.bg]);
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
          <Stack.Screen name="plus" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        </Stack>
        <DialogHost />
        </PlacesProvider>
      </RecordsProvider>
      </EntitlementsProvider>
    </SafeAreaProvider>
  );
}
