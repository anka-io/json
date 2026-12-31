import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { crc32Bytes } from './crc32';
import {
  bytesToHex,
  compareExpectedHash,
  computeAllHashes,
  decodeInputToBytes,
  decodeKeyToBytes,
  formatChecksumReport,
  formatDigest,
} from './hash';
import { hmacMd5Bytes, md5Bytes } from './md5';

const enc = (s: string) => new TextEncoder().encode(s);

describe('hash-calculator engine', () => {
  describe('RFC 1321 MD5 & IEEE 802.3 CRC32 vectors', () => {
    it('matches standard MD5 test vectors', () => {
      expect(bytesToHex(md5Bytes(enc('')))).toBe('d41d8cd98f00b204e9800998ecf8427e');
      expect(bytesToHex(md5Bytes(enc('a')))).toBe('0cc175b9c0f1b6a831c399e269772661');
      expect(bytesToHex(md5Bytes(enc('abc')))).toBe('900150983cd24fb0d6963f7d28e17f72');
      expect(bytesToHex(md5Bytes(enc('message digest')))).toBe('f96b697d7cb7938d525a2f31aaf161d0');
      expect(bytesToHex(md5Bytes(enc('abcdefghijklmnopqrstuvwxyz')))).toBe(
        'c3fcd3d76192e4007dfb496cca67e13b',
      );
      expect(
        bytesToHex(md5Bytes(enc('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'))),
      ).toBe('d174ab98d277d9f5a5611c2c9f419d9f');
      expect(bytesToHex(md5Bytes(enc('The quick brown fox jumps over the lazy dog')))).toBe(
        '9e107d9d372bb6826bd81d3542a419d6',
      );
    });

    it('matches OpenSSL MD5 across all block-boundary lengths (0..130 bytes)', () => {
      for (const len of [0, 1, 54, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 130]) {
        const buf = enc('a'.repeat(len));
        const expected = createHash('md5').update(buf).digest('hex');
        expect(bytesToHex(md5Bytes(buf))).toBe(expected);
      }
    });

    it('handles UTF-8 Chinese and Emoji bytes accurately', () => {
      for (const sample of ['你好', '你好，OpenJson 🚀', '🚀', '🔐 Hash 校验']) {
        const buf = enc(sample);
        const expected = createHash('md5').update(buf).digest('hex');
        expect(bytesToHex(md5Bytes(buf))).toBe(expected);
      }
      expect(bytesToHex(md5Bytes(enc('你好')))).toBe('7eca689f0d3389d9dea66ae112e5cfd7');
    });

    it('matches IEEE 802.3 CRC32 standard vectors', () => {
      expect(bytesToHex(crc32Bytes(enc('')))).toBe('00000000');
      expect(bytesToHex(crc32Bytes(enc('123456789')))).toBe('cbf43926');
      expect(bytesToHex(crc32Bytes(enc('The quick brown fox jumps over the lazy dog')))).toBe(
        '414fa339',
      );
    });
  });

  describe('RFC 2202 HMAC-MD5 & RFC 4231 Web Crypto HMAC vectors', () => {
    it('matches RFC 2202 HMAC-MD5 test cases including keys > 64 bytes', () => {
      // Case 1: key = 0x0b * 16, data = "Hi There"
      expect(bytesToHex(hmacMd5Bytes(new Uint8Array(16).fill(0x0b), enc('Hi There')))).toBe(
        '9294727a3638bb1c13f48ef8158bfc9d',
      );
      // Case 2: key = "Jefe", data = "what do ya want for nothing?"
      expect(bytesToHex(hmacMd5Bytes(enc('Jefe'), enc('what do ya want for nothing?')))).toBe(
        '750c783e6ab0b503eaa86e310a5db738',
      );
      // Case 6: key = 0xaa * 80 (> 64 bytes block size), data = "Test Using Larger Than Block-Size Key - Hash Key First"
      expect(
        bytesToHex(
          hmacMd5Bytes(
            new Uint8Array(80).fill(0xaa),
            enc('Test Using Larger Than Block-Size Key - Hash Key First'),
          ),
        ),
      ).toBe('6b1ab7fe4bd7bf8f0b62e6ce61b9d0cd');
      // Empty key parity with OpenSSL HMAC-MD5
      expect(bytesToHex(hmacMd5Bytes(new Uint8Array(0), enc('abc')))).toBe(
        createHmac('md5', Buffer.alloc(0)).update('abc').digest('hex'),
      );
    });

    it('computes all standard SHA & MD5 digests via computeAllHashes', async () => {
      const { entries } = await computeAllHashes(enc('abc'));
      const map = Object.fromEntries(entries.map((e) => [e.id, e]));

      expect(map.md5.hexLower).toBe('900150983cd24fb0d6963f7d28e17f72');
      expect(map.md5.md5Short16Lower).toBe('3cd24fb0d6963f7d');
      expect(map.md5.md5Short16Upper).toBe('3CD24FB0D6963F7D');
      expect(map.sha1.hexLower).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
      expect(map.sha256.hexLower).toBe(
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      );
      expect(map.sha384.hexLower).toBe(
        'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
      );
      expect(map.sha512.hexLower).toBe(
        'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
      );
      expect(map.crc32.hexLower).toBe('352441c2');
      expect(formatDigest(map.sha256, 'hex-upper')).toBe(map.sha256.hexUpper);
      expect(formatDigest(map.sha256, 'base64')).toBe(
        'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=',
      );
    });

    it('computes RFC 4231 HMAC-SHA256 / SHA384 / SHA512 and excludes CRC32 in HMAC mode', async () => {
      const key = enc('Jefe');
      const data = enc('what do ya want for nothing?');
      const { entries } = await computeAllHashes(data, { hmac: true, keyBytes: key });
      const map = Object.fromEntries(entries.map((e) => [e.id, e]));

      expect(map.crc32).toBeUndefined();
      expect(map.md5.label).toBe('HMAC-MD5');
      expect(map.md5.hexLower).toBe('750c783e6ab0b503eaa86e310a5db738');
      expect(map.sha1.hexLower).toBe('effcdf6ae5eb2fa2d27416d5f184df9c259a7c79');
      expect(map.sha256.hexLower).toBe(
        '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
      );
      expect(map.sha384.hexLower).toBe(
        'af45d2e376484031617f78d2b58a6b1b9c7ef464f5a01b47e42ec3736322445e8e2240ca5e69e2c78b3239ecfab21649',
      );
      expect(map.sha512.hexLower).toBe(
        '164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737',
      );
    });
  });

  describe('input/key decoders & expected hash comparison', () => {
    it('decodes Hex and Base64 inputs and reports invalid input', () => {
      const hexOk = decodeInputToBytes('0x61 62 63', 'hex');
      expect(hexOk.ok).toBe(true);
      expect(Array.from(hexOk.bytes)).toEqual([0x61, 0x62, 0x63]);

      const hexBad = decodeInputToBytes('abc', 'hex');
      expect(hexBad.ok).toBe(false);

      const b64Ok = decodeKeyToBytes('SmVmZQ==', 'base64');
      expect(b64Ok.ok).toBe(true);
      expect(new TextDecoder().decode(b64Ok.bytes)).toBe('Jefe');

      const b64Bad = decodeKeyToBytes('abcde', 'base64');
      expect(b64Bad.ok).toBe(false);
    });

    it('matches expected hashes across case, whitespace, MD5 16-char, and Base64', async () => {
      const { entries } = await computeAllHashes(enc('abc'));

      expect(compareExpectedHash('', entries).status).toBe('idle');

      const upperSha256 = compareExpectedHash(
        '  BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD  ',
        entries,
      );
      expect(upperSha256.status).toBe('matched');
      expect(upperSha256.matchedAlgorithmId).toBe('sha256');

      const md5Short = compareExpectedHash('3CD24FB0D6963F7D', entries);
      expect(md5Short.status).toBe('matched');
      expect(md5Short.matchedAlgorithmId).toBe('md5');
      expect(md5Short.matchedVariant).toBe('md5-16');

      const b64Match = compareExpectedHash(
        'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=',
        entries,
      );
      expect(b64Match.status).toBe('matched');
      expect(b64Match.matchedVariant).toBe('base64');

      const mismatch = compareExpectedHash('0'.repeat(64), entries);
      expect(mismatch.status).toBe('mismatch');
      expect(mismatch.guessedAlgorithms).toEqual(['SHA-256']);
    });

    it('formats checksum report cleanly', async () => {
      const { entries } = await computeAllHashes(enc('abc'));
      const report = formatChecksumReport(entries, 'hex-lower', {
        sourceLabel: 'text',
        byteLength: 3,
      });
      expect(report).toContain('MD5');
      expect(report).toContain('MD5(16)');
      expect(report).toContain('SHA-256');
      expect(report).toContain('CRC32');
    });
  });
});
