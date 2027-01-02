import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { KeyboardScrollView } from '@/components/keyboard-scroll';

import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceView } from '@/components/place-view';
import { AdSlot } from '@/components/ad-slot';
import { AiStatusLine, MemoBox, NameNeeded } from '@/components/memo-box';
import { MoreMenu } from '@/components/more-menu';
import { PhotoViewer } from '@/components/photo-viewer';
import { ScreenHeader } from '@/components/screen-header';
import { ActionRow, Button, Photo, PressScale, SectionTitle, TagEditor, useStyles } from '@/components/ui';
import { askYesNo, confirmDelete } from '@/lib/confirm';
import { goBack } from '@/lib/nav';
import { useRecords } from '@/lib/records-context';
import { displayName, needsName, timeAgo } from '@/lib/search';
import { useLeaveDown } from '@/lib/task-screen';
import { takenOutLabel } from '@/lib/take-out';
import { useColors } from '@/theme/theme';
import { hit } from '@/theme/tokens';

/**
 * 기록 하나.
 * - 방금 저장했을 때(fresh): 바로 고칠 수 있는 확인 화면
 * - 홈·검색·수납장 목록에서 열었을 때: 정보를 보기만 하는 화면. 고치려면 오른쪽 위 연필을 눌러요
 * - 연필을 눌렀을 때(edit): 보기 위에 여는 수정 화면. 어떻게 뒤로 가도 보기로 돌아가요
 */
export default function Saved() {
  const C = useColors();
  const styles = useStyles();
  const { id, fresh, edit } = useLocalSearchParams<{ id: string; fresh?: string; edit?: string }>();
  const { records, updateRecord, deleteRecord, confirmRecord } = useRecords();
  const record = records.find((r) => r.id === id);
  const justSaved = fresh === '1';
  // 방금 저장했으면 작업이 끝난 거라 아래로 내려가고, 목록에서 열었으면 들어온 옆으로 돌아가요
  useLeaveDown(justSaved);
  // AI가 보는 중이면 기다려요. 끝났는데도 이름이 없으면 적어 달라고 해요
  const askName = !!record && record.aiStatus !== 'pending' && needsName(record);
  // 이름 없이 저장한 기록을 열면 보기 화면 대신 바로 이름 적는 화면을 열어요. 이름이 없으면 검색에 안 나와서요
  const [nameFirst] = useState(askName && !justSaved && edit !== '1');
  const editing = justSaved || nameFirst || edit === '1';
  const [confirmed, setConfirmed] = useState(false);
  // 크게 보고 있는 사진
  const [viewing, setViewing] = useState<{ uri: string; title: string } | null>(null);

  if (!record) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Text>기록을 찾을 수 없어요.</Text>
        <Button label="홈으로" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    );
  }

  function askDelete() {
    confirmDelete('이 기록을 삭제할까요? 사진과 위치 정보가 함께 지워지고 되돌릴 수 없어요.', () => {
      deleteRecord(record!.id);
      // 방금 저장한 걸 지웠으면 기록이 끝난 거라 홈으로, 목록에서 열었으면 그 목록으로 돌아가요
      if (justSaved || !router.canGoBack()) router.dismissTo('/');
      // 수정은 보기 위에 떠 있어서, 지워진 기록의 보기 화면까지 두 장을 닫아요
      else router.dismiss(edit === '1' ? 2 : 1);
    });
  }

  async function askClearPlace() {
    const yes = await askYesNo('위치를 비울까요?', `‘${record!.location}’에 넣었다는 표시가 지워져요. 사진은 그대로 남아요.`, '위치 비우기', '취소');
    if (yes) updateRecord(record!.id, { spotId: null, cellId: null, location: '' });
  }

  const moveTo = () => router.push({ pathname: '/places/pick', params: { recordId: record.id } });
  const menu = (
    <MoreMenu
      label="기록 메뉴"
      items={[
        ...(record.takenOutAt ? [] : [{ label: '다른 곳으로 옮기기', onPress: moveTo }]),
        ...(record.location && !record.takenOutAt ? [{ label: '위치 비우기', onPress: askClearPlace }] : []),
        { label: '이 기록 삭제', destructive: true, onPress: askDelete },
      ]}
    />
  );

  if (!editing) {
    const name = displayName(record);
    const date = (ts: number) => new Date(ts).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    const both = !!record.itemPhotoUri && !!record.locationPhotoUri;
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flex: 1 }}>
          <ScreenHeader
            title={name ?? '이름 없음'}
            right={
              <View style={{ flexDirection: 'row' }}>
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="수정"
                  onPress={() => router.push({ pathname: '/record/saved', params: { id: record.id, edit: '1' } })}
                  scaleTo={0.92}
                  style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 22, color: C.text }}>✎</Text>
                </PressScale>
                {menu}
              </View>
            }
          />
          <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 20 }}>
            {/* 태그·메모는 누르는 게 아니라 읽는 거라서, 제목 바로 아래에 글자로 보여줘요 */}
            {record.tags.length > 0 || record.memo.trim() ? (
              <View style={{ gap: 6 }}>
                {record.tags.length > 0 ? (
                  <Text style={{ fontSize: 15, lineHeight: 22, fontWeight: '600', color: C.textSub }}>
                    {/* 태그 하나가 두 줄로 갈라지지 않게 태그 안 띄어쓰기는 붙여요 */}
                    {record.tags.map((t) => `#${t.replace(/ /g, '\u00A0')}`).join('  ')}
                  </Text>
                ) : null}
                {record.memo.trim() ? (
                  <Text style={{ fontSize: 16, lineHeight: 24, color: C.text }}>{record.memo.trim()}</Text>
                ) : null}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              {record.itemPhotoUri ? (
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="물건 사진 크게 보기"
                  style={{ flex: 1 }}
                  onPress={() => setViewing({ uri: record.itemPhotoUri!, title: `${name ?? '물건'} · 물건 사진` })}>
                  <Photo uri={record.itemPhotoUri} label="물건" style={{ height: both ? 170 : 260 }} />
                </PressScale>
              ) : null}
              {record.locationPhotoUri ? (
                <PressScale
                  accessibilityRole="button"
                  accessibilityLabel="위치 사진 크게 보기"
                  style={{ flex: 1 }}
                  onPress={() => setViewing({ uri: record.locationPhotoUri!, title: `${name ?? '물건'} · 위치 사진` })}>
                  <Photo uri={record.locationPhotoUri} label="위치" style={{ height: both ? 170 : 260 }} />
                </PressScale>
              ) : null}
            </View>

            <View style={{ gap: 10 }}>
              <SectionTitle>어디에 있나요?</SectionTitle>
              {record.takenOutAt ? (
                <>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: C.text }}>
                    꺼내 쓰는 중이에요 ({takenOutLabel(record.takenOutAt)})
                  </Text>
                  {record.location ? (
                    <Text style={{ fontSize: 14, color: C.muted }}>원래 자리 · {record.location}</Text>
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: record.location ? C.text : C.warnText }}>
                    {record.location || '위치 미정'}
                  </Text>
                  <PlaceView spotId={record.spotId} cellId={record.cellId} />
                  <Button label={record.location ? '다른 곳으로 옮기기' : '위치 정하기'} variant="soft" onPress={moveTo} />
                </>
              )}
            </View>

            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 14, color: C.muted }}>
                넣은 날 · {date(record.createdAt)} ({timeAgo(record.createdAt)})
              </Text>
              <Text style={{ fontSize: 14, color: C.muted }}>
                {record.confirmedAt ? `마지막으로 확인한 날 · ${date(record.confirmedAt)}` : '아직 확인한 적 없어요'}
              </Text>
            </View>

            {record.takenOutAt ? (
              <Button
                label="다시 넣기"
                variant="primary"
                onPress={() => router.push({ pathname: '/record/put-back', params: { id: record.id } })}
              />
            ) : confirmed ? (
              <Text style={{ fontSize: 14, color: C.text, textAlign: 'center', paddingVertical: 14 }}>
                ✓ 확인했어요. 기록 날짜를 오늘로 바꿨어요.
              </Text>
            ) : (
              <Button
                label="✓ 여기 있었어요"
                variant="soft"
                onPress={() => {
                  confirmRecord(record.id);
                  setConfirmed(true);
                }}
              />
            )}
          </ScrollView>
          <AdSlot />
          <PhotoViewer uri={viewing?.uri ?? null} title={viewing?.title} onClose={() => setViewing(null)} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        {justSaved ? null : (
          <ScreenHeader
            title="기록 수정"
            subtitle={askName ? '물건 이름만 하나 적어 주세요.' : '고친 내용은 바로 저장돼요.'}
            right={menu}
          />
        )}
        <KeyboardScrollView contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
          {justSaved || record.itemPhotoUri || record.locationPhotoUri ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {record.itemPhotoUri ? <Photo uri={record.itemPhotoUri} label="물건" size={64} /> : null}
              {record.itemPhotoUri && record.locationPhotoUri ? <Text style={{ color: C.muted }}>›</Text> : null}
              {record.locationPhotoUri ? <Photo uri={record.locationPhotoUri} label="위치" size={64} /> : null}
              {justSaved ? (
                <>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '700', color: C.text }}>✓ 저장했어요</Text>
                    <Text style={{ fontSize: 13, color: askName ? C.warnText : C.muted }}>
                      {askName ? '물건 이름만 하나 적어 주세요.' : '아래는 확인만 하세요.'}
                    </Text>
                  </View>
                  {menu}
                </>
              ) : null}
            </View>
          ) : null}

          {askName ? (
            <NameNeeded>
              <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} autoFocus={nameFirst} />
              <AiStatusLine record={record} />
            </NameNeeded>
          ) : (
            <View style={{ gap: 10 }}>
              <SectionTitle>
                {record.aiStatus === 'done' ? (record.itemPhotoUri ? 'AI가 물건 사진에서 본 것' : 'AI가 위치 사진에서 본 것') : '태그'}
              </SectionTitle>
              <TagEditor tags={record.tags} onChange={(tags) => updateRecord(record.id, { tags })} />
              <AiStatusLine record={record} />
            </View>
          )}

          <MemoBox record={record} />

          <View style={{ gap: 10 }}>
            <SectionTitle>어디에 넣었나요?</SectionTitle>
            <PlaceView spotId={record.spotId} cellId={record.cellId} onPress={moveTo} />
            {!record.locationPhotoUri ? (
              <Button
                label="위치 사진도 남기기"
                variant="soft"
                onPress={() => router.push({ pathname: '/record/location', params: { id: record.id, start: '1' } })}
              />
            ) : null}
            <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingLeft: 16, paddingRight: 4 }]}>
              <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: record.location ? C.text : C.warnText }}>
                {record.location || '위치 미정'}
              </Text>
              <Button
                label={record.location ? '바꾸기' : '위치 고르기'}
                variant="soft"
                style={{ minHeight: hit.min }}
                onPress={moveTo}
              />
            </View>
          </View>

        </KeyboardScrollView>
        {justSaved ? (
          <ActionRow
            style={{ padding: 20 }}
            secondary={{ label: '하나 더 넣기', onPress: () => router.replace('/record/item') }}
            primary={{ label: '완료', onPress: () => router.dismissTo('/') }}
          />
        ) : (
          <View style={{ padding: 20 }}>
            {/* 이름을 적으러 바로 들어왔으면 적고 나서 원래 화면으로 돌아가요 */}
            <Button label={nameFirst ? '완료' : '수정 끝'} variant="primary" onPress={goBack} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
