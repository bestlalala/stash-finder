import { getTrackingPermissionsAsync, PermissionStatus, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { Platform } from 'react-native';

import { hasNativeModule, IS_EXPO_GO } from './native-env';
import { MONETIZATION_ENABLED, STORE_CONFIG } from './plan';
import { bannerUnitId } from './store-logic';

/**
 * AdMob(react-native-google-mobile-ads) 연결.
 *
 * Expo Go·웹, 또는 출시 빌드인데 아직 테스트 광고 단위 ID면 BANNER_UNIT_ID가 null이고
 * 광고 자리는 자체 광고(광고 없애기 안내)를 보여줘요. 광고 단위 ID는 plan.ts의 STORE_CONFIG.admob.
 */
type AdsModule = typeof import('react-native-google-mobile-ads');

const os = Platform.OS === 'ios' ? 'ios' : 'android';

// 수익화가 꺼져 있으면(무료 출시) AdMob을 불러오지 않아요. 동의 화면·ATT 알림도 안 떠요 (#110)
export const BANNER_UNIT_ID = !MONETIZATION_ENABLED
  ? null
  : bannerUnitId({
      platform: Platform.OS,
      isExpoGo: IS_EXPO_GO,
      hasNativeModule: hasNativeModule('RNGoogleMobileAdsModule'),
      isDev: __DEV__,
      configured: STORE_CONFIG.admob.bannerUnitId[os],
      testId: STORE_CONFIG.admob.testBannerUnitId[os],
    });

let mod: AdsModule | null | undefined;

/** AdMob 모듈. 쓸 수 없는 환경이면 불러오지 않고 null (Expo Go에서 불러오면 앱이 죽어요) */
export function adsModule(): AdsModule | null {
  if (mod !== undefined) return mod;
  if (!BANNER_UNIT_ID) return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('react-native-google-mobile-ads') as AdsModule;
  } catch {
    mod = null;
  }
  return mod;
}

let starting: Promise<boolean> | null = null;

/**
 * 광고를 처음 보여주기 직전에 한 번 불러요 (앱 실행마다 한 번).
 * Google 권장 순서: UMP 동의(유럽 등) → iOS 추적 허용(ATT) → SDK 시작.
 * 광고를 요청해도 되면 true. 동의를 못 받으면 false라 자체 광고를 보여줘요.
 */
export function startAds(): Promise<boolean> {
  starting ??= run().catch(() => false);
  return starting;
}

async function run() {
  const m = adsModule();
  if (!m) return false;
  const { AdsConsent } = m;
  let canRequestAds = false;
  try {
    // 동의가 필요한 지역이면 동의 화면을 띄우고, 필요 없으면 바로 끝나요
    canRequestAds = (await AdsConsent.gatherConsent()).canRequestAds;
  } catch {
    // 동의 정보를 새로 못 받아도(오프라인 등) 지난번에 받은 동의로 판단해요
    canRequestAds = await AdsConsent.getConsentInfo()
      .then((info) => info.canRequestAds)
      .catch(() => false);
  }
  if (Platform.OS === 'ios') {
    // AdMob에 ATT 안내 메시지를 설정했다면 UMP가 이미 물어봤어요. 아직 안 물어봤을 때만 물어요
    try {
      const { status } = await getTrackingPermissionsAsync();
      if (status === PermissionStatus.UNDETERMINED) await requestTrackingPermissionsAsync();
    } catch {
      // 추적 허용을 못 물어도 맞춤이 아닌 광고는 나와요
    }
  }
  if (!canRequestAds) return false;
  await m.default().initialize();
  return true;
}

/** 유럽 등에서 광고 동의를 바꿀 수 있는 버튼을 보여줘야 하는지 (Google 정책) */
export async function privacyOptionsRequired(): Promise<boolean> {
  const m = adsModule();
  // 이번 실행에 광고를 안 띄웠으면 동의 정보도 안 받았어요. 여기서 동의 화면을 새로 띄우지 않아요
  if (!m || !starting) return false;
  try {
    await starting;
    const info = await m.AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === m.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

/** 광고 동의 다시 고르기 화면 */
export async function showPrivacyOptions() {
  const m = adsModule();
  if (!m) return;
  try {
    await m.AdsConsent.showPrivacyOptionsForm();
  } catch {
    // 화면을 못 띄워도 앱은 그대로 써요
  }
}
