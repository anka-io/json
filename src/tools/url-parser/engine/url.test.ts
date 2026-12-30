import { describe, expect, it } from 'vitest';
import { buildUrlFromParts, parseUrlString, SAMPLE_URL } from './url';

describe('URL Parser & Builder Engine', () => {
  it('parses protocol, host, port, path, decoded Chinese params, and hash', () => {
    const parsed = parseUrlString(SAMPLE_URL);
    expect(parsed.ok).toBe(true);
    expect(parsed.protocol).toBe('https');
    expect(parsed.hostname).toBe('api.openjson.dev');
    expect(parsed.port).toBe('8443');
    expect(parsed.pathname).toBe('/v2/users/search');
    expect(parsed.hash).toBe('results');
    expect(parsed.params.find((p) => p.key === 'q')?.value).toBe('张三');
  });

  it('rebuilds URL skipping disabled query params and preserving auth credentials', () => {
    const parsed = parseUrlString('https://alice:secret@example.com/api?a=1&b=2');
    parsed.params[1].enabled = false;
    const rebuilt = buildUrlFromParts(parsed);
    expect(rebuilt).toBe('https://alice:secret@example.com/api?a=1');
  });
});
