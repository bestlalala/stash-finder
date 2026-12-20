/** 웹엔 AdMob이 없어요. 광고 자리는 자체 광고를 보여줘요 (ads.ts와 같은 모양) */
export const BANNER_UNIT_ID: string | null = null;

export function adsModule(): null {
  return null;
}

export async function startAds() {
  return false;
}

export async function privacyOptionsRequired() {
  return false;
}

export async function showPrivacyOptions() {}
