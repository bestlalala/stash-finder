This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Service overview — 어따둠 (stash-finder)

**One line**: 오래 넣어둘 물건을 넣을 때 사진 한 장 찍어두면, 몇 달 뒤 검색해서 어디 있는지 찾아주는 앱. Korean UI (해요체), data stored on-device (AsyncStorage).

**Problem**: 계절옷·이불·선풍기·캠핑용품·명절 장식·서류·여분 부품 같은 가끔 쓰는 물건은 넣어둔 뒤 위치를 잊는다. 목록을 직접 타이핑하는 앱은 오래 못 가므로 "찍기만 하면" 되게 한다.

**Core flows**
1. 기록 (넣을 때): 물건 찍기 → 위치 찍기 → 저장 확인. AI가 사진에서 태그·메모를 자동 작성 (`src/lib/tagger.ts`는 아직 임시 구현). 물건 사진은 건너뛸 수 있고, 위치 사진을 나중에 찍으면 홈에 "넣은 곳 사진을 아직 안 찍었어요"로 남는다.
2. 검색 (찾을 때): "뭘 찾으세요?" → 찾으면 "여기 있어요 · 안방 › 서랍장 › 2단" + 물건/위치 사진 + 위치 그림, "여기 있었어요" 확인 시 기록 날짜 갱신. 못 찾으면 "찾으면 알려주세요"(WantedItem)로 남기고 나중에 바로 기록하게 한다.
3. 우리집 공간 (위치 체계: 방 › 수납장 › 칸): 방은 두 방식. 사진 방 = 방 전체 사진 위에 핀 꽂기, 그림 방 = 사진 없이 수납장 그림 프리셋(`src/lib/furniture.ts`, 19종) 고르기. 칸은 서랍/선반/문. 프리셋 id·칸 id는 저장된 기록이 참조하므로 바꾸지 않는다.

**Key types** (`src/lib/types.ts`): `StashRecord`(status: `pending_location` | `complete`), `WantedItem`, `Room`, `Spot`.

**Screens**: 홈(검색, 찾으셨어요? 카드, 넣은 곳 사진 안 찍음/위치 미정 배너, 최근 기록 그리드), 기록 4단계(`record/item`, `waiting`, `location`, `saved`), 검색 결과(`search`), 방 목록/상세/추가/핀 고르기(`places/*`).

**Users & context**: 부모님 세대까지 쓰는 가정 사용자. 기록은 물건을 손에 든 한 손 조작 순간, 검색은 급한 순간이라 위치가 한눈에 보여야 한다. 사진이 콘텐츠 자체다. 큰 터치 영역(48px+), 읽기 쉬운 글자 크기, 색만으로 상태 구분하지 않기.

**Design direction (initial)**: "사진 앨범 + 지도 핀". 핀과 수납장 일러스트가 브랜드 시각 언어. 따뜻한 종이/크림 계열 중성색 배경, 포인트 컬러 1개, 큰 라운드, 벤토 그리드, 사진 중심. 파란 버튼 + 회색 기본 템플릿 느낌, 보라 그라데이션/글라스모피즘 남발, 차가운 업무용 재고 앱 분위기는 피한다. 포인트 컬러는 토마토 핀(#C9401A, 핀 #E2502A), 바탕은 종이색(#F5EFE6).

**Theming**: 토큰은 `src/theme/tokens.ts`(light/dark/type/space/radius/hit/shadow/motion). 색은 하드코딩하지 말고 컴포넌트 안에서 `const C = useColors()`, 스타일은 파일 밖에 `const useS = makeStyles((C) => StyleSheet.create({...}))`로 만들고 컴포넌트 안에서 `const s = useS()` (`src/theme/theme.ts`). 공통 스타일은 `useStyles()`(`src/components/ui.tsx`). 라이트/다크는 시스템 설정을 따른다. 앱 아이콘·스플래시는 `scripts/make-icons.swift`, `scripts/make-splash.swift`로 다시 만든다.

**Roadmap** (README 기준): 실제 비전 LLM 태깅(서버 함수, API 키는 앱에 넣지 않음), 방 사진 핀 꽂기 개선·사진첩 다중 가져오기, 서버 저장과 가족 공유.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Git workflow — 브랜치 · PR · 이슈

**브랜치 역할**
- `main`: 검증이 끝난 배포 버전. main에 머지되면 운영 배포가 돌아간다. 직접 커밋하지 않고 `develop` → `main` PR로만 올린다.
- `develop`: 작업 브랜치를 모으는 곳. 여기 머지한 뒤 앱이 제대로 동작하는지 확인하고, 확인되면 `main`으로 올린다.
- 작업 브랜치: `feat/…`, `fix/…`, `docs/…`, `ci/…`. 최신 `origin/develop`에서 만들고 PR도 `develop`으로 연다.

**브랜치 나누기**
- 기능(또는 수정) 하나에 브랜치 하나. 서로 관계없는 변경을 한 브랜치에 섞지 않는다.
- 비슷한 기능을 다루는 이슈 여러 개는 한 브랜치에서 묶어 처리해도 된다. 대신 커밋은 이슈별로 나누고, 커밋 메시지에 이슈 번호와 수정 내용을 적는다.
  - 예: `fix: keep wanted card on 아직요 (#17)`
- 같은 폴더를 여러 세션이 쓸 수 있다. 다른 세션이 쓰는 체크아웃의 브랜치를 바꾸지 말고, 새 브랜치 작업은 `git worktree`로 별도 폴더에서 한다.

**PR**
- base: `develop` (릴리스 PR만 `develop` → `main`)
- Assignee: `bestlalala` (`gh pr create --assignee bestlalala`)
- 말투: 해요체 쓰지 않음. 제목·본문 모두 개조식으로 간결하게.
  - 제목은 변경 종류 접두어로 시작: `Feat: `, `Fix: `, `Docs: `, `CI: `, `Refactor: `, `Chore: ` (작업 브랜치 접두어와 맞춤)
  - 제목 예: `Fix: 태그 입력 시 미확정 글자 유실 수정`, `Feat: 사진첩 다중 가져오기 추가`
  - 본문 항목 예: `영어 동의어 묶음 추가.`
- 본문 구성
  - 문제: 사용자 입장에서 불편했던 점, 재현 순서
  - 변경: 화면·동작 기준
  - 확인: lint·typecheck·test 결과, 화면 확인 내용
  - 남은 점: 트레이드오프, 후속 이슈 링크
  - 관련 이슈: 해결하는 이슈는 `closes #번호`로 한 줄씩. 관련만 있는 이슈는 `관련 #번호`.
- `closes #번호`는 PR이 기본 브랜치(`main`)에 들어갈 때만 이슈를 자동으로 닫는다. `develop`에 머지될 때는 안 닫히므로, `develop` → `main` 릴리스 PR 본문에 이번에 들어가는 `closes #번호`를 모아 적는다.
- 푸시 전에 lint·typecheck·test를 통과시킨다. 머지는 사람이 한다.
- 머지 방식
  - `develop` → `main` 릴리스 PR은 **merge commit**으로 머지한다. squash하면 `develop` 커밋이 `main`에서 새 커밋 하나로 바뀌어 두 브랜치가 갈라지고, 매번 `main`을 `develop`에 다시 합치는 동기화 PR이 필요해진다. `main` ruleset("Protect main")이 merge commit만 허용한다.
  - 작업 브랜치 → `develop` PR은 squash해도 된다. 이슈별로 커밋을 나눈 PR은 커밋이 남도록 merge commit으로 머지한다.

**이슈**
- 작업하다 발견했지만 이번 범위 밖이거나 추가 검토·결정이 필요한 것은 이슈로 남긴다 (근거·재현, 제안, 관련 파일).
- 말투, 제목 접두어(`Feat: `, `Fix: ` 등), Assignee는 PR과 같다.
  - 제목 예: `Fix: 아직요 누르면 찾으셨어요 카드가 사라짐`

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
