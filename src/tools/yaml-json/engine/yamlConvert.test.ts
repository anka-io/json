import { describe, expect, it } from 'vitest';
import { convertYamlJson, SAMPLE_YAML } from './yamlConvert';

describe('YAML <-> JSON Converter Engine', () => {
  it('converts YAML to formatted JSON and back losslessly', () => {
    const toJson = convertYamlJson(SAMPLE_YAML, { direction: 'yaml-to-json', indent: 2 });
    expect(toJson.ok).toBe(true);
    expect(toJson.output).toContain('"provider": "cloudflare-workers"');

    const backToYaml = convertYamlJson(toJson.output, { direction: 'json-to-yaml', indent: 2 });
    expect(backToYaml.ok).toBe(true);
    expect(backToYaml.output).toContain('provider: cloudflare-workers');
  });

  it('supports deep key sorting', () => {
    const res = convertYamlJson('{"b":1,"a":2}', {
      direction: 'json-to-yaml',
      sortKeys: true,
    });
    expect(res.ok).toBe(true);
    expect(res.output.indexOf('a:')).toBeLessThan(res.output.indexOf('b:'));
  });

  it('preserves 64-bit integer precision in both YAML and JSON directions', () => {
    const toYaml = convertYamlJson('{"snowflakeId": 9007199254740993}', {
      direction: 'json-to-yaml',
    });
    expect(toYaml.ok).toBe(true);
    expect(toYaml.output).toContain('9007199254740993');

    const backJson = convertYamlJson(toYaml.output, { direction: 'yaml-to-json' });
    expect(backJson.ok).toBe(true);
    expect(backJson.output).toContain('9007199254740993');
  });
});
