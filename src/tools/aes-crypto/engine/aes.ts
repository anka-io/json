// Zero-dependency Web Crypto API AES-GCM / AES-CBC / AES-CTR engine (no ECB, 128/256-bit).

export type AesMode = 'AES-GCM' | 'AES-CBC' | 'AES-CTR';
export type AesKeyBits = 128 | 256;
export type AesKeySource = 'raw' | 'passphrase';
export type AesRawEncoding = 'hex' | 'base64' | 'utf8';
export type AesIvEncoding = 'hex' | 'base64';
export type AesCipherEncoding = 'base64' | 'base64url' | 'hex';

export interface BytesResult {
  ok: boolean;
  bytes: Uint8Array;
  error?: string;
}

export interface AesRunMetadata {
  mode: AesMode;
  keyBits: AesKeyBits;
  keySource: AesKeySource;
  ivHex: string;
  saltHex?: string;
  iterations?: number;
  aadUsed: boolean;
  inputBytes: number;
  outputBytes: number;
  elapsedMs: number;
  prependIv?: boolean;
  utf8Warning?: boolean;
}

export interface AesOperationResult {
  ok: boolean;
  output?: string;
  metadata?: AesRunMetadata;
  error?: string;
}

export const PBKDF2_DEFAULT_ITERATIONS = 100_000;
const PBKDF2_SALT_BYTES = 16;
const ENVELOPE_MAGIC_0 = 0x4f; // 'O'
const ENVELOPE_MAGIC_1 = 0x4a; // 'J'
const ENVELOPE_VERSION = 0x01;

export const SAMPLE_AES_PLAINTEXT = `{"service":"OpenJson","mode":"AES-256-GCM","note":"纯浏览器 Web Crypto 本地加解密，支持中文与Emoji🔐"}`;
export const SAMPLE_AES_PASSPHRASE = 'OpenJson@2026#Passphrase';

export function getStandardIvLength(mode: AesMode): number {
  return mode === 'AES-GCM' ? 12 : 16;
}

export function getRequiredKeyLength(keyBits: AesKeyBits): number {
  return keyBits === 128 ? 16 : 32;
}

export function generateRandomBytes(length: number): Uint8Array {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    throw new Error('当前环境不支持安全随机数生成（crypto.getRandomValues）');
  }
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    for (let j = 0; j < slice.length; j++) {
      binary += String.fromCharCode(slice[j]);
    }
  }
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function encodeBytes(bytes: Uint8Array, encoding: AesCipherEncoding | AesRawEncoding): string {
  if (encoding === 'hex') return bytesToHex(bytes);
  if (encoding === 'base64url') return bytesToBase64(bytes, true);
  if (encoding === 'base64') return bytesToBase64(bytes, false);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function decodeBytes(raw: string, encoding: AesCipherEncoding | AesRawEncoding): BytesResult {
  if (encoding === 'utf8') {
    return { ok: true, bytes: new TextEncoder().encode(raw) };
  }

  if (encoding === 'hex') {
    const cleaned = raw.trim().replace(/^0x/i, '').replace(/[\s:_-]+/g, '');
    if (!cleaned) return { ok: true, bytes: new Uint8Array(0) };
    if (/[^0-9a-fA-F]/.test(cleaned)) {
      return { ok: false, bytes: new Uint8Array(0), error: 'Hex 输入包含非法字符，仅允许 0-9、a-f、A-F' };
    }
    if (cleaned.length % 2 !== 0) {
      return {
        ok: false,
        bytes: new Uint8Array(0),
        error: `Hex 字符长度必须为偶数（当前 ${cleaned.length} 位）`,
      };
    }
    const bytes = new Uint8Array(cleaned.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
    }
    return { ok: true, bytes };
  }

  // Base64 or Base64URL (accepts both seamlessly)
  const cleaned = raw.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!cleaned) return { ok: true, bytes: new Uint8Array(0) };
  const stripped = cleaned.replace(/=+$/, '');
  const mod = stripped.length % 4;
  if (mod === 1) {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 数据长度不合法，请检查是否缺少字符' };
  }
  if (/[^A-Za-z0-9+/]/.test(stripped)) {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 数据包含非法字符' };
  }
  const padded = stripped + (mod === 2 ? '==' : mod === 3 ? '=' : '');
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, bytes: new Uint8Array(0), error: 'Base64 解码失败，请检查输入格式' };
  }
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

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function ensureSubtleCrypto(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('当前非安全上下文（需 HTTPS 或 localhost），无法调用浏览器 Web Crypto API');
  }
  return crypto.subtle;
}

function validateIv(mode: AesMode, ivBytes: Uint8Array): string | null {
  if (mode === 'AES-GCM') {
    if (ivBytes.length < 1) {
      return 'AES-GCM 的 Nonce/IV 不能为空（推荐使用 12 字节随机 Nonce）';
    }
    return null;
  }
  if (ivBytes.length !== 16) {
    return `${mode} 的 IV/Counter 需严格为 16 字节（当前 ${ivBytes.length} 字节）`;
  }
  return null;
}

function buildAlgoParams(
  mode: AesMode,
  ivBytes: Uint8Array,
  aadBytes?: Uint8Array,
): AesGcmParams | AesCbcParams | AesCtrParams {
  const ivBuffer = toExactArrayBuffer(ivBytes);
  if (mode === 'AES-GCM') {
    const params: AesGcmParams = {
      name: 'AES-GCM',
      iv: ivBuffer,
      tagLength: 128,
    };
    if (aadBytes && aadBytes.length > 0) {
      params.additionalData = toExactArrayBuffer(aadBytes);
    }
    return params;
  }
  if (mode === 'AES-CBC') {
    return { name: 'AES-CBC', iv: ivBuffer };
  }
  return { name: 'AES-CTR', counter: ivBuffer, length: 128 };
}

function decodeUtf8WithCheck(bytes: Uint8Array): { text: string; utf8Warning: boolean } {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { text, utf8Warning: false };
  } catch {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return { text, utf8Warning: true };
  }
}

function formatDecryptError(mode: AesMode, isPassphrase: boolean): string {
  const secretName = isPassphrase ? '口令' : '密钥';
  if (mode === 'AES-GCM') {
    return `解密失败：${secretName}错误、AAD 附加认证数据不匹配，或密文已被篡改（AEAD 认证未通过）`;
  }
  if (mode === 'AES-CBC') {
    return `解密失败：${secretName}或 IV 错误，或密文 PKCS#7 填充校验未通过`;
  }
  return `解密失败：请检查${secretName}、Counter 与密文编码格式`;
}

export async function aesEncryptRaw(params: {
  plaintext: string;
  mode: AesMode;
  keyBits: AesKeyBits;
  keyBytes: Uint8Array;
  ivBytes: Uint8Array;
  aad?: string;
  outputEncoding: AesCipherEncoding;
  prependIv: boolean;
}): Promise<AesOperationResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const requiredKeyBytes = getRequiredKeyLength(params.keyBits);
  if (params.keyBytes.length !== requiredKeyBytes) {
    return {
      ok: false,
      error: `AES-${params.keyBits} 原始密钥需严格为 ${requiredKeyBytes} 字节（当前 ${params.keyBytes.length} 字节），请补全或点击「随机生成」`,
    };
  }
  const ivErr = validateIv(params.mode, params.ivBytes);
  if (ivErr) return { ok: false, error: ivErr };

  try {
    const subtle = ensureSubtleCrypto();
    const cryptoKey = await subtle.importKey(
      'raw',
      toExactArrayBuffer(params.keyBytes),
      { name: params.mode },
      false,
      ['encrypt'],
    );

    const plainBytes = new TextEncoder().encode(params.plaintext);
    const aadBytes =
      params.mode === 'AES-GCM' && params.aad ? new TextEncoder().encode(params.aad) : undefined;

    const encryptedBuf = await subtle.encrypt(
      buildAlgoParams(params.mode, params.ivBytes, aadBytes),
      cryptoKey,
      toExactArrayBuffer(plainBytes),
    );
    const cipherBytes = new Uint8Array(encryptedBuf);
    const finalBytes = params.prependIv ? concatBytes(params.ivBytes, cipherBytes) : cipherBytes;
    const output = encodeBytes(finalBytes, params.outputEncoding);
    const elapsedMs = Math.max(
      0,
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start,
    );

    return {
      ok: true,
      output,
      metadata: {
        mode: params.mode,
        keyBits: params.keyBits,
        keySource: 'raw',
        ivHex: bytesToHex(params.ivBytes),
        aadUsed: Boolean(aadBytes && aadBytes.length > 0),
        inputBytes: plainBytes.length,
        outputBytes: finalBytes.length,
        elapsedMs,
        prependIv: params.prependIv,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'AES 加密失败',
    };
  }
}

export async function aesDecryptRaw(params: {
  ciphertext: string;
  mode: AesMode;
  keyBits: AesKeyBits;
  keyBytes: Uint8Array;
  ivBytes: Uint8Array;
  aad?: string;
  inputEncoding: AesCipherEncoding;
  prependIv: boolean;
}): Promise<AesOperationResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const requiredKeyBytes = getRequiredKeyLength(params.keyBits);
  if (params.keyBytes.length !== requiredKeyBytes) {
    return {
      ok: false,
      error: `AES-${params.keyBits} 原始密钥需严格为 ${requiredKeyBytes} 字节（当前 ${params.keyBytes.length} 字节）`,
    };
  }

  const decodedCipher = decodeBytes(params.ciphertext, params.inputEncoding);
  if (!decodedCipher.ok) return { ok: false, error: decodedCipher.error };
  if (decodedCipher.bytes.length === 0) {
    return { ok: false, error: '请输入待解密的密文内容' };
  }

  let effectiveIv = params.ivBytes;
  let cipherBody = decodedCipher.bytes;

  if (params.prependIv) {
    const stdIvLen = getStandardIvLength(params.mode);
    if (decodedCipher.bytes.length <= stdIvLen) {
      return {
        ok: false,
        error: `密文长度不足，无法提取前置 ${stdIvLen} 字节 IV（当前总长 ${decodedCipher.bytes.length} 字节）`,
      };
    }
    effectiveIv = decodedCipher.bytes.subarray(0, stdIvLen);
    cipherBody = decodedCipher.bytes.subarray(stdIvLen);
  } else {
    const ivErr = validateIv(params.mode, effectiveIv);
    if (ivErr) return { ok: false, error: ivErr };
  }

  if (params.mode === 'AES-GCM' && cipherBody.length < 16) {
    return {
      ok: false,
      error: `AES-GCM 密文长度至少需包含 16 字节认证标签（当前密文体 ${cipherBody.length} 字节）`,
    };
  }
  if (params.mode === 'AES-CBC' && cipherBody.length % 16 !== 0) {
    return {
      ok: false,
      error: `AES-CBC 密文体长度须为 16 字节的整数倍（当前 ${cipherBody.length} 字节）`,
    };
  }

  try {
    const subtle = ensureSubtleCrypto();
    const cryptoKey = await subtle.importKey(
      'raw',
      toExactArrayBuffer(params.keyBytes),
      { name: params.mode },
      false,
      ['decrypt'],
    );

    const aadBytes =
      params.mode === 'AES-GCM' && params.aad ? new TextEncoder().encode(params.aad) : undefined;

    const decryptedBuf = await subtle.decrypt(
      buildAlgoParams(params.mode, effectiveIv, aadBytes),
      cryptoKey,
      toExactArrayBuffer(cipherBody),
    );
    const plainBytes = new Uint8Array(decryptedBuf);
    const { text, utf8Warning } = decodeUtf8WithCheck(plainBytes);
    const elapsedMs = Math.max(
      0,
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start,
    );

    return {
      ok: true,
      output: text,
      metadata: {
        mode: params.mode,
        keyBits: params.keyBits,
        keySource: 'raw',
        ivHex: bytesToHex(effectiveIv),
        aadUsed: Boolean(aadBytes && aadBytes.length > 0),
        inputBytes: decodedCipher.bytes.length,
        outputBytes: plainBytes.length,
        elapsedMs,
        prependIv: params.prependIv,
        utf8Warning,
      },
    };
  } catch {
    return {
      ok: false,
      error: formatDecryptError(params.mode, false),
    };
  }
}

function encodeEnvelopeFlags(mode: AesMode, keyBits: AesKeyBits): number {
  const modeCode = mode === 'AES-GCM' ? 0 : mode === 'AES-CBC' ? 1 : 2;
  const bitsCode = keyBits === 256 ? 1 : 0;
  return modeCode | (bitsCode << 2);
}

function decodeEnvelopeFlags(flags: number): { mode: AesMode; keyBits: AesKeyBits } | null {
  const modeCode = flags & 0x03;
  const bitsCode = (flags >> 2) & 0x01;
  const reserved = flags >> 3;
  if (reserved !== 0 || modeCode > 2) return null;
  const mode: AesMode = modeCode === 0 ? 'AES-GCM' : modeCode === 1 ? 'AES-CBC' : 'AES-CTR';
  const keyBits: AesKeyBits = bitsCode === 1 ? 256 : 128;
  return { mode, keyBits };
}

async function derivePassphraseKey(
  passphrase: string,
  salt: Uint8Array,
  mode: AesMode,
  keyBits: AesKeyBits,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const subtle = ensureSubtleCrypto();
  const baseKey = await subtle.importKey(
    'raw',
    toExactArrayBuffer(new TextEncoder().encode(passphrase)),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toExactArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: mode, length: keyBits },
    false,
    [usage],
  );
}

export async function aesEncryptPassphrase(params: {
  plaintext: string;
  mode: AesMode;
  keyBits: AesKeyBits;
  passphrase: string;
  aad?: string;
  outputEncoding: AesCipherEncoding;
  iterations?: number;
}): Promise<AesOperationResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!params.passphrase) {
    return { ok: false, error: '请输入加密口令（Passphrase）' };
  }

  const iterations = params.iterations ?? PBKDF2_DEFAULT_ITERATIONS;
  try {
    const subtle = ensureSubtleCrypto();
    const salt = generateRandomBytes(PBKDF2_SALT_BYTES);
    const iv = generateRandomBytes(getStandardIvLength(params.mode));
    const cryptoKey = await derivePassphraseKey(
      params.passphrase,
      salt,
      params.mode,
      params.keyBits,
      iterations,
      'encrypt',
    );

    const plainBytes = new TextEncoder().encode(params.plaintext);
    const aadBytes =
      params.mode === 'AES-GCM' && params.aad ? new TextEncoder().encode(params.aad) : undefined;

    const encryptedBuf = await subtle.encrypt(
      buildAlgoParams(params.mode, iv, aadBytes),
      cryptoKey,
      toExactArrayBuffer(plainBytes),
    );
    const cipherBytes = new Uint8Array(encryptedBuf);
    const header = new Uint8Array([
      ENVELOPE_MAGIC_0,
      ENVELOPE_MAGIC_1,
      ENVELOPE_VERSION,
      encodeEnvelopeFlags(params.mode, params.keyBits),
    ]);
    const envelope = concatBytes(header, salt, iv, cipherBytes);
    const output = encodeBytes(envelope, params.outputEncoding);
    const elapsedMs = Math.max(
      0,
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start,
    );

    return {
      ok: true,
      output,
      metadata: {
        mode: params.mode,
        keyBits: params.keyBits,
        keySource: 'passphrase',
        ivHex: bytesToHex(iv),
        saltHex: bytesToHex(salt),
        iterations,
        aadUsed: Boolean(aadBytes && aadBytes.length > 0),
        inputBytes: plainBytes.length,
        outputBytes: envelope.length,
        elapsedMs,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'PBKDF2 加密失败',
    };
  }
}

export async function aesDecryptPassphrase(params: {
  ciphertext: string;
  passphrase: string;
  aad?: string;
  inputEncoding: AesCipherEncoding;
  iterations?: number;
}): Promise<AesOperationResult> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!params.passphrase) {
    return { ok: false, error: '请输入解密口令（Passphrase）' };
  }

  const decoded = decodeBytes(params.ciphertext, params.inputEncoding);
  if (!decoded.ok) return { ok: false, error: decoded.error };
  const envelope = decoded.bytes;
  if (envelope.length < 4 + PBKDF2_SALT_BYTES + 12) {
    return {
      ok: false,
      error: '密文长度过短，不是有效的 OpenJson PBKDF2 自包含密文（若为后端原始密文请切至「原始密钥」模式）',
    };
  }
  if (
    envelope[0] !== ENVELOPE_MAGIC_0 ||
    envelope[1] !== ENVELOPE_MAGIC_1 ||
    envelope[2] !== ENVELOPE_VERSION
  ) {
    return {
      ok: false,
      error: '密文信封头不匹配（非本工具 PBKDF2 格式，若为其他系统原始密文请切换为「原始密钥」模式解密）',
    };
  }

  const parsedFlags = decodeEnvelopeFlags(envelope[3]);
  if (!parsedFlags) {
    return { ok: false, error: '密文信封算法标识损坏或版本不受支持' };
  }

  const { mode, keyBits } = parsedFlags;
  const ivLen = getStandardIvLength(mode);
  const bodyStart = 4 + PBKDF2_SALT_BYTES + ivLen;
  if (envelope.length <= bodyStart) {
    return { ok: false, error: '密文信封数据不完整，无法提取密文体' };
  }

  const salt = envelope.subarray(4, 4 + PBKDF2_SALT_BYTES);
  const iv = envelope.subarray(4 + PBKDF2_SALT_BYTES, bodyStart);
  const cipherBody = envelope.subarray(bodyStart);
  const iterations = params.iterations ?? PBKDF2_DEFAULT_ITERATIONS;

  try {
    const subtle = ensureSubtleCrypto();
    const cryptoKey = await derivePassphraseKey(
      params.passphrase,
      salt,
      mode,
      keyBits,
      iterations,
      'decrypt',
    );

    const aadBytes =
      mode === 'AES-GCM' && params.aad ? new TextEncoder().encode(params.aad) : undefined;

    const decryptedBuf = await subtle.decrypt(
      buildAlgoParams(mode, iv, aadBytes),
      cryptoKey,
      toExactArrayBuffer(cipherBody),
    );
    const plainBytes = new Uint8Array(decryptedBuf);
    const { text, utf8Warning } = decodeUtf8WithCheck(plainBytes);
    const elapsedMs = Math.max(
      0,
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start,
    );

    return {
      ok: true,
      output: text,
      metadata: {
        mode,
        keyBits,
        keySource: 'passphrase',
        ivHex: bytesToHex(iv),
        saltHex: bytesToHex(salt),
        iterations,
        aadUsed: Boolean(aadBytes && aadBytes.length > 0),
        inputBytes: envelope.length,
        outputBytes: plainBytes.length,
        elapsedMs,
        utf8Warning,
      },
    };
  } catch {
    return {
      ok: false,
      error: formatDecryptError(mode, true),
    };
  }
}
