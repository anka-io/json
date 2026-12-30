import { describe, expect, it } from 'vitest';
import {
  deleteNodeAtPath,
  formatJsonPath,
  parseInlineValue,
  parseJsonAst,
  renameKeyAtPath,
  serializeJsonAst,
  updateNodeAtPath,
} from './parser';
import {
  chineseToUnicode,
  escapeJsonText,
  formatJsonString,
  minifyJsonString,
  repairJsonString,
  unescapeJsonText,
  unicodeToChinese,
} from './operations';

describe('JSON AST Parser & Serializer', () => {
  it('preserves 64-bit integer precision without rounding', () => {
    const input = '{"id": 9007199254740993, "huge": 18446744073709551615}';
    const res = parseJsonAst(input);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const formatted = serializeJsonAst(res.ast, { indent: 2 });
    expect(formatted).toContain('9007199254740993');
    expect(formatted).toContain('18446744073709551615');
  });

  it('reports accurate line and column on syntax errors', () => {
    const broken = '{\n  "a": 1,\n  "b": [1, 2,]\n}';
    const res = parseJsonAst(broken);
    expect(res.ok).toBe(false);
    if (res.ok) return;

    expect(res.error.line).toBe(3);
    expect(res.error.message).toContain('逗号');
  });

  it('supports key sorting ascending and descending', () => {
    const input = '{"c":1,"a":2,"b":3}';
    const asc = formatJsonString(input, { indent: 0, sortKeys: 'asc' });
    const desc = formatJsonString(input, { indent: 0, sortKeys: 'desc' });
    expect(asc).toBe('{"a":2,"b":3,"c":1}');
    expect(desc).toBe('{"c":1,"b":3,"a":2}');
  });

  it('supports preserveEscapes option', () => {
    const input = '{"msg": "\\u4e2d\\u6587"}';
    const preserved = formatJsonString(input, { indent: 0, preserveEscapes: true });
    const decoded = formatJsonString(input, { indent: 0, preserveEscapes: false });
    expect(preserved).toBe('{"msg":"\\u4e2d\\u6587"}');
    expect(decoded).toBe('{"msg":"中文"}');
  });

  it('supports inline value update, key rename, and deletion', () => {
    const res = parseJsonAst('{"user":{"name":"Alice","age":20},"tags":["a","b"]}');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const updated = updateNodeAtPath(res.ast, ['user', 'age'], parseInlineValue('25'));
    expect(serializeJsonAst(updated, { indent: 0 })).toContain('"age":25');

    const renamed = renameKeyAtPath(updated, ['user'], 0, 'fullName');
    expect(serializeJsonAst(renamed, { indent: 0 })).toContain('"fullName":"Alice"');

    const deleted = deleteNodeAtPath(renamed, ['tags', 0]);
    expect(serializeJsonAst(deleted, { indent: 0 })).toContain('"tags":["b"]');
  });

  it('formats JSONPath correctly for standard and special keys', () => {
    expect(formatJsonPath(['user', 'roles', 0, 'id'])).toBe('$.user.roles[0].id');
    expect(formatJsonPath(['meta-data', 'a.b'])).toBe('$["meta-data"]["a.b"]');
  });
});

describe('JSON Utility Operations', () => {
  it('minifies valid JSON', () => {
    expect(minifyJsonString('{\n  "a": 1,\n  "b": true\n}')).toBe('{"a":1,"b":true}');
  });

  it('escapes and unescapes JSON text', () => {
    const src = '{"a":"hello"}';
    const esc = escapeJsonText(src);
    expect(esc).toBe('{\\"a\\":\\"hello\\"}');
    expect(unescapeJsonText(esc)).toBe(src);
  });

  it('converts between Chinese and Unicode escapes', () => {
    const uni = chineseToUnicode('中文');
    expect(uni).toBe('\\u4e2d\\u6587');
    expect(unicodeToChinese(uni)).toBe('中文');
  });

  it('repairs malformed JSON with trailing commas and single quotes', () => {
    const repaired = repairJsonString("{name: 'OpenJson', list: [1, 2,],}", 0);
    expect(repaired).toBe('{"name":"OpenJson","list":[1,2]}');
  });
});
