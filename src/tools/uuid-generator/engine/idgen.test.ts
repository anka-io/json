import { describe, expect, it } from 'vitest';
import {
  generateBatchIds,
  generateNanoId,
  generateUlid,
  generateUuidV4,
  generateUuidV7,
  inspectId,
} from './idgen';

describe('UUID / ULID / NanoID Generator Engine', () => {
  it('generates valid RFC 4122 UUID v4', () => {
    const id = generateUuidV4();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(inspectId(id).kind).toBe('UUID v4');
  });

  it('generates valid time-ordered UUID v7 and extracts timestamp', () => {
    const ts = 1767000000123;
    const id = generateUuidV7(ts);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const info = inspectId(id);
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('UUID v7');
    expect(info.timestampMs).toBe(ts);
  });

  it('generates valid 26-char ULID and extracts timestamp', () => {
    const ts = 1767000000456;
    const id = generateUlid(ts);
    expect(id).toHaveLength(26);
    const info = inspectId(id);
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('ULID');
    expect(info.timestampMs).toBe(ts);
  });

  it('supports batch generation with uppercase, noHyphens, and NanoID length', () => {
    const batch = generateBatchIds({
      format: 'uuid-v4',
      count: 5,
      uppercase: true,
      noHyphens: true,
    });
    expect(batch).toHaveLength(5);
    expect(batch[0]).toMatch(/^[0-9A-F]{32}$/);
    expect(generateNanoId(16)).toHaveLength(16);
  });

  it('generates monotonically sorted UUID v7 and ULID batches and rejects overflow ULIDs', () => {
    const v7s = generateBatchIds({ format: 'uuid-v7', count: 10 });
    const ulids = generateBatchIds({ format: 'ulid', count: 10 });
    for (let i = 1; i < 10; i++) {
      expect(v7s[i] > v7s[i - 1]).toBe(true);
      expect(ulids[i] > ulids[i - 1]).toBe(true);
    }
    expect(inspectId('ZZZZZZZZZZZZZZZZZZZZZZZZZZ').ok).toBe(false);
  });
});
