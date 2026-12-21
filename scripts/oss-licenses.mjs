// 오픈소스 라이선스 목록 만들기 (설정 → 오픈소스 라이선스 화면에 들어가요)
//
//   npm run licenses         다시 만들기 → src/generated/oss-licenses.json
//   npm run licenses:check   지금 node_modules와 맞는지 확인만 (CI는 npm test에서 같은 검사를 해요)
//
// 대상: package-lock.json의 프로덕션 의존성 전체 (dev 의존성 제외).
// 운영체제·CPU별로 따로 깔리는 빌드 도구 바이너리(os/cpu 지정 패키지)는 앱에 들어가지 않고
// 맥·리눅스에서 깔리는 게 달라 결과가 흔들리므로 뺍니다.
// 원문은 node_modules/<패키지>/LICENSE·COPYING·NOTICE 파일을 그대로 읽어요 (새 의존성 없음).
// 의존성을 바꾸면(npx expo install 등) 꼭 다시 만들어 커밋하세요.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT = join(ROOT, 'src/generated/oss-licenses.json');

const LICENSE_FILE = /^(licen[sc]e|copying)([-._]|$)/i;
const NOTICE_FILE = /^notice([-._]|$)/i;

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** 줄바꿈을 \n으로 맞추고 끝 공백을 정리해요 (윈도에서 받은 파일도 같은 결과가 나오게) */
function clean(text) {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

function licenseText(dir) {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).sort();
  const picked = [...files.filter((f) => LICENSE_FILE.test(f)), ...files.filter((f) => NOTICE_FILE.test(f))];
  const parts = picked
    .map((f) => join(dir, f))
    .filter((p) => statSync(p).isFile()) // LICENSES/ 같은 폴더는 건너뛰어요
    .map((p) => clean(readFileSync(p, 'utf8')))
    .filter(Boolean);
  return parts.length ? parts.join('\n\n----------\n\n') : null;
}

function licenseName(value) {
  if (!value) return 'UNKNOWN';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(licenseName).join(' OR ');
  return value.type ?? 'UNKNOWN';
}

function personName(value) {
  if (!value) return undefined;
  if (typeof value === 'string') return value.replace(/\s*[<(].*$/, '').trim() || undefined;
  return value.name;
}

function repoUrl(value) {
  const raw = typeof value === 'string' ? value : value?.url;
  if (!raw) return undefined;
  let url = raw.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://');
  url = url.replace(/^ssh:\/\/git@/, 'https://').replace(/^git@([^:]+):/, 'https://$1/');
  if (/^github:/.test(url)) url = url.replace(/^github:/, 'https://github.com/');
  if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = `https://github.com/${url}`;
  return /^https?:\/\//.test(url) ? url : undefined;
}

/**
 * 라이선스 목록을 만들어요. 파일은 쓰지 않고 결과만 돌려줘요.
 * @returns {{ packages: Array<{name: string, version: string, license: string, direct?: true, author?: string, repo?: string, text: number | null}>, texts: string[] }}
 */
export function buildLicenses(root = ROOT) {
  const lock = readJson(join(root, 'package-lock.json'));
  const pkg = readJson(join(root, 'package.json'));
  const direct = new Set(Object.keys(pkg.dependencies ?? {}));
  const byKey = new Map();

  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    if (!path || entry.dev || entry.link || entry.os || entry.cpu) continue;
    const name = entry.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const key = `${name}@${entry.version}`;
    if (byKey.has(key)) continue;
    const dir = join(root, path);
    if (!existsSync(join(dir, 'package.json'))) {
      throw new Error(`${path}가 설치돼 있지 않아요. npm ci 뒤에 다시 실행하세요.`);
    }
    const meta = readJson(join(dir, 'package.json'));
    byKey.set(key, {
      name,
      version: entry.version,
      license: licenseName(entry.license ?? meta.license ?? meta.licenses),
      ...(direct.has(name) && path === `node_modules/${name}` ? { direct: true } : {}),
      author: personName(meta.author),
      repo: repoUrl(meta.repository),
      rawText: licenseText(dir),
    });
  }

  const sorted = [...byKey.values()].sort((a, b) =>
    a.name === b.name ? a.version.localeCompare(b.version, 'en', { numeric: true }) : a.name < b.name ? -1 : 1,
  );
  // 같은 원문(MIT 저작권 문구까지 같은 것 등)은 한 번만 담아요
  const texts = [];
  const textIndex = new Map();
  const packages = sorted.map(({ rawText, ...p }) => {
    let text = null;
    if (rawText) {
      if (!textIndex.has(rawText)) {
        textIndex.set(rawText, texts.length);
        texts.push(rawText);
      }
      text = textIndex.get(rawText);
    }
    return { ...p, text };
  });
  return { packages, texts };
}

export function serialize(data) {
  return `${JSON.stringify(data, null, 1)}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const next = serialize(buildLicenses());
  if (process.argv.includes('--check')) {
    const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, 'utf8') : '';
    if (current !== next) {
      console.error('오픈소스 라이선스 목록이 의존성과 달라요. `npm run licenses`로 다시 만들어 커밋하세요.');
      process.exit(1);
    }
    console.log('오픈소스 라이선스 목록이 최신이에요.');
  } else {
    mkdirSync(dirname(OUTPUT), { recursive: true });
    writeFileSync(OUTPUT, next);
    const { packages, texts } = JSON.parse(next);
    console.log(`패키지 ${packages.length}개, 원문 ${texts.length}종 → ${OUTPUT}`);
  }
}
