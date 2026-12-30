export type IdFormat = 'uuid-v4' | 'uuid-v7' | 'ulid' | 'nanoid';

export interface IdGenOptions {
  format: IdFormat;
  count: number;
  uppercase?: boolean;
  noHyphens?: boolean;
  nanoidLength?: number;
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
const CROCKFORD_B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const NANOID_ALPHABET = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';

function randomBytes(len: number): Uint8Array {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToUuid(b: Uint8Array): string {
  return (
    HEX[b[0]] + HEX[b[1]] + HEX[b[2]] + HEX[b[3]] + '-' +
    HEX[b[4]] + HEX[b[5]] + '-' +
    HEX[b[6]] + HEX[b[7]] + '-' +
    HEX[b[8]] + HEX[b[9]] + '-' +
    HEX[b[10]] + HEX[b[11]] + HEX[b[12]] + HEX[b[13]] + HEX[b[14]] + HEX[b[15]]
  );
}

export function generateUuidV4(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant RFC 4122
  return bytesToUuid(b);
}

function encodeUuidV7Bytes(nowMs: number, randA: number, randB: Uint8Array): string {
  const b = new Uint8Array(16);
  const ts = BigInt(nowMs);
  b[0] = Number((ts >> 40n) & 0xffn);
  b[1] = Number((ts >> 32n) & 0xffn);
  b[2] = Number((ts >> 24n) & 0xffn);
  b[3] = Number((ts >> 16n) & 0xffn);
  b[4] = Number((ts >> 8n) & 0xffn);
  b[5] = Number(ts & 0xffn);
  b[6] = 0x70 | ((randA >> 8) & 0x0f);
  b[7] = randA & 0xff;
  b[8] = (randB[0] & 0x3f) | 0x80;
  for (let i = 1; i < 8; i++) b[8 + i] = randB[i];
  return bytesToUuid(b);
}

export function generateUuidV7(nowMs = Date.now()): string {
  const rand = randomBytes(10);
  const randA = ((rand[0] & 0x0f) << 8) | rand[1];
  return encodeUuidV7Bytes(nowMs, randA, rand.subarray(2));
}

function encodeUlidTime(nowMs: number): string {
  let ts = nowMs;
  let timePart = '';
  for (let i = 0; i < 10; i++) {
    timePart = CROCKFORD_B32[ts % 32] + timePart;
    ts = Math.floor(ts / 32);
  }
  return timePart;
}

export function generateUlid(nowMs = Date.now()): string {
  const timePart = encodeUlidTime(nowMs);
  const rand = randomBytes(16);
  let randPart = '';
  for (let i = 0; i < 16; i++) {
    randPart += CROCKFORD_B32[rand[i] & 31];
  }
  return timePart + randPart;
}

export function generateNanoId(length = 21): string {
  const clamped = Math.max(6, Math.min(64, length));
  const bytes = randomBytes(clamped);
  let out = '';
  for (let i = 0; i < clamped; i++) {
    out += NANOID_ALPHABET[bytes[i] & 63];
  }
  return out;
}

export function generateBatchIds(options: IdGenOptions): string[] {
  const count = Math.max(1, Math.min(100, options.count));
  const list: string[] = [];

  // Monotonic state for time-ordered batch IDs (UUID v7 & ULID)
  let baseMs = Date.now();
  let v7Seq = randomBytes(2)[0] & 0x3f;
  const ulidRand = Array.from(randomBytes(16), (x) => x & 31);
  // Keep headroom so incrementing never overflows within a batch of 100
  ulidRand[15] = ulidRand[15] & 0x0f;

  for (let i = 0; i < count; i++) {
    let id: string;
    switch (options.format) {
      case 'uuid-v4':
        id = generateUuidV4();
        break;
      case 'uuid-v7': {
        if (i > 0) {
          v7Seq++;
          if (v7Seq > 0x0fff) {
            baseMs++;
            v7Seq = 0;
          }
        }
        id = encodeUuidV7Bytes(baseMs, v7Seq, randomBytes(8));
        break;
      }
      case 'ulid': {
        if (i > 0) {
          // Increment 80-bit Base32 random tail monotonically
          let carry = 1;
          for (let pos = 15; pos >= 0 && carry > 0; pos--) {
            const sum = ulidRand[pos] + carry;
            if (sum >= 32) {
              ulidRand[pos] = sum - 32;
              carry = 1;
            } else {
              ulidRand[pos] = sum;
              carry = 0;
            }
          }
          if (carry > 0) baseMs++;
        }
        id = encodeUlidTime(baseMs) + ulidRand.map((v) => CROCKFORD_B32[v]).join('');
        break;
      }
      case 'nanoid':
        id = generateNanoId(options.nanoidLength ?? 21);
        break;
    }

    if ((options.format === 'uuid-v4' || options.format === 'uuid-v7') && options.noHyphens) {
      id = id.replace(/-/g, '');
    }
    if (options.uppercase && options.format !== 'nanoid' && options.format !== 'ulid') {
      id = id.toUpperCase();
    }
    list.push(id);
  }
  return list;
}

export interface DecodedIdInfo {
  ok: boolean;
  kind?: 'UUID v7' | 'UUID v4' | 'ULID';
  timestampMs?: number;
  isoTime?: string;
  error?: string;
}

export function inspectId(raw: string): DecodedIdInfo {
  const s = raw.trim();
  if (!s) return { ok: false };

  // ULID (26 chars Crockford Base32; first char must be 0-7 to fit 48-bit ms timestamp)
  if (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(s)) {
    const upper = s.toUpperCase();
    let ts = 0;
    for (let i = 0; i < 10; i++) {
      const v = CROCKFORD_B32.indexOf(upper[i]);
      if (v < 0) return { ok: false, error: '无效的 ULID 字符' };
      ts = ts * 32 + v;
    }
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) {
      return { ok: false, error: 'ULID 时间戳超出有效范围' };
    }
    return {
      ok: true,
      kind: 'ULID',
      timestampMs: ts,
      isoTime: d.toISOString(),
    };
  }

  // UUID (standard 8-4-4-4-12 or compact 32-char hex)
  const isStandardUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
  const isCompactUuid = /^[0-9a-f]{32}$/i.test(s);
  if (isStandardUuid || isCompactUuid) {
    const cleanHex = s.replace(/-/g, '').toLowerCase();
    const version = cleanHex[12];
    if (version === '7') {
      const ms = parseInt(cleanHex.slice(0, 12), 16);
      return {
        ok: true,
        kind: 'UUID v7',
        timestampMs: ms,
        isoTime: new Date(ms).toISOString(),
      };
    }
    if (version === '4') {
      return { ok: true, kind: 'UUID v4' };
    }
  }

  return { ok: false, error: '支持解析标准 UUID v4 / UUID v7 或 26 位 ULID' };
}
