import { describe, expect, it } from 'vitest';
import { diffJsonStrings, SAMPLE_DIFF_LEFT, SAMPLE_DIFF_RIGHT } from './diff';

describe('JSON Semantic & Line Diff Engine', () => {
  it('treats reordered object keys as semantically equal', () => {
    const a = '{"b": 2, "a": 1, "nested": {"y": true, "x": "hi"}}';
    const b = '{"a": 1, "nested": {"x": "hi", "y": true}, "b": 2}';
    const res = diffJsonStrings(a, b, { ignoreKeyOrder: true });

    expect(res.status).toBe('ready');
    expect(res.summary.isEqual).toBe(true);
    expect(res.summary.total).toBe(0);
    expect(res.rows.every((r) => r.kind === 'unchanged')).toBe(true);
  });

  it('detects 64-bit integer differences without precision loss', () => {
    const a = '{"traceId": 9007199254740993}';
    const b = '{"traceId": 9007199254740992}';
    const res = diffJsonStrings(a, b);

    expect(res.status).toBe('ready');
    expect(res.summary.isEqual).toBe(false);
    expect(res.summary.modified).toBe(1);
    expect(res.changes[0].jsonPath).toBe('$.traceId');
    expect(res.changes[0].leftValue).toBe('9007199254740993');
    expect(res.changes[0].rightValue).toBe('9007199254740992');
  });

  it('accurately categorizes added, removed, and modified fields on sample pair', () => {
    const res = diffJsonStrings(SAMPLE_DIFF_LEFT, SAMPLE_DIFF_RIGHT, { ignoreKeyOrder: true });

    expect(res.status).toBe('ready');
    expect(res.summary.added).toBe(2); // $.region and $.features[3]
    expect(res.summary.removed).toBe(1); // $.legacyMode
    expect(res.summary.modified).toBe(3); // $.version, $.traceId, $.limits.timeoutMs
    expect(res.summary.total).toBe(6);

    const paths = res.changes.map((c) => `${c.kind}:${c.jsonPath}`);
    expect(paths).toContain('added:$.region');
    expect(paths).toContain('added:$.features[3]');
    expect(paths).toContain('removed:$.legacyMode');
    expect(paths).toContain('modified:$.version');
    expect(paths).toContain('modified:$.traceId');
    expect(paths).toContain('modified:$.limits.timeoutMs');
  });

  it('collapses unchanged regions when onlyChanges is enabled', () => {
    const a = JSON.stringify({
      k1: 1,
      k2: 2,
      k3: 3,
      k4: 4,
      k5: 5,
      k6: 6,
      k7: 7,
      k8: 8,
      target: 'old',
    });
    const b = JSON.stringify({
      k1: 1,
      k2: 2,
      k3: 3,
      k4: 4,
      k5: 5,
      k6: 6,
      k7: 7,
      k8: 8,
      target: 'new',
    });

    const res = diffJsonStrings(a, b, { onlyChanges: true, contextLines: 1 });
    expect(res.status).toBe('ready');
    expect(res.rows.some((r) => r.kind === 'collapsed')).toBe(true);
    expect(res.rows.some((r) => r.kind === 'modified')).toBe(true);
  });

  it('returns error status with line info when either side is invalid JSON', () => {
    const res = diffJsonStrings('{"a": 1,}', '{"a": 1}');
    expect(res.status).toBe('error');
    expect(res.leftError?.line).toBe(1);
    expect(res.rightError).toBeUndefined();
  });

  it('reports key-order changes when ignoreKeyOrder is false', () => {
    const a = '{"b": 2, "a": 1}';
    const b = '{"a": 1, "b": 2}';
    const res = diffJsonStrings(a, b, { ignoreKeyOrder: false });
    expect(res.status).toBe('ready');
    expect(res.summary.isEqual).toBe(false);
    expect(res.summary.modified).toBe(1);
    expect(res.changes[0].leftValue).toContain('b, a');
    expect(res.changes[0].rightValue).toContain('a, b');
  });
});
