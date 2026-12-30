import { describe, expect, it } from 'vitest';
import { evaluateJsonPath, SAMPLE_JSONPATH_DATA } from './evaluator';

describe('JSONPath AST Evaluator', () => {
  it('supports wildcard child selection and preserves 64-bit integer precision', () => {
    const idRes = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.orderId', true);
    expect(idRes.status).toBe('ready');
    expect(idRes.matches).toHaveLength(1);
    expect(idRes.formattedOutput).toBe('9007199254740993');

    const titles = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.store.books[*].title');
    expect(titles.status).toBe('ready');
    expect(titles.matches).toHaveLength(4);
    expect(titles.matches[0].jsonPath).toBe('$.store.books[0].title');
  });

  it('supports recursive descent (..)', () => {
    const authors = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$..author');
    expect(authors.status).toBe('ready');
    expect(authors.matches).toHaveLength(4);
    expect(authors.matches[1].formatted).toBe('"Martin Kleppmann"');
  });

  it('supports negative index and array slices', () => {
    const last = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.store.books[-1].id', true);
    expect(last.status).toBe('ready');
    expect(last.formattedOutput).toBe('1004');

    const firstTwo = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.store.books[0:2].id');
    expect(firstTwo.status).toBe('ready');
    expect(firstTwo.matches.map((m) => m.formatted)).toEqual(['1001', '1002']);
  });

  it('supports filter expressions with comparison, logical &&/||, and regex', () => {
    const cheap = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.store.books[?(@.price < 100)].id');
    expect(cheap.status).toBe('ready');
    expect(cheap.matches.map((m) => m.formatted)).toEqual(['1003', '1004']);

    const engInStock = evaluateJsonPath(
      SAMPLE_JSONPATH_DATA,
      '$.store.books[?(@.category == "engineering" && @.inStock == true)].title',
      true,
    );
    expect(engInStock.status).toBe('ready');
    expect(engInStock.matches).toHaveLength(1);
    expect(engInStock.formattedOutput).toBe('"重构：改善既有代码的设计"');

    const martinBooks = evaluateJsonPath(
      SAMPLE_JSONPATH_DATA,
      '$.store.books[?(@.author =~ /^Martin/i)].id',
    );
    expect(martinBooks.status).toBe('ready');
    expect(martinBooks.matches.map((m) => m.formatted)).toEqual(['1002', '1004']);
  });

  it('reports friendly error on invalid JSONPath syntax', () => {
    const res = evaluateJsonPath(SAMPLE_JSONPATH_DATA, 'store.books');
    expect(res.status).toBe('expr_error');
    expect(res.exprError).toContain('$');

    const unclosed = evaluateJsonPath(SAMPLE_JSONPATH_DATA, '$.store.books[0');
    expect(unclosed.status).toBe('expr_error');
  });

  it('handles operators inside quotes, unary negation precedence, and scientific notation', () => {
    const data = JSON.stringify({
      items: [
        { label: 'a < b', active: false, score: 150 },
        { label: 'ok', active: true, score: 50 },
      ],
    });
    const quoted = evaluateJsonPath(data, '$.items[?(@.label == "a < b")].score', true);
    expect(quoted.status).toBe('ready');
    expect(quoted.formattedOutput).toBe('150');

    const neg = evaluateJsonPath(data, '$.items[?(!@.active == true)].score', true);
    expect(neg.status).toBe('ready');
    expect(neg.formattedOutput).toBe('150');

    const sci = evaluateJsonPath(data, '$.items[?(@.score > 1e2)].score', true);
    expect(sci.status).toBe('ready');
    expect(sci.formattedOutput).toBe('150');
  });
});
