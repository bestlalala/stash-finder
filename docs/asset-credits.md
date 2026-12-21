# 에셋 출처와 라이선스

앱 안 고지 화면(설정 → 오픈소스 라이선스)의 "그림 · 글꼴 출처"와 같은 내용을 자세히 적은 문서.
코드 밖 에셋(글꼴·이미지·아이콘)을 추가하거나 바꾸면 이 표와 `src/lib/oss-licenses.ts`의 `ASSET_CREDITS`를 같이 고친다.

## 앱에 들어가는 에셋

| 에셋 | 위치 | 출처 | 라이선스 |
| --- | --- | --- | --- |
| 글꼴 | 없음 | 기기 시스템 글꼴 사용 (iOS·Android·브라우저 기본). 글꼴 파일을 번들하지 않음 | 해당 없음 |
| 앱 아이콘 (라이트·다크·틴트·Android 적응형·파비콘) | `assets/images/icon*.png`, `android-icon-*.png`, `favicon.png` | 자체 제작. `scripts/make-icons.swift`가 코드로 그림 | 자체 저작물 |
| 스플래시 | `assets/images/splash-icon*.png` | 자체 제작. `scripts/make-splash.swift` | 자체 저작물 |
| 수납장 프리셋 그림·핀·온보딩/도움말 그림 | `src/lib/furniture.ts`, `src/components/*-art.tsx`, `furniture-view.tsx` 등 | 자체 제작. `react-native-svg`로 코드에서 그림 | 자체 저작물 |
| 마스코트 '뭉치' 표정 4종 + 토마토 핀 | `assets/images/mung/*.png` | 프로젝트에서 추가 (커밋 f292fcb). **제작 방식(직접 제작·3D 렌더·생성형 도구 등)과 권리 확인 필요** | 확인 필요 |

- 아이콘 폰트(`@expo/vector-icons` 등)와 SF Symbols는 쓰지 않는다. 화면의 ›, ▾ 같은 기호는 글자로 그린다.
- 이모지는 기기 시스템 글꼴로 표시되며 앱에 이미지로 넣지 않는다.

## 앱에서 쓰지 않는 템플릿 이미지

`assets/images/`에 Expo 템플릿에서 온 이미지(`react-logo*.png`, `expo-logo.png`, `expo-badge*.png`, `logo-glow.png`, `tutorial-web.png`, `tabIcons/`)가 남아 있다.
코드에서 참조하지 않아 앱 번들에 들어가지 않는다. 정리는 별도 이슈로 다룬다.

## 오픈소스 패키지

npm 패키지 고지는 `scripts/oss-licenses.mjs`가 `package-lock.json`의 프로덕션 의존성에서 만든다.

```bash
npm run licenses         # src/generated/oss-licenses.json 다시 만들기
npm run licenses:check   # 지금 의존성과 맞는지 확인
```

- 의존성을 바꾸면(`npx expo install` 등) `npm run licenses`로 다시 만들어 같이 커밋한다. 안 하면 `npm test`(CI)가 실패한다.
- dev 의존성과 OS·CPU별 빌드 도구 바이너리(`os`/`cpu` 지정 패키지)는 앱에 들어가지 않으므로 뺀다.
- 원문은 각 패키지의 `LICENSE`·`COPYING`·`NOTICE` 파일. 파일이 없는 패키지(모노레포 하위 패키지 등)는 화면에 라이선스 이름·저작자·저장소 링크를 보여준다.
