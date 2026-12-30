export type JsonNodeType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface JsonObjectEntry {
  key: string;
  rawKey: string;
  value: JsonAstNode;
}

export type JsonAstNode =
  | { type: 'object'; entries: JsonObjectEntry[] }
  | { type: 'array'; items: JsonAstNode[] }
  | { type: 'string'; value: string; raw: string }
  | { type: 'number'; raw: string }
  | { type: 'boolean'; value: boolean }
  | { type: 'null' };

export interface JsonParseError {
  message: string;
  line: number;
  column: number;
  offset: number;
  snippet: string;
}

export type JsonParseResult =
  | { ok: true; ast: JsonAstNode; nodeCount: number }
  | { ok: false; error: JsonParseError };

export type PathSegment = string | number;

class JsonParser {
  private static readonly MAX_DEPTH = 512;
  private readonly src: string;
  private readonly len: number;
  private pos = 0;
  private line = 1;
  private col = 1;
  private depth = 0;
  public nodeCount = 0;

  constructor(src: string) {
    this.src = src;
    this.len = src.length;
  }

  public parse(): JsonAstNode {
    this.skipWhitespace();
    if (this.pos >= this.len) {
      this.fail('输入为空，请输入有效的 JSON 数据');
    }
    const node = this.parseValue();
    this.skipWhitespace();
    if (this.pos < this.len) {
      this.fail(`意外的字符 "${this.src[this.pos]}"，JSON 根节点后存在多余内容`);
    }
    return node;
  }

  private peek(): string {
    return this.pos < this.len ? this.src[this.pos] : '';
  }

  private advance(): string {
    const ch = this.src[this.pos++];
    if (ch === '\n') {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return ch;
  }

  private skipWhitespace() {
    while (this.pos < this.len) {
      const ch = this.src[this.pos];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        this.advance();
      } else {
        break;
      }
    }
  }

  private fail(message: string): never {
    const lines = this.src.split(/\r?\n/);
    const snippet = lines[this.line - 1] ?? '';
    const err: JsonParseError = {
      message,
      line: this.line,
      column: this.col,
      offset: this.pos,
      snippet,
    };
    throw err;
  }

  private parseValue(): JsonAstNode {
    this.skipWhitespace();
    const ch = this.peek();
    if (!ch) this.fail('意外的输入结束，期望一个 JSON 值');

    this.nodeCount++;
    switch (ch) {
      case '{':
        return this.parseObject();
      case '[':
        return this.parseArray();
      case '"':
        return this.parseString();
      case 't':
      case 'f':
        return this.parseBoolean();
      case 'n':
        return this.parseNull();
      default:
        if (ch === '-' || (ch >= '0' && ch <= '9')) {
          return this.parseNumber();
        }
        this.fail(`无效的 JSON 起始字符 "${ch}"`);
    }
  }

  private parseObject(): JsonAstNode {
    if (++this.depth > JsonParser.MAX_DEPTH) {
      this.fail(`JSON 嵌套层级超过 ${JsonParser.MAX_DEPTH} 层上限`);
    }
    this.advance(); // '{'
    const entries: JsonObjectEntry[] = [];
    this.skipWhitespace();
    if (this.peek() === '}') {
      this.advance();
      this.depth--;
      return { type: 'object', entries };
    }

    while (true) {
      this.skipWhitespace();
      if (this.peek() !== '"') {
        this.fail(`对象键名必须使用双引号包裹，当前字符 "${this.peek() || 'EOF'}"`);
      }
      const keyNode = this.parseString();
      this.skipWhitespace();
      if (this.peek() !== ':') {
        this.fail(`键名 "${keyNode.value}" 后期望冒号 ":"`);
      }
      this.advance(); // ':'
      const value = this.parseValue();
      entries.push({ key: keyNode.value, rawKey: keyNode.raw, value });

      this.skipWhitespace();
      const sep = this.peek();
      if (sep === ',') {
        this.advance();
        this.skipWhitespace();
        if (this.peek() === '}') {
          this.fail('对象末尾存在多余的逗号 ","');
        }
      } else if (sep === '}') {
        this.advance();
        this.depth--;
        return { type: 'object', entries };
      } else {
        this.fail(`期望逗号 "," 或右花括号 "}"，实际遇到 "${sep || 'EOF'}"`);
      }
    }
  }

  private parseArray(): JsonAstNode {
    if (++this.depth > JsonParser.MAX_DEPTH) {
      this.fail(`JSON 嵌套层级超过 ${JsonParser.MAX_DEPTH} 层上限`);
    }
    this.advance(); // '['
    const items: JsonAstNode[] = [];
    this.skipWhitespace();
    if (this.peek() === ']') {
      this.advance();
      this.depth--;
      return { type: 'array', items };
    }

    while (true) {
      items.push(this.parseValue());
      this.skipWhitespace();
      const sep = this.peek();
      if (sep === ',') {
        this.advance();
        this.skipWhitespace();
        if (this.peek() === ']') {
          this.fail('数组末尾存在多余的逗号 ","');
        }
      } else if (sep === ']') {
        this.advance();
        this.depth--;
        return { type: 'array', items };
      } else {
        this.fail(`期望逗号 "," 或右中括号 "]"，实际遇到 "${sep || 'EOF'}"`);
      }
    }
  }

  private parseString(): Extract<JsonAstNode, { type: 'string' }> {
    const start = this.pos;
    this.advance(); // opening '"'
    while (this.pos < this.len) {
      const ch = this.peek();
      if (ch === '"') {
        this.advance();
        const raw = this.src.slice(start, this.pos);
        try {
          const value = JSON.parse(raw) as string;
          return { type: 'string', value, raw };
        } catch {
          this.fail('字符串中包含无效的转义序列');
        }
      } else if (ch === '\\') {
        this.advance();
        const esc = this.peek();
        if (!esc) this.fail('字符串转义未闭合');
        if (esc === 'u') {
          this.advance();
          for (let i = 0; i < 4; i++) {
            const hex = this.peek();
            if (!/[0-9a-fA-F]/.test(hex)) {
              this.fail('无效的 Unicode 转义序列 \\uXXXX');
            }
            this.advance();
          }
        } else if ('"\\/bfnrt'.includes(esc)) {
          this.advance();
        } else {
          this.fail(`不支持的转义字符 "\\${esc}"`);
        }
      } else if (ch.charCodeAt(0) < 0x20) {
        this.fail('字符串中不允许出现未转义的控制字符或换行符');
      } else {
        this.advance();
      }
    }
    this.fail('字符串缺少闭合的双引号 """');
  }

  private parseNumber(): Extract<JsonAstNode, { type: 'number' }> {
    const start = this.pos;
    if (this.peek() === '-') this.advance();

    if (this.peek() === '0') {
      this.advance();
      if (this.peek() >= '0' && this.peek() <= '9') {
        this.fail('数字不能包含多余的前导零');
      }
    } else if (this.peek() >= '1' && this.peek() <= '9') {
      while (this.peek() >= '0' && this.peek() <= '9') {
        this.advance();
      }
    } else {
      this.fail('无效的数字格式');
    }

    if (this.peek() === '.') {
      this.advance();
      if (!(this.peek() >= '0' && this.peek() <= '9')) {
        this.fail('小数点后必须跟随数字');
      }
      while (this.peek() >= '0' && this.peek() <= '9') {
        this.advance();
      }
    }

    if (this.peek() === 'e' || this.peek() === 'E') {
      this.advance();
      if (this.peek() === '+' || this.peek() === '-') {
        this.advance();
      }
      if (!(this.peek() >= '0' && this.peek() <= '9')) {
        this.fail('指数部分必须包含数字');
      }
      while (this.peek() >= '0' && this.peek() <= '9') {
        this.advance();
      }
    }

    return { type: 'number', raw: this.src.slice(start, this.pos) };
  }

  private parseBoolean(): Extract<JsonAstNode, { type: 'boolean' }> {
    if (this.src.startsWith('true', this.pos)) {
      for (let i = 0; i < 4; i++) this.advance();
      return { type: 'boolean', value: true };
    }
    if (this.src.startsWith('false', this.pos)) {
      for (let i = 0; i < 5; i++) this.advance();
      return { type: 'boolean', value: false };
    }
    this.fail('无效的布尔值字面量');
  }

  private parseNull(): Extract<JsonAstNode, { type: 'null' }> {
    if (this.src.startsWith('null', this.pos)) {
      for (let i = 0; i < 4; i++) this.advance();
      return { type: 'null' };
    }
    this.fail('无效的 null 字面量');
  }
}

export function parseJsonAst(input: string): JsonParseResult {
  const parser = new JsonParser(input);
  try {
    const ast = parser.parse();
    return { ok: true, ast, nodeCount: parser.nodeCount };
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'line' in err &&
      typeof (err as JsonParseError).line === 'number' &&
      'column' in err &&
      typeof (err as JsonParseError).column === 'number'
    ) {
      return { ok: false, error: err as JsonParseError };
    }
    const firstLine = input.split(/\r?\n/)[0] ?? '';
    return {
      ok: false,
      error: {
        message: err instanceof Error ? err.message : 'JSON 解析失败',
        line: 1,
        column: 1,
        offset: 0,
        snippet: firstLine.slice(0, 120),
      },
    };
  }
}

export interface SerializeOptions {
  indent?: number | string;
  sortKeys?: 'none' | 'asc' | 'desc';
  preserveEscapes?: boolean;
  escapeUnicode?: boolean;
}

function encodeUnicode(str: string): string {
  return str.replace(/[\u007f-\uffff]/g, (ch) => {
    return '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0');
  });
}

function formatStringToken(node: Extract<JsonAstNode, { type: 'string' }>, opts: SerializeOptions): string {
  if (opts.preserveEscapes && !opts.escapeUnicode) {
    return node.raw;
  }
  const encoded = JSON.stringify(node.value);
  return opts.escapeUnicode ? encodeUnicode(encoded) : encoded;
}

function formatKeyToken(entry: JsonObjectEntry, opts: SerializeOptions): string {
  if (opts.preserveEscapes && !opts.escapeUnicode) {
    return entry.rawKey;
  }
  const encoded = JSON.stringify(entry.key);
  return opts.escapeUnicode ? encodeUnicode(encoded) : encoded;
}

export function serializeJsonAst(node: JsonAstNode, options: SerializeOptions = {}): string {
  const indentUnit =
    options.indent === undefined
      ? '  '
      : typeof options.indent === 'number'
        ? ' '.repeat(options.indent)
        : options.indent;
  const isPretty = indentUnit.length > 0;
  const sortKeys = options.sortKeys ?? 'none';

  const walk = (n: JsonAstNode, depth: number): string => {
    switch (n.type) {
      case 'null':
        return 'null';
      case 'boolean':
        return n.value ? 'true' : 'false';
      case 'number':
        return n.raw;
      case 'string':
        return formatStringToken(n, options);
      case 'array': {
        if (n.items.length === 0) return '[]';
        if (!isPretty) {
          return `[${n.items.map((item) => walk(item, depth + 1)).join(',')}]`;
        }
        const pad = indentUnit.repeat(depth + 1);
        const closePad = indentUnit.repeat(depth);
        const body = n.items.map((item) => `${pad}${walk(item, depth + 1)}`).join(',\n');
        return `[\n${body}\n${closePad}]`;
      }
      case 'object': {
        if (n.entries.length === 0) return '{}';
        const entries =
          sortKeys === 'none'
            ? n.entries
            : [...n.entries].sort((a, b) =>
                sortKeys === 'asc' ? a.key.localeCompare(b.key) : b.key.localeCompare(a.key),
              );
        if (!isPretty) {
          return `{${entries.map((e) => `${formatKeyToken(e, options)}:${walk(e.value, depth + 1)}`).join(',')}}`;
        }
        const pad = indentUnit.repeat(depth + 1);
        const closePad = indentUnit.repeat(depth);
        const body = entries
          .map((e) => `${pad}${formatKeyToken(e, options)}: ${walk(e.value, depth + 1)}`)
          .join(',\n');
        return `{\n${body}\n${closePad}}`;
      }
    }
  };

  return walk(node, 0);
}

/**
 * Parse a user-entered inline value string into a JsonAstNode.
 * Numbers, booleans, null, or valid JSON literals are parsed as typed nodes;
 * anything else is treated as a string.
 */
export function parseInlineValue(rawInput: string): JsonAstNode {
  const trimmed = rawInput.trim();
  if (trimmed === 'null') return { type: 'null' };
  if (trimmed === 'true') return { type: 'boolean', value: true };
  if (trimmed === 'false') return { type: 'boolean', value: false };
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) {
    return { type: 'number', raw: trimmed };
  }
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    const parsed = parseJsonAst(trimmed);
    if (parsed.ok) return parsed.ast;
  }
  return { type: 'string', value: rawInput, raw: JSON.stringify(rawInput) };
}

export function updateNodeAtPath(
  root: JsonAstNode,
  path: PathSegment[],
  nextNode: JsonAstNode,
  leafEntryIndex?: number,
): JsonAstNode {
  if (path.length === 0) return nextNode;
  const [head, ...rest] = path;

  if (root.type === 'object' && typeof head === 'string') {
    const useIndex = rest.length === 0 && leafEntryIndex !== undefined;
    return {
      type: 'object',
      entries: root.entries.map((entry, idx) => {
        const matched = useIndex ? idx === leafEntryIndex : entry.key === head;
        return matched
          ? { ...entry, value: updateNodeAtPath(entry.value, rest, nextNode, leafEntryIndex) }
          : entry;
      }),
    };
  }

  if (root.type === 'array' && typeof head === 'number') {
    return {
      type: 'array',
      items: root.items.map((item, idx) =>
        idx === head ? updateNodeAtPath(item, rest, nextNode, leafEntryIndex) : item,
      ),
    };
  }

  return root;
}

export function renameKeyAtPath(
  root: JsonAstNode,
  parentPath: PathSegment[],
  entryIndex: number,
  newKey: string,
): JsonAstNode {
  if (parentPath.length === 0) {
    if (root.type !== 'object') return root;
    return {
      type: 'object',
      entries: root.entries.map((entry, idx) =>
        idx === entryIndex ? { ...entry, key: newKey, rawKey: JSON.stringify(newKey) } : entry,
      ),
    };
  }

  const [head, ...rest] = parentPath;
  if (root.type === 'object' && typeof head === 'string') {
    return {
      type: 'object',
      entries: root.entries.map((entry) =>
        entry.key === head
          ? { ...entry, value: renameKeyAtPath(entry.value, rest, entryIndex, newKey) }
          : entry,
      ),
    };
  }

  if (root.type === 'array' && typeof head === 'number') {
    return {
      type: 'array',
      items: root.items.map((item, idx) =>
        idx === head ? renameKeyAtPath(item, rest, entryIndex, newKey) : item,
      ),
    };
  }

  return root;
}

export function deleteNodeAtPath(
  root: JsonAstNode,
  path: PathSegment[],
  leafEntryIndex?: number,
): JsonAstNode {
  if (path.length === 0) return root;
  const [head, ...rest] = path;

  if (rest.length === 0) {
    if (root.type === 'object' && typeof head === 'string') {
      return {
        type: 'object',
        entries: root.entries.filter((entry, idx) =>
          leafEntryIndex !== undefined ? idx !== leafEntryIndex : entry.key !== head,
        ),
      };
    }
    if (root.type === 'array' && typeof head === 'number') {
      return {
        type: 'array',
        items: root.items.filter((_, idx) => idx !== head),
      };
    }
    return root;
  }

  if (root.type === 'object' && typeof head === 'string') {
    return {
      type: 'object',
      entries: root.entries.map((entry) =>
        entry.key === head ? { ...entry, value: deleteNodeAtPath(entry.value, rest, leafEntryIndex) } : entry,
      ),
    };
  }

  if (root.type === 'array' && typeof head === 'number') {
    return {
      type: 'array',
      items: root.items.map((item, idx) =>
        idx === head ? deleteNodeAtPath(item, rest, leafEntryIndex) : item,
      ),
    };
  }

  return root;
}

export function formatJsonPath(path: PathSegment[]): string {
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') {
      return `${acc}[${seg}]`;
    }
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(seg)) {
      return `${acc}.${seg}`;
    }
    return `${acc}[${JSON.stringify(seg)}]`;
  }, '$');
}
