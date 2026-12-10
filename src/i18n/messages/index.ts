import type { Language } from '../languages';
import en from './en';
import ko, { type Messages } from './ko';

export type { Messages };

const MESSAGES: Record<Language, Messages> = { ko, en };

/** 언어별 문구 묶음. 화면에서는 useMessages()를 써요 */
export function messagesFor(language: Language): Messages {
  return MESSAGES[language];
}
