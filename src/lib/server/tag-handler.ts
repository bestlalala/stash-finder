import type { TagErrorCode, TagResult } from '../tag-types';

/**
 * /api/tag의 요청 처리. AI 호출·DB는 deps로 받아서 Node 테스트로 확인해요.
 * (서버 전용 파일: 앱 화면 코드에서 import하지 마세요. 상대 import 확장자를 안 붙이는 건 Metro·tsc 규칙이에요.)
 *
 * 순서: 본문 검사 → 사용자 확인 → 월 한도 예약 → 일일 상한 예약 → 모델 호출.
 * 모델이 실패하면 두 예약을 모두 되돌려요.
 */

export type ModelOutcome = { ok: true; result: TagResult } | { ok: false; code: TagErrorCode; status: number };

export type QuotaDeps = {
  /** 액세스 토큰 → 사용자 id. 무효면 null */
  getUserId: (token: string) => Promise<string | null>;
  isPlus: (userId: string) => Promise<boolean>;
  /** 한도 미만이면 +1 후 새 값, 한도에 닿았으면 null. limit이 null이면 한도 없음 */
  consumeUser: (userId: string, month: string, limit: number | null) => Promise<number | null>;
  refundUser: (userId: string, month: string) => Promise<void>;
  consumeDaily: (day: string, cap: number) => Promise<number | null>;
  refundDaily: (day: string) => Promise<void>;
};

export type TagDeps = {
  now: () => Date;
  /** null이면 한도 검사를 끄는 개발 모드(서버에 Supabase 설정이 없을 때) */
  quota: QuotaDeps | null;
  /** 인스턴스 안에서만 세는 분당 제한 */
  localRateLimited: (key: string) => boolean;
  /** language는 앱이 보낸 값 그대로예요(없을 수 있어요). 모르는 값이면 callModel이 기본 언어로 처리해요 */
  callModel: (image: string, language: string | undefined) => Promise<ModelOutcome>;
  limits: { freeMonthly: number; dailyCap: number; maxImageChars: number };
};

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 서울 시각 기준 'YYYY-MM-DD' */
export function daySeoul(now: Date) {
  return new Date(now.getTime() + SEOUL_OFFSET_MS).toISOString().slice(0, 10);
}

/** 서울 시각 기준 'YYYY-MM' (월 한도 키) */
export function monthKeySeoul(now: Date) {
  return daySeoul(now).slice(0, 7);
}

function fail(code: TagErrorCode, status: number, extra: Record<string, unknown> = {}) {
  return Response.json({ error: code, ...extra }, { status });
}

function bearer(request: Request) {
  const header = request.headers.get('Authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

async function runModel(image: string, language: string | undefined, deps: TagDeps): Promise<ModelOutcome> {
  try {
    return await deps.callModel(image, language);
  } catch (error) {
    console.error('AI tag error:', error);
    return { ok: false, code: 'ai_error', status: 502 };
  }
}

export async function handleTag(request: Request, deps: TagDeps): Promise<Response> {
  let body: { image?: unknown; installId?: unknown; language?: unknown } | null;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fail('bad_request', 400);
  }
  const { image, installId } = body ?? {};
  if (typeof image !== 'string' || !image || image.length > deps.limits.maxImageChars) return fail('bad_request', 400);
  if (typeof installId !== 'string' || installId.length < 8 || installId.length > 64) return fail('bad_request', 400);
  const language = typeof body?.language === 'string' && body.language.length <= 16 ? body.language : undefined;

  const { quota } = deps;

  // 개발 모드: 한도 검사 없이 분당 제한만
  if (!quota) {
    if (deps.localRateLimited(installId)) return fail('rate_limited', 429);
    const outcome = await runModel(image, language, deps);
    return outcome.ok ? Response.json(outcome.result) : fail(outcome.code, outcome.status);
  }

  const token = bearer(request);
  const userId = token ? await quota.getUserId(token).catch(() => null) : null;
  if (!userId) return fail('unauthorized', 401);
  if (deps.localRateLimited(userId)) return fail('rate_limited', 429);

  const now = deps.now();
  const month = monthKeySeoul(now);
  const day = daySeoul(now);

  let limit: number | null;
  let used: number | null;
  try {
    limit = (await quota.isPlus(userId)) ? null : deps.limits.freeMonthly;
    used = await quota.consumeUser(userId, month, limit);
  } catch (error) {
    console.error('AI quota error:', error);
    return fail('service_busy', 503);
  }
  if (used === null) return fail('quota_exceeded', 429, { usage: { used: limit, limit } });

  // 이 아래에서 실패하면 월 예약(과 일일 예약)을 되돌려요
  const refund = async (daily: boolean) => {
    await quota.refundUser(userId, month).catch((e) => console.error('refundUser failed:', e));
    if (daily) await quota.refundDaily(day).catch((e) => console.error('refundDaily failed:', e));
  };

  let dailyUsed: number | null;
  try {
    dailyUsed = await quota.consumeDaily(day, deps.limits.dailyCap);
  } catch (error) {
    console.error('AI daily quota error:', error);
    await refund(false);
    return fail('service_busy', 503);
  }
  if (dailyUsed === null) {
    await refund(false);
    return fail('service_busy', 503);
  }

  const outcome = await runModel(image, language, deps);
  if (!outcome.ok) {
    await refund(true);
    return fail(outcome.code, outcome.status);
  }
  return Response.json({ ...outcome.result, usage: { used, limit } });
}
