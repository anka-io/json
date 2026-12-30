import {
  formatJsonPath,
  parseJsonAst,
  serializeJsonAst,
  type JsonAstNode,
  type JsonParseError,
  type PathSegment,
} from '@/tools/json-formatter/engine/parser';

export interface JsonPathMatch {
  path: PathSegment[];
  jsonPath: string;
  node: JsonAstNode;
  formatted: string;
}

export interface JsonPathEvalResult {
  status: 'empty' | 'json_error' | 'expr_error' | 'ready';
  jsonError?: JsonParseError;
  exprError?: string;
  matches: JsonPathMatch[];
  formattedOutput: string;
  durationMs: number;
}

export interface JsonPathPreset {
  label: string;
  expression: string;
  desc: string;
}

export const SAMPLE_JSONPATH_DATA = `{
  "orderId": 9007199254740993,
  "currency": "CNY",
  "store": {
    "name": "OpenJson 极客书店",
    "books": [
      {
        "id": 1001,
        "title": "深入理解计算机系统",
        "author": "Randal E. Bryant",
        "category": "systems",
        "price": 139,
        "inStock": true
      },
      {
        "id": 1002,
        "title": "数据密集型应用系统设计",
        "author": "Martin Kleppmann",
        "category": "architecture",
        "price": 128,
        "inStock": true
      },
      {
        "id": 1003,
        "title": "代码整洁之道",
        "author": "Robert C. Martin",
        "category": "engineering",
        "price": 59,
        "inStock": false
      },
      {
        "id": 1004,
        "title": "重构：改善既有代码的设计",
        "author": "Martin Fowler",
        "category": "engineering",
        "price": 88,
        "inStock": true
      }
    ],
    "coupons": [
      { "code": "EDGE20", "discount": 20, "active": true },
      { "code": "OLD10", "discount": 10, "active": false }
    ]
  }
}`;

export const SAMPLE_JSONPATH_PRESETS: JsonPathPreset[] = [
  { label: '全部书名', expression: '$.store.books[*].title', desc: '提取数组中所有对象的 title' },
  { label: '低价书籍', expression: '$.store.books[?(@.price < 100)]', desc: '条件过滤 price < 100' },
  { label: '有货工程书', expression: '$.store.books[?(@.category == "engineering" && @.inStock == true)].title', desc: '多条件 && 过滤' },
  { label: '递归查作者', expression: '$..author', desc: '深层递归查找任意层级的 author' },
  { label: '最后一本', expression: '$.store.books[-1]', desc: '负索引取数组末项' },
  { label: '前两本书', expression: '$.store.books[0:2].title', desc: '数组切片 [start:end]' },
];

type Selector =
  | { type: 'name'; name: string }
  | { type: 'wildcard' }
  | { type: 'index'; index: number }
  | { type: 'slice'; start?: number; end?: number; step: number }
  | { type: 'filter'; expr: string };

interface PathStep {
  recursive: boolean;
  selectors: Selector[];
}

function parseQuotedString(src: string, start: number): { value: string; next: number } {
  const quote = src[start];
  let i = start + 1;
  let out = '';
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      if (i + 1 >= src.length) throw new Error('字符串转义未闭合');
      const nextCh = src[i + 1];
      if (nextCh === 'n') out += '\n';
      else if (nextCh === 't') out += '\t';
      else if (nextCh === 'r') out += '\r';
      else out += nextCh;
      i += 2;
    } else if (ch === quote) {
      return { value: out, next: i + 1 };
    } else {
      out += ch;
      i++;
    }
  }
  throw new Error(`引号 ${quote} 未闭合`);
}

function parseBracketContent(src: string, openIdx: number): { selectors: Selector[]; next: number } {
  let i = openIdx + 1;
  const skipWs = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };

  skipWs();
  // Filter expression [?(...)]
  if (src[i] === '?') {
    i++;
    skipWs();
    if (src[i] !== '(') {
      throw new Error('过滤表达式必须以 ?(...) 形式书写');
    }
    let depth = 0;
    const exprStart = i + 1;
    let inQuote: string | null = null;
    while (i < src.length) {
      const ch = src[i];
      if (inQuote) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === inQuote) inQuote = null;
      } else {
        if (ch === '"' || ch === "'") inQuote = ch;
        else if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) break;
        }
      }
      i++;
    }
    if (depth !== 0) throw new Error('过滤表达式括号 "(" 未闭合');
    const expr = src.slice(exprStart, i).trim();
    i++; // consume ')'
    skipWs();
    if (src[i] !== ']') throw new Error('过滤表达式缺少闭合中括号 "]"');
    return { selectors: [{ type: 'filter', expr }], next: i + 1 };
  }

  const selectors: Selector[] = [];
  while (i < src.length) {
    skipWs();
    if (src[i] === ']') {
      if (selectors.length === 0) throw new Error('中括号 [] 内不能为空');
      return { selectors, next: i + 1 };
    }

    if (src[i] === '*') {
      selectors.push({ type: 'wildcard' });
      i++;
    } else if (src[i] === '"' || src[i] === "'") {
      const { value, next } = parseQuotedString(src, i);
      selectors.push({ type: 'name', name: value });
      i = next;
    } else {
      // Index or Slice: e.g. 0, -1, 0:2, :3, 1::2
      const startTok = i;
      while (i < src.length && src[i] !== ',' && src[i] !== ']') i++;
      const token = src.slice(startTok, i).trim();
      if (!token) throw new Error('中括号内存在空选择器');
      if (token.includes(':')) {
        const parts = token.split(':').map((p) => p.trim());
        if (parts.length > 3) throw new Error(`无效的切片语法 "${token}"`);
        const parseOptInt = (s?: string) => {
          if (!s) return undefined;
          if (!/^-?\d+$/.test(s)) throw new Error(`切片参数 "${s}" 必须是整数`);
          return parseInt(s, 10);
        };
        const start = parseOptInt(parts[0]);
        const end = parseOptInt(parts[1]);
        const step = parseOptInt(parts[2]) ?? 1;
        if (step === 0) throw new Error('切片步长不能为 0');
        selectors.push({ type: 'slice', start, end, step });
      } else if (/^-?\d+$/.test(token)) {
        selectors.push({ type: 'index', index: parseInt(token, 10) });
      } else {
        throw new Error(`无法识别的中括号选择器 "${token}"，字符串键请加引号`);
      }
    }

    skipWs();
    if (src[i] === ',') {
      i++;
    } else if (src[i] !== ']') {
      throw new Error(`期望 "," 或 "]"，实际遇到 "${src[i] || 'EOF'}"`);
    }
  }
  throw new Error('中括号 "[" 未闭合');
}

export function parseJsonPathExpression(rawExpr: string): PathStep[] {
  const expr = rawExpr.trim();
  if (!expr) throw new Error('请输入 JSONPath 表达式，例如 $ 或 $.store.books[*].title');
  if (!expr.startsWith('$')) {
    throw new Error('JSONPath 表达式必须以根节点 "$" 开头');
  }

  const steps: PathStep[] = [];
  let i = 1;

  while (i < expr.length) {
    let recursive = false;
    if (expr.startsWith('..', i)) {
      recursive = true;
      i += 2;
      if (i >= expr.length) throw new Error('递归操作符 ".." 后缺少选择器');
    } else if (expr[i] === '.') {
      i += 1;
      if (i >= expr.length) throw new Error('"." 后缺少属性名');
    } else if (expr[i] !== '[') {
      throw new Error(`位置 ${i + 1} 存在意外字符 "${expr[i]}"，期望 "." 或 "["`);
    }

    if (expr[i] === '[') {
      const { selectors, next } = parseBracketContent(expr, i);
      steps.push({ recursive, selectors });
      i = next;
    } else if (expr[i] === '*') {
      steps.push({ recursive, selectors: [{ type: 'wildcard' }] });
      i += 1;
    } else {
      const start = i;
      while (i < expr.length && expr[i] !== '.' && expr[i] !== '[' && !/\s/.test(expr[i])) {
        i++;
      }
      const name = expr.slice(start, i);
      if (!name) throw new Error(`位置 ${start + 1} 缺少有效属性名`);
      steps.push({ recursive, selectors: [{ type: 'name', name }] });
    }
  }

  return steps;
}

/* ============================================================================
 * Filter Expression Evaluator (@.price < 100 && @.inStock == true)
 * ============================================================================ */
type FilterVal = string | number | bigint | boolean | null | undefined | JsonAstNode;

function astToComparable(node: JsonAstNode | undefined): FilterVal {
  if (!node) return undefined;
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
    default:
      return node;
  }
}

function resolveRelativePath(current: JsonAstNode, root: JsonAstNode, pathToken: string): FilterVal {
  const base = pathToken.startsWith('$') ? root : current;
  const subExpr = pathToken.startsWith('$') ? pathToken : `$${pathToken.slice(1)}`;
  if (subExpr === '$') return astToComparable(base);
  const steps = parseJsonPathExpression(subExpr);
  const matches = applySteps([{ node: base, path: [] }], steps, root);
  if (matches.length === 0) return undefined;
  return astToComparable(matches[0].node);
}

function parseFilterAtom(token: string, current: JsonAstNode, root: JsonAstNode): FilterVal {
  const t = token.trim();
  if (t.startsWith('@') || t.startsWith('$')) {
    return resolveRelativePath(current, root, t);
  }
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return parseQuotedString(t, 0).value;
  }
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (/^-?\d+$/.test(t)) {
    const big = BigInt(t);
    if (big > BigInt(Number.MAX_SAFE_INTEGER) || big < BigInt(Number.MIN_SAFE_INTEGER)) {
      return big;
    }
    return Number(t);
  }
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(t)) return Number(t);
  throw new Error(`无法解析过滤值 "${t}"`);
}

function compareValues(left: FilterVal, op: string, right: FilterVal): boolean {
  if (left === undefined || right === undefined) {
    return op === '!=' ? left !== right : false;
  }

  // Handle BigInt vs Number safely
  if ((typeof left === 'bigint' && typeof right === 'number') || (typeof left === 'number' && typeof right === 'bigint')) {
    const lBig = typeof left === 'bigint' ? left : Number.isInteger(left) ? BigInt(left) : null;
    const rBig = typeof right === 'bigint' ? right : Number.isInteger(right) ? BigInt(right) : null;
    if (lBig !== null && rBig !== null) {
      switch (op) {
        case '==':
          return lBig === rBig;
        case '!=':
          return lBig !== rBig;
        case '<':
          return lBig < rBig;
        case '<=':
          return lBig <= rBig;
        case '>':
          return lBig > rBig;
        case '>=':
          return lBig >= rBig;
      }
    }
  }

  switch (op) {
    case '==':
      return left === right;
    case '!=':
      return left !== right;
    case '<':
      return typeof left === typeof right && (left as number | string) < (right as number | string);
    case '<=':
      return typeof left === typeof right && (left as number | string) <= (right as number | string);
    case '>':
      return typeof left === typeof right && (left as number | string) > (right as number | string);
    case '>=':
      return typeof left === typeof right && (left as number | string) >= (right as number | string);
    default:
      return false;
  }
}

function splitTopLevelLogical(expr: string, operator: '||' | '&&'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuote: string | null = null;
  let start = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inQuote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
    } else {
      if (ch === '"' || ch === "'") inQuote = ch;
      else if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (depth === 0 && expr.startsWith(operator, i)) {
        parts.push(expr.slice(start, i).trim());
        i += operator.length - 1;
        start = i + 1;
      }
    }
  }
  parts.push(expr.slice(start).trim());
  return parts;
}

function splitTopLevelComparison(expr: string): { left: string; op: string; right: string } | null {
  let depth = 0;
  let inQuote: string | null = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inQuote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '(' || ch === '[') {
      depth++;
    } else if (ch === ')' || ch === ']') {
      depth--;
    } else if (depth === 0) {
      const two = expr.slice(i, i + 2);
      if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
        const left = expr.slice(0, i).trim();
        const right = expr.slice(i + 2).trim();
        if (left && right) return { left, op: two, right };
      } else if ((ch === '<' || ch === '>') && expr[i + 1] !== '=') {
        const left = expr.slice(0, i).trim();
        const right = expr.slice(i + 1).trim();
        if (left && right) return { left, op: ch, right };
      }
    }
  }
  return null;
}

function evaluateFilter(rawExpr: string, current: JsonAstNode, root: JsonAstNode): boolean {
  let expr = rawExpr.trim();
  if (!expr) return false;

  // Strip outer redundant parentheses (quote-aware)
  while (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0;
    let inQuote: string | null = null;
    let wrapsAll = true;
    for (let i = 0; i < expr.length - 1; i++) {
      const ch = expr[i];
      if (inQuote) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === inQuote) inQuote = null;
        continue;
      }
      if (ch === '"' || ch === "'") inQuote = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) expr = expr.slice(1, -1).trim();
    else break;
  }

  const orParts = splitTopLevelLogical(expr, '||');
  if (orParts.length > 1) {
    return orParts.some((p) => evaluateFilter(p, current, root));
  }

  const andParts = splitTopLevelLogical(expr, '&&');
  if (andParts.length > 1) {
    return andParts.every((p) => evaluateFilter(p, current, root));
  }

  // Regex match: @.title =~ /pattern/i
  const regexMatch = expr.match(/^(@[^\s]+|\$[^\s]+)\s*=~\s*\/(.+)\/([gimsuy]*)$/);
  if (regexMatch) {
    const val = parseFilterAtom(regexMatch[1], current, root);
    if (typeof val !== 'string') return false;
    try {
      return new RegExp(regexMatch[2], regexMatch[3]).test(val);
    } catch {
      throw new Error(`无效的正则表达式 /${regexMatch[2]}/${regexMatch[3]}`);
    }
  }

  // Quote- & bracket-aware binary comparison (checked before unary '!' so !@.a == false works naturally)
  const cmp = splitTopLevelComparison(expr);
  if (cmp) {
    const evalSide = (token: string): FilterVal => {
      const trimmed = token.trim();
      if (trimmed.startsWith('!')) {
        return !evaluateFilter(trimmed.slice(1), current, root);
      }
      return parseFilterAtom(trimmed, current, root);
    };
    return compareValues(evalSide(cmp.left), cmp.op, evalSide(cmp.right));
  }

  if (expr.startsWith('!')) {
    return !evaluateFilter(expr.slice(1), current, root);
  }

  // Existence / truthiness check: e.g. [?(@.homepage)]
  const val = parseFilterAtom(expr, current, root);
  return val !== undefined && val !== null && val !== false;
}

/* ============================================================================
 * AST Step Execution
 * ============================================================================ */
interface Candidate {
  node: JsonAstNode;
  path: PathSegment[];
}

function collectDescendants(cand: Candidate): Candidate[] {
  const out: Candidate[] = [cand];
  const walk = (n: JsonAstNode, p: PathSegment[]) => {
    if (n.type === 'object') {
      for (const e of n.entries) {
        const nextP = [...p, e.key];
        out.push({ node: e.value, path: nextP });
        walk(e.value, nextP);
      }
    } else if (n.type === 'array') {
      for (let idx = 0; idx < n.items.length; idx++) {
        const nextP = [...p, idx];
        out.push({ node: n.items[idx], path: nextP });
        walk(n.items[idx], nextP);
      }
    }
  };
  walk(cand.node, cand.path);
  return out;
}

function applySelector(cand: Candidate, selector: Selector, root: JsonAstNode): Candidate[] {
  const { node, path } = cand;

  switch (selector.type) {
    case 'name': {
      if (node.type !== 'object') return [];
      const found = node.entries.find((e) => e.key === selector.name);
      return found ? [{ node: found.value, path: [...path, found.key] }] : [];
    }
    case 'wildcard': {
      if (node.type === 'object') {
        return node.entries.map((e) => ({ node: e.value, path: [...path, e.key] }));
      }
      if (node.type === 'array') {
        return node.items.map((item, idx) => ({ node: item, path: [...path, idx] }));
      }
      return [];
    }
    case 'index': {
      if (node.type !== 'array') return [];
      const idx = selector.index < 0 ? node.items.length + selector.index : selector.index;
      if (idx < 0 || idx >= node.items.length) return [];
      return [{ node: node.items[idx], path: [...path, idx] }];
    }
    case 'slice': {
      if (node.type !== 'array') return [];
      const len = node.items.length;
      const step = selector.step;
      const norm = (val: number) => {
        if (val < 0) return Math.max(0, len + val);
        return Math.min(len, val);
      };
      const results: Candidate[] = [];
      if (step > 0) {
        const start = selector.start !== undefined ? norm(selector.start) : 0;
        const end = selector.end !== undefined ? norm(selector.end) : len;
        for (let idx = start; idx < end; idx += step) {
          results.push({ node: node.items[idx], path: [...path, idx] });
        }
      } else {
        const start =
          selector.start !== undefined
            ? selector.start < 0
              ? len + selector.start
              : Math.min(len - 1, selector.start)
            : len - 1;
        const end =
          selector.end !== undefined
            ? selector.end < 0
              ? len + selector.end
              : selector.end
            : -1;
        for (let idx = start; idx > end; idx += step) {
          if (idx >= 0 && idx < len) {
            results.push({ node: node.items[idx], path: [...path, idx] });
          }
        }
      }
      return results;
    }
    case 'filter': {
      const results: Candidate[] = [];
      if (node.type === 'array') {
        for (let idx = 0; idx < node.items.length; idx++) {
          if (evaluateFilter(selector.expr, node.items[idx], root)) {
            results.push({ node: node.items[idx], path: [...path, idx] });
          }
        }
      } else if (node.type === 'object') {
        for (const e of node.entries) {
          if (evaluateFilter(selector.expr, e.value, root)) {
            results.push({ node: e.value, path: [...path, e.key] });
          }
        }
      }
      return results;
    }
  }
}

function applySteps(initial: Candidate[], steps: PathStep[], root: JsonAstNode): Candidate[] {
  let current = initial;

  for (const step of steps) {
    const next: Candidate[] = [];
    for (const cand of current) {
      const targets = step.recursive ? collectDescendants(cand) : [cand];
      for (const target of targets) {
        for (const sel of step.selectors) {
          next.push(...applySelector(target, sel, root));
        }
      }
    }
    current = next;
    if (current.length === 0) break;
  }

  return current;
}

export function evaluateJsonPath(
  jsonInput: string,
  expression: string,
  unwrapSingle = false,
): JsonPathEvalResult {
  const startTime = performance.now();

  if (!jsonInput.trim()) {
    return { status: 'empty', matches: [], formattedOutput: '', durationMs: 0 };
  }

  const parsed = parseJsonAst(jsonInput);
  if (!parsed.ok) {
    return {
      status: 'json_error',
      jsonError: parsed.error,
      matches: [],
      formattedOutput: '',
      durationMs: performance.now() - startTime,
    };
  }

  let steps: PathStep[];
  try {
    steps = parseJsonPathExpression(expression);
  } catch (err) {
    return {
      status: 'expr_error',
      exprError: err instanceof Error ? err.message : 'JSONPath 表达式语法错误',
      matches: [],
      formattedOutput: '',
      durationMs: performance.now() - startTime,
    };
  }

  let candidates: Candidate[];
  try {
    candidates = applySteps([{ node: parsed.ast, path: [] }], steps, parsed.ast);
  } catch (err) {
    return {
      status: 'expr_error',
      exprError: err instanceof Error ? err.message : 'JSONPath 求值失败',
      matches: [],
      formattedOutput: '',
      durationMs: performance.now() - startTime,
    };
  }

  const matches: JsonPathMatch[] = candidates.map((c) => ({
    path: c.path,
    jsonPath: formatJsonPath(c.path),
    node: c.node,
    formatted: serializeJsonAst(c.node, { indent: 2 }),
  }));

  const outputAst: JsonAstNode =
    unwrapSingle && matches.length === 1
      ? matches[0].node
      : { type: 'array', items: matches.map((m) => m.node) };

  const formattedOutput = serializeJsonAst(outputAst, { indent: 2 });

  return {
    status: 'ready',
    matches,
    formattedOutput,
    durationMs: performance.now() - startTime,
  };
}
