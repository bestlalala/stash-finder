# 배포

## 브랜치

| 브랜치 | 역할 | 자동으로 하는 일 |
|---|---|---|
| `main` | 실제 운영 서비스 | 합쳐지면 검사 → **운영 배포**(EAS Hosting) |
| `develop` | 개발용 | 푸시·PR에서 검사만 해요. 배포하지 않고 **로컬에서 테스트**해요 |
| `feat/*` 등 | 기능 작업 | `develop`으로 PR → 검사 |

흐름: `feat/*` → PR → `develop` (로컬 테스트) → PR → `main` (운영 배포)

## 워크플로

- `.github/workflows/ci.yml`: 타입체크(`tsc`), 린트(`expo lint`), 테스트(`npm test`). `main`·`develop` 대상 PR과 `develop` 푸시에서 돌아요.
- `.github/workflows/deploy.yml`: `main`에 푸시되면 위 검사를 먼저 돌리고, 통과하면 배포해요. Actions 탭에서 수동 실행(`workflow_dispatch`)도 돼요.
  1. `eas env:pull --environment production`: EAS production 환경의 공개 변수(`EXPO_PUBLIC_*`)를 받아요
  2. `npx expo export --platform web`: 공개 변수를 앱 번들에 넣어요
  3. `eas deploy --prod --environment production`: 서버(`/api/tag`)에 secret을 포함한 production 변수를 넣고 배포해요
- 배포는 겹치면 순서대로 하나씩 해요(중간에 끊지 않아요).

## 처음 한 번만

1. **EXPO_TOKEN**: https://expo.dev/settings/access-tokens 에서 토큰을 만들고, 명령이 값을 물어보면 붙여넣어요. 토큰을 채팅·코드에 적지 마세요.
   ```bash
   gh secret set EXPO_TOKEN
   ```
2. **첫 배포는 로컬에서 한 번** 해서 운영 도메인을 만들어요(CI는 `--non-interactive`라 물어볼 수 없어요).
   ```bash
   npx expo export --platform web
   ```
   ```bash
   npx eas-cli@latest deploy --prod --environment production
   ```
3. **EAS production 환경 변수**가 들어 있어야 해요: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`(secret), `ANTHROPIC_API_KEY`(secret), `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. 설정법은 `docs/ai-tagging.md`.
4. (권장) GitHub Settings > Branches에서 `main`·`develop`에 "PR 필수 + `checks` 통과 필수"를 걸어요. Settings > Environments > `production`에 승인자를 넣으면 배포 전에 사람이 한 번 확인해요.

## develop 로컬 테스트
`.env.local`에 값을 채우고 `npx expo start`. 개발 서버가 `/api/tag`도 같이 돌려서 운영 서버와 따로 확인할 수 있어요. (운영과 다른 Supabase 프로젝트를 쓰려면 `.env.local`에만 그 값을 넣어요.)

## 알아두기
- 앱이 배포한 서버 주소를 부르게 하는 설정은 `docs/ai-tagging.md`의 배포 항목을 따라요(알파 기능).
- 모바일 앱 빌드·스토어 제출(`eas build`, `eas submit`)은 이 워크플로에 포함되지 않아요.
