# 어따둠 (stash-finder)

오래 넣어둘 물건을 넣을 때 사진을 찍어 두면, 몇 달 뒤 검색해서 어디 있는지 찾아주는 앱이에요.

## 기록 흐름

물건 찍기 → 넣기 → 위치 찍기 → 저장 확인

- 물건 사진은 건너뛸 수 있어요 (열린 선반처럼 위치 사진에 다 보일 때).
- 위치 사진을 나중에 찍으면 홈에 "넣은 곳 사진을 아직 안 찍었어요"로 남아요.
- 검색해서 못 찾은 물건은 "찾으면 알려주세요"로 남기고, 찾은 뒤 바로 기록해요.

## 실행

```bash
npm install
cp .env.example .env.local   # ANTHROPIC_API_KEY를 채우면 실제 AI 태깅이 돼요 (없으면 예시 결과)
npm start          # 휴대폰의 Expo Go 앱으로 QR 코드를 찍어요
npm run web        # 브라우저 (카메라 없이 화면만 확인할 때)
```

## 구조

| 경로 | 내용 |
|---|---|
| `src/app/index.tsx` | 홈 (검색, 찾으셨어요? 카드, 넣은 곳 사진 안 찍은 기록, 최근 기록) |
| `src/app/record/item.tsx` | 기록 1/2: 물건 찍기 |
| `src/app/record/waiting.tsx` | 넣는 중: AI 메모 확인 |
| `src/app/record/location.tsx` | 기록 2/2: 위치 찍기 |
| `src/app/record/saved.tsx` | 저장 확인 / 기록 수정 |
| `src/app/search.tsx` | 검색 결과 (찾음 / 못 찾음) |
| `src/lib/tagger.ts` | 사진을 줄여 `/api/tag`에 보내고 결과를 받아요 |
| `src/app/api/tag+api.ts` | 서버: Claude 비전으로 태그·수납함 판별·메모 질문 ([docs/ai-tagging.md](docs/ai-tagging.md)) |
| `src/lib/search.ts` | 태그·메모·위치 검색, 동의어 |
| `src/lib/storage.ts` | 기기 안 저장 (AsyncStorage) |

## 수익 모델

무료(광고, AI 메모 월 30회, 방 3개) · 광고 없애기 1회 구매 · 플러스 구독. 자세한 설계는 [docs/business-model.md](docs/business-model.md).

| 경로 | 내용 |
|---|---|
| `src/lib/plan.ts` | 가격·한도·상품 ID·약관 URL (숫자는 여기서만 바꿔요) |
| `src/lib/billing.ts` | 스토어 결제. **지금은 모의 구현** (개발 빌드에서만 결제 성공) |
| `src/lib/entitlements-context.tsx` | 플러스·광고 제거 여부, 이번 달 AI 사용량 |
| `src/components/ad-slot.tsx` | 광고 자리. **지금은 자체 광고** |
| `src/app/plus.tsx`, `src/app/settings.tsx` | 페이월, 내 플랜 |

## 다음 단계

- 출시 전: 실제 결제(RevenueCat), 실제 광고(AdMob), 약관 URL. 둘 다 네이티브 모듈이라 개발 빌드가 필요해요.
- 출시 전: AI 서버 배포(EAS Hosting)와 기기별 월 한도를 서버에서 검사 (지금은 앱 안 카운터뿐)
- 방 사진에 핀 꽂기, 사진첩에서 여러 장 가져오기
- 서버 저장과 가족 공유
