import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bannerUnitId,
  billingMode,
  entitlementFromCustomerInfo,
  findPackage,
  FOREVER,
  hasAnything,
  purchaseFailure,
} from './store-logic.ts';

const IDS = { plus: 'plus', adFree: 'ad_free' };
const native = { platform: 'ios', isExpoGo: false, hasNativeModule: true };

test('billingMode: 개발 빌드·출시 빌드에 키가 있으면 실제 결제예요', () => {
  assert.equal(billingMode({ ...native, isDev: true, apiKey: 'appl_x' }), 'store');
  assert.equal(billingMode({ ...native, platform: 'android', isDev: false, apiKey: 'goog_x' }), 'store');
});

test('billingMode: Expo Go·웹·네이티브 모듈 없음은 개발 중엔 모의 결제예요', () => {
  assert.equal(billingMode({ ...native, isExpoGo: true, isDev: true, apiKey: 'appl_x' }), 'mock');
  assert.equal(billingMode({ ...native, platform: 'web', isDev: true, apiKey: 'appl_x' }), 'mock');
  assert.equal(billingMode({ ...native, hasNativeModule: false, isDev: true, apiKey: 'appl_x' }), 'mock');
  assert.equal(billingMode({ ...native, isDev: true, apiKey: '' }), 'mock');
});

test('billingMode: 출시 빌드에서 키가 없으면 결제를 막아요 (플러스가 공짜로 풀리지 않게)', () => {
  assert.equal(billingMode({ ...native, isDev: false, apiKey: '' }), 'unavailable');
  assert.equal(billingMode({ ...native, platform: 'web', isDev: false, apiKey: 'x' }), 'unavailable');
  assert.equal(billingMode({ ...native, isExpoGo: true, isDev: false, apiKey: 'x' }), 'unavailable');
});

const TEST = 'ca-app-pub-3940256099942544/2435281174';
const REAL = 'ca-app-pub-1111111111111111/2222222222';

test('bannerUnitId: Expo Go·웹·네이티브 모듈 없음이면 자체 광고(null)예요', () => {
  assert.equal(bannerUnitId({ ...native, isExpoGo: true, isDev: true, configured: REAL, testId: TEST }), null);
  assert.equal(bannerUnitId({ ...native, platform: 'web', isDev: true, configured: REAL, testId: TEST }), null);
  assert.equal(bannerUnitId({ ...native, hasNativeModule: false, isDev: false, configured: REAL, testId: TEST }), null);
});

test('bannerUnitId: 개발 중엔 테스트 광고, 출시 빌드에서 테스트 ID 그대로면 자체 광고예요', () => {
  assert.equal(bannerUnitId({ ...native, isDev: true, configured: TEST, testId: TEST }), TEST);
  assert.equal(bannerUnitId({ ...native, isDev: true, configured: '', testId: TEST }), TEST);
  assert.equal(bannerUnitId({ ...native, isDev: false, configured: TEST, testId: TEST }), null);
  assert.equal(bannerUnitId({ ...native, isDev: false, configured: '', testId: TEST }), null);
});

test('bannerUnitId: 실제 ID를 넣으면 개발·출시 모두 그 ID를 써요', () => {
  assert.equal(bannerUnitId({ ...native, isDev: false, configured: REAL, testId: TEST }), REAL);
  assert.equal(bannerUnitId({ ...native, isDev: true, configured: REAL, testId: TEST }), REAL);
});

test('entitlementFromCustomerInfo: 아무것도 안 샀으면 무료예요', () => {
  assert.deepEqual(entitlementFromCustomerInfo({ entitlements: { active: {} } }, IDS), { adFree: false, plusUntil: null });
});

test('entitlementFromCustomerInfo: 광고 없애기와 플러스 만료 시각을 옮겨요', () => {
  const until = Date.UTC(2027, 11, 19);
  const info = {
    entitlements: {
      active: {
        ad_free: { isActive: true, expirationDateMillis: null },
        plus: { isActive: true, expirationDateMillis: until },
      },
    },
  };
  assert.deepEqual(entitlementFromCustomerInfo(info, IDS), { adFree: true, plusUntil: until });
});

test('entitlementFromCustomerInfo: 밀리초가 없으면 날짜 문자열을 읽고, 끝나는 날이 없으면 아주 먼 미래예요', () => {
  const fromString = entitlementFromCustomerInfo(
    { entitlements: { active: { plus: { isActive: true, expirationDate: '2027-01-01T00:00:00Z' } } } },
    IDS,
  );
  assert.equal(fromString.plusUntil, Date.UTC(2027, 0, 1));
  const forever = entitlementFromCustomerInfo({ entitlements: { active: { plus: { isActive: true, expirationDate: null } } } }, IDS);
  assert.equal(forever.plusUntil, FOREVER);
});

test('entitlementFromCustomerInfo: 비활성 권한과 모르는 권한은 무시해요', () => {
  const info = {
    entitlements: {
      active: {
        plus: { isActive: false, expirationDateMillis: Date.UTC(2027, 0, 1) },
        something_else: { isActive: true, expirationDateMillis: null },
      },
    },
  };
  assert.deepEqual(entitlementFromCustomerInfo(info, IDS), { adFree: false, plusUntil: null });
});

test('hasAnything: 광고 없애기나 아직 안 끝난 플러스가 있어야 되찾았다고 해요', () => {
  const now = Date.UTC(2026, 11, 19);
  assert.equal(hasAnything({ adFree: false, plusUntil: null }, now), false);
  assert.equal(hasAnything({ adFree: true, plusUntil: null }, now), true);
  assert.equal(hasAnything({ adFree: false, plusUntil: now + 1 }, now), true);
  assert.equal(hasAnything({ adFree: false, plusUntil: now - 1 }, now), false);
});

test('findPackage: 상품 ID가 같은 패키지를 찾고, 안드로이드 "상품:기본요금제" 모양도 맞춰요', () => {
  const pkgs = [
    { identifier: '$rc_annual', product: { identifier: 'stashfinder.plus.yearly:yearly' } },
    { identifier: '$rc_monthly', product: { identifier: 'stashfinder.plus.monthly' } },
    { identifier: 'remove_ads', product: { identifier: 'stashfinder.remove_ads' } },
  ];
  assert.equal(findPackage(pkgs, 'stashfinder.plus.monthly')?.identifier, '$rc_monthly');
  assert.equal(findPackage(pkgs, 'stashfinder.plus.yearly')?.identifier, '$rc_annual');
  assert.equal(findPackage(pkgs, 'stashfinder.remove_ads')?.identifier, 'remove_ads');
  assert.equal(findPackage(pkgs, 'stashfinder.plus'), null);
});

test('purchaseFailure: 사용자가 취소하면 문구 없이 cancelled예요', () => {
  assert.deepEqual(purchaseFailure({ code: '1' }), { ok: false, reason: 'cancelled' });
  assert.deepEqual(purchaseFailure({ code: '99', userCancelled: true }), { ok: false, reason: 'cancelled' });
});

test('purchaseFailure: 승인 대기·인터넷·이미 산 상품은 알맞은 안내를 줘요', () => {
  assert.match(purchaseFailure({ code: '20' }).message ?? '', /승인을 기다리고/);
  assert.match(purchaseFailure({ code: '10' }).message ?? '', /인터넷 연결/);
  const owned = purchaseFailure({ code: '6' });
  assert.equal(owned.alreadyOwned, true);
  assert.match(owned.message ?? '', /구매 복원/);
  assert.equal(purchaseFailure({ code: '5' }).reason, 'unavailable');
});

test('purchaseFailure: 모르는 오류는 문구 없이 error라 화면 기본 문구를 써요', () => {
  assert.deepEqual(purchaseFailure(new Error('boom')), { ok: false, reason: 'error' });
  assert.deepEqual(purchaseFailure(undefined), { ok: false, reason: 'error' });
});
