import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REGEX_FLAGS,
  detectReDoSRisk,
  evaluateRegex,
  evaluateReplace,
  extractGroupNames,
  extractMatches,
  flagsToString,
  parseFlagsString,
  parsePastedRegexLiteral,
  SAMPLE_REGEX_PATTERN,
  SAMPLE_REGEX_TEXT,
  SAMPLE_REPLACE_TEMPLATE,
  unescapeReplacementTemplate,
} from './regexEngine';
import { REGEX_PRESETS } from './presets';
import { CODE_LANGUAGES, generateRegexCode } from './codeGenerator';

describe('regexEngine', () => {
  it('handles flags conversion roundtrip cleanly', () => {
    const flags = parseFlagsString('giu');
    expect(flags).toEqual({ g: true, i: true, m: false, s: false, u: true });
    expect(flagsToString(flags)).toBe('giu');
  });

  it('extracts numbered and named capturing groups accurately', () => {
    const names = extractGroupNames('(?<year>\\d{4})-(\\d{2})-(?:x)-(?<day>\\d{2})');
    expect(names.get(1)).toBe('year');
    expect(names.get(2)).toBeUndefined();
    expect(names.get(3)).toBe('day');

    const res = evaluateRegex(
      '(?<year>\\d{4})-(\\d{2})-(?<day>\\d{2})',
      DEFAULT_REGEX_FLAGS,
      'Date: 2026-12-31 and 2025-01-09',
    );
    expect(res.status).toBe('ready');
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0].text).toBe('2026-12-31');
    expect(res.matches[0].line).toBe(1);
    expect(res.matches[0].col).toBe(7);
    expect(res.matches[0].groups).toHaveLength(3);
    expect(res.matches[0].groups[0]).toMatchObject({ index: 1, name: 'year', value: '2026' });
    expect(res.matches[0].groups[1]).toMatchObject({ index: 2, name: undefined, value: '12' });
    expect(res.matches[0].groups[2]).toMatchObject({ index: 3, name: 'day', value: '31' });
  });

  it('respects g, i, m, s, and u flags', () => {
    // Without g flag: only first match
    const single = evaluateRegex('\\d+', { g: false, i: false, m: false, s: false, u: false }, '10 20 30');
    expect(single.matches).toHaveLength(1);
    expect(single.matches[0].text).toBe('10');

    // Case-insensitive flag i
    const caseRes = evaluateRegex('hello', { g: true, i: true, m: false, s: false, u: false }, 'Hello HELLO hello');
    expect(caseRes.matches).toHaveLength(3);

    // DotAll flag s
    const dotNoS = evaluateRegex('a.b', { g: true, i: false, m: false, s: false, u: false }, 'a\nb');
    const dotWithS = evaluateRegex('a.b', { g: true, i: false, m: false, s: true, u: false }, 'a\nb');
    expect(dotNoS.matches).toHaveLength(0);
    expect(dotWithS.matches).toHaveLength(1);

    // Multiline flag m
    const multi = evaluateRegex('^\\w+', { g: true, i: false, m: true, s: false, u: false }, 'alpha\nbeta\ngamma');
    expect(multi.matches.map((m) => [m.text, m.line, m.col])).toEqual([
      ['alpha', 1, 1],
      ['beta', 2, 1],
      ['gamma', 3, 1],
    ]);

    // Unicode flag u with astral emoji
    const uni = evaluateRegex('\\p{Emoji}', { g: true, i: false, m: false, s: false, u: true }, 'Hi 🚀🎉!');
    expect(uni.matches.map((m) => m.text)).toEqual(['🚀', '🎉']);
  });

  it('handles zero-length matches safely without infinite loops (including emoji pairs)', () => {
    const res = evaluateRegex('a*', { g: true, i: false, m: false, s: false, u: true }, 'b🚀a');
    expect(res.status).toBe('ready');
    expect(res.matches.length).toBeGreaterThan(0);
    expect(res.matches.some((m) => m.isZeroLength)).toBe(true);
    expect(res.matches.some((m) => m.text === 'a')).toBe(true);
  });

  it('truncates gracefully when matches exceed maxMatches', () => {
    const res = evaluateRegex('a', DEFAULT_REGEX_FLAGS, 'a'.repeat(50), 10);
    expect(res.status).toBe('ready');
    expect(res.matches).toHaveLength(10);
    expect(res.truncated).toBe(true);
  });

  it('reports syntax errors cleanly', () => {
    const res = evaluateRegex('([unclosed', DEFAULT_REGEX_FLAGS, 'abc');
    expect(res.status).toBe('syntax_error');
    expect(res.error).toBeTruthy();
    expect(res.matches).toHaveLength(0);
  });

  it('detects classic ReDoS patterns without flagging normal patterns', () => {
    expect(detectReDoSRisk('(a+)+')).not.toBeNull();
    expect(detectReDoSRisk('(\\w*)*')).not.toBeNull();
    expect(detectReDoSRisk('(a|aa)+')).not.toBeNull();
    expect(detectReDoSRisk('.*.*')).not.toBeNull();

    expect(detectReDoSRisk(SAMPLE_REGEX_PATTERN)).toBeNull();
    expect(detectReDoSRisk('[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}')).toBeNull();
    expect(detectReDoSRisk('(\\d{4})-(\\d{2})-(\\d{2})')).toBeNull();
  });

  it('evaluates replacement with named groups and escape unescaping', () => {
    expect(unescapeReplacementTemplate('$1\\n\\t\\\\n')).toBe('$1\n\t\\n');

    const res = evaluateReplace(
      SAMPLE_REGEX_PATTERN,
      DEFAULT_REGEX_FLAGS,
      SAMPLE_REGEX_TEXT,
      SAMPLE_REPLACE_TEMPLATE,
      true,
    );
    expect(res.status).toBe('ready');
    expect(res.output).toContain('[09:14:02] [INFO] auth-gateway: User login succeeded');
    expect(res.output).toContain('[09:14:27] [ERROR] payment-api: Timeout calling stripe-webhook');
  });

  it('parses pasted JS regex literals into pattern and flags cleanly', () => {
    const parsed = parsePastedRegexLiteral('/^[a-z0-9_]+$/gi');
    expect(parsed).not.toBeNull();
    expect(parsed?.pattern).toBe('^[a-z0-9_]+$');
    expect(parsed?.flagsStr).toBe('gi');

    expect(parsePastedRegexLiteral('/abc\\/def/m')?.pattern).toBe('abc\\/def');
    expect(parsePastedRegexLiteral('/trailing-escape\\/')).toBeNull();
    expect(parsePastedRegexLiteral('plain-pattern')).toBeNull();
  });

  it('extracts matches with deduplication, group selection, and json format', () => {
    const evalRes = evaluateRegex(SAMPLE_REGEX_PATTERN, DEFAULT_REGEX_FLAGS, SAMPLE_REGEX_TEXT);
    expect(evalRes.matches).toHaveLength(5);

    const uniqueLevels = extractMatches(evalRes.matches, {
      groupIndex: 1,
      unique: true,
      format: 'comma',
    });
    expect(uniqueLevels).toBe('INFO, WARN, ERROR');

    const jsonServices = extractMatches(evalRes.matches, {
      groupIndex: 3,
      unique: true,
      format: 'json',
    });
    expect(JSON.parse(jsonServices)).toEqual([
      'auth-gateway',
      'order-worker',
      'payment-api',
      'cache-sync',
    ]);
  });

  it('validates all built-in presets against their own sampleText', () => {
    expect(REGEX_PRESETS.length).toBeGreaterThanOrEqual(20);
    for (const preset of REGEX_PRESETS) {
      const res = evaluateRegex(preset.pattern, preset.flags, preset.sampleText);
      expect(res.status, `Preset ${preset.id} failed to compile`).toBe('ready');
      expect(
        res.matches.length,
        `Preset ${preset.id} should match at least once in its sampleText`,
      ).toBeGreaterThan(0);
    }
  });

  it('generates valid code snippets for all 6 languages in match and replace modes', () => {
    const pat = '(?<proto>https?)://([\\w.-]+)/api';
    for (const lang of CODE_LANGUAGES) {
      const matchCode = generateRegexCode({
        pattern: pat,
        flags: { g: true, i: true, m: true, s: false, u: false },
        replacement: '$<proto>://$2',
        language: lang.id,
        mode: 'match',
      });
      const replaceCode = generateRegexCode({
        pattern: pat,
        flags: { g: true, i: true, m: true, s: false, u: false },
        replacement: '$<proto>://$2',
        language: lang.id,
        mode: 'replace',
      });

      expect(matchCode.length).toBeGreaterThan(20);
      expect(replaceCode.length).toBeGreaterThan(20);

      if (lang.id === 'javascript' || lang.id === 'typescript') {
        expect(matchCode).toContain('\\/\\/([\\w.-]+)\\/api/gim');
      }
      if (lang.id === 'python') {
        expect(matchCode).toContain('(?P<proto>https?)');
        expect(matchCode).toContain('re.IGNORECASE | re.MULTILINE');
        expect(replaceCode).toContain('\\g<proto>');
      }
      if (lang.id === 'go') {
        expect(matchCode).toContain('(?im)(?P<proto>https?)');
        expect(replaceCode).toContain('${proto}');
      }
    }
  });
});
