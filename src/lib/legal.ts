/**
 * 이용약관·개인정보처리방침 내용과 주소.
 * 앱의 /terms, /privacy 화면이 이 내용을 그리고, 웹 배포 주소가 스토어에 적는 약관 URL이 돼요.
 * 내용을 바꾸면 시행일(LEGAL_INFO.effectiveDate)도 같이 바꿔요.
 */

/** 웹 배포 주소 (docs/deploy.md) */
export const WEB_ORIGIN = 'https://stash-finder.expo.app';

export type LegalKind = 'terms' | 'privacy';

// 값을 리터럴로 남겨야 router.push가 있는 화면 경로('/terms', '/privacy')로 알아봐요
export const LEGAL_PATHS = {
  terms: '/terms',
  privacy: '/privacy',
} as const satisfies Record<LegalKind, `/${string}`>;

export function legalUrl(kind: LegalKind) {
  return `${WEB_ORIGIN}${LEGAL_PATHS[kind]}`;
}

/** 약관 화면이면 처음 안내(온보딩)를 띄우지 않아요. 링크로 약관만 보러 온 사람을 가리지 않게요 */
export function isLegalPath(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/';
  return (Object.values(LEGAL_PATHS) as string[]).includes(path);
}

/** 비어 있으면 화면에 '정해지면 여기에 적어요'로 보여요. 출시 전에 채워요 */
export const LEGAL_INFO = {
  /** 문의처 (이메일 등) */
  contact: '',
  /** 시행일. 예: '2027년 1월 1일' */
  effectiveDate: '',
};

export const LEGAL_PLACEHOLDER = '정해지면 여기에 적어요.';

/** 문자열은 문단, 문자열 배열은 점 목록 */
export type LegalBlock = string | string[];
export type LegalSection = { title: string; blocks: LegalBlock[] };
export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

function contactSection(title: string): LegalSection {
  return {
    title,
    blocks: [`문의처: ${LEGAL_INFO.contact || LEGAL_PLACEHOLDER}`, `시행일: ${LEGAL_INFO.effectiveDate || LEGAL_PLACEHOLDER}`],
  };
}

export function privacyDoc(): LegalDoc {
  return {
    title: '개인정보처리방침',
    intro:
      '어따둠은 물건을 넣어 둔 곳을 사진으로 기록하고 찾게 도와주는 앱이에요. 기록은 이 기기 안에 저장하고, 서버로는 꼭 필요한 것만 보내요. 무엇을 어디로 보내는지 아래에 적었어요.',
    sections: [
      {
        title: '1. 기기 안에만 저장하는 것',
        blocks: [
          '아래 정보는 사용하시는 휴대폰(웹에서는 브라우저) 안에만 저장하고, 어따둠 서버로 보내지 않아요.',
          [
            '물건·넣은 곳·방 사진',
            '태그, 메모, 방·수납장·칸 이름',
            '찾는 물건 목록',
            '글자 크기, AI 자동 태그 사용 여부 같은 설정',
          ],
          '앱을 지우면 이 정보도 함께 지워지고, 지금은 백업 기능이 없어서 되살릴 수 없어요.',
        ],
      },
      {
        title: '2. AI 자동 태그를 쓸 때 보내는 것',
        blocks: [
          'AI 자동 태그를 켜고 처음 쓸 때 동의를 받아요. 동의하신 경우에만 기록할 때마다 아래 정보를 어따둠 서버로 보내고, 서버는 사진을 Anthropic의 Claude API로 보내 태그와 메모를 받아요.',
          [
            '찍은 사진 (긴 쪽 1024픽셀로 줄인 사진)',
            '앱을 설치할 때 무작위로 만든 설치 번호',
            '앱 언어 설정',
          ],
          '어따둠 서버는 사진을 저장하지 않아요. 결과를 돌려준 뒤 바로 버려요.',
          'Anthropic은 받은 사진을 AI 학습에 쓰지 않고, 자체 정책에서 정한 기간 동안만 보관한 뒤 지워요.',
          '설정에서 AI 자동 태그를 끄면 사진을 보내지 않아요. 태그는 직접 적으면 돼요.',
        ],
      },
      {
        title: '3. 사용량 기록',
        blocks: [
          '무료 AI 횟수를 세기 위해 Supabase에 익명 계정을 만들어요. 이름, 이메일, 전화번호는 받지 않아요.',
          ['익명 계정 번호 (무작위로 만든 번호)', '달마다 AI 자동 태그를 쓴 횟수', '플러스 이용 기간 (결제를 연결한 뒤)'],
          '서버를 운영하면서 접속 IP 주소와 요청 시각 같은 기록이 호스팅 업체에 잠시 남을 수 있어요. 오류를 고치고 비정상적인 이용을 막는 데만 써요.',
        ],
      },
      {
        title: '4. 정보를 맡기는 곳',
        blocks: [
          '서비스를 운영하려고 아래 업체에 정보 처리를 맡겨요. 모두 해외(미국 등)에 있는 업체라 정보가 국외로 옮겨져요.',
          [
            'Anthropic PBC (미국): AI 자동 태그를 쓸 때 사진 분석. 사진을 보낼 때마다 네트워크로 옮겨요.',
            'Supabase Inc. (미국 등): 익명 계정과 AI 사용 횟수 보관.',
            '650 Industries, Inc. (Expo, 미국): 어따둠 서버와 웹사이트 운영.',
          ],
        ],
      },
      {
        title: '5. 광고와 결제 (준비 중)',
        blocks: [
          '광고와 유료 이용권(플러스, 광고 없애기)은 아직 준비 중이에요.',
          [
            '결제는 App Store와 Google Play가 처리해요. 어따둠은 카드 번호 같은 결제 정보를 받지 않아요.',
            '광고를 시작하면 광고 업체가 광고 식별자 같은 기기 정보를 쓸 수 있어요. 시작하기 전에 이 방침을 고치고, 필요한 동의를 받을게요.',
          ],
        ],
      },
      {
        title: '6. 보관 기간',
        blocks: [
          [
            '기기 안의 기록과 사진: 직접 지우거나 앱을 지울 때까지',
            'AI 분석에 보낸 사진: 어따둠 서버에는 저장하지 않아요',
            '익명 계정과 사용량 기록: 서비스를 운영하는 동안. 지워 달라고 하시면 지워요',
          ],
        ],
      },
      {
        title: '7. 이용자가 할 수 있는 것',
        blocks: [
          [
            '설정에서 AI 자동 태그를 끌 수 있어요. 끄면 사진을 보내지 않아요.',
            '휴대폰 설정에서 카메라·사진 권한을 언제든 거둘 수 있어요.',
            '앱을 지우면 기기 안의 모든 기록이 지워져요.',
            '사용량 기록을 보거나 지우고 싶으면 아래 문의처로 알려 주세요.',
          ],
        ],
      },
      {
        title: '8. 바뀔 때',
        blocks: ['이 방침을 바꾸면 앱과 이 페이지에 알리고, 시행일을 새로 적어요.'],
      },
      contactSection('9. 문의처'),
    ],
  };
}

export function termsDoc(freeAiTagsPerMonth: number): LegalDoc {
  return {
    title: '이용약관',
    intro: '어따둠을 쓰실 때 지켜야 할 것과 저희가 약속하는 것을 적었어요.',
    sections: [
      {
        title: '1. 서비스',
        blocks: [
          '어따둠은 오래 넣어 둘 물건과 넣은 곳을 사진으로 기록하고, 나중에 검색해서 찾게 도와주는 앱이에요. 가입하지 않고 쓸 수 있어요.',
        ],
      },
      {
        title: '2. 기록과 사진',
        blocks: [
          '기록과 사진은 이용자의 기기 안에 저장돼요. 앱을 지우거나 기기를 잃어버리면 되살릴 수 없으니, 중요한 기록은 따로 보관해 주세요.',
          '찍은 사진의 권리는 이용자에게 있어요. 다른 사람의 개인정보가 담긴 사진은 조심해서 찍어 주세요.',
        ],
      },
      {
        title: '3. AI 자동 태그',
        blocks: [
          [
            'AI가 사진을 보고 태그와 메모를 제안해요. 틀릴 수 있으니 저장하기 전에 확인해 주세요.',
            `무료로는 한 달에 ${freeAiTagsPerMonth}번까지 쓸 수 있어요. 횟수는 바뀔 수 있고, 바뀌면 미리 알려요.`,
            '사진을 어디로 보내는지는 개인정보처리방침에 적었어요. 설정에서 언제든 끌 수 있어요.',
          ],
        ],
      },
      {
        title: '4. 유료 이용권 (준비 중)',
        blocks: [
          [
            '플러스(구독)와 광고 없애기(한 번 구매)를 준비하고 있어요.',
            '결제와 환불은 App Store, Google Play의 정책을 따라요.',
            '구독은 해지하기 전까지 자동으로 갱신돼요. 해지는 휴대폰의 스토어 구독 설정에서 할 수 있어요.',
          ],
        ],
      },
      {
        title: '5. 광고 (준비 중)',
        blocks: ['무료 이용자에게는 홈 아래쪽 등에 광고가 보일 수 있어요. 기록하는 중이나 검색 결과 위에는 광고를 넣지 않아요.'],
      },
      {
        title: '6. 하면 안 되는 것',
        blocks: [
          [
            '프로그램으로 서버에 요청을 대량으로 보내는 것',
            '무료 횟수 제한을 피하려고 앱이나 서버를 고치거나 속이는 것',
            '다른 사람의 권리를 침해하거나 법에 어긋나는 사진을 올리는 것',
          ],
          '이런 이용이 확인되면 AI 자동 태그 같은 서버 기능을 막을 수 있어요.',
        ],
      },
      {
        title: '7. 서비스 바뀜과 중단',
        blocks: [
          '기능을 고치거나 서버 기능을 멈출 수 있어요. 큰 변경은 미리 알려요. 서버 기능이 멈춰도 기기 안의 기록과 검색은 그대로 쓸 수 있어요.',
        ],
      },
      {
        title: '8. 책임',
        blocks: [
          '어따둠은 기록을 돕는 도구예요. 고의나 중대한 과실이 없는 한, 기록이 사라지거나 AI 태그가 틀려서 생긴 손해는 책임지기 어려워요.',
        ],
      },
      {
        title: '9. 약관 변경',
        blocks: ['약관을 바꾸면 시행하기 7일 전에 앱과 이 페이지에 알려요. 이용자에게 불리한 변경은 30일 전에 알려요.'],
      },
      {
        title: '10. 준거법',
        blocks: ['이 약관은 대한민국 법을 따라요.'],
      },
      contactSection('11. 문의처'),
    ],
  };
}
