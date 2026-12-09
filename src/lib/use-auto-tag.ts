import { useCallback } from 'react';

import { ensureAiConsent } from './ai-prefs';
import { useEntitlements } from './entitlements-context';
import { useRecords } from './records-context';
import { mergeUnique } from './tag-clean';
import { analyzePhoto } from './tagger';

/**
 * 기록 하나에 AI 태그를 뒤에서 채워요. 화면은 기다리지 않아요.
 * 끔이거나 동의하지 않았으면 아무것도 하지 않아요(호출도 차감도 없어요).
 * 무료 한도를 다 썼으면(앱 카운터 또는 서버 429) skipped, 서버가 실패하면 failed로 남기고 1회를 돌려줘요.
 */
export function useAutoTag() {
  const { getRecord, updateRecord } = useRecords();
  const { consumeAiTag, refundAiTag, syncAiUsage } = useEntitlements();

  return useCallback(
    async (recordId: string, photoUri: string) => {
      if (!(await ensureAiConsent())) return;
      if (!consumeAiTag()) {
        updateRecord(recordId, { aiStatus: 'skipped' });
        return;
      }
      updateRecord(recordId, { aiStatus: 'pending' });
      const outcome = await analyzePhoto(photoUri);
      const current = getRecord(recordId);
      if (!current) return;
      if (!outcome.ok) {
        if (outcome.reason === 'quota_exceeded') {
          // 서버가 센 한도에 닿았어요. 앱 카운터도 서버 값에 맞춰요
          if (outcome.usage) syncAiUsage(outcome.usage.used);
          updateRecord(recordId, { aiStatus: 'skipped' });
          return;
        }
        refundAiTag();
        updateRecord(recordId, { aiStatus: 'failed' });
        return;
      }
      const { result } = outcome;
      if (result.usage) syncAiUsage(result.usage.used);
      updateRecord(recordId, {
        tags: mergeUnique(current.tags, result.tags),
        aliases: mergeUnique(current.aliases, result.aliases),
        aiStatus: 'done',
        aiKind: result.kind,
        labelText: result.labelText || current.labelText,
        aiGuesses: result.guesses,
        memoPrompt: result.memoPrompt || current.memoPrompt,
      });
    },
    [consumeAiTag, refundAiTag, syncAiUsage, getRecord, updateRecord],
  );
}
