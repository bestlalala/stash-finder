import { useCallback } from 'react';

import { ensureAiConsent } from './ai-prefs';
import { useEntitlements } from './entitlements-context';
import { useRecords } from './records-context';
import { mergeUnique } from './tag-clean';
import { analyzePhoto } from './tagger';

/**
 * 기록 하나에 AI 태그를 뒤에서 채워요. 화면은 기다리지 않아요.
 * 끔이거나 동의하지 않았으면 아무것도 하지 않아요(호출도 차감도 없어요).
 * 무료 한도를 다 썼으면 skipped, 서버가 실패하면 failed로 남기고 1회를 돌려줘요.
 */
export function useAutoTag() {
  const { getRecord, updateRecord } = useRecords();
  const { consumeAiTag, refundAiTag } = useEntitlements();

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
        refundAiTag();
        updateRecord(recordId, { aiStatus: 'failed' });
        return;
      }
      const { result } = outcome;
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
    [consumeAiTag, refundAiTag, getRecord, updateRecord],
  );
}
