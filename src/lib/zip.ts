/**
 * 백업 파일용 아주 작은 zip 쓰기·읽기 (압축 없음, STORE 방식).
 *
 * 사진(jpg)은 이미 압축돼 있어서 다시 압축해도 거의 안 줄어요. 그래서 압축 없이 담기만 해요.
 * 압축 라이브러리 없이 표준 zip을 만들 수 있고, 컴퓨터에서 열어 사진을 바로 볼 수도 있어요.
 * 파일을 한 번에 메모리에 올리지 않게, 쓰기·읽기를 sink/source로 조금씩 해요.
 *
 * 이 파일은 node 테스트에서도 돌아가게 다른 모듈을 불러오지 않아요.
 */

export type ZipSink = { write: (bytes: Uint8Array) => Promise<void> };
export type ZipSource = { size: number; read: (offset: number, length: number) => Promise<Uint8Array> };
export type ZipEntry = { name: string; crc: number; size: number; method: number; headerOffset: number };

/** zip 파일 구조가 깨졌거나 우리가 못 읽는 형태예요 */
export type ZipErrorCode = 'not_zip' | 'corrupt' | 'unsupported' | 'too_big';

export class ZipError extends Error {
  readonly code: ZipErrorCode;
  constructor(code: ZipErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const LOCAL_SIG = 0x04034b50;
const CENTRAL_SIG = 0x02014b50;
const END_SIG = 0x06054b50;
/** zip64 없이 쓸 수 있는 한도 */
const MAX_U32 = 0xffffffff;
const MAX_ENTRIES = 0xffff;
/** 파일 이름을 UTF-8로 적었다는 표시 */
const FLAG_UTF8 = 0x0800;

let crcTable: Uint32Array | null = null;
function table() {
  if (crcTable) return crcTable;
  crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  return crcTable;
}

export function crc32(bytes: Uint8Array): number {
  const t = table();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 문자열 ↔ UTF-8. Hermes의 TextDecoder 지원 여부에 기대지 않으려고 직접 해요 */
export function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return Uint8Array.from(out);
}

/** 잘못된 UTF-8이면 corrupt로 던져요 (손상된 파일을 이상한 글자로 되살리지 않게) */
export function utf8Decode(bytes: Uint8Array): string {
  let out = '';
  const chunk: number[] = [];
  const flush = () => {
    out += String.fromCodePoint(...chunk);
    chunk.length = 0;
  };
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let cp: number;
    let extra: number;
    if (b < 0x80) [cp, extra] = [b, 0];
    else if (b >= 0xc2 && b < 0xe0) [cp, extra] = [b & 31, 1];
    else if (b >= 0xe0 && b < 0xf0) [cp, extra] = [b & 15, 2];
    else if (b >= 0xf0 && b < 0xf5) [cp, extra] = [b & 7, 3];
    else throw new ZipError('corrupt', 'bad utf-8');
    if (i + extra >= bytes.length) throw new ZipError('corrupt', 'bad utf-8');
    for (let k = 1; k <= extra; k++) {
      const next = bytes[i + k];
      if ((next & 0xc0) !== 0x80) throw new ZipError('corrupt', 'bad utf-8');
      cp = (cp << 6) | (next & 63);
    }
    const min = [0, 0x80, 0x800, 0x10000][extra];
    if (cp < min || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw new ZipError('corrupt', 'bad utf-8');
    chunk.push(cp);
    if (chunk.length >= 4096) flush();
    i += extra + 1;
  }
  flush();
  return out;
}

function header(size: number) {
  const bytes = new Uint8Array(size);
  return { bytes, view: new DataView(bytes.buffer) };
}

/** 압축 없는 zip을 sink에 순서대로 써요. 파일 하나씩 메모리에 올려요 */
export class ZipWriter {
  private offset = 0;
  private entries: { name: Uint8Array; crc: number; size: number; offset: number }[] = [];
  private finished = false;

  private readonly sink: ZipSink;

  constructor(sink: ZipSink) {
    this.sink = sink;
  }

  private async put(bytes: Uint8Array) {
    if (this.offset + bytes.length > MAX_U32) throw new ZipError('too_big');
    await this.sink.write(bytes);
    this.offset += bytes.length;
  }

  async add(name: string, data: Uint8Array) {
    if (this.finished) throw new Error('zip already finished');
    if (this.entries.length >= MAX_ENTRIES) throw new ZipError('too_big');
    const nameBytes = utf8Encode(name);
    const crc = crc32(data);
    const { bytes, view } = header(30 + nameBytes.length);
    view.setUint32(0, LOCAL_SIG, true);
    view.setUint16(4, 20, true); // 풀 때 필요한 버전 2.0
    view.setUint16(6, FLAG_UTF8, true);
    view.setUint16(8, 0, true); // STORE
    view.setUint16(10, 0, true); // 시각
    view.setUint16(12, 0x21, true); // 날짜 1980-01-01
    view.setUint32(14, crc, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, nameBytes.length, true);
    view.setUint16(28, 0, true);
    bytes.set(nameBytes, 30);
    const offset = this.offset;
    await this.put(bytes);
    await this.put(data);
    this.entries.push({ name: nameBytes, crc, size: data.length, offset });
  }

  async finish() {
    if (this.finished) return;
    this.finished = true;
    const cdStart = this.offset;
    for (const e of this.entries) {
      const { bytes, view } = header(46 + e.name.length);
      view.setUint32(0, CENTRAL_SIG, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 20, true);
      view.setUint16(8, FLAG_UTF8, true);
      view.setUint16(10, 0, true);
      view.setUint16(12, 0, true);
      view.setUint16(14, 0x21, true);
      view.setUint32(16, e.crc, true);
      view.setUint32(20, e.size, true);
      view.setUint32(24, e.size, true);
      view.setUint16(28, e.name.length, true);
      // 30~41: 기타 필드·주석·속성은 0
      view.setUint32(42, e.offset, true);
      bytes.set(e.name, 46);
      await this.put(bytes);
    }
    const cdSize = this.offset - cdStart;
    const { bytes, view } = header(22);
    view.setUint32(0, END_SIG, true);
    view.setUint16(8, this.entries.length, true);
    view.setUint16(10, this.entries.length, true);
    view.setUint32(12, cdSize, true);
    view.setUint32(16, cdStart, true);
    await this.put(bytes);
  }
}

/** 목차(central directory)가 이보다 크면 백업 파일이 아니라고 봐요 */
const MAX_DIRECTORY = 16 * 1024 * 1024;

/** zip 목차를 읽어요. 파일 끝의 목록 위치 정보를 찾아 거꾸로 읽어요 */
export async function readZipEntries(src: ZipSource): Promise<ZipEntry[]> {
  if (src.size < 22) throw new ZipError('not_zip');
  if (src.size > MAX_U32) throw new ZipError('too_big');
  const tailLen = Math.min(src.size, 22 + 0xffff);
  const tail = await src.read(src.size - tailLen, tailLen);
  const tv = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  let end = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tv.getUint32(i, true) === END_SIG) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new ZipError('not_zip');
  const count = tv.getUint16(end + 10, true);
  const cdSize = tv.getUint32(end + 12, true);
  const cdOffset = tv.getUint32(end + 16, true);
  if (count === 0xffff || cdOffset === MAX_U32) throw new ZipError('unsupported', 'zip64');
  if (cdSize > MAX_DIRECTORY || cdOffset + cdSize > src.size) throw new ZipError('corrupt');
  const cd = await src.read(cdOffset, cdSize);
  if (cd.length !== cdSize) throw new ZipError('corrupt');
  const v = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
  const entries: ZipEntry[] = [];
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > cd.length || v.getUint32(p, true) !== CENTRAL_SIG) throw new ZipError('corrupt');
    const flags = v.getUint16(p + 8, true);
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const compressed = v.getUint32(p + 20, true);
    const size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const headerOffset = v.getUint32(p + 42, true);
    if (p + 46 + nameLen > cd.length) throw new ZipError('corrupt');
    const raw = cd.subarray(p + 46, p + 46 + nameLen);
    const name = flags & FLAG_UTF8 ? utf8Decode(raw) : String.fromCharCode(...raw);
    if (flags & 1) throw new ZipError('unsupported', 'encrypted');
    if (method === 0 && compressed !== size) throw new ZipError('corrupt');
    entries.push({ name, crc, size, method, headerOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** 파일 하나를 읽어 CRC까지 확인해요. maxSize보다 크면 읽지 않아요 (메모리 보호) */
export async function readZipEntry(src: ZipSource, entry: ZipEntry, maxSize: number): Promise<Uint8Array> {
  if (entry.method !== 0) throw new ZipError('unsupported', 'compressed');
  if (entry.size > maxSize) throw new ZipError('too_big');
  if (entry.headerOffset + 30 > src.size) throw new ZipError('corrupt');
  const h = await src.read(entry.headerOffset, 30);
  const hv = new DataView(h.buffer, h.byteOffset, h.byteLength);
  if (h.length < 30 || hv.getUint32(0, true) !== LOCAL_SIG) throw new ZipError('corrupt');
  const start = entry.headerOffset + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
  if (start + entry.size > src.size) throw new ZipError('corrupt');
  const data = await src.read(start, entry.size);
  if (data.length !== entry.size || crc32(data) !== entry.crc) throw new ZipError('corrupt');
  return data;
}
