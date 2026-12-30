import { describe, expect, it } from 'vitest';
import { computeTextDiff, SAMPLE_TEXT_LEFT, SAMPLE_TEXT_RIGHT } from './textDiff';

describe('Text Diff Engine', () => {
  it('computes added and removed lines accurately', () => {
    const res = computeTextDiff(SAMPLE_TEXT_LEFT, SAMPLE_TEXT_RIGHT);
    expect(res.isEqual).toBe(false);
    expect(res.addedCount).toBeGreaterThan(0);
    expect(res.removedCount).toBeGreaterThan(0);
    expect(res.splitRows.some((r) => r.kind === 'modified')).toBe(true);
  });

  it('supports ignoreCase option', () => {
    const res = computeTextDiff('Hello World\n', 'hello world\n', { ignoreCase: true });
    expect(res.isEqual).toBe(true);
  });
});
