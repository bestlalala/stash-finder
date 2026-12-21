# 결제·광고 연결 체크리스트 (RevenueCat · AdMob)

> 코드는 연결돼 있어요 (#100). 아래는 대시보드에서 사람이 해야 하는 일이에요.
> 값을 바꿀 곳은 `src/lib/plan.ts`의 `PRODUCTS`·`STORE_CONFIG`, `app.json`의 `react-native-google-mobile-ads` 플러그인, `.env.local` 세 곳뿐이에요.

## 어떻게 동작하나

> **수익화 스위치가 먼저예요.** `EXPO_PUBLIC_MONETIZATION=on`이 아니면 (무료 출시, #110) 아래 표와 상관없이 결제·광고를 아예 부르지 않아요. 광고 자리·플러스 안내·`/plus` 화면이 숨고, 방 개수 제한도 없어요. AI 월 한도만 남아요.
> 수익화를 켤 때는 `.env.local`과 EAS 환경 변수(`preview`·`production`)에 `EXPO_PUBLIC_MONETIZATION=on`을 넣어요.

| 환경 | 결제 | 광고 |
|---|---|---|
| Expo Go, 웹 | 모의 결제 (개발 중에만 "성공") | 자체 광고 (광고 없애기 안내) |
| 개발 빌드, RevenueCat 키 없음 | 모의 결제 | AdMob 테스트 광고 |
| 개발 빌드, 키 있음 | 실제 결제 (샌드박스) | AdMob 테스트 광고 (실제 ID를 넣었으면 실제 광고) |
| 출시 빌드, 키 없음 | **결제 막음** ("결제는 곧 열려요") | 실제 ID 없으면 자체 광고 |
| 출시 빌드, 키·ID 있음 | 실제 결제 | 실제 광고 |

- 판단 로직: `src/lib/store-logic.ts` (`billingMode`, `bannerUnitId`), 테스트 `store-logic.test.ts`.
- 앱을 켤 때 스토어에 권한을 물어서 저장된 값을 맞춰요 (구독 만료·환불·다른 기기 구매 반영).
- 광고는 처음 보여줄 때(기록 3건 이후) UMP 동의 → iOS 추적 허용(ATT) → AdMob 시작 순서로 물어요. 광고 없애기·플러스 사용자에겐 아무것도 묻지 않아요.
- 실제 결제·광고는 네이티브 모듈이라 **개발 빌드**(`eas build --profile development`)에서만 확인할 수 있어요.

## 1. 앱 스토어 상품 만들기

상품 ID는 `src/lib/plan.ts`의 `storeId`와 똑같이 만들어요. 바꾸려면 plan.ts도 같이 바꿔요.

| 앱 안 id | 스토어 상품 ID | 종류 | 가격 |
|---|---|---|---|
| `plus_yearly` | `stashfinder.plus.yearly` | 자동 갱신 구독 (1년), 7일 무료 체험 | 14,900원 |
| `plus_monthly` | `stashfinder.plus.monthly` | 자동 갱신 구독 (1개월) | 1,900원 |
| `remove_ads` | `stashfinder.remove_ads` | 비소모성 (iOS) / 일회성 상품 (Android) | 9,900원 |

### App Store Connect
- [ ] 유료 앱 계약(Paid Apps Agreement)·세금·은행 정보
- [ ] 구독 그룹 하나(예: "어따둠 플러스")에 연·월 구독 두 개. 연 구독에 7일 무료 체험(Introductory Offer)
- [ ] 비소모성 상품 `stashfinder.remove_ads`
- [ ] 상품마다 현지화 이름·설명·심사용 스크린샷
- [ ] App Store Connect API 키(In-App Purchase 키)를 RevenueCat에 연결
- [ ] 샌드박스 테스터 계정 만들기
- [ ] 소규모 사업자 프로그램(수수료 15%) 신청 (비즈니스 모델 가정)

### Google Play Console
- [ ] 결제 프로필(판매자 계정)
- [ ] 구독 `stashfinder.plus.yearly`, `stashfinder.plus.monthly` + 각 기본 요금제(base plan). 연 구독에 7일 무료 체험 혜택(offer)
- [ ] 일회성 상품 `stashfinder.remove_ads`
- [ ] 서비스 계정 JSON을 RevenueCat에 연결 (Play Developer API 권한)
- [ ] 라이선스 테스터 등록, 내부 테스트 트랙에 개발 빌드 올리기 (Play 결제는 스토어에서 받은 빌드에서만 돼요)

## 2. RevenueCat 대시보드

- [ ] 프로젝트 만들고 iOS 앱(번들 ID)·Android 앱(패키지 이름) 추가
- [ ] **Entitlement 두 개** — 식별자는 `src/lib/plan.ts`의 `STORE_CONFIG.revenueCat.entitlements`와 같아야 해요
  - `plus` ← `stashfinder.plus.yearly`, `stashfinder.plus.monthly` 연결
  - `ad_free` ← `stashfinder.remove_ads` 연결 (플러스엔 광고 없음이 이미 포함돼서 구독 상품은 안 붙여도 돼요)
- [ ] **Offering** `default`를 Current로: 패키지 `$rc_annual`(연), `$rc_monthly`(월), 커스텀 `remove_ads`. 앱은 패키지 안의 상품 ID로 찾아요. 오퍼링에 없으면 상품 ID로 직접 찾아요
- [ ] 공개 SDK 키 두 개(iOS `appl_…`, Android `goog_…`)를 `.env.local`에 넣기
  - `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`
  - EAS 빌드에도 같은 값이 들어가야 해요: EAS 환경 변수(`preview`·`production`)에 추가
- [ ] (나중에) 서버 월 한도의 `is_plus`를 RevenueCat 웹훅으로 채우기 — AI 서버가 플러스를 알 수 있게

## 3. AdMob

- [ ] AdMob 계정·앱 두 개(iOS, Android) 등록 → 앱 ID(`ca-app-pub-…~…`)
- [ ] `app.json`의 `react-native-google-mobile-ads` 플러그인 `iosAppId`·`androidAppId`를 실제 앱 ID로 바꾸기 (지금은 Google 공식 테스트 앱 ID)
- [ ] 적응형 배너 광고 단위 두 개 만들기 → `src/lib/plan.ts`의 `STORE_CONFIG.admob.bannerUnitId`에 넣기
  - 출시 빌드에서 테스트 ID 그대로면 실제 광고 대신 자체 광고가 나와요 (테스트 광고를 사용자에게 안 보내요)
- [ ] **개인정보 보호 및 메시지(Privacy & messaging)**
  - GDPR(유럽 규정) 동의 메시지 만들고 게시 → 유럽·영국·스위스 사용자에게 동의 화면이 떠요
  - **iOS IDFA 안내 메시지(ATT 설명)** 만들고 게시 → UMP가 ATT 알림 전에 설명 화면을 보여줘요. 없으면 앱이 직접 ATT 알림만 띄워요
  - 미국 주 개인정보 규정 메시지(선택)
- [ ] app-ads.txt를 개발자 웹사이트에 올리기 (스토어에 적은 웹사이트 주소 기준)
- [ ] 실기기 테스트할 때 콘솔 로그의 테스트 기기 ID 등록 (실제 광고 단위로 자기 광고를 누르면 계정이 정지될 수 있어요)
- [ ] (선택) SKAdNetwork 식별자 목록을 플러그인 `skAdNetworkItems`에 추가 — 광고 전환 추적이 좋아져요 (https://developers.google.com/admob/ios/3p-skadnetworks)
- [ ] Android 출시 빌드에서 코드 축소(R8)를 켠다면 `expo-build-properties`의 `extraProguardRules`에 `-keep class com.google.android.gms.internal.consent_sdk.** { *; }` 추가 (AdMob 동의 문서 권장. 이 저장소는 아직 축소 설정을 따로 켜지 않았어요)

## 4. 스토어 심사·개인정보 신고

- [ ] App Store 개인정보 "영양 성분표": 광고 목적의 기기 ID·사용 데이터·대략적 위치(AdMob), 구매 기록(RevenueCat) — "추적에 사용" 체크
- [ ] Play Console 데이터 보안 양식: 광고 ID 수집, 구매 기록. 광고 ID 권한 사용 신고(Advertising ID 선언)와 "광고 포함" 표시
- [ ] 콘텐츠 등급 설문 다시 (광고 포함)
- [ ] 이용약관·개인정보처리방침 URL을 `src/lib/plan.ts`의 `LEGAL_URLS`에 넣기 (구독 화면 필수). 개인정보처리방침에 AdMob·RevenueCat 제3자 제공 적기
- [ ] 설정 화면의 "광고 개인정보 설정" 버튼은 유럽 등에서 동의가 필요할 때만 보여요 (Google 정책)

## 5. 개발 빌드에서 확인할 것

- [ ] 개발 빌드엔 `expo-dev-client`가 필요해요 (`npx expo install expo-dev-client`, eas.json `development` 프로필). 스토어 빌드 준비 작업과 함께 해요
- [ ] iOS 샌드박스: 연·월 구독 구매 → 플러스 표시, 앱 다시 켜도 유지, 구매 복원
- [ ] Android 라이선스 테스터: 같은 흐름 + 광고 없애기 구매
- [ ] 결제 창에서 취소 → 아무 안내 없이 페이월 그대로
- [ ] 구독 만료(샌드박스는 몇 분) → 앱 다시 켜면 무료로 돌아감
- [ ] 기록 3건 이후 홈 아래 테스트 배너, iOS ATT 알림 한 번만 뜸
- [ ] 유럽 동의 화면: `AdsConsent.requestInfoUpdate({ debugGeography: AdsConsentDebugGeography.EEA, testDeviceIdentifiers: [...] })`로 잠깐 바꿔서 확인
- [ ] 비행기 모드에서 광고 자리 → 자체 광고, 앱 정상
- [ ] 광고 없애기 사면 배너가 바로 사라짐
