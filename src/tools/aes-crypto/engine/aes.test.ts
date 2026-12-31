import { createCipheriv } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  aesDecryptPassphrase,
  aesDecryptRaw,
  aesEncryptPassphrase,
  aesEncryptRaw,
  decodeBytes,
  encodeBytes,
  generateRandomBytes,
  type AesKeyBits,
  type AesMode,
} from './aes';

describe('aes-crypto engine', () => {
  const key256 = decodeBytes(
    '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    'hex',
  ).bytes;
  const key128 = decodeBytes('000102030405060708090a0b0c0d0e0f', 'hex').bytes;
  const iv12 = decodeBytes('a0a1a2a3a4a5a6a7a8a9aaab', 'hex').bytes;
  const iv16 = decodeBytes('f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff', 'hex').bytes;
  const sampleText = 'OpenJson AES-GCM/CBC/CTR 测试 🚀 中文 UTF-8';

  describe('OpenSSL (node:crypto) bit-for-bit interoperability', () => {
    it('matches OpenSSL AES-256-GCM & AES-128-GCM with and without AAD', async () => {
      for (const [bits, key, alg] of [
        [256, key256, 'aes-256-gcm'],
        [128, key128, 'aes-128-gcm'],
      ] as const) {
        const aad = 'tenant=openjson&v=1';
        const nodeCipher = createCipheriv(alg, key, iv12);
        nodeCipher.setAAD(Buffer.from(aad, 'utf8'));
        const expectedBuf = Buffer.concat([
          nodeCipher.update(sampleText, 'utf8'),
          nodeCipher.final(),
          nodeCipher.getAuthTag(),
        ]);

        const enc = await aesEncryptRaw({
          plaintext: sampleText,
          mode: 'AES-GCM',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv12,
          aad,
          outputEncoding: 'hex',
          prependIv: false,
        });
        expect(enc.ok).toBe(true);
        expect(enc.output).toBe(expectedBuf.toString('hex'));

        const dec = await aesDecryptRaw({
          ciphertext: enc.output!,
          mode: 'AES-GCM',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv12,
          aad,
          inputEncoding: 'hex',
          prependIv: false,
        });
        expect(dec.ok).toBe(true);
        expect(dec.output).toBe(sampleText);
      }
    });

    it('matches OpenSSL AES-256-CBC & AES-128-CBC (PKCS#7 padding)', async () => {
      for (const [bits, key, alg] of [
        [256, key256, 'aes-256-cbc'],
        [128, key128, 'aes-128-cbc'],
      ] as const) {
        const nodeCipher = createCipheriv(alg, key, iv16);
        const expectedBuf = Buffer.concat([
          nodeCipher.update(sampleText, 'utf8'),
          nodeCipher.final(),
        ]);

        const enc = await aesEncryptRaw({
          plaintext: sampleText,
          mode: 'AES-CBC',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv16,
          outputEncoding: 'base64',
          prependIv: false,
        });
        expect(enc.ok).toBe(true);
        expect(enc.output).toBe(expectedBuf.toString('base64'));

        const dec = await aesDecryptRaw({
          ciphertext: enc.output!,
          mode: 'AES-CBC',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv16,
          inputEncoding: 'base64',
          prependIv: false,
        });
        expect(dec.ok).toBe(true);
        expect(dec.output).toBe(sampleText);
      }
    });

    it('matches OpenSSL AES-256-CTR & AES-128-CTR byte-for-byte', async () => {
      for (const [bits, key, alg] of [
        [256, key256, 'aes-256-ctr'],
        [128, key128, 'aes-128-ctr'],
      ] as const) {
        const nodeCipher = createCipheriv(alg, key, iv16);
        const expectedBuf = Buffer.concat([
          nodeCipher.update(sampleText, 'utf8'),
          nodeCipher.final(),
        ]);

        const enc = await aesEncryptRaw({
          plaintext: sampleText,
          mode: 'AES-CTR',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv16,
          outputEncoding: 'hex',
          prependIv: false,
        });
        expect(enc.ok).toBe(true);
        expect(enc.output).toBe(expectedBuf.toString('hex'));

        const dec = await aesDecryptRaw({
          ciphertext: enc.output!,
          mode: 'AES-CTR',
          keyBits: bits,
          keyBytes: key,
          ivBytes: iv16,
          inputEncoding: 'hex',
          prependIv: false,
        });
        expect(dec.ok).toBe(true);
        expect(dec.output).toBe(sampleText);
      }
    });
  });

  describe('IV prepending, AEAD tamper detection & validation', () => {
    it('round-trips IV || Ciphertext across Base64, Base64URL, and Hex', async () => {
      for (const encoding of ['base64', 'base64url', 'hex'] as const) {
        const enc = await aesEncryptRaw({
          plaintext: sampleText,
          mode: 'AES-GCM',
          keyBits: 256,
          keyBytes: key256,
          ivBytes: iv12,
          outputEncoding: encoding,
          prependIv: true,
        });
        expect(enc.ok).toBe(true);

        // Decrypt with empty external IV — must extract prepended 12B IV automatically
        const dec = await aesDecryptRaw({
          ciphertext: enc.output!,
          mode: 'AES-GCM',
          keyBits: 256,
          keyBytes: key256,
          ivBytes: new Uint8Array(0),
          inputEncoding: encoding,
          prependIv: true,
        });
        expect(dec.ok).toBe(true);
        expect(dec.output).toBe(sampleText);
        expect(dec.metadata?.ivHex).toBe(encodeBytes(iv12, 'hex'));
      }
    });

    it('rejects tampered ciphertext or mismatched AAD in AES-GCM', async () => {
      const enc = await aesEncryptRaw({
        plaintext: 'sensitive payload',
        mode: 'AES-GCM',
        keyBits: 256,
        keyBytes: key256,
        ivBytes: iv12,
        aad: 'auth-header',
        outputEncoding: 'hex',
        prependIv: false,
      });
      expect(enc.ok).toBe(true);

      // Wrong AAD
      const badAad = await aesDecryptRaw({
        ciphertext: enc.output!,
        mode: 'AES-GCM',
        keyBits: 256,
        keyBytes: key256,
        ivBytes: iv12,
        aad: 'tampered-header',
        inputEncoding: 'hex',
        prependIv: false,
      });
      expect(badAad.ok).toBe(false);
      expect(badAad.error).toContain('AEAD');

      // Flip 1 bit of ciphertext
      const rawBytes = decodeBytes(enc.output!, 'hex').bytes;
      rawBytes[0] ^= 0x01;
      const tampered = await aesDecryptRaw({
        ciphertext: encodeBytes(rawBytes, 'hex'),
        mode: 'AES-GCM',
        keyBits: 256,
        keyBytes: key256,
        ivBytes: iv12,
        aad: 'auth-header',
        inputEncoding: 'hex',
        prependIv: false,
      });
      expect(tampered.ok).toBe(false);
    });

    it('validates key and IV byte lengths with clear errors', async () => {
      const badKey = await aesEncryptRaw({
        plaintext: 'hi',
        mode: 'AES-GCM',
        keyBits: 256,
        keyBytes: key128,
        ivBytes: iv12,
        outputEncoding: 'base64',
        prependIv: false,
      });
      expect(badKey.ok).toBe(false);
      expect(badKey.error).toContain('32 字节');

      const badIv = await aesEncryptRaw({
        plaintext: 'hi',
        mode: 'AES-CBC',
        keyBits: 128,
        keyBytes: key128,
        ivBytes: iv12,
        outputEncoding: 'base64',
        prependIv: false,
      });
      expect(badIv.ok).toBe(false);
      expect(badIv.error).toContain('16 字节');
    });
  });

  describe('Passphrase PBKDF2-SHA256 self-contained envelope', () => {
    it('encrypts and auto-detects mode & keyBits on decrypt across GCM, CBC, and CTR', async () => {
      const combos: Array<[AesMode, AesKeyBits]> = [
        ['AES-GCM', 256],
        ['AES-CBC', 128],
        ['AES-CTR', 256],
      ];

      for (const [mode, keyBits] of combos) {
        const enc = await aesEncryptPassphrase({
          plaintext: sampleText,
          mode,
          keyBits,
          passphrase: 'strong-passphrase-测试',
          aad: mode === 'AES-GCM' ? 'ctx-1' : undefined,
          outputEncoding: 'base64',
          iterations: 5000, // faster in unit test while exercising identical PBKDF2 codepath
        });
        expect(enc.ok).toBe(true);
        expect(enc.metadata?.saltHex).toHaveLength(32);

        const dec = await aesDecryptPassphrase({
          ciphertext: enc.output!,
          passphrase: 'strong-passphrase-测试',
          aad: mode === 'AES-GCM' ? 'ctx-1' : undefined,
          inputEncoding: 'base64',
          iterations: 5000,
        });
        expect(dec.ok).toBe(true);
        expect(dec.output).toBe(sampleText);
        expect(dec.metadata?.mode).toBe(mode);
        expect(dec.metadata?.keyBits).toBe(keyBits);
      }
    });

    it('rejects wrong passphrase and non-envelope payloads cleanly', async () => {
      const enc = await aesEncryptPassphrase({
        plaintext: 'secret',
        mode: 'AES-GCM',
        keyBits: 256,
        passphrase: 'right-password',
        outputEncoding: 'base64url',
        iterations: 5000,
      });
      expect(enc.ok).toBe(true);

      const wrongPwd = await aesDecryptPassphrase({
        ciphertext: enc.output!,
        passphrase: 'wrong-password',
        inputEncoding: 'base64url',
        iterations: 5000,
      });
      expect(wrongPwd.ok).toBe(false);

      const nonEnvelope = await aesDecryptPassphrase({
        ciphertext: encodeBytes(generateRandomBytes(48), 'base64'),
        passphrase: 'right-password',
        inputEncoding: 'base64',
        iterations: 5000,
      });
      expect(nonEnvelope.ok).toBe(false);
      expect(nonEnvelope.error).toContain('信封头');
    });
  });
});
