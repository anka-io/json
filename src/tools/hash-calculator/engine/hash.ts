import { crc32Bytes } from './crc32';
import { hmacMd5Bytes, md5Bytes } from './md5';

export type HashAlgorithmId = 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512' | 'crc32';
export type HashOutputFormat = 'hex-lower' | 'hex-upper' | 'base64';
export type InputEncoding = 'utf8' | 'hex';
export type KeyEncoding = 'utf8' | 'hex' | 'base64';

export interface HashEntry {
  id: HashAlgorithmId;
  label: string;
  bits: number;
  tag?: 'recommended' | 'legacy' | 'checksum';
  bytes: Uint8Array | null;
  hexLower: string;
  hexUpper: string;
  base64: string;
  md5Short16Lower?: string;
  md5Short16Upper?: string;
  error?: string;
}

export interface ComputeHashOptions {
  hmac?: boolean;
  keyBytes?: Uint8Array;
}

export interface ComputeHashResult {
  entries: HashEntry[];
  elapsedMs: number;
}

export interface BytesDecodeResult {
  ok: boolean;
  bytes: Uint8Array;
  error?: string;
}

export interface HashCompareResult {
  status: 'idle' | 'matched' | 'mismatch';
  matchedAlgorithmId?: HashAlgorithmId;
  matchedLabel?: string;
  matchedVariant?: 'hex' | 'base64' | 'md5-16';
  guessedAlgorithms?: string[];
}

export const MAX_HASH_FILE_BYTES = 200 * 1024 * 1024; // 200 MB

export const SAMPLE_HASH_TEXT = `OpenJson — 纯本地开发者工具平台
{"project":"OpenJson","privacy":"zero-upload","unicode":"中文与Emoji🚀"}`;

export function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const hex = bytes[i].toString(16).padStart(2, '0');
    out += hex;
  }
  return uppercase ? out.toUpperCase() : out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeHexToBytes(raw: string): BytesDecodeResult {
  let cleaned = raw.trim().replace(/^0x/i, '').replace(/[\s:_-]+/g, '');
  if (!cleaned) {
    return { ok: true, bytes: new Uint8Array(0) };
  }
  if (/[^0-9a-fA-F]/.test(cleaned)) {
    return { ok: false, bytes: new Uint8Array(0), error: 'Hex 输入包含非法字符，仅允许 0-9、a-f、A-F 及分隔空白' };
  }
  if (cleaned.length % 2 !== 0) {
    return { ok: false, bytes: new Uint8Array(0), error: `Hex 字符长度必须为偶数（当前 ${cleaned.length} 位）` };
  }
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return { ok: true, bytes };
}

export function decodeBase64ToBytes(raw: string): BytesDecodeResult {
  let cleaned = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!cleaned) {
    return { ok: true, bytes: new Uint8Array(0) };
  }
  const stripped = cleaned.replace(/=+$/, '');
  const mod = stripped.length % 4;
  if (mod === 1) {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 密钥长度不合法，请检查是否缺少字符' };
  }
  if (/[^A-Za-z0-9+/]/.test(stripped)) {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 密钥包含非法字符' };
  }
  cleaned = stripped + (mod === 2 ? '==' : mod === 3 ? '=' : '');
  try {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 解码失败，请检查输入格式' };
  }
}

export function decodeInputToBytes(input: string, encoding: InputEncoding): BytesDecodeResult {
  if (encoding === 'hex') {
    return decodeHexToBytes(input);
  }
  return { ok: true, bytes: new TextEncoder().encode(input) };
}

export function decodeKeyToBytes(key: string, encoding: KeyEncoding): BytesDecodeResult {
  if (encoding === 'hex') return decodeHexToBytes(key);
  if (encoding === 'base64') return decodeBase64ToBytes(key);
  return { ok: true, bytes: new TextEncoder().encode(key) };
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength
  ) {
    return bytes.buffer;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function buildEntry(
  id: HashAlgorithmId,
  label: string,
  bits: number,
  tag: HashEntry['tag'],
  bytes: Uint8Array | null,
  error?: string,
): HashEntry {
  if (!bytes) {
    return {
      id,
      label,
      bits,
      tag,
      bytes: null,
      hexLower: '',
      hexUpper: '',
      base64: '',
      error,
    };
  }
  const hexLower = bytesToHex(bytes, false);
  const hexUpper = hexLower.toUpperCase();
  const base64 = bytesToBase64(bytes);
  const entry: HashEntry = {
    id,
    label,
    bits,
    tag,
    bytes,
    hexLower,
    hexUpper,
    base64,
  };
  if (id === 'md5') {
    entry.md5Short16Lower = hexLower.slice(8, 24);
    entry.md5Short16Upper = hexUpper.slice(8, 24);
  }
  return entry;
}

const WEB_CRYPTO_SPECS: Array<{
  id: 'sha1' | 'sha256' | 'sha384' | 'sha512';
  webCryptoAlg: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
  label: string;
  hmacLabel: string;
  bits: number;
  tag?: HashEntry['tag'];
}> = [
  { id: 'sha1', webCryptoAlg: 'SHA-1', label: 'SHA-1', hmacLabel: 'HMAC-SHA1', bits: 160, tag: 'legacy' },
  { id: 'sha256', webCryptoAlg: 'SHA-256', label: 'SHA-256', hmacLabel: 'HMAC-SHA256', bits: 256, tag: 'recommended' },
  { id: 'sha384', webCryptoAlg: 'SHA-384', label: 'SHA-384', hmacLabel: 'HMAC-SHA384', bits: 384 },
  { id: 'sha512', webCryptoAlg: 'SHA-512', label: 'SHA-512', hmacLabel: 'HMAC-SHA512', bits: 512, tag: 'recommended' },
];

async function computeWebCryptoEntry(
  spec: (typeof WEB_CRYPTO_SPECS)[number],
  dataBuffer: ArrayBuffer,
  hmac: boolean,
  keyBytes?: Uint8Array,
): Promise<HashEntry> {
  const label = hmac ? spec.hmacLabel : spec.label;
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return buildEntry(
      spec.id,
      label,
      spec.bits,
      spec.tag,
      null,
      '当前非安全上下文（需 HTTPS 或 localhost），无法调用浏览器 Web Crypto API',
    );
  }

  try {
    if (hmac) {
      // RFC 2104 pads keys shorter than block size with 0x00 bytes;
      // Web Crypto rejects a 0-byte raw key, so substitute a single 0x00 byte which yields the exact same padded key.
      const effectiveKey = keyBytes && keyBytes.length > 0 ? keyBytes : new Uint8Array(1);
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        toExactArrayBuffer(effectiveKey),
        { name: 'HMAC', hash: spec.webCryptoAlg },
        false,
        ['sign'],
      );
      const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, dataBuffer);
      return buildEntry(spec.id, label, spec.bits, spec.tag, new Uint8Array(sigBuf));
    }

    const digestBuf = await crypto.subtle.digest(spec.webCryptoAlg, dataBuffer);
    return buildEntry(spec.id, label, spec.bits, spec.tag, new Uint8Array(digestBuf));
  } catch (err) {
    return buildEntry(
      spec.id,
      label,
      spec.bits,
      spec.tag,
      null,
      err instanceof Error ? err.message : '哈希计算失败',
    );
  }
}

export async function computeAllHashes(
  data: Uint8Array,
  options: ComputeHashOptions = {},
): Promise<ComputeHashResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const hmac = Boolean(options.hmac);
  const keyBytes = options.keyBytes ?? new Uint8Array(0);
  const dataBuffer = toExactArrayBuffer(data);

  const md5Entry = buildEntry(
    'md5',
    hmac ? 'HMAC-MD5' : 'MD5',
    128,
    'legacy',
    hmac ? hmacMd5Bytes(keyBytes, data) : md5Bytes(data),
  );

  const webCryptoEntries = await Promise.all(
    WEB_CRYPTO_SPECS.map((spec) => computeWebCryptoEntry(spec, dataBuffer, hmac, keyBytes)),
  );

  const entries: HashEntry[] = [md5Entry, ...webCryptoEntries];

  if (!hmac) {
    entries.push(buildEntry('crc32', 'CRC32', 32, 'checksum', crc32Bytes(data)));
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    entries,
    elapsedMs: Math.max(0, end - start),
  };
}

export function formatDigest(entry: HashEntry, format: HashOutputFormat): string {
  if (!entry.bytes) return '';
  if (format === 'hex-upper') return entry.hexUpper;
  if (format === 'base64') return entry.base64;
  return entry.hexLower;
}

function guessAlgorithmsByLength(cleaned: string): string[] {
  if (/^[0-9a-fA-F]+$/.test(cleaned)) {
    switch (cleaned.length) {
      case 8:
        return ['CRC32'];
      case 16:
        return ['MD5 (16位)'];
      case 32:
        return ['MD5'];
      case 40:
        return ['SHA-1'];
      case 64:
        return ['SHA-256'];
      case 96:
        return ['SHA-384'];
      case 128:
        return ['SHA-512'];
      default:
        return [];
    }
  }
  return [];
}

export function compareExpectedHash(expectedRaw: string, entries: HashEntry[]): HashCompareResult {
  const trimmed = expectedRaw.trim();
  if (!trimmed) return { status: 'idle' };

  const compact = trimmed.replace(/\s+/g, '');
  const lower = compact.toLowerCase();

  for (const entry of entries) {
    if (!entry.bytes) continue;
    if (lower === entry.hexLower) {
      return {
        status: 'matched',
        matchedAlgorithmId: entry.id,
        matchedLabel: entry.label,
        matchedVariant: 'hex',
      };
    }
    if (entry.md5Short16Lower && lower === entry.md5Short16Lower) {
      return {
        status: 'matched',
        matchedAlgorithmId: entry.id,
        matchedLabel: `${entry.label} (16位)`,
        matchedVariant: 'md5-16',
      };
    }
    if (compact === entry.base64) {
      return {
        status: 'matched',
        matchedAlgorithmId: entry.id,
        matchedLabel: `${entry.label} (Base64)`,
        matchedVariant: 'base64',
      };
    }
  }

  return {
    status: 'mismatch',
    guessedAlgorithms: guessAlgorithmsByLength(compact),
  };
}

export function formatChecksumReport(
  entries: HashEntry[],
  format: HashOutputFormat,
  meta?: { sourceLabel?: string; byteLength?: number; hmac?: boolean },
): string {
  const lines: string[] = [];
  if (meta?.sourceLabel) {
    lines.push(`# Source: ${meta.sourceLabel}`);
  }
  if (typeof meta?.byteLength === 'number') {
    lines.push(`# Size: ${meta.byteLength} bytes`);
  }
  lines.push(`# Mode: ${meta?.hmac ? 'HMAC' : 'Hash'} (${format})`);
  lines.push('');

  for (const entry of entries) {
    const digest = formatDigest(entry, format);
    if (!digest) continue;
    lines.push(`${entry.label.padEnd(12, ' ')} ${digest}`);
    if (entry.id === 'md5' && format !== 'base64') {
      const short16 = format === 'hex-upper' ? entry.md5Short16Upper : entry.md5Short16Lower;
      if (short16) {
        lines.push(`${`${entry.label}(16)`.padEnd(12, ' ')} ${short16}`);
      }
    }
  }
  return lines.join('\n');
}
