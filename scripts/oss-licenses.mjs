// 오픈소스 라이선스 목록 만들기 (설정 → 오픈소스 라이선스 화면에 들어가요)
//
//   npm run licenses         다시 만들기: 앱 번들을 만들어 실제로 들어간 패키지를 찾고 목록을 써요 (1분쯤)
//   npm run licenses:check   번들까지 다시 만들어 커밋된 목록과 같은지 확인 (CI licenses 잡)
//   npm test                 번들 없이 빠르게: 커밋된 패키지 목록으로 버전·원문만 다시 맞춰 봐요
//
// 대상: 앱 사용자에게 실제로 배포되는 패키지만.
//   1) 웹·iOS·Android 클라이언트 번들(expo export 소스맵)에 코드가 들어간 패키지
//   2) 네이티브 코드로 앱에 링크되는 패키지 (expo-module.config.json, *.podspec, android/build.gradle)
// 빌드 도구(metro, babel …)와 서버(/api)에서만 도는 패키지는 사용자에게 배포되지 않아 뺍니다.
// 1)의 결과는 scripts/oss-licenses-shipped.json에 남겨 두고, 원문은 node_modules의
// LICENSE·COPYING·NOTICE 파일을 그대로 읽어요 (새 의존성 없음).
// 의존성을 바꾸면(npx expo install 등) 꼭 npm run licenses로 다시 만들어 커밋하세요.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT = join(ROOT, 'src/generated/oss-licenses.json');
export const SHIPPED = join(ROOT, 'scripts/oss-licenses-shipped.json');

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

/** 소스맵 sources 경로 → package-lock 경로 (node_modules/a/node_modules/b) */
export function lockPathOf(source) {
  const first = source.indexOf('node_modules/');
  if (first < 0) return null;
  const rel = source.slice(first);
  const last = rel.lastIndexOf('node_modules/') + 'node_modules/'.length;
  const parts = rel.slice(last).split('/');
  const name = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
  return rel.slice(0, last) + name;
}

function sourcesOf(map) {
  return map.sources ?? (map.sections ?? []).flatMap((s) => sourcesOf(s.map ?? {}));
}

function findMaps(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'server' ? [] : findMaps(p); // 서버 렌더·API는 사용자에게 안 가요
    return e.name.endsWith('.map') ? [p] : [];
  });
}

/** 웹·iOS·Android 번들을 만들어 코드가 들어간 패키지의 lock 경로를 모아요 */
export function bundledPackages(root = ROOT) {
  const out = mkdtempSync(join(tmpdir(), 'oss-licenses-'));
  try {
    // 어떤 파일이 들어가는지만 보면 돼서 Hermes 바이트코드는 건너뛰어요 (빠르고, 리눅스 CI에서도 같은 결과)
    try {
      execFileSync('npx', ['expo', 'export', '--platform', 'all', '--source-maps', '--no-bytecode', '--output-dir', out], {
        cwd: root,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
    } catch (e) {
      process.stderr.write(e.stderr ?? '');
      throw e;
    }
    const paths = new Set();
    for (const file of findMaps(out)) {
      for (const src of sourcesOf(JSON.parse(readFileSync(file, 'utf8')))) {
        const p = lockPathOf(src);
        if (p) paths.add(p);
      }
    }
    return [...paths].sort();
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** 네이티브 코드로 앱에 링크되는 패키지 (JS에서 안 불러도 앱 바이너리에 들어가요) */
function hasNativeCode(dir) {
  const files = readdirSync(dir);
  return (
    files.includes('expo-module.config.json') ||
    files.some((f) => f.endsWith('.podspec')) ||
    existsSync(join(dir, 'android/build.gradle')) ||
    existsSync(join(dir, 'android/build.gradle.kts'))
  );
}

export function readShipped() {
  return JSON.parse(readFileSync(SHIPPED, 'utf8'));
}

/**
 * 라이선스 목록을 만들어요. 파일은 쓰지 않고 결과만 돌려줘요.
 * @param {string[]} bundled 번들에 코드가 들어간 패키지의 lock 경로 (bundledPackages 결과)
 * @returns {{ packages: Array<{name: string, version: string, license: string, direct?: true, author?: string, repo?: string, text: number | null}>, texts: string[] }}
 */
export function buildLicenses(bundled = readShipped(), root = ROOT) {
  const lock = readJson(join(root, 'package-lock.json'));
  const inBundle = new Set(bundled);
  for (const path of inBundle) {
    const entry = lock.packages?.[path];
    if (!entry || entry.dev) throw new Error(`${path}가 package-lock의 프로덕션 의존성에 없어요. npm run licenses로 다시 만드세요.`);
  }
  const pkg = readJson(join(root, 'package.json'));
  const direct = new Set(Object.keys(pkg.dependencies ?? {}));
  const byKey = new Map();

  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    if (!path || entry.dev || entry.link || entry.os || entry.cpu) continue;
    const dir = join(root, path);
    if (!inBundle.has(path) && !(existsSync(dir) && hasNativeCode(dir))) continue;
    const name = entry.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const key = `${name}@${entry.version}`;
    if (byKey.has(key)) continue;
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
  const bundled = bundledPackages();
  const nextShipped = `${JSON.stringify(bundled, null, 1)}\n`;
  const next = serialize(buildLicenses(bundled));
  if (process.argv.includes('--check')) {
    const same = (file, text) => existsSync(file) && readFileSync(file, 'utf8') === text;
    if (!same(SHIPPED, nextShipped) || !same(OUTPUT, next)) {
      console.error('오픈소스 라이선스 목록이 앱 번들과 달라요. `npm run licenses`로 다시 만들어 커밋하세요.');
      process.exit(1);
    }
    console.log('오픈소스 라이선스 목록이 최신이에요.');
  } else {
    mkdirSync(dirname(OUTPUT), { recursive: true });
    writeFileSync(SHIPPED, nextShipped);
    writeFileSync(OUTPUT, next);
    const { packages, texts } = JSON.parse(next);
    console.log(`번들 패키지 ${bundled.length}개 → 고지 패키지 ${packages.length}개, 원문 ${texts.length}종`);
  }
}
