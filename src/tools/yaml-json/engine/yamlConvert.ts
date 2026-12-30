import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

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

export function convertYamlJson(input: string, options: YamlConvertOptions): YamlConvertResult {
  if (!input.trim()) return { ok: true, output: '' };
  const indent = options.indent ?? 2;

  try {
    if (options.direction === 'yaml-to-json') {
      const parsed = parseYaml(input);
      const finalVal = options.sortKeys ? sortDeep(parsed) : parsed;
      return { ok: true, output: JSON.stringify(finalVal, null, indent) };
    } else {
      const parsed = JSON.parse(input);
      const finalVal = options.sortKeys ? sortDeep(parsed) : parsed;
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
