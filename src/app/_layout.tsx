import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';


import { EntitlementsProvider } from '@/lib/entitlements-context';
import { PlacesProvider, usePlaces } from '@/lib/places-context';
import { RecordsProvider, useRecords } from '@/lib/records-context';
import { useColors } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();

function HideSplashWhenReady() {
  const { ready } = useRecords();
  const places = usePlaces();
  useEffect(() => {
    if (ready && places.ready) SplashScreen.hideAsync();
  }, [ready, places.ready]);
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
          <Stack.Screen name="plus" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" />
        </Stack>
        </PlacesProvider>
      </RecordsProvider>
      </EntitlementsProvider>
    </SafeAreaProvider>
  );
}
