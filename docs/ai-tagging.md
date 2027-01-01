# AI 태깅

## 어떻게 동작하나요

```
앱: 사진 찍기 → 가로 1024px JPEG로 줄이기 → POST /api/tag
서버(src/app/api/tag+api.ts): Claude 비전 모델 호출 → 구조화된 JSON
앱: 태그 붙이기 + (수납함이면) 메모 권하기
```

AI가 돌려주는 것 (`src/lib/tag-types.ts`):

| 필드 | 뜻 | 앱에서 |
|---|---|---|
| `kind` | `items` 물건이 보임 / `container` 닫힌 수납함 / `place` 수납장·선반 | `container`면 메모 칸을 크게 보여줘요 |
| `tags` | **사진에 실제로 보이는 것만** | 바로 태그로 붙어요 |
| `aliases` | 태그의 다른 이름 (전기장판 → 전기요, 온수매트). 서버가 정제해요: 20자 초과·6자리 이상 숫자가 든 항목·태그와 같은 말은 버려요 | 화면엔 안 보이고 **검색에만** 써요 (태그보다 낮은 점수) |
| `labelText` | 상자·가방에 적힌 글씨 | 검색 대상이 돼요 |
| `guesses` | 안 보이는 내용물 추측 | "혹시 이건가요?" 칩. **눌러야** 메모에 들어가요 |
| `memoPrompt` | 메모를 권하는 한 문장 | 메모 칸 위 질문 |

### 수납함은 메모가 핵심이에요
리빙박스·수납 가방은 사진으로 안이 안 보여요. AI가 추측한 내용물을 태그에 자동으로 붙이면, 몇 달 뒤 엉뚱한 상자를 찾게 돼요. 그래서:
- 태그에는 **보이는 것(상자 자체, 라벨 글씨)**만 넣어요.
- 추측은 칩으로만 보여주고, 사용자가 눌러야 메모에 들어가요.
- 수납함이면 기록 중간(넣는 중 화면)과 저장 화면에서 메모 칸을 강조해요. 메모는 검색돼요.

## 설정

1. Claude Console(platform.claude.com)에서 API 키를 만들어요.
2. `.env.example`을 `.env.local`로 복사하고 `ANTHROPIC_API_KEY`를 채워요.
3. `npx expo start`로 띄우면 개발 서버가 `/api/tag`도 같이 돌려요.
4. 키가 없으면 개발 빌드에선 예시 결과가 나오고, 출시 빌드에선 "AI 메모를 만들지 못했어요"가 나와요. AI 횟수는 차감되지 않아요.

### 배포 (EAS Hosting)
```bash
npx expo export --platform web --no-ssg
npx eas-cli@latest deploy
```
- EAS 대시보드의 Hosting 환경 변수에 `ANTHROPIC_API_KEY`, `AI_TAG_MODEL`을 넣어요.

### 앱이 부르는 서버 주소 (origin)
`src/lib/tagger.ts`는 `fetch('/api/tag')`로 상대 주소를 불러요. 어디로 가는지는 실행 환경마다 달라요.

| 환경 | `/api/tag`가 가는 곳 | 근거 |
|---|---|---|
| 웹 (개발·배포) | 지금 열린 페이지 주소 | 브라우저 기본 동작 |
| 네이티브 개발 (`npx expo start`, Expo Go·개발 빌드) | 번들을 내려준 개발 서버 | `@expo/metro-runtime`이 개발 중엔 번들 주소를 먼저 써요 |
| 네이티브 출시 (EAS preview·production, 스토어) | `https://stash-finder.expo.app` | `app.json` `expo-router` 플러그인 `origin` |

- `app.json`에 `["expo-router", { "origin": "https://stash-finder.expo.app" }]`를 넣었어요. 플러그인이 이 값을 `extra.router.origin`에 넣고, 출시 빌드에서 `fetch`가 `/`로 시작하는 주소를 이 origin에 붙여 보내요.
- `EXPO_UNSTABLE_DEPLOY_SERVER=1`(빌드할 때 서버를 자동 배포하고 origin을 미리보기 주소로 채우는 방식)은 Expo 문서에 알파 기능으로 적혀 있어서 쓰지 않아요. 이 방식은 `origin`이 비어 있어야 하고, 빌드마다 다른 미리보기 주소가 들어가요.
- 그래서 **서버 배포(`eas deploy --prod`)를 먼저 하고 앱을 빌드**해요. 앱이 기대하는 `/api/tag` 요청·응답 모양이 바뀌면, 서버를 먼저 올린 뒤 앱 빌드를 내요. 이미 깔린 옛 앱도 같은 서버를 부르니 서버는 옛 요청을 계속 받아야 해요.
- 배포 주소가 바뀌면(커스텀 도메인 등) `origin`을 고치고 **네이티브 빌드를 다시** 해요.
- 개발 중에 출시 빌드로 로컬 서버를 시험하려고 `origin`을 `http://localhost:8081`로 바꿨다면 커밋하기 전에 되돌려요. `src/lib/app-config.test.ts`가 값이 바뀌면 실패해요.

## 비용

사진 1장 ≈ 입력 약 3,100토큰(사진 약 1,900 + 지시문), 출력 약 550토큰으로 잡은 추정치예요. 1달러 = 1,450원 가정.

| 모델 | 1회 | 무료 사용자 월 30회 | 비고 |
|---|---|---|---|
| `claude-haiku-5-5` (**기본값**) | 약 0.9원 | 약 26원 | 비즈니스 모델의 "1회 2~5원" 가정 안에 들어와요 |
| `claude-opus-5-5` | 약 33원 | 약 1,000원 | 가장 정확. 이 가격이면 무료 사용자 광고 수익보다 AI 비용이 커져요 |

Haiku 5.5로 운영해요. 플러스(무제한) 사용자가 월 100회 써도 약 90원이라 구독료(월 1,240원꼴) 안에 충분히 들어와요. 실제 사진에서 특정 유형(예: 어두운 창고, 글씨가 작은 라벨)을 자주 틀리면 그때 `AI_TAG_MODEL`로 상위 모델과 비교해요.

비용 안전장치:
- Claude Console에서 월 사용 한도(spend limit)를 꼭 걸어요.
- 서버는 같은 사용자(또는 기기)가 1분에 12회 넘게 부르면 막아요. 서버 인스턴스 안에서만 세는 장치예요.
- **월 한도는 Supabase를 설정하면 서버가 직접 세요** (아래 "서버 한도"). 설정이 없으면 개발 모드라서 앱 안 카운터와 분당 제한뿐이에요.

## 서버 한도 (Supabase)

```
앱: 익명 로그인(Supabase) → /api/tag 요청에 토큰을 실어요
서버: 토큰 확인 → 월 한도 예약 → 전체 일일 상한 예약 → AI 호출 → (실패하면 두 예약을 되돌려요)
앱: 응답의 usage.used로 앱 카운터를 서버 값에 맞춰요
```

| 상황 | 응답 | 앱 |
|---|---|---|
| 정상 | 200 + `usage: { used, limit }` (플러스는 `limit: null`) | 카운터를 서버 값으로 맞춤 |
| 월 한도 초과 | 429 `quota_exceeded` + `usage` | `skipped`로 표시, 플러스 안내 |
| 전체 일일 상한 초과 / DB 오류 | 503 `service_busy` | `failed`, 1회 환불 |
| 토큰 없음·무효 | 401 `unauthorized` | `failed`, 1회 환불 |
| AI 호출 실패 | 502 등 | `failed`, 서버도 두 예약을 되돌림 |

- 월 키와 일 키는 **서울 시각** 기준이에요 (`src/lib/server/tag-handler.ts`).
- 전체 일일 상한(`AI_DAILY_CAP`, 기본 2000)은 익명 계정을 마구 만들어 한도를 우회해도 하루 요금이 여기서 막히게 하는 안전장치예요.
- 플러스 여부는 `entitlements` 테이블에서 읽어요. 결제(RevenueCat) 웹훅이 채울 자리이고 **지금은 비어 있어서 서버는 모두를 무료로 봐요.** 개발 중엔 `DEV_UNLIMITED_USER_IDS`로 예외를 둘 수 있어요 (운영에는 비워 둬요).
- 코드: 요청 처리 `src/lib/server/tag-handler.ts`(순수 함수, 테스트 있음), Supabase 연결 `src/lib/server/quota-store.ts`, 앱 세션 `src/lib/supabase.ts`, DB `supabase/migrations/20261209000000_ai_usage.sql`.

### 설정
1. Supabase 프로젝트를 만들고 Authentication > Sign In / Providers에서 **Anonymous sign-ins**를 켜요. (익명 로그인은 기본적으로 IP당 시간당 30회 제한이 있어요. 출시 전에 CAPTCHA/Turnstile도 검토해요.)
2. `supabase/migrations/20261209000000_ai_usage.sql`을 적용해요 (CLI: `supabase link` 후 `supabase db push`, 또는 SQL Editor에 붙여넣기).
3. `.env.local`에 `.env.example`의 Supabase 항목을 채워요. `SUPABASE_SERVICE_ROLE_KEY`는 서버(EAS Hosting 환경 변수)에만 넣어요.
4. 서버 키가 둘 다 있을 때만 한도 검사가 켜져요. 앱도 `EXPO_PUBLIC_SUPABASE_*`가 없으면 토큰 없이 요청해서 401이 나요.

## 무료로 쓸 수 있는 것 (2026-12 조사)

| 무엇 | 무료 범위 | 이 앱에 쓸 만한가 |
|---|---|---|
| **EAS Hosting** (API 서버) | 월 10만 요청, 초과 과금 없음 (Free 플랜) | ✅ 초기 서버로 충분해요. 단 Free 플랜은 커스텀 도메인이 없어요 |
| **Claude for Startups** | 초기 창업팀 대상, 파트너 VC 투자 시 API 크레딧 최대 $100K | ❌ 2026-12 기준 신규 신청 마감. 약관이 '회사' 단위라 개인 개발자는 해당될 가능성이 낮아요 |
| **Gemini API 무료 등급** | 텍스트 모델 하루 수십~수백 회 수준, 프로젝트마다 다름 | ⚠️ 무료 등급 입력은 구글 서비스 개선에 쓰일 수 있어요. 집 안 사진이라 개인정보 측면에서 권하지 않아요 |
| **Cloudflare Workers AI** | 하루 1만 Neuron | ⚠️ 비전 모델이 무료 플랜에 포함되는지 확인이 필요하고, 한국어 태깅 품질 검증이 필요해요 |

결론: **서버는 EAS Hosting 무료로 시작하고, AI는 Haiku 5.5**로 운영해요. 스타트업 크레딧은 지금 신청을 받지 않고, 회사 단위 프로그램이라 개인 개발 단계에선 기대하지 않는 게 좋아요. Haiku 5.5면 사용자 1,000명이 무료 한도를 다 써도 월 약 26,000원이에요.

## 개인정보
사진이 Anthropic API로 전송돼요. 개인정보처리방침에 "사진 분석을 위해 외부 AI 서비스(Anthropic)로 전송"을 적어야 해요. API 입력의 학습 사용·보관 기간은 Anthropic 상용 약관을 확인하고 그대로 옮겨 적어요. 프롬프트에서도 얼굴·서류 속 개인정보는 태그로 옮기지 않게 했어요.

## 동의와 끄기
- 처음 AI 태그를 쓰는 순간 동의창이 한 번 떠요("사진이 AI 분석을 위해 서버로 전송돼요. 서버에는 저장하지 않아요").
- 거부하면 AI가 꺼지고, 설정 > "AI 자동 태그" 스위치로 다시 켤 수 있어요(켜면 다음 기록 때 동의창이 다시 떠요).
- 꺼져 있거나 동의 전에는 **서버 호출도, 월 차감도 없어요.** 직접 태그만 쓰면 돼요.
- 값은 AsyncStorage `stash/ai-consent/v1`에 있어요 (`src/lib/ai-prefs.ts`).

## 테스트
`npm test` — 태그 정리(`tag-clean`)와 검색(`search`), 출시 빌드 서버 주소(`app-config`)를 Node 내장 테스트로 확인해요.

## 검증하지 못한 것
- SQL 함수는 PGlite(Postgres WASM)로 테스트했어요. 실제 Supabase에서의 동시 호출·권한은 프로젝트에 적용한 뒤 확인이 필요해요. (함수는 `UPDATE` 한 문장으로 한도를 확인하고 올려서 동시에 불러도 넘지 않는 구조예요.)
- 앱의 익명 로그인과 `/api/tag` 연동은 실제 Supabase 프로젝트와 실기기에서 확인하지 못했어요.
