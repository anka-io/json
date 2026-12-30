import { describe, expect, it } from 'vitest';
import { decodeBase64ToText, encodeTextBase64 } from './base64';

describe('Base64 UTF-8 & URL-Safe Codec', () => {
  it('round-trips UTF-8 Chinese and emoji cleanly', () => {
    const src = '你好世界 🚀 OpenJson + / = ?';
    const enc = encodeTextBase64(src);
    expect(enc.ok).toBe(true);
    const dec = decodeBase64ToText(enc.output);
    expect(dec.ok).toBe(true);
    expect(dec.output).toBe(src);
  });

  it('supports URL-Safe Base64 without padding and decodes it automatically', () => {
    const src = 'subjects?_d=1&a=>>>';
    const enc = encodeTextBase64(src, { urlSafe: true, noPadding: true });
    expect(enc.output).not.toContain('+');
    expect(enc.output).not.toContain('/');
    expect(enc.output).not.toContain('=');

    const dec = decodeBase64ToText(enc.output);
    expect(dec.ok).toBe(true);
    expect(dec.output).toBe(src);
  });

  it('rejects invalid Base64 characters gracefully', () => {
    const res = decodeBase64ToText('%%%invalid%%%');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('非法');
  });

  it('normalizes extra trailing padding without failing atob', () => {
    const res = decodeBase64ToText('YWJj==');
    expect(res.ok).toBe(true);
    expect(res.output).toBe('abc');
  });
});
