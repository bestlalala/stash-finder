# E2E 테스트

두 가지가 있어요. 웹 E2E는 PR마다, 시뮬레이터 E2E는 main으로 가는 릴리스 PR에서 돌아요.

## 웹 E2E (Playwright) — `e2e/`

- 웹으로 내보낸 앱(`dist`)을 `expo serve`로 띄우고 휴대폰 크기 크롬(Pixel 7)으로 눌러 봐요.
- 카메라는 크롬 가짜 카메라를 써서, 사진 기록 흐름(찍기 → 이름 → 방·수납장·칸 → 저장 → 검색)까지 확인해요.
- AI는 온보딩에서 'AI 없이 쓰기'를 골라 서버(`/api/tag`)를 부르지 않아요.
- CI: `.github/workflows/ci.yml`의 `e2e-web` 잡. 실패하면 Actions 실행 화면 Artifacts의 `playwright-report`에서 스크린샷·영상·trace를 봐요.

```bash
npx playwright install chromium   # 처음 한 번
npm run test:e2e                  # 웹 export 후 테스트
npx playwright test --ui          # 화면 보며 돌리기 (export는 먼저 해 둬야 해요)
npx playwright show-report        # 마지막 결과 보기
```

테스트 쓸 때
- 버튼은 `getByRole('button', { name })`로 찾아요. 글자 없는 버튼은 `accessibilityLabel`이 이름이 돼요.
- 웹은 이전 화면이 뒤에 남아 있어서 같은 글자가 두 번 잡힐 수 있어요. `.filter({ visible: true })`를 붙여요.
- 대화상자가 닫히며 포커스를 되돌리는 동안 입력하면 글자가 사라져요. 대화상자가 사라진 걸 확인한 뒤 입력해요.

## 시뮬레이터 E2E (Maestro + EAS Workflows) — `.maestro/`, `.eas/workflows/`

- `eas.json`의 `e2e-test` 프로필로 iOS 시뮬레이터 앱·안드로이드 apk를 만들고, EAS에서 Maestro 흐름을 돌려요.
- EAS 빌드 비용이 들어서 `main`으로 가는 PR에서만 돌아요. 필요하면 직접 돌려요:
  `npx eas-cli@latest workflow:run .eas/workflows/e2e-ios.yml`
- PR에서 돌게 하려면 expo.dev 프로젝트 설정에서 GitHub 저장소를 연결해야 해요.
- 시뮬레이터에는 카메라가 없어서 사진 없는 흐름(온보딩·검색·우리집 공간)만 눌러요.
- 로컬: [Maestro 설치](https://docs.maestro.dev) 후 시뮬레이터에 앱을 깔고 `maestro test .maestro/`.
- 번들 ID(`appId`)가 바뀌면 `.maestro/*.yml`도 같이 바꿔요.
