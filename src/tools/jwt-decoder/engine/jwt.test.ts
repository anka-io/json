import { describe, expect, it } from 'vitest';
import {
  decodeJwtToken,
  encodeBase64UrlUtf8,
  generateSampleJwt,
  SAMPLE_JWT_SECRET,
  verifyJwtHmacSignature,
} from './jwt';

describe('JWT Decoder & HMAC Verifier Engine', () => {
  it('decodes UTF-8 Chinese claims, strips Bearer prefix, and preserves 64-bit integer precision', () => {
    const header = encodeBase64UrlUtf8('{"alg":"HS256","typ":"JWT"}');
    const payload = encodeBase64UrlUtf8(
      '{"sub":"u1","uid":9007199254740993,"name":"中文测试","iat":1700000000,"exp":1700007200}',
    );
    const token = `Authorization: Bearer ${header}.${payload}.fakeSig123`;

    const res = decodeJwtToken(token, 1700001000);
    expect(res.status).toBe('ready');
    expect(res.algorithm).toBe('HS256');
    expect(res.validity).toBe('valid');
    expect(res.payloadJson).toContain('9007199254740993');
    expect(res.payloadJson).toContain('"中文测试"');
    expect(res.claims.some((c) => c.key === 'exp' && c.formattedTime)).toBe(true);
  });

  it('detects expired and not-yet-valid tokens accurately', () => {
    const header = encodeBase64UrlUtf8('{"alg":"HS256","typ":"JWT"}');
    const payload = encodeBase64UrlUtf8('{"nbf":2000,"exp":3000}');
    const token = `${header}.${payload}.sig`;

    expect(decodeJwtToken(token, 1500).validity).toBe('not_yet_valid');
    expect(decodeJwtToken(token, 2500).validity).toBe('valid');
    expect(decodeJwtToken(token, 3500).validity).toBe('expired');
  });

  it('signs and verifies HS256 sample JWT using Web Crypto API', async () => {
    const token = await generateSampleJwt(SAMPLE_JWT_SECRET);
    const decoded = decodeJwtToken(token);
    expect(decoded.status).toBe('ready');

    const ok = await verifyJwtHmacSignature(
      decoded.parts.headerRaw,
      decoded.parts.payloadRaw,
      decoded.parts.signatureRaw,
      SAMPLE_JWT_SECRET,
      'HS256',
    );
    expect(ok.valid).toBe(true);

    const bad = await verifyJwtHmacSignature(
      decoded.parts.headerRaw,
      decoded.parts.payloadRaw,
      decoded.parts.signatureRaw,
      'wrong-secret',
      'HS256',
    );
    expect(bad.valid).toBe(false);
  });

  it('returns clear error for malformed token structure', () => {
    const res = decodeJwtToken('not.a.valid.jwt.token');
    expect(res.status).toBe('error');
    expect(res.error).toContain('3 段');
  });
});
