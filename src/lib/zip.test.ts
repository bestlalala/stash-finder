import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { crc32, readZipEntries, readZipEntry, utf8Decode, utf8Encode, ZipError, ZipWriter, type ZipSource } from './zip.ts';

async function build(files: [string, Uint8Array][]) {
  const chunks: Uint8Array[] = [];
  const zip = new ZipWriter({ write: async (b) => void chunks.push(b.slice()) });
  for (const [name, data] of files) await zip.add(name, data);
  await zip.finish();
  return Buffer.concat(chunks);
}

function source(bytes: Uint8Array): ZipSource {
  return { size: bytes.length, read: async (o, l) => Uint8Array.from(bytes.subarray(o, o + l)) };
}

test('crc32: 알려진 값과 같아요', () => {
  assert.equal(crc32(utf8Encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test('utf8: 한글·이모지를 Buffer와 똑같이 바꾸고 되돌려요', () => {
  const text = '겨울 이불 🧣 안방 › 서랍장 › 2단 "따옴표" \n';
  assert.deepEqual(Buffer.from(utf8Encode(text)), Buffer.from(text, 'utf8'));
  assert.equal(utf8Decode(Buffer.from(text, 'utf8')), text);
});

test('utf8Decode: 잘못된 바이트는 손상으로 봐요', () => {
  assert.throws(() => utf8Decode(Uint8Array.from([0xff])), ZipError);
  assert.throws(() => utf8Decode(Uint8Array.from([0xe2, 0x82])), ZipError); // 중간에 끊김
  assert.throws(() => utf8Decode(Uint8Array.from([0xc0, 0x80])), ZipError); // 너무 길게 쓴 0
});

test('zip: 쓰고 다시 읽으면 같은 내용이 나와요', async () => {
  const photo = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) % 256);
  const zip = await build([
    ['backup.json', utf8Encode('{"memo":"겨울 이불"}')],
    ['photos/abc.jpg', photo],
  ]);
  const src = source(zip);
  const entries = await readZipEntries(src);
  assert.deepEqual(entries.map((e) => e.name), ['backup.json', 'photos/abc.jpg']);
  assert.equal(utf8Decode(await readZipEntry(src, entries[0], 1e6)), '{"memo":"겨울 이불"}');
  assert.deepEqual(await readZipEntry(src, entries[1], 1e6), photo);
});

test('zip: 표준 도구(unzip)로도 열리고 내용이 같아요', async (t) => {
  try {
    execFileSync('unzip', ['-v'], { stdio: 'ignore' });
  } catch {
    t.skip('unzip 없음');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'zip-test-'));
  try {
    const zip = await build([
      ['backup.json', utf8Encode('{"a":"한글"}')],
      ['photos/x.jpg', Uint8Array.from([1, 2, 3, 255])],
    ]);
    writeFileSync(join(dir, 'b.zip'), zip);
    execFileSync('unzip', ['-tq', 'b.zip'], { cwd: dir });
    execFileSync('unzip', ['-q', 'b.zip', '-d', 'out'], { cwd: dir });
    assert.equal(readFileSync(join(dir, 'out/backup.json'), 'utf8'), '{"a":"한글"}');
    assert.deepEqual([...readFileSync(join(dir, 'out/photos/x.jpg'))], [1, 2, 3, 255]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readZipEntries: zip이 아니면 not_zip이에요', async () => {
  await assert.rejects(readZipEntries(source(utf8Encode('{"hello":"world","pad":"' + 'x'.repeat(100) + '"}'))), {
    code: 'not_zip',
  });
  await assert.rejects(readZipEntries(source(new Uint8Array(5))), { code: 'not_zip' });
});

test('readZipEntry: 내용이 바뀌면 CRC가 안 맞아 corrupt예요', async () => {
  const zip = await build([['photos/a.jpg', Uint8Array.from([10, 20, 30, 40])]]);
  const entries = await readZipEntries(source(zip));
  const broken = Uint8Array.from(zip);
  broken[30 + 'photos/a.jpg'.length] ^= 0xff; // 사진 첫 바이트
  await assert.rejects(readZipEntry(source(broken), entries[0], 1e6), { code: 'corrupt' });
});

test('readZipEntries: 뒷부분이 잘린 파일은 열지 않아요', async () => {
  const zip = await build([['photos/a.jpg', new Uint8Array(1000)]]);
  await assert.rejects(readZipEntries(source(zip.subarray(0, zip.length - 30))));
});

test('readZipEntry: 정해 둔 크기보다 큰 파일은 메모리에 올리지 않아요', async () => {
  const zip = await build([['photos/a.jpg', new Uint8Array(1000)]]);
  const src = source(zip);
  const [entry] = await readZipEntries(src);
  await assert.rejects(readZipEntry(src, entry, 999), { code: 'too_big' });
});

test('readZipEntry: 압축된 항목은 지원하지 않아요', async () => {
  await assert.rejects(readZipEntry(source(new Uint8Array(100)), { name: 'a', crc: 0, size: 1, method: 8, headerOffset: 0 }, 10), {
    code: 'unsupported',
  });
});
