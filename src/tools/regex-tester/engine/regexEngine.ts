export interface RegexFlags {
  g: boolean;
  i: boolean;
  m: boolean;
  s: boolean;
  u: boolean;
}

export const DEFAULT_REGEX_FLAGS: RegexFlags = {
  g: true,
  i: false,
  m: true,
  s: false,
  u: false,
};

export interface RegexFlagMeta {
  key: keyof RegexFlags;
  label: string;
  title: string;
  desc: string;
}

export const REGEX_FLAG_LIST: RegexFlagMeta[] = [
  { key: 'g', label: 'g', title: '全局', desc: '查找全部匹配项，而非首次命中后停止 (Global)' },
  { key: 'i', label: 'i', title: '忽略大小写', desc: '匹配时不区分英文字母大小写 (Ignore Case)' },
  { key: 'm', label: 'm', title: '多行', desc: '使 ^ 和 $ 匹配每一行的行首与行尾 (Multiline)' },
  { key: 's', label: 's', title: '点通配', desc: '允许 . 匹配包括换行符在内的任意字符 (DotAll)' },
  { key: 'u', label: 'u', title: 'Unicode', desc: '启用完整 Unicode 码点与 \\p{...} 属性转义' },
];

export interface RegexMatchGroup {
  index: number;
  name?: string;
  value: string | undefined;
  start?: number;
  end?: number;
}

export interface RegexMatchItem {
  matchIndex: number;
  text: string;
  start: number;
  end: number;
  line: number;
  col: number;
  isZeroLength: boolean;
  groups: RegexMatchGroup[];
}

export interface RegexEvalResult {
  status: 'empty_pattern' | 'syntax_error' | 'ready';
  error?: string;
  redosWarning: string | null;
  matches: RegexMatchItem[];
  truncated: boolean;
  durationMs: number;
}

export interface RegexReplaceResult {
  status: 'empty_pattern' | 'syntax_error' | 'ready';
  error?: string;
  output: string;
  durationMs: number;
}

export interface ExtractMatchesOptions {
  unique?: boolean;
  format?: 'lines' | 'comma' | 'json';
  groupIndex?: number; // 0 = full match, >=1 = capture group
}

export const MAX_REGEX_MATCHES = 5000;

export const SAMPLE_REGEX_PATTERN =
  '(?<level>INFO|WARN|ERROR)\\s+\\[(?<time>\\d{2}:\\d{2}:\\d{2})\\]\\s+(?<service>[\\w-]+)';

export const SAMPLE_REGEX_TEXT = `# 生产网关实时日志片段（仅高亮命中的日志头，保留正文对比）
INFO  [09:14:02] auth-gateway: User login succeeded (uid=10482, ip=10.24.8.15)
WARN  [09:14:19] order-worker: Upstream latency high (elapsed=482ms, retry=1)
ERROR [09:14:27] payment-api: Timeout calling stripe-webhook after 3000ms
INFO  [09:15:01] cache-sync: Refreshed 1280 config keys in 42ms
ERROR [09:15:11] auth-gateway: Invalid JWT signature from 192.168.1.94
--- End of stream ---`;

export const SAMPLE_REPLACE_TEMPLATE = '[$<time>] [$<level>] $<service>';

/**
 * Detects a pasted JS-style regex literal such as `/^\d+$/gim` and splits it into
 * raw pattern + parsed flags. Returns null if the string is not a literal.
 */
export function parsePastedRegexLiteral(
  raw: string,
): { pattern: string; flags: RegexFlags; flagsStr: string } | null {
  const trimmed = raw.trim();
  if (trimmed.length < 3 || !trimmed.startsWith('/')) return null;

  // Find the last unescaped `/` that is followed only by valid JS regex flags
  const m = trimmed.match(/^\/(.+)\/([gimsuydv]*)$/);
  if (!m) return null;

  const body = m[1];
  const rawFlags = m[2];
  // Reject if body ends with an unescaped backslash (invalid literal)
  let trailingSlashes = 0;
  for (let i = body.length - 1; i >= 0 && body[i] === '\\'; i--) {
    trailingSlashes += 1;
  }
  if (trailingSlashes % 2 === 1) return null;

  const parsedFlags = parseFlagsString(rawFlags);
  return {
    pattern: body,
    flags: parsedFlags,
    flagsStr: flagsToString(parsedFlags),
  };
}

export function flagsToString(flags: RegexFlags): string {
  let out = '';
  if (flags.g) out += 'g';
  if (flags.i) out += 'i';
  if (flags.m) out += 'm';
  if (flags.s) out += 's';
  if (flags.u) out += 'u';
  return out;
}

export function parseFlagsString(raw: string): RegexFlags {
  return {
    g: raw.includes('g'),
    i: raw.includes('i'),
    m: raw.includes('m'),
    s: raw.includes('s'),
    u: raw.includes('u'),
  };
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

const SUPPORTS_INDICES_FLAG = (() => {
  try {
    // eslint-disable-next-line no-new
    new RegExp('', 'd');
    return true;
  } catch {
    return false;
  }
})();

/**
 * Parses capturing group names in left-to-right order directly from a regex pattern.
 * Handles escapes, character classes `[...]`, and non-capturing/assertion groups.
 */
export function extractGroupNames(pattern: string): Map<number, string> {
  const names = new Map<number, string>();
  let groupIndex = 0;
  let inCharClass = false;

  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (inCharClass) {
      if (ch === ']') inCharClass = false;
      continue;
    }
    if (ch === '[') {
      inCharClass = true;
      continue;
    }
    if (ch === '(') {
      if (pattern[i + 1] === '?') {
        // Named capturing group: (?<name>...)
        // Exclude lookbehind: (?<=...) and (?<!...)
        if (
          pattern[i + 2] === '<' &&
          pattern[i + 3] !== '=' &&
          pattern[i + 3] !== '!'
        ) {
          const closeIdx = pattern.indexOf('>', i + 3);
          if (closeIdx > i + 3) {
            groupIndex += 1;
            names.set(groupIndex, pattern.slice(i + 3, closeIdx));
            i = closeIdx;
          }
        }
        // All other (?...) constructs are non-capturing or assertions
      } else {
        groupIndex += 1;
      }
    }
  }

  return names;
}

/**
 * Lightweight static heuristic detector for classic ReDoS patterns such as
 * nested quantifiers `(a+)+`, `(\w*)*`, `(.+){2,}` or repeated wildcard runs `.*.*`.
 */
export function detectReDoSRisk(pattern: string): string | null {
  if (!pattern || pattern.length < 4) return null;

  // Replace escaped chars and character classes with neutral tokens
  let simplified = '';
  let inCharClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\') {
      if (!inCharClass) simplified += 'x';
      i += 1;
      continue;
    }
    if (inCharClass) {
      if (ch === ']') {
        inCharClass = false;
        simplified += 'x';
      }
      continue;
    }
    if (ch === '[') {
      inCharClass = true;
      continue;
    }
    simplified += ch;
  }

  const isQuantifierAt = (str: string, pos: number): boolean => {
    if (pos >= str.length) return false;
    const c = str[pos];
    if (c === '+' || c === '*') return true;
    if (c === '{') {
      const m = str.slice(pos).match(/^\{(\d+)(,(\d*))?\}/);
      if (!m) return false;
      const min = Number(m[1]);
      const hasComma = Boolean(m[2]);
      const max = m[3] ? Number(m[3]) : Infinity;
      return hasComma ? max > 1 : min > 1;
    }
    return false;
  };

  // Track group stack to see if any group contains an unbounded quantifier AND is itself quantified
  const stack: Array<{ start: number; hasQuantifier: boolean; hasAlternation: boolean }> = [];

  for (let i = 0; i < simplified.length; i++) {
    const ch = simplified[i];
    if (ch === '(') {
      stack.push({ start: i, hasQuantifier: false, hasAlternation: false });
      continue;
    }
    if (ch === '|' && stack.length > 0) {
      stack[stack.length - 1].hasAlternation = true;
      continue;
    }
    if ((ch === '+' || ch === '*') && stack.length > 0) {
      // Ignore lazy modifier `?` and group header `(?`
      if (i > 0 && simplified[i - 1] !== '(' && simplified[i - 1] !== '?') {
        stack[stack.length - 1].hasQuantifier = true;
      }
      continue;
    }
    if (ch === '{' && stack.length > 0) {
      const m = simplified.slice(i).match(/^\{(\d+),(\d*)\}/);
      if (m) {
        const max = m[2] ? Number(m[2]) : Infinity;
        if (max > 1) {
          stack[stack.length - 1].hasQuantifier = true;
        }
      }
      continue;
    }
    if (ch === ')' && stack.length > 0) {
      const group = stack.pop()!;
      const followedByQuantifier = isQuantifierAt(simplified, i + 1);
      if (followedByQuantifier && group.hasQuantifier) {
        return '检测到嵌套量词（如 (a+)+），在大文本未命中时可能触发指数级回溯（ReDoS）风险';
      }
      if (followedByQuantifier && group.hasAlternation) {
        const inner = simplified.slice(group.start + 1, i).replace(/^\?:|^\?<[^>]+>/, '');
        const branches = inner.split('|').filter(Boolean);
        if (branches.length >= 2) {
          const uniqueBranches = new Set(branches);
          if (uniqueBranches.size < branches.length) {
            return '检测到重复分支叠加量词（如 (a|a)+），可能引发严重回溯性能问题';
          }
          // Prefix overlap check like (a|aa)+
          for (let a = 0; a < branches.length; a++) {
            for (let b = a + 1; b < branches.length; b++) {
              if (
                branches[a].length > 0 &&
                branches[b].length > 0 &&
                (branches[a].startsWith(branches[b]) || branches[b].startsWith(branches[a]))
              ) {
                return '检测到重叠分支叠加量词（如 (a|aa)+），在长输入下可能引发回溯卡顿';
              }
            }
          }
        }
      }
      if (stack.length > 0 && (group.hasQuantifier || followedByQuantifier)) {
        stack[stack.length - 1].hasQuantifier = true;
      }
    }
  }

  // Adjacent unbounded wildcards like `.*.*` or `.+.+`
  if (/(\.[*+]\??){2,}/.test(simplified)) {
    return '检测到连续通配量词（如 .*.*），在长文本下可能导致多余回溯';
  }

  return null;
}

function buildLineStarts(text: string): number[] {
  const starts: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function offsetToLineCol(lineStarts: number[], offset: number): { line: number; col: number } {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const lineIdx = Math.max(0, hi);
  return {
    line: lineIdx + 1,
    col: offset - lineStarts[lineIdx] + 1,
  };
}

function advanceZeroLengthIndex(text: string, index: number, unicode: boolean): number {
  if (unicode && index < text.length) {
    const cp = text.codePointAt(index);
    if (cp !== undefined && cp > 0xffff) {
      return index + 2;
    }
  }
  return index + 1;
}

type RegExpExecArrayWithIndices = RegExpExecArray & {
  indices?: Array<[number, number] | undefined> & {
    groups?: Record<string, [number, number] | undefined>;
  };
};

function buildRegExp(pattern: string, flagsStr: string, withIndices: boolean): RegExp {
  if (withIndices && SUPPORTS_INDICES_FLAG) {
    try {
      return new RegExp(pattern, `${flagsStr}d`);
    } catch {
      // Fallback below so authentic syntax error is reported cleanly
    }
  }
  return new RegExp(pattern, flagsStr);
}

export function evaluateRegex(
  pattern: string,
  flags: RegexFlags,
  text: string,
  maxMatches: number = MAX_REGEX_MATCHES,
): RegexEvalResult {
  const t0 = nowMs();

  if (!pattern) {
    return {
      status: 'empty_pattern',
      redosWarning: null,
      matches: [],
      truncated: false,
      durationMs: 0,
    };
  }

  const flagsStr = flagsToString(flags);
  let regex: RegExp;
  try {
    regex = buildRegExp(pattern, flagsStr, true);
  } catch (err) {
    return {
      status: 'syntax_error',
      error: err instanceof Error ? err.message : '正则表达式语法错误',
      redosWarning: null,
      matches: [],
      truncated: false,
      durationMs: nowMs() - t0,
    };
  }

  const redosWarning = detectReDoSRisk(pattern);
  const groupNames = extractGroupNames(pattern);
  const lineStarts = buildLineStarts(text);
  const matches: RegexMatchItem[] = [];
  let truncated = false;

  const pushMatch = (m: RegExpExecArrayWithIndices) => {
    const start = m.index;
    const matchedText = m[0];
    const end = start + matchedText.length;
    const { line, col } = offsetToLineCol(lineStarts, start);
    const groups: RegexMatchGroup[] = [];

    for (let gi = 1; gi < m.length; gi++) {
      const idxRange = m.indices?.[gi];
      groups.push({
        index: gi,
        name: groupNames.get(gi),
        value: m[gi],
        start: idxRange ? idxRange[0] : undefined,
        end: idxRange ? idxRange[1] : undefined,
      });
    }

    matches.push({
      matchIndex: matches.length,
      text: matchedText,
      start,
      end,
      line,
      col,
      isZeroLength: matchedText.length === 0,
      groups,
    });
  };

  if (flags.g) {
    while (true) {
      const m = regex.exec(text) as RegExpExecArrayWithIndices | null;
      if (!m) break;

      if (matches.length >= maxMatches) {
        truncated = true;
        break;
      }

      pushMatch(m);

      if (m[0].length === 0) {
        const nextIdx = advanceZeroLengthIndex(text, regex.lastIndex, flags.u);
        if (nextIdx > text.length) break;
        regex.lastIndex = nextIdx;
      }
    }
  } else {
    const m = regex.exec(text) as RegExpExecArrayWithIndices | null;
    if (m) {
      pushMatch(m);
    }
  }

  return {
    status: 'ready',
    redosWarning,
    matches,
    truncated,
    durationMs: nowMs() - t0,
  };
}

/**
 * Unescapes common whitespace escape sequences (\n, \r, \t, \\) in a replacement template
 * while keeping regex replacement tokens ($&, $1, $<name>, $$) untouched.
 */
export function unescapeReplacementTemplate(template: string): string {
  let out = '';
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (ch === '\\' && i + 1 < template.length) {
      const next = template[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 1;
        continue;
      }
      if (next === 'r') {
        out += '\r';
        i += 1;
        continue;
      }
      if (next === 't') {
        out += '\t';
        i += 1;
        continue;
      }
      if (next === '\\') {
        out += '\\';
        i += 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function evaluateReplace(
  pattern: string,
  flags: RegexFlags,
  text: string,
  replacement: string,
  interpretEscapes: boolean = true,
): RegexReplaceResult {
  const t0 = nowMs();

  if (!pattern) {
    return {
      status: 'empty_pattern',
      output: text,
      durationMs: 0,
    };
  }

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flagsToString(flags));
  } catch (err) {
    return {
      status: 'syntax_error',
      error: err instanceof Error ? err.message : '正则表达式语法错误',
      output: '',
      durationMs: nowMs() - t0,
    };
  }

  const resolvedReplacement = interpretEscapes
    ? unescapeReplacementTemplate(replacement)
    : replacement;
  const output = text.replace(regex, resolvedReplacement);

  return {
    status: 'ready',
    output,
    durationMs: nowMs() - t0,
  };
}

export function extractMatches(
  matches: RegexMatchItem[],
  options: ExtractMatchesOptions = {},
): string {
  const { unique = false, format = 'lines', groupIndex = 0 } = options;

  let items = matches
    .map((m) => {
      if (groupIndex === 0) return m.text;
      const g = m.groups.find((item) => item.index === groupIndex);
      return g?.value;
    })
    .filter((v): v is string => v !== undefined);

  if (unique) {
    items = Array.from(new Set(items));
  }

  if (format === 'json') {
    return JSON.stringify(items, null, 2);
  }
  if (format === 'comma') {
    return items.join(', ');
  }
  return items.join('\n');
}
