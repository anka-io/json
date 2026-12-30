import { jsonrepair } from 'jsonrepair';
import { parseJsonAst, serializeJsonAst, type SerializeOptions } from './parser';

export const SAMPLE_JSON = `{
  "name": "OpenJson",
  "version": "1.0.0",
  "openSource": true,
  "snowflakeId": 9007199254740993,
  "description": "开源、无广告、本地隐私优先的在线 JSON 工具平台",
  "features": [
    "64位大数精度保真",
    "树形视图点击键值直接编辑",
    "一键修复常见非法 JSON",
    "支持 Cloudflare Workers / Pages 部署"
  ],
  "config": {
    "theme": "light",
    "preserveEscapes": true,
    "indent": 2,
    "escapedNote": "第一行\\n第二行\\t\\"引号测试\\""
  },
  "deprecated": null
}`;

export function formatJsonString(input: string, options: SerializeOptions = {}): string | null {
  const res = parseJsonAst(input);
  if (!res.ok) return null;
  return serializeJsonAst(res.ast, { indent: 2, ...options });
}

export function minifyJsonString(input: string, preserveEscapes = false): string | null {
  const res = parseJsonAst(input);
  if (!res.ok) return null;
  return serializeJsonAst(res.ast, { indent: 0, preserveEscapes });
}

export function escapeJsonText(input: string): string {
  // Wraps text as escaped JSON string content (without outer quotes, matching json.cn)
  const str = JSON.stringify(input);
  return str.slice(1, -1);
}

export function unescapeJsonText(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    // If already wrapped in quotes, parse directly; otherwise wrap and parse
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      return JSON.parse(trimmed) as string;
    }
    return JSON.parse(`"${trimmed}"`) as string;
  } catch {
    // Fallback for common escaped sequences
    return trimmed
      .replace(/\\"/g, '"')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\');
  }
}

export function unicodeToChinese(input: string): string {
  return input.replace(/(\\*)(?:\\u([0-9a-fA-F]{4}))/g, (match, slashes: string, hex: string) => {
    // Odd number of preceding backslashes means \u is itself escaped (e.g. \\u4e2d)
    if (slashes.length % 2 === 1) return match;
    const code = parseInt(hex, 16);
    // Never unescape control chars, double quote, backslash, or surrogate halves that could break JSON
    if (
      code < 0x20 ||
      code === 0x22 ||
      code === 0x5c ||
      code === 0x7f ||
      (code >= 0xd800 && code <= 0xdfff)
    ) {
      return match;
    }
    return slashes + String.fromCharCode(code);
  });
}

export function chineseToUnicode(input: string): string {
  return input.replace(/[\u0080-\uffff]/g, (ch) => {
    return '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0');
  });
}

export function repairJsonString(input: string, indent = 2): string | null {
  try {
    const repaired = jsonrepair(input);
    const parsed = parseJsonAst(repaired);
    if (!parsed.ok) return repaired;
    return serializeJsonAst(parsed.ast, { indent });
  } catch {
    return null;
  }
}
