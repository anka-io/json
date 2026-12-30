import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { parseJsonAst, type JsonAstNode } from '@/tools/json-formatter/engine/parser';

export type YamlDirection = 'yaml-to-json' | 'json-to-yaml';

export interface YamlConvertOptions {
  direction: YamlDirection;
  indent?: 2 | 4;
  sortKeys?: boolean;
}

export interface YamlConvertResult {
  ok: boolean;
  output: string;
  error?: string;
}

export const SAMPLE_YAML = `service: openjson-edge
version: "2.0.0"
deployment:
  provider: cloudflare-workers
  regions:
    - global-edge
    - ap-east
  caching:
    enabled: true
    ttlSeconds: 3600
features:
  - name: json-formatter
    privacy: local-only
  - name: yaml-converter
    bidirectional: true
`;

function sortDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortDeep);
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = sortDeep(obj[k]);
        return acc;
      }, {});
  }
  return val;
}

function astToBigIntSafeValue(node: JsonAstNode): unknown {
  switch (node.type) {
    case 'null':
      return null;
    case 'boolean':
      return node.value;
    case 'string':
      return node.value;
    case 'number': {
      if (!node.raw.includes('.') && !node.raw.includes('e') && !node.raw.includes('E')) {
        try {
          const big = BigInt(node.raw);
          if (big > BigInt(Number.MAX_SAFE_INTEGER) || big < BigInt(Number.MIN_SAFE_INTEGER)) {
            return big;
          }
        } catch {
          // fallback to Number
        }
      }
      return Number(node.raw);
    }
    case 'array':
      return node.items.map(astToBigIntSafeValue);
    case 'object': {
      const obj: Record<string, unknown> = {};
      for (const e of node.entries) {
        obj[e.key] = astToBigIntSafeValue(e.value);
      }
      return obj;
    }
  }
}

function stringifyJsonBigIntSafe(value: unknown, indent: number): string {
  const unit = ' '.repeat(indent);

  const walk = (val: unknown, depth: number): string => {
    if (val === null || val === undefined) return 'null';
    if (typeof val === 'bigint') return val.toString();
    if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'null';
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'string') return JSON.stringify(val);
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]';
      const pad = unit.repeat(depth + 1);
      const closePad = unit.repeat(depth);
      return `[\n${val.map((item) => `${pad}${walk(item, depth + 1)}`).join(',\n')}\n${closePad}]`;
    }
    if (typeof val === 'object') {
      const entries = Object.entries(val as Record<string, unknown>).filter(([, v]) => v !== undefined);
      if (entries.length === 0) return '{}';
      const pad = unit.repeat(depth + 1);
      const closePad = unit.repeat(depth);
      return `{\n${entries
        .map(([k, v]) => `${pad}${JSON.stringify(k)}: ${walk(v, depth + 1)}`)
        .join(',\n')}\n${closePad}}`;
    }
    return JSON.stringify(val) ?? 'null';
  };

  return walk(value, 0);
}

export function convertYamlJson(input: string, options: YamlConvertOptions): YamlConvertResult {
  if (!input.trim()) return { ok: true, output: '' };
  const indent = options.indent ?? 2;

  try {
    if (options.direction === 'yaml-to-json') {
      const parsed = parseYaml(input, { intAsBigInt: true });
      const finalVal = options.sortKeys ? sortDeep(parsed) : parsed;
      return { ok: true, output: stringifyJsonBigIntSafe(finalVal, indent) };
    } else {
      const parsedAst = parseJsonAst(input);
      if (!parsedAst.ok) {
        return {
          ok: false,
          output: '',
          error: `第 ${parsedAst.error.line} 行第 ${parsedAst.error.column} 列：${parsedAst.error.message}`,
        };
      }
      const val = astToBigIntSafeValue(parsedAst.ast);
      const finalVal = options.sortKeys ? sortDeep(val) : val;
      return {
        ok: true,
        output: stringifyYaml(finalVal, { indent, lineWidth: 100 }),
      };
    }
  } catch (err) {
    return {
      ok: false,
      output: '',
      error: err instanceof Error ? err.message : '格式解析失败，请检查输入语法',
    };
  }
}
