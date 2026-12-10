import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { DEFAULT_LANGUAGE, isLanguage, type Language } from '@/i18n/languages';
import { FREE_LIMITS } from '@/lib/plan';
import { createQuotaDeps } from '@/lib/server/quota-store';
import { handleTag, type ModelOutcome, type TagDeps } from '@/lib/server/tag-handler';
import { cleanTagList } from '@/lib/tag-clean';
import type { TagResult } from '@/lib/tag-types';

/**
 * 사진 → 태그 (서버에서만 돌아요).
 *
 * API 키는 서버 환경 변수 ANTHROPIC_API_KEY에만 있어요. 앱 번들에는 들어가지 않아요.
 * 모델은 AI_TAG_MODEL로 바꿀 수 있어요 (기본 claude-haiku-5-5: 사진 1장 약 0.9원).
 * 품질이 부족한 사진 유형이 있으면 claude-sonnet-5-5 등과 비교해 보세요. docs/ai-tagging.md 참고.
 */

const MODEL = process.env.AI_TAG_MODEL || 'claude-haiku-5-5';
/** 거절 시 다른 모델로 이어서 처리하는 기능. Haiku에는 없어요 */
const SUPPORTS_FALLBACK = /^claude-(opus|sonnet|fable)/.test(MODEL);

/** base64 기준 약 1.5MB. 앱은 긴 변 1024px JPEG로 줄여서 보내요 */
const MAX_IMAGE_CHARS = 2_000_000;

/** 같은 서버 인스턴스 안에서만 세는 분당 제한이에요. 월 한도는 Supabase(quota-store)가 세요 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const recent = new Map<string, number[]>();

const TagSchema = z.object({
  kind: z.enum(['items', 'container', 'place']),
  tags: z.array(z.string()),
  aliases: z.array(z.string()),
  labelText: z.string(),
  guesses: z.array(z.string()),
  memoPrompt: z.string(),
});

const SYSTEM_KO = `당신은 한국 가정용 수납 기록 앱 "어따둠"의 사진 태깅 도우미예요.
사용자는 오래 넣어둘 물건(계절옷, 이불, 선풍기, 캠핑용품, 명절 장식, 서류, 공구 등)을 넣을 때 사진을 찍고, 몇 달 뒤 검색해서 찾아요.
목표는 몇 달 뒤 사용자가 검색창에 칠 법한 말로 태그를 다는 거예요.

규칙
1. kind
   - "items": 물건 자체가 보여요.
   - "container": 닫힌 상자·리빙박스·수납 가방·캐리어·쇼핑백처럼 안이 안 보이는 수납함이 중심이에요.
   - "place": 수납장·붙박이장·선반·서랍·창고처럼 물건을 넣은 위치가 중심이에요.
2. tags: 사진에서 실제로 보이는 것만 적어요. 안 보이는 건 절대 tags에 넣지 마세요.
   - 사람들이 실제로 부르는 한국어 일상어로 적어요 (예: "극세사 담요", "전기장판", "캠핑 의자", "리빙박스").
   - 색·무늬·크기가 구별에 도움이 되면 붙여요 (예: "파란 리빙박스", "체크 무늬 이불").
   - 수납함이면 수납함 자체를 태그로 적어요.
   - 최대 8개, 중요한 것부터.
3. labelText: 상자·가방·라벨에 적힌 글씨를 그대로 옮겨요. 없거나 안 읽히면 "".
4. guesses: kind가 "container"이거나 안이 잘 안 보일 때만, 라벨·모양·투명한 틈으로 짐작한 내용물을 최대 4개 적어요. 근거가 없으면 빈 배열.
5. memoPrompt: 사진만으로는 나중에 찾기 어려울 때(닫힌 수납함, 내용물이 많음, 같은 상자가 여러 개) 사용자에게 메모를 권하는 한 문장을 해요체로 적어요.
   - 무엇을 적으면 좋은지 구체적으로 물어요. 예: "이 리빙박스 안에 뭘 넣었는지 적어 두면 몇 달 뒤에도 바로 찾아요. 뭐가 들었나요?"
   - 물건이 다 보여서 메모가 필요 없으면 "".
6. 사람 얼굴, 서류 속 개인정보(이름, 주민번호, 계좌번호 등)는 태그·글씨로 옮기지 마세요. 서류는 "보증서", "계약서 파일"처럼 종류만 적어요.
7. aliases: tags에 적은 것의 다른 이름·줄임말·사투리를 최대 8개 적어요 (예: "전기장판" → "전기요", "온수매트"). 사용자가 검색창에 칠 법한 말이에요.
   - 사진에 안 보이는 다른 물건을 적지 마세요. 같은 물건을 부르는 다른 말만 적어요.
   - tags와 같은 말은 반복하지 않고, 번호·이름 같은 개인정보는 적지 않아요.`;

const SYSTEM_EN = `You tag photos for a home storage app.
People photograph things they put away for a long time (seasonal clothes, bedding, fans, camping gear, holiday decorations, documents, tools) and search for them months later.
Your goal is to tag the photo with the words the user would type into the search box months from now.

Rules
1. kind
   - "items": the things themselves are visible.
   - "container": the photo centers on a closed container you can't see into, such as a box, storage bin, storage bag, suitcase or shopping bag.
   - "place": the photo centers on where things were put, such as a cabinet, closet, shelf, drawer or storage room.
2. tags: only what is actually visible in the photo. Never put anything you can't see in tags.
   - Use everyday English words people actually say (e.g. "fleece blanket", "electric blanket", "camping chair", "storage bin").
   - Add color, pattern or size when it helps tell things apart (e.g. "blue storage bin", "plaid comforter").
   - If it's a container, tag the container itself.
   - At most 8, most important first. Lowercase unless it's a brand or proper noun.
3. labelText: copy any writing on the box, bag or label exactly as written. "" if none or unreadable.
4. guesses: only when kind is "container" or the inside is hard to see, list up to 4 likely contents inferred from the label, shape or see-through gaps. Empty array if there's no basis.
5. memoPrompt: when the photo alone won't be enough to find things later (a closed container, many items, several identical boxes), write one short, friendly sentence encouraging the user to add a note.
   - Ask specifically what to write down. Example: "Jot down what's in this bin and you'll find it in seconds months from now. What did you put inside?"
   - "" if everything is visible and no note is needed.
6. Never transcribe faces or personal information in documents (names, ID numbers, account numbers, etc.) into tags or text. For documents, write only the type, like "warranty" or "lease folder".
7. aliases: up to 8 other names, abbreviations or regional words for what you put in tags (e.g. "comforter" → "duvet", "quilt"). Words the user might type into the search box.
   - Don't list other things that aren't in the photo. Only other words for the same thing.
   - Don't repeat words already in tags, and don't include personal information like numbers or names.`;

/** 언어별 지시문. 새 언어를 켤 때 여기에도 추가해요 */
const PROMPTS: Record<Language, { system: string; user: string }> = {
  ko: { system: SYSTEM_KO, user: '이 사진을 규칙대로 태깅해 주세요.' },
  en: { system: SYSTEM_EN, user: 'Tag this photo following the rules.' },
};

function rateLimited(key: string) {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  recent.set(key, hits);
  return hits.length > MAX_PER_WINDOW;
}

async function callModel(image: string, language: string | undefined): Promise<ModelOutcome> {
  const prompt = PROMPTS[isLanguage(language) ? language : DEFAULT_LANGUAGE];
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      ...(SUPPORTS_FALLBACK ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      output_config: { effort: 'low', format: betaZodOutputFormat(TagSchema) },
      system: prompt.system,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
            { type: 'text', text: prompt.user },
          ],
        },
      ],
    });

    if (response.stop_reason === 'refusal') return { ok: false, code: 'refused', status: 422 };
    const parsed = response.parsed_output;
    if (!parsed) return { ok: false, code: 'ai_error', status: 502 };

    const tags = cleanTagList(parsed.tags, 8);
    const result: TagResult = {
      kind: parsed.kind,
      tags,
      aliases: cleanTagList(parsed.aliases, 8, tags),
      labelText: parsed.labelText.trim(),
      guesses: cleanTagList(parsed.guesses, 4),
      memoPrompt: parsed.memoPrompt.trim(),
    };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return { ok: false, code: 'rate_limited', status: 429 };
    if (error instanceof Anthropic.APIError) console.error(`AI tag error ${error.status}:`, error.message);
    else console.error('AI tag error:', error);
    return { ok: false, code: 'ai_error', status: 502 };
  }
}

function positiveInt(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

let cachedDeps: TagDeps | null = null;

/**
 * SUPABASE_URL(없으면 EXPO_PUBLIC_SUPABASE_URL)과 SUPABASE_SERVICE_ROLE_KEY가 둘 다 있으면 서버가 월 한도를 세요.
 * 없으면 개발 모드라서 분당 제한만 있어요.
 */
function getDeps(): TagDeps {
  if (cachedDeps) return cachedDeps;
  const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  cachedDeps = {
    now: () => new Date(),
    quota: url && serviceKey ? createQuotaDeps(url, serviceKey, process.env.DEV_UNLIMITED_USER_IDS) : null,
    localRateLimited: rateLimited,
    callModel,
    limits: {
      freeMonthly: positiveInt(process.env.AI_FREE_MONTHLY_LIMIT, FREE_LIMITS.aiTagsPerMonth),
      dailyCap: positiveInt(process.env.AI_DAILY_CAP, 2000),
      maxImageChars: MAX_IMAGE_CHARS,
    },
  };
  return cachedDeps;
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: 'not_configured' }, { status: 503 });
  return handleTag(request, getDeps());
}
