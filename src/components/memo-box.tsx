import { ActivityIndicator, Platform, View } from 'react-native';

import { Text, TextInput } from '@/components/text';

import { useRecords } from '@/lib/records-context';
import { FREE_LIMITS, MONETIZATION_ENABLED } from '@/lib/plan';
import { useAutoTag } from '@/lib/use-auto-tag';
import type { StashRecord } from '@/lib/types';

import { Button, Chip, SectionTitle, useStyles } from './ui';
import { UpsellNotice } from './upsell';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/** AI가 지금 뭘 하고 있는지 한 줄로 */
export function AiStatusLine({ record }: { record: StashRecord }) {
  const C = useColors();
  const autoTag = useAutoTag();
  // 물건 사진이 없으면 위치 사진에서 뽑았던 거라 그걸로 다시 해요
  const photo = record.itemPhotoUri ?? record.locationPhotoUri;
  if (record.aiStatus === 'pending') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ActivityIndicator size="small" color={C.muted} />
        <Text style={{ fontSize: 13, color: C.muted }}>AI가 사진을 보고 있어요</Text>
      </View>
    );
  }
  if (record.aiStatus === 'failed') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ flex: 1, fontSize: 13, color: C.warnText }}>AI 메모를 만들지 못했어요. 다시 해 보거나 태그를 직접 적어 주세요.</Text>
        {photo ? <Button label="다시 시도" variant="soft" style={{ minHeight: 48 }} onPress={() => autoTag(record.id, photo)} /> : null}
      </View>
    );
  }
  if (record.aiStatus === 'skipped') {
    return (
      <UpsellNotice
        reason="ai"
        title="이번 달 AI 메모를 다 썼어요"
        body={`${MONETIZATION_ENABLED ? '무료는' : 'AI 메모는'} 한 달 ${FREE_LIMITS.aiTagsPerMonth}회예요. 태그는 직접 적어 주세요. 기록은 그대로 저장돼요.`}
      />
    );
  }
  return null;
}

/**
 * 메모 칸. 사진만으로 안이 안 보이는 수납함이면 AI 질문과 추측 칩을 함께 보여줘요.
 * 추측은 자동으로 넣지 않고, 사용자가 눌러야 메모에 들어가요.
 */
export function MemoBox({ record }: { record: StashRecord }) {
  const C = useColors();
  const styles = useStyles();
  const { updateRecord } = useRecords();
  const container = record.aiKind === 'container';
  const prompt = record.memoPrompt || (container ? '안이 안 보이는 수납함이에요. 뭘 넣었는지 적어 두면 나중에 바로 찾아요.' : '');
  const guesses = (record.aiGuesses ?? []).filter((g) => !record.memo.includes(g));

  function addGuess(g: string) {
    const memo = record.memo.trim();
    updateRecord(record.id, { memo: memo ? `${memo}, ${g}` : g });
  }

  const input = (
    <TextInput
      value={record.memo}
      onChangeText={(memo) => updateRecord(record.id, { memo })}
      placeholder={container ? '예: 겨울 패딩 2벌, 목도리, 장갑' : '예: 작년 겨울에 넣음'}
      placeholderTextColor={C.muted}
      multiline
      // 웹 textarea는 줄 수를 안 주면 두 줄 높이로 떠서 글자가 위로 쏠려 보여요
      rows={Platform.OS === 'web' ? (container ? 2 : 1) : undefined}
      style={[styles.input, { minHeight: container ? 72 : hit.min, paddingVertical: 12, lineHeight: 22, textAlignVertical: 'top' }]}
      accessibilityLabel="메모"
    />
  );

  if (!prompt) {
    return (
      <View style={{ gap: 10 }}>
        <SectionTitle>메모 (선택)</SectionTitle>
        {input}
      </View>
    );
  }

  return (
    <View style={[styles.card, { borderColor: C.accent, borderWidth: 1.5 }]}>
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: C.accentPressed }}>메모를 남겨 주세요</Text>
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.text, lineHeight: 23 }}>{prompt}</Text>
        {record.labelText ? (
          <Text style={{ fontSize: 13, color: C.muted }}>상자에 적힌 글씨: ‘{record.labelText}’ (검색돼요)</Text>
        ) : null}
      </View>
      {input}
      {guesses.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, color: C.muted }}>혹시 이건가요? 누르면 메모에 들어가요</Text>
          <View style={styles.wrap}>
            {guesses.map((g) => (
              <Chip key={g} label={`+ ${g}`} onPress={() => addGuess(g)} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * 검색에 걸릴 이름이 하나도 없을 때 태그 칸을 감싸서 눈에 띄게 해요.
 * 색만이 아니라 제목과 이유를 글로 적어요.
 */
export function NameNeeded({ children }: { children: React.ReactNode }) {
  const C = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.card, { borderColor: C.warnText, borderWidth: 1.5, backgroundColor: C.warnSoft }]}>
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: C.text }}>이 물건 이름을 적어 주세요</Text>
        <Text style={{ fontSize: 14, color: C.text, lineHeight: 20 }}>
          이름이 없으면 나중에 검색해도 안 나와요. ‘선풍기’처럼 하나면 충분해요.
        </Text>
      </View>
      {children}
    </View>
  );
}
