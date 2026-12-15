// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // 글자는 설정의 글자 크기(보통·크게)를 따라가야 해요. react-native의 Text를 바로 쓰면 '크게'가 안 먹어요
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/text.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message: "'@/components/text'의 Text·TextInput을 쓰세요 (글자 크기 설정을 따라가요). 그림 안 기호는 FixedText.",
            },
          ],
        },
      ],
    },
  },
]);
