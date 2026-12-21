# E2E 테스트

웹 E2E(Playwright)가 PR마다 돌아요.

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

## 실기기 확인

- 시뮬레이터 E2E(Maestro + EAS Workflows)는 무료 플랜에서 Maestro 작업이 안 되고 빌드 횟수를 써서 두지 않아요.
- 카메라·결제·광고·백업처럼 웹에서 못 보는 부분은 개발 빌드로 실기기에서 직접 확인해요.
