/**
 * 오픈소스 라이선스 고지 화면에서 쓰는 데이터 모양과 목록 정리.
 * 데이터는 scripts/oss-licenses.mjs가 만든 src/generated/oss-licenses.json이에요.
 */

export type OssPackage = {
  name: string;
  version: string;
  /** SPDX 표기 (MIT, Apache-2.0, (MIT OR Apache-2.0) …) */
  license: string;
  /** package.json dependencies에 직접 적은 패키지 */
  direct?: true;
  author?: string;
  repo?: string;
  /** texts 배열의 번호. 패키지에 라이선스 파일이 없으면 null */
  text: number | null;
};

export type OssLicenseData = { packages: OssPackage[]; texts: string[] };

export type OssRow =
  | { kind: 'section'; key: string; title: string; count: number }
  | { kind: 'package'; key: string; pkg: OssPackage };

/** 라이선스 화면 주소. 링크로 이 화면만 보러 온 사람에게 처음 안내(온보딩)를 띄우지 않아요 */
export const LICENSES_PATH = '/licenses';

export function isLicensesPath(pathname: string) {
  return (pathname.replace(/\/+$/, '') || '/') === LICENSES_PATH;
}

export const packageKey = (p: Pick<OssPackage, 'name' | 'version'>) => `${p.name}@${p.version}`;

/** 직접 쓰는 패키지를 먼저, 그다음 함께 들어간 패키지를 이름순으로 보여줘요 */
export function licenseRows(data: OssLicenseData): OssRow[] {
  const direct = data.packages.filter((p) => p.direct);
  const others = data.packages.filter((p) => !p.direct);
  const rows: OssRow[] = [];
  const add = (key: string, title: string, list: OssPackage[]) => {
    if (!list.length) return;
    rows.push({ kind: 'section', key, title, count: list.length });
    for (const pkg of list) rows.push({ kind: 'package', key: packageKey(pkg), pkg });
  };
  add('section:direct', '앱이 직접 쓰는 패키지', direct);
  add('section:others', '함께 들어간 패키지', others);
  return rows;
}

/** 원문 파일이 없는 패키지에 대신 보여줄 안내 */
export function missingTextNote(p: OssPackage): string {
  const author = p.author?.replace(/\.+$/, '');
  const who = author ? ` 저작자: ${author}.` : '';
  return `이 패키지에는 라이선스 파일이 들어 있지 않아요. ${p.license} 라이선스로 배포돼요.${who}`;
}

const LIST_START = /^(\s|[-*•]|\d+[.)]|\([a-z0-9]+\)|[A-Z][A-Z0-9 ,'-]{0,40}:?$)/;

/**
 * 원문은 80칸마다 줄을 바꿔 둔 파일이 많아서 폰에서 들쭉날쭉하게 보여요.
 * 빈 줄로 나뉜 문단 안에서 이어지는 줄만 붙이고, 들여쓴 줄·목록·제목 줄은 그대로 둬요.
 */
export function reflowLicense(text: string): string {
  return text
    .split(/\n[ \t]*\n/)
    .map((para) =>
      para
        .split('\n')
        .reduce<string[]>((lines, line, i) => {
          if (i > 0 && !LIST_START.test(line) && !/[:;]$/.test(lines[lines.length - 1]) && lines[lines.length - 1].trim()) {
            lines[lines.length - 1] = `${lines[lines.length - 1].trimEnd()} ${line.trim()}`;
          } else lines.push(line);
          return lines;
        }, [])
        .join('\n'),
    )
    .join('\n\n');
}

/** 코드 밖 에셋(글꼴·이미지·아이콘) 출처. 자세한 내용은 docs/asset-credits.md */
export const ASSET_CREDITS: { title: string; body: string }[] = [
  {
    title: '글꼴',
    body: '글자는 기기의 기본 글꼴로 보여요. Android 앱에는 아이콘용 Material Symbols 글꼴(Google, Apache-2.0)이 함께 들어가요. 원문은 아래 @expo-google-fonts/material-symbols에 있어요.',
  },
  {
    title: '앱 아이콘 · 시작 화면',
    body: '어따둠이 직접 그렸어요. 프로젝트 안의 그림 스크립트로 만들어요.',
  },
  {
    title: '수납장 · 핀 · 안내 그림',
    body: '어따둠이 코드(SVG)로 직접 그렸어요.',
  },
];
