import { describe, expect, it } from 'vitest';
import {
  formatImageOutput,
  normalizeImageBase64,
  SAMPLE_IMAGE_DATA_URL,
} from './imageCodec';

describe('Image <-> Base64 Codec Engine', () => {
  it('parses Data URL and formats HTML/CSS snippets', () => {
    const parsed = normalizeImageBase64(SAMPLE_IMAGE_DATA_URL);
    expect(parsed.ok).toBe(true);
    expect(parsed.mime).toBe('image/svg+xml');
    expect(parsed.ext).toBe('svg');
    expect(formatImageOutput(parsed, 'html')).toContain('<img src="data:image/svg+xml;base64,');
    expect(formatImageOutput(parsed, 'css')).toContain('background-image: url("data:image/svg+xml;base64,');
  });

  it('auto-detects PNG magic header from raw Base64', () => {
    const rawPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const parsed = normalizeImageBase64(rawPng);
    expect(parsed.ok).toBe(true);
    expect(parsed.mime).toBe('image/png');
    expect(parsed.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('extracts embedded Data URL from pasted HTML img or CSS snippet', () => {
    const html = `<img src="${SAMPLE_IMAGE_DATA_URL}" alt="logo" />`;
    const parsed = normalizeImageBase64(html);
    expect(parsed.ok).toBe(true);
    expect(parsed.mime).toBe('image/svg+xml');
  });
});
