import { router } from 'expo-router';

/** 앞 화면이 없으면(링크로 바로 열었을 때) 홈으로 가요 */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
