import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PASSWORD_OPTIONS,
  estimatePasswordStrength,
  generatePassword,
  generatePasswordBatch,
  SIMILAR_CHARS,
} from './password';

describe('Cryptographic Password Generator Engine', () => {
  it('generates passwords matching exact requested length and guarantees each selected group', () => {
    const pwd = generatePassword({
      ...DEFAULT_PASSWORD_OPTIONS,
      length: 20,
      requireEachSelected: true,
    });
    expect(pwd).toHaveLength(20);
    expect(/[a-z]/.test(pwd)).toBe(true);
    expect(/[A-Z]/.test(pwd)).toBe(true);
    expect(/[0-9]/.test(pwd)).toBe(true);
    expect(/[^a-zA-Z0-9]/.test(pwd)).toBe(true);
  });

  it('excludes ambiguous/similar characters and custom excluded characters', () => {
    const batch = generatePasswordBatch(
      {
        ...DEFAULT_PASSWORD_OPTIONS,
        length: 32,
        excludeSimilar: true,
        customExclude: '@#$',
      },
      10,
    );
    for (const pwd of batch) {
      for (const ch of pwd) {
        expect(SIMILAR_CHARS.has(ch)).toBe(false);
        expect('@#$'.includes(ch)).toBe(false);
      }
    }
  });

  it('respects noLeadingSymbol option', () => {
    const batch = generatePasswordBatch(
      {
        ...DEFAULT_PASSWORD_OPTIONS,
        length: 16,
        noLeadingSymbol: true,
      },
      20,
    );
    for (const pwd of batch) {
      expect(/[a-zA-Z0-9]/.test(pwd[0])).toBe(true);
    }
  });

  it('estimates entropy bits and strength levels accurately', () => {
    const weak = estimatePasswordStrength({
      ...DEFAULT_PASSWORD_OPTIONS,
      length: 6,
      lowercase: false,
      uppercase: false,
      symbols: false,
      numbers: true,
    });
    expect(weak.level).toBe('weak');
    expect(weak.poolSize).toBe(10);

    const strong = estimatePasswordStrength({
      ...DEFAULT_PASSWORD_OPTIONS,
      length: 24,
    });
    expect(strong.bits).toBeGreaterThan(120);
    expect(strong.level).toBe('very_strong');
  });
});
