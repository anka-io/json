import { parseJsonAst, serializeJsonAst } from '@/tools/json-formatter/engine/parser';

export interface JwtClaimInfo {
  key: string;
  label: string;
  rawValue: string;
  formattedTime?: string;
  relativeTime?: string;
}

export type JwtValidityState = 'valid' | 'expired' | 'not_yet_valid' | 'no_exp';

export interface JwtDecodeResult {
  status: 'empty' | 'error' | 'ready';
  error?: string;
  cleanedToken: string;
  parts: {
    headerRaw: string;
    payloadRaw: string;
    signatureRaw: string;
  };
  headerJson: string;
  payloadJson: string;
  combinedJson: string;
  algorithm: string;
  tokenType: string;
  validity: JwtValidityState;
  validityText: string;
  claims: JwtClaimInfo[];
}

export const SAMPLE_JWT_SECRET = 'openjson-dev-secret';

function base64UrlToBytes(input: string): Uint8Array {
  let b64 = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const pad = b64.length % 4;
  if (pad === 2) b64 += '==';
  else if (pad === 3) b64 += '=';
  else if (pad === 1) throw new Error('无效的 Base64URL 长度');

  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBase64UrlUtf8(segment: string): string {
  const bytes = base64UrlToBytes(segment);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return bytesToBase64Url(bytes);
}

export function normalizeJwtInput(raw: string): string {
  let s = raw.trim();
  // Strip surrounding quotes if pasted from JSON
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  // Strip "Authorization: Bearer " or "Bearer "
  s = s.replace(/^authorization\s*:\s*/i, '');
  s = s.replace(/^bearer\s+/i, '');
  return s.trim();
}

function formatLocalTimestamp(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  if (Number.isNaN(d.getTime())) return String(unixSec);
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatRelativeDuration(diffSec: number): string {
  const abs = Math.abs(Math.round(diffSec));
  if (abs < 60) return `${abs} 秒`;
  if (abs < 3600) return `${Math.floor(abs / 60)} 分钟`;
  if (abs < 86400) {
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    return m > 0 ? `${h} 小时 ${m} 分钟` : `${h} 小时`;
  }
  const days = Math.floor(abs / 86400);
  return `${days} 天`;
}

const STANDARD_CLAIMS: Record<string, { label: string; isTime?: boolean }> = {
  iss: { label: '签发者 (Issuer)' },
  sub: { label: '主体 (Subject)' },
  aud: { label: '受众 (Audience)' },
  exp: { label: '过期时间 (Expiration)', isTime: true },
  nbf: { label: '生效时间 (Not Before)', isTime: true },
  iat: { label: '签发时间 (Issued At)', isTime: true },
  jti: { label: '唯一标识 (JWT ID)' },
};

export function decodeJwtToken(rawInput: string, nowSec = Math.floor(Date.now() / 1000)): JwtDecodeResult {
  const cleaned = normalizeJwtInput(rawInput);
  const emptyParts = { headerRaw: '', payloadRaw: '', signatureRaw: '' };

  if (!cleaned) {
    return {
      status: 'empty',
      cleanedToken: '',
      parts: emptyParts,
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  const segments = cleaned.split('.');
  if (segments.length !== 3) {
    return {
      status: 'error',
      error: `标准 JWT 应由 3 段（Header.Payload.Signature）组成，当前检测到 ${segments.length} 段`,
      cleanedToken: cleaned,
      parts: {
        headerRaw: segments[0] ?? '',
        payloadRaw: segments[1] ?? '',
        signatureRaw: segments[2] ?? '',
      },
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  const [headerRaw, payloadRaw, signatureRaw] = segments;

  let headerText: string;
  let payloadText: string;
  try {
    headerText = decodeBase64UrlUtf8(headerRaw);
  } catch {
    return {
      status: 'error',
      error: 'Header 段 Base64URL 解码失败，请检查 Token 是否完整',
      cleanedToken: cleaned,
      parts: { headerRaw, payloadRaw, signatureRaw },
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  try {
    payloadText = decodeBase64UrlUtf8(payloadRaw);
  } catch {
    return {
      status: 'error',
      error: 'Payload 段 Base64URL 解码失败，请检查 Token 是否完整',
      cleanedToken: cleaned,
      parts: { headerRaw, payloadRaw, signatureRaw },
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  const headerAst = parseJsonAst(headerText);
  if (!headerAst.ok || headerAst.ast.type !== 'object') {
    return {
      status: 'error',
      error: 'Header 解码后不是有效的 JSON 对象',
      cleanedToken: cleaned,
      parts: { headerRaw, payloadRaw, signatureRaw },
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  const payloadAst = parseJsonAst(payloadText);
  if (!payloadAst.ok || payloadAst.ast.type !== 'object') {
    return {
      status: 'error',
      error: 'Payload 解码后不是有效的 JSON 对象',
      cleanedToken: cleaned,
      parts: { headerRaw, payloadRaw, signatureRaw },
      headerJson: '',
      payloadJson: '',
      combinedJson: '',
      algorithm: '',
      tokenType: '',
      validity: 'no_exp',
      validityText: '',
      claims: [],
    };
  }

  const headerObj = headerAst.ast;
  const payloadObj = payloadAst.ast;
  const headerJson = serializeJsonAst(headerObj, { indent: 2 });
  const payloadJson = serializeJsonAst(payloadObj, { indent: 2 });

  const getHeaderStr = (k: string): string => {
    const entry = headerObj.entries.find((e) => e.key === k);
    return entry && entry.value.type === 'string' ? entry.value.value : '';
  };

  const algorithm = getHeaderStr('alg') || 'unknown';
  const tokenType = getHeaderStr('typ') || 'JWT';

  const claims: JwtClaimInfo[] = [];
  let expVal: number | null = null;
  let nbfVal: number | null = null;

  for (const entry of payloadObj.entries) {
    const meta = STANDARD_CLAIMS[entry.key];
    if (!meta) continue;
    const rawValue = serializeJsonAst(entry.value, { indent: 0 }).replace(/^"|"$/g, '');
    if (meta.isTime && entry.value.type === 'number') {
      const ts = Number(entry.value.raw);
      if (Number.isFinite(ts)) {
        if (entry.key === 'exp') expVal = ts;
        if (entry.key === 'nbf') nbfVal = ts;
        const diff = ts - nowSec;
        const relativeTime =
          entry.key === 'exp'
            ? diff > 0
              ? `${formatRelativeDuration(diff)}后过期`
              : `已过期 ${formatRelativeDuration(diff)}`
            : diff > 0
              ? `${formatRelativeDuration(diff)}后生效`
              : `${formatRelativeDuration(diff)}前`;
        claims.push({
          key: entry.key,
          label: meta.label,
          rawValue,
          formattedTime: formatLocalTimestamp(ts),
          relativeTime,
        });
        continue;
      }
    }
    claims.push({ key: entry.key, label: meta.label, rawValue });
  }

  let validity: JwtValidityState = 'no_exp';
  let validityText = '未设置过期时间';

  if (nbfVal !== null && nowSec < nbfVal) {
    validity = 'not_yet_valid';
    validityText = `${formatRelativeDuration(nbfVal - nowSec)}后生效`;
  } else if (expVal !== null) {
    if (nowSec >= expVal) {
      validity = 'expired';
      validityText = `已过期 ${formatRelativeDuration(nowSec - expVal)}`;
    } else {
      validity = 'valid';
      validityText = `有效 · ${formatRelativeDuration(expVal - nowSec)}后过期`;
    }
  }

  const combinedJson = `{\n  "header": ${headerJson.replace(/\n/g, '\n  ')},\n  "payload": ${payloadJson.replace(/\n/g, '\n  ')},\n  "signature": ${JSON.stringify(signatureRaw)}\n}`;

  return {
    status: 'ready',
    cleanedToken: cleaned,
    parts: { headerRaw, payloadRaw, signatureRaw },
    headerJson,
    payloadJson,
    combinedJson,
    algorithm,
    tokenType,
    validity,
    validityText,
    claims,
  };
}

const HMAC_HASH_MAP: Record<string, 'SHA-256' | 'SHA-384' | 'SHA-512'> = {
  HS256: 'SHA-256',
  HS384: 'SHA-384',
  HS512: 'SHA-512',
};

export function isHmacAlgorithm(alg: string): boolean {
  return alg in HMAC_HASH_MAP;
}

export async function signHmacJwtSegment(
  signingInput: string,
  secret: string,
  alg: string,
  secretIsBase64 = false,
): Promise<string> {
  const hashName = HMAC_HASH_MAP[alg];
  if (!hashName) throw new Error(`仅支持 HS256 / HS384 / HS512 本地验签（当前为 ${alg}）`);

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('当前非安全上下文（需 HTTPS 或 localhost）无法调用浏览器 Web Crypto API');
  }

  const keyBytes = secretIsBase64
    ? base64UrlToBytes(secret.trim())
    : new TextEncoder().encode(secret);

  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'HMAC', hash: hashName },
    false,
    ['sign'],
  );

  const data = new TextEncoder().encode(signingInput);
  const sigBuf = await crypto.subtle.sign('HMAC', key, data.buffer as ArrayBuffer);
  return bytesToBase64Url(new Uint8Array(sigBuf));
}

export async function verifyJwtHmacSignature(
  headerRaw: string,
  payloadRaw: string,
  signatureRaw: string,
  secret: string,
  alg: string,
  secretIsBase64 = false,
): Promise<{ supported: boolean; valid: boolean; message: string }> {
  if (alg.toLowerCase() === 'none') {
    return {
      supported: false,
      valid: false,
      message: '警告：alg 为 "none"，表示无签名 Token，请勿用于生产鉴权',
    };
  }
  if (!isHmacAlgorithm(alg)) {
    return {
      supported: false,
      valid: false,
      message: `${alg} 为非对称/不支持的算法，当前本地验签支持 HS256 / HS384 / HS512`,
    };
  }
  if (!secret) {
    return { supported: true, valid: false, message: '请输入密钥以验证签名' };
  }
  try {
    const expected = await signHmacJwtSegment(
      `${headerRaw}.${payloadRaw}`,
      secret,
      alg,
      secretIsBase64,
    );
    const valid = expected === signatureRaw;
    return {
      supported: true,
      valid,
      message: valid ? '签名验证通过（Signature Verified）' : '签名不匹配（Invalid Signature）',
    };
  } catch (err) {
    return {
      supported: true,
      valid: false,
      message: err instanceof Error ? err.message : '验签失败',
    };
  }
}

export async function generateSampleJwt(secret = SAMPLE_JWT_SECRET): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64UrlUtf8(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadText = `{"iss":"openjson.auth","sub":"user_alice","uid":9007199254740993,"name":"林青（开发者）","roles":["admin","maintainer"],"iat":${now - 300},"exp":${now + 7200}}`;
  const payload = encodeBase64UrlUtf8(payloadText);
  const sig = await signHmacJwtSegment(`${header}.${payload}`, secret, 'HS256');
  return `${header}.${payload}.${sig}`;
}
