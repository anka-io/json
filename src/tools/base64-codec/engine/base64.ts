export interface Base64EncodeOptions {
  urlSafe?: boolean;
  noPadding?: boolean;
  lineWrap76?: boolean;
}

export interface Base64Result {
  ok: boolean;
  output: string;
  inputBytes: number;
  outputBytes: number;
  error?: string;
}

export function encodeBytesToBase64(bytes: Uint8Array, options: Base64EncodeOptions = {}): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, i + CHUNK);
    binary += String.fromCharCode(...slice);
  }
  let encoded = btoa(binary);
  if (options.urlSafe) {
    encoded = encoded.replace(/\+/g, '-').replace(/\//g, '_');
  }
  if (options.noPadding) {
    encoded = encoded.replace(/=+$/, '');
  }
  if (options.lineWrap76 && encoded.length > 76) {
    encoded = encoded.replace(/.{1,76}/g, '$&\n').trimEnd();
  }
  return encoded;
}

export function encodeTextBase64(text: string, options: Base64EncodeOptions = {}): Base64Result {
  const bytes = new TextEncoder().encode(text);
  const output = encodeBytesToBase64(bytes, options);
  return {
    ok: true,
    output,
    inputBytes: bytes.length,
    outputBytes: new TextEncoder().encode(output).length,
  };
}

export function decodeBase64ToText(rawInput: string): Base64Result {
  const cleaned = rawInput.replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: true, output: '', inputBytes: 0, outputBytes: 0 };
  }

  const normalizedRaw = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalizedRaw)) {
    return {
      ok: false,
      output: '',
      inputBytes: cleaned.length,
      outputBytes: 0,
      error: '输入包含非法 Base64 字符（仅允许 A-Z、a-z、0-9、+、/、-、_ 和 =）',
    };
  }

  let normalized = normalizedRaw.replace(/=+$/, '');
  const mod = normalized.length % 4;
  if (mod === 1) {
    return {
      ok: false,
      output: '',
      inputBytes: cleaned.length,
      outputBytes: 0,
      error: 'Base64 字符串长度无效（有效字符长度除以 4 余数不能为 1）',
    };
  }
  if (mod === 2) normalized += '==';
  else if (mod === 3) normalized += '=';

  try {
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const output = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return {
      ok: true,
      output,
      inputBytes: cleaned.length,
      outputBytes: bytes.length,
    };
  } catch {
    return {
      ok: false,
      output: '',
      inputBytes: cleaned.length,
      outputBytes: 0,
      error: 'Base64 解码失败，请检查编码内容是否完整',
    };
  }
}

export const SAMPLE_BASE64_TEXT = `{
  "app": "OpenJson",
  "message": "你好，Base64 UTF-8 编解码！🚀",
  "url": "https://json.997185.xyz/tools/base64?lang=zh&mode=url-safe"
}`;
