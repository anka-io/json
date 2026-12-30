import { describe, expect, it } from 'vitest';
import { batchConvertLines, parseTimestampOrDate } from './time';

describe('Timestamp Converter Engine', () => {
  it('auto-detects seconds, milliseconds, microseconds, and ISO dates', () => {
    const sec = parseTimestampOrDate('1700000000', 'auto', 1700000000000);
    expect(sec.ok).toBe(true);
    expect(sec.detectedUnit).toBe('s');
    expect(sec.epochMs).toBe(1700000000000);

    const ms = parseTimestampOrDate('1700000000123', 'auto', 1700000000000);
    expect(ms.ok).toBe(true);
    expect(ms.detectedUnit).toBe('ms');
    expect(ms.epochSec).toBe(1700000000);

    const iso = parseTimestampOrDate('2026-01-01T00:00:00.000Z');
    expect(iso.ok).toBe(true);
    expect(iso.detectedUnit).toBe('date');
    expect(iso.isoUtc).toBe('2026-01-01T00:00:00.000Z');
  });

  it('batch converts mixed timestamp and date lines', () => {
    const rows = batchConvertLines('1700000000\n2026-01-01T00:00:00Z\ninvalid');
    expect(rows).toHaveLength(3);
    expect(rows[0].ok).toBe(true);
    expect(rows[1].ok).toBe(true);
    expect(rows[1].output).toContain('秒:');
    expect(rows[2].ok).toBe(false);
  });
});
