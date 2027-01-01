# 에셋 출처와 라이선스

앱 안 고지 화면(설정 → 오픈소스 라이선스)의 "그림 · 글꼴 출처"와 같은 내용을 자세히 적은 문서.
코드 밖 에셋(글꼴·이미지·아이콘)을 추가하거나 바꾸면 이 표와 `src/lib/oss-licenses.ts`의 `ASSET_CREDITS`를 같이 고친다.

## 앱에 들어가는 에셋

| 에셋 | 위치 | 출처 | 라이선스 |
| --- | --- | --- | --- |
| 본문 글꼴 | 없음 | 기기 시스템 글꼴 사용 (iOS·Android·브라우저 기본) | 해당 없음 |
| Material Symbols 글꼴 (Android) | `@expo-google-fonts/material-symbols` (npm) | Google Fonts. `expo-symbols`가 Android 번들에 TTF로 넣음. 앱 코드에서 직접 쓰지는 않음 | Apache-2.0 (글꼴), MIT (패키지 코드). 원문은 라이선스 화면 목록에 포함 |
| 앱 아이콘 (라이트·다크·틴트·Android 적응형·파비콘) | `assets/images/icon*.png`, `android-icon-*.png`, `favicon.png` | 자체 제작. `scripts/make-icons.swift`가 코드로 그림 | 자체 저작물 |
| 스플래시 | `assets/images/splash-icon*.png` | 자체 제작. `scripts/make-splash.swift` | 자체 저작물 |
| 수납장 프리셋 그림·핀·온보딩/도움말 그림 | `src/lib/furniture.ts`, `src/components/*-art.tsx`, `furniture-view.tsx` 등 | 자체 제작. `react-native-svg`로 코드에서 그림 | 자체 저작물 |
| 마스코트 '뭉치' 표정 4종 + 토마토 핀 | `assets/images/mung/*.png` | 프로젝트에서 추가 (커밋 f292fcb). **제작 방식(직접 제작·3D 렌더·생성형 도구 등)과 권리 확인 필요** | 확인 필요 |

- 앱 코드는 아이콘 폰트(`@expo/vector-icons` 등)나 SF Symbols를 직접 쓰지 않는다. 화면의 ›, ▾ 같은 기호는 글자로 그린다.
- 이모지는 기기 시스템 글꼴로 표시되며 앱에 이미지로 넣지 않는다.

## 앱에서 쓰지 않는 템플릿 이미지

`assets/images/`에 Expo 템플릿에서 온 이미지(`react-logo*.png`, `expo-logo.png`, `expo-badge*.png`, `logo-glow.png`, `tutorial-web.png`, `tabIcons/`)가 남아 있다.
코드에서 참조하지 않아 앱 번들에 들어가지 않는다. 정리는 별도 이슈로 다룬다.

## 오픈소스 패키지

npm 패키지 고지는 `scripts/oss-licenses.mjs`가 만든다. 대상은 앱 사용자에게 실제로 배포되는 패키지뿐이다.

1. 웹·iOS·Android 클라이언트 번들에 코드가 들어간 패키지. `expo export --source-maps`로 번들을 만들고 소스맵 `sources`에서 뽑는다. 결과는 `scripts/oss-licenses-shipped.json`에 남긴다.
2. 네이티브 코드로 앱에 링크되는 패키지 (`expo-module.config.json`, `*.podspec`, `android/build.gradle`가 있는 프로덕션 의존성). JS에서 안 불러도 앱 바이너리에 들어간다.

빼는 것:
- dev 의존성, 빌드 도구(metro, babel 등). 앱에 들어가지 않는다.
- 서버(`/api/tag`)와 웹 서버 렌더에서만 도는 패키지(`@anthropic-ai/sdk`, `zod` 등). 사용자에게 배포되지 않는다.

```bash
npm run licenses         # 번들을 만들어 목록 두 파일을 다시 만든다 (1분쯤)
npm run licenses:check   # 번들까지 다시 만들어 커밋된 목록과 같은지 확인 (CI licenses 잡)
```

- 의존성을 바꾸면(`npx expo install` 등) `npm run licenses`로 다시 만들어 같이 커밋한다.
  - 버전만 바뀐 경우: `npm test`가 실패한다 (번들 없이 빠르게 확인).
  - 새 패키지가 번들에 들어간 경우: CI `licenses` 잡이 실패한다.
- 원문은 각 패키지의 `LICENSE`·`COPYING`·`NOTICE` 파일. 파일이 없는 패키지(모노레포 하위 패키지 등)는 화면에 라이선스 이름·저작자·저장소 링크를 보여준다.
- npm 밖의 네이티브 라이브러리(React Native가 쓰는 Hermes·Folly·Yoga, Google Mobile Ads SDK, RevenueCat SDK 등 CocoaPods·Gradle로 받는 것)는 이 목록에 없다.
