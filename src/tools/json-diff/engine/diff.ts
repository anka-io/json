import {
  formatJsonPath,
  parseJsonAst,
  serializeJsonAst,
  type JsonAstNode,
  type JsonNodeType,
  type JsonParseError,
  type PathSegment,
} from '@/tools/json-formatter/engine/parser';

export type DiffKind = 'added' | 'removed' | 'modified';

export interface SemanticChange {
  id: string;
  kind: DiffKind;
  path: PathSegment[];
  jsonPath: string;
  leftValue?: string;
  rightValue?: string;
  leftType?: JsonNodeType;
  rightType?: JsonNodeType;
}

export interface DiffSummary {
  added: number;
  removed: number;
  modified: number;
  total: number;
  isEqual: boolean;
}

export type SideBySideRow =
  | {
      kind: 'unchanged' | 'modified' | 'added' | 'removed';
      leftLineNo: number | null;
      leftText: string;
      rightLineNo: number | null;
      rightText: string;
    }
  | {
      kind: 'collapsed';
      hiddenCount: number;
    };

export interface JsonDiffOptions {
  ignoreKeyOrder?: boolean;
  onlyChanges?: boolean;
  contextLines?: number;
}

export interface JsonDiffResult {
  status: 'empty' | 'error' | 'ready';
  leftError?: JsonParseError;
  rightError?: JsonParseError;
  changes: SemanticChange[];
  summary: DiffSummary;
  rows: SideBySideRow[];
}

export const SAMPLE_DIFF_LEFT = `{
  "service": "openjson-api",
  "version": "1.2.0",
  "traceId": 9007199254740993,
  "legacyMode": true,
  "limits": {
    "maxPayloadMB": 10,
    "timeoutMs": 3000
  },
  "features": [
    "formatter",
    "tree-editor",
    "big-int"
  ]
}`;

export const SAMPLE_DIFF_RIGHT = `{
  "version": "1.3.0",
  "service": "openjson-api",
  "traceId": 9007199254740994,
  "region": "cloudflare-edge",
  "limits": {
    "timeoutMs": 5000,
    "maxPayloadMB": 10
  },
  "features": [
    "formatter",
    "tree-editor",
    "big-int",
    "semantic-diff"
  ]
}`;

function formatLeafPreview(node: JsonAstNode): string {
  switch (node.type) {
    case 'null':
      return 'null';
    case 'boolean':
      return node.value ? 'true' : 'false';
    case 'number':
      return node.raw;
    case 'string':
      return JSON.stringify(node.value);
    case 'array':
      return serializeJsonAst(node, { indent: 0 });
    case 'object':
      return serializeJsonAst(node, { indent: 0 });
  }
}

function areNodesSemanticallyEqual(a: JsonAstNode, b: JsonAstNode, ignoreKeyOrder = true): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case 'null':
      return true;
    case 'boolean':
      return a.value === (b as Extract<JsonAstNode, { type: 'boolean' }>).value;
    case 'number':
      return a.raw === (b as Extract<JsonAstNode, { type: 'number' }>).raw;
    case 'string':
      return a.value === (b as Extract<JsonAstNode, { type: 'string' }>).value;
    case 'array': {
      const bArr = b as Extract<JsonAstNode, { type: 'array' }>;
      if (a.items.length !== bArr.items.length) return false;
      return a.items.every((item, idx) => areNodesSemanticallyEqual(item, bArr.items[idx], ignoreKeyOrder));
    }
    case 'object': {
      const bObj = b as Extract<JsonAstNode, { type: 'object' }>;
      if (a.entries.length !== bObj.entries.length) return false;
      if (!ignoreKeyOrder) {
        return a.entries.every(
          (e, idx) =>
            e.key === bObj.entries[idx].key &&
            areNodesSemanticallyEqual(e.value, bObj.entries[idx].value, false),
        );
      }
      const bMap = new Map(bObj.entries.map((e) => [e.key, e.value]));
      return a.entries.every((e) => {
        const bVal = bMap.get(e.key);
        return bVal !== undefined && areNodesSemanticallyEqual(e.value, bVal, true);
      });
    }
  }
}

export function computeSemanticChanges(
  left: JsonAstNode,
  right: JsonAstNode,
  ignoreKeyOrder = true,
): SemanticChange[] {
  const changes: SemanticChange[] = [];
  let seq = 0;

  const walk = (a: JsonAstNode, b: JsonAstNode, path: PathSegment[]) => {
    if (areNodesSemanticallyEqual(a, b, ignoreKeyOrder)) return;

    if (a.type === 'object' && b.type === 'object') {
      const aMap = new Map(a.entries.map((e) => [e.key, e.value]));
      const bMap = new Map(b.entries.map((e) => [e.key, e.value]));
      const allKeys = Array.from(new Set([...aMap.keys(), ...bMap.keys()]));
      const beforeCount = changes.length;

      for (const key of allKeys) {
        const nextPath = [...path, key];
        const aVal = aMap.get(key);
        const bVal = bMap.get(key);
        if (aVal === undefined && bVal !== undefined) {
          changes.push({
            id: `chg-${++seq}`,
            kind: 'added',
            path: nextPath,
            jsonPath: formatJsonPath(nextPath),
            rightValue: formatLeafPreview(bVal),
            rightType: bVal.type,
          });
        } else if (aVal !== undefined && bVal === undefined) {
          changes.push({
            id: `chg-${++seq}`,
            kind: 'removed',
            path: nextPath,
            jsonPath: formatJsonPath(nextPath),
            leftValue: formatLeafPreview(aVal),
            leftType: aVal.type,
          });
        } else if (aVal !== undefined && bVal !== undefined) {
          walk(aVal, bVal, nextPath);
        }
      }

      if (!ignoreKeyOrder && changes.length === beforeCount) {
        const aOrder = a.entries.map((e) => e.key);
        const bOrder = b.entries.map((e) => e.key);
        if (aOrder.some((k, idx) => k !== bOrder[idx])) {
          changes.push({
            id: `chg-${++seq}`,
            kind: 'modified',
            path,
            jsonPath: formatJsonPath(path),
            leftValue: `键顺序: [${aOrder.join(', ')}]`,
            rightValue: `键顺序: [${bOrder.join(', ')}]`,
            leftType: 'object',
            rightType: 'object',
          });
        }
      }
      return;
    }

    if (a.type === 'array' && b.type === 'array') {
      const maxLen = Math.max(a.items.length, b.items.length);
      for (let i = 0; i < maxLen; i++) {
        const nextPath = [...path, i];
        const aItem = a.items[i];
        const bItem = b.items[i];
        if (aItem === undefined && bItem !== undefined) {
          changes.push({
            id: `chg-${++seq}`,
            kind: 'added',
            path: nextPath,
            jsonPath: formatJsonPath(nextPath),
            rightValue: formatLeafPreview(bItem),
            rightType: bItem.type,
          });
        } else if (aItem !== undefined && bItem === undefined) {
          changes.push({
            id: `chg-${++seq}`,
            kind: 'removed',
            path: nextPath,
            jsonPath: formatJsonPath(nextPath),
            leftValue: formatLeafPreview(aItem),
            leftType: aItem.type,
          });
        } else if (aItem !== undefined && bItem !== undefined) {
          walk(aItem, bItem, nextPath);
        }
      }
      return;
    }

    changes.push({
      id: `chg-${++seq}`,
      kind: 'modified',
      path,
      jsonPath: formatJsonPath(path),
      leftValue: formatLeafPreview(a),
      rightValue: formatLeafPreview(b),
      leftType: a.type,
      rightType: b.type,
    });
  };

  walk(left, right, []);
  return changes;
}

type RawOp =
  | { type: 'equal'; leftLine: string; rightLine: string; leftNo: number; rightNo: number }
  | { type: 'del'; leftLine: string; leftNo: number }
  | { type: 'add'; rightLine: string; rightNo: number };

function diffLinesLCS(leftLines: string[], rightLines: string[]): RawOp[] {
  const m = leftLines.length;
  const n = rightLines.length;

  // Trim common prefix & suffix for speed
  let prefix = 0;
  while (prefix < m && prefix < n && leftLines[prefix] === rightLines[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < m - prefix &&
    suffix < n - prefix &&
    leftLines[m - 1 - suffix] === rightLines[n - 1 - suffix]
  ) {
    suffix++;
  }

  const ops: RawOp[] = [];
  for (let i = 0; i < prefix; i++) {
    ops.push({
      type: 'equal',
      leftLine: leftLines[i],
      rightLine: rightLines[i],
      leftNo: i + 1,
      rightNo: i + 1,
    });
  }

  const aMid = leftLines.slice(prefix, m - suffix);
  const bMid = rightLines.slice(prefix, n - suffix);
  const am = aMid.length;
  const bn = bMid.length;

  if (am === 0) {
    for (let j = 0; j < bn; j++) {
      ops.push({ type: 'add', rightLine: bMid[j], rightNo: prefix + j + 1 });
    }
  } else if (bn === 0) {
    for (let i = 0; i < am; i++) {
      ops.push({ type: 'del', leftLine: aMid[i], leftNo: prefix + i + 1 });
    }
  } else if (am * bn <= 2_500_000) {
    // Classic DP LCS on trimmed middle slice
    const dp = new Int32Array((am + 1) * (bn + 1));
    const stride = bn + 1;
    for (let i = am - 1; i >= 0; i--) {
      for (let j = bn - 1; j >= 0; j--) {
        if (aMid[i] === bMid[j]) {
          dp[i * stride + j] = dp[(i + 1) * stride + (j + 1)] + 1;
        } else {
          const down = dp[(i + 1) * stride + j];
          const right = dp[i * stride + (j + 1)];
          dp[i * stride + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < am && j < bn) {
      if (aMid[i] === bMid[j]) {
        ops.push({
          type: 'equal',
          leftLine: aMid[i],
          rightLine: bMid[j],
          leftNo: prefix + i + 1,
          rightNo: prefix + j + 1,
        });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        ops.push({ type: 'del', leftLine: aMid[i], leftNo: prefix + i + 1 });
        i++;
      } else {
        ops.push({ type: 'add', rightLine: bMid[j], rightNo: prefix + j + 1 });
        j++;
      }
    }
    while (i < am) {
      ops.push({ type: 'del', leftLine: aMid[i], leftNo: prefix + i + 1 });
      i++;
    }
    while (j < bn) {
      ops.push({ type: 'add', rightLine: bMid[j], rightNo: prefix + j + 1 });
      j++;
    }
  } else {
    // Ultra-large fallback: emit paired deletions & additions without blowing memory
    for (let i = 0; i < am; i++) {
      ops.push({ type: 'del', leftLine: aMid[i], leftNo: prefix + i + 1 });
    }
    for (let j = 0; j < bn; j++) {
      ops.push({ type: 'add', rightLine: bMid[j], rightNo: prefix + j + 1 });
    }
  }

  for (let s = 0; s < suffix; s++) {
    const li = m - suffix + s;
    const ri = n - suffix + s;
    ops.push({
      type: 'equal',
      leftLine: leftLines[li],
      rightLine: rightLines[ri],
      leftNo: li + 1,
      rightNo: ri + 1,
    });
  }

  return ops;
}

function buildSideBySideRows(
  ops: RawOp[],
  onlyChanges: boolean,
  contextLines: number,
): SideBySideRow[] {
  const fullRows: Exclude<SideBySideRow, { kind: 'collapsed' }>[] = [];
  let idx = 0;

  while (idx < ops.length) {
    const op = ops[idx];
    if (op.type === 'equal') {
      fullRows.push({
        kind: 'unchanged',
        leftLineNo: op.leftNo,
        leftText: op.leftLine,
        rightLineNo: op.rightNo,
        rightText: op.rightLine,
      });
      idx++;
      continue;
    }

    // Group consecutive del & add ops to align modifications side-by-side
    const dels: Extract<RawOp, { type: 'del' }>[] = [];
    const adds: Extract<RawOp, { type: 'add' }>[] = [];
    while (idx < ops.length && ops[idx].type !== 'equal') {
      const cur = ops[idx];
      if (cur.type === 'del') dels.push(cur);
      else if (cur.type === 'add') adds.push(cur);
      idx++;
    }

    const pairCount = Math.max(dels.length, adds.length);
    for (let k = 0; k < pairCount; k++) {
      const d = dels[k];
      const a = adds[k];
      if (d && a) {
        fullRows.push({
          kind: 'modified',
          leftLineNo: d.leftNo,
          leftText: d.leftLine,
          rightLineNo: a.rightNo,
          rightText: a.rightLine,
        });
      } else if (d) {
        fullRows.push({
          kind: 'removed',
          leftLineNo: d.leftNo,
          leftText: d.leftLine,
          rightLineNo: null,
          rightText: '',
        });
      } else if (a) {
        fullRows.push({
          kind: 'added',
          leftLineNo: null,
          leftText: '',
          rightLineNo: a.rightNo,
          rightText: a.rightLine,
        });
      }
    }
  }

  if (!onlyChanges) return fullRows;

  // Keep rows within `contextLines` of any changed row
  const visible = new Array<boolean>(fullRows.length).fill(false);
  for (let i = 0; i < fullRows.length; i++) {
    if (fullRows[i].kind !== 'unchanged') {
      const start = Math.max(0, i - contextLines);
      const end = Math.min(fullRows.length - 1, i + contextLines);
      for (let j = start; j <= end; j++) visible[j] = true;
    }
  }

  const compact: SideBySideRow[] = [];
  let hiddenRun = 0;
  for (let i = 0; i < fullRows.length; i++) {
    if (visible[i]) {
      if (hiddenRun > 0) {
        compact.push({ kind: 'collapsed', hiddenCount: hiddenRun });
        hiddenRun = 0;
      }
      compact.push(fullRows[i]);
    } else {
      hiddenRun++;
    }
  }
  if (hiddenRun > 0) {
    compact.push({ kind: 'collapsed', hiddenCount: hiddenRun });
  }
  return compact;
}

export function diffJsonStrings(
  leftInput: string,
  rightInput: string,
  options: JsonDiffOptions = {},
): JsonDiffResult {
  const emptySummary: DiffSummary = { added: 0, removed: 0, modified: 0, total: 0, isEqual: true };

  if (!leftInput.trim() && !rightInput.trim()) {
    return { status: 'empty', changes: [], summary: emptySummary, rows: [] };
  }

  const leftParsed = leftInput.trim() ? parseJsonAst(leftInput) : null;
  const rightParsed = rightInput.trim() ? parseJsonAst(rightInput) : null;

  const leftError = leftParsed && !leftParsed.ok ? leftParsed.error : undefined;
  const rightError = rightParsed && !rightParsed.ok ? rightParsed.error : undefined;

  if (leftError || rightError || !leftParsed || !rightParsed || !leftParsed.ok || !rightParsed.ok) {
    return {
      status: leftError || rightError ? 'error' : 'empty',
      leftError,
      rightError,
      changes: [],
      summary: emptySummary,
      rows: [],
    };
  }

  const ignoreKeyOrder = options.ignoreKeyOrder !== false;
  const changes = computeSemanticChanges(leftParsed.ast, rightParsed.ast, ignoreKeyOrder);
  const added = changes.filter((c) => c.kind === 'added').length;
  const removed = changes.filter((c) => c.kind === 'removed').length;
  const modified = changes.filter((c) => c.kind === 'modified').length;

  const sortKeys = ignoreKeyOrder ? 'asc' : 'none';
  const leftFormatted = serializeJsonAst(leftParsed.ast, { indent: 2, sortKeys });
  const rightFormatted = serializeJsonAst(rightParsed.ast, { indent: 2, sortKeys });

  const ops = diffLinesLCS(leftFormatted.split('\n'), rightFormatted.split('\n'));
  const rows = buildSideBySideRows(ops, Boolean(options.onlyChanges), options.contextLines ?? 2);

  return {
    status: 'ready',
    changes,
    summary: {
      added,
      removed,
      modified,
      total: changes.length,
      isEqual: changes.length === 0,
    },
    rows,
  };
}
