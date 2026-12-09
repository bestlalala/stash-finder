import { useCallback } from 'react';

import { useEntitlements } from './entitlements-context';
import { useRecords } from './records-context';
import { analyzePhoto } from './tagger';

/**
 * 기록 하나에 AI 태그를 뒤에서 채워요. 화면은 기다리지 않아요.
 * 무료 한도를 다 썼으면 skipped, 서버가 실패하면 failed로 남기고 1회를 돌려줘요.
 */
export function useAutoTag() {
  const { getRecord, updateRecord } = useRecords();
  const { consumeAiTag, refundAiTag } = useEntitlements();

  return useCallback(
    (recordId: string, photoUri: string) => {
      if (!consumeAiTag()) {
        updateRecord(recordId, { aiStatus: 'skipped' });
        return;
      }
      updateRecord(recordId, { aiStatus: 'pending' });
      analyzePhoto(photoUri).then((outcome) => {
        const current = getRecord(recordId);
        if (!current) return;
        if (!outcome.ok) {
          refundAiTag();
          updateRecord(recordId, { aiStatus: 'failed' });
          return;
        }
        const { result } = outcome;
        const tags = [...current.tags, ...result.tags.filter((t) => !current.tags.includes(t))];
        updateRecord(recordId, {
          tags,
          aiStatus: 'done',
          aiKind: result.kind,
          labelText: result.labelText || current.labelText,
          aiGuesses: result.guesses,
          memoPrompt: result.memoPrompt || current.memoPrompt,
        });
      });
    },
    [consumeAiTag, refundAiTag, getRecord, updateRecord],
  );
}
