export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeSimilar: boolean;
  requireEachSelected: boolean;
  noLeadingSymbol?: boolean;
  customSymbols?: string;
  customExclude?: string;
}

export type StrengthLevel = 'weak' | 'fair' | 'good' | 'strong' | 'very_strong';

export interface PasswordStrength {
  bits: number;
  poolSize: number;
  level: StrengthLevel;
  label: string;
  percent: number;
}

export const DEFAULT_LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
export const DEFAULT_UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const DEFAULT_NUMBERS = '0123456789';
export const DEFAULT_SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?~';
export const SIMILAR_CHARS = new Set(['0', 'O', 'o', '1', 'I', 'l', '|']);

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 16,
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
  excludeSimilar: false,
  requireEachSelected: true,
  noLeadingSymbol: false,
  customSymbols: DEFAULT_SYMBOLS,
  customExclude: '',
};

/**
 * Unbiased cryptographically secure random integer in [0, max).
 */
function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

function cryptoShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function filterChars(chars: string, excludeSimilar: boolean, customExcludeSet: Set<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of chars) {
    if (excludeSimilar && SIMILAR_CHARS.has(ch)) continue;
    if (customExcludeSet.has(ch)) continue;
    if (!seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out;
}

export function buildCharacterPools(options: PasswordOptions): {
  groups: { kind: 'lower' | 'upper' | 'number' | 'symbol'; chars: string[] }[];
  combined: string[];
} {
  const customExcludeSet = new Set(Array.from(options.customExclude ?? ''));
  const groups: { kind: 'lower' | 'upper' | 'number' | 'symbol'; chars: string[] }[] = [];

  if (options.lowercase) {
    const c = filterChars(DEFAULT_LOWERCASE, options.excludeSimilar, customExcludeSet);
    if (c.length > 0) groups.push({ kind: 'lower', chars: c });
  }
  if (options.uppercase) {
    const c = filterChars(DEFAULT_UPPERCASE, options.excludeSimilar, customExcludeSet);
    if (c.length > 0) groups.push({ kind: 'upper', chars: c });
  }
  if (options.numbers) {
    const c = filterChars(DEFAULT_NUMBERS, options.excludeSimilar, customExcludeSet);
    if (c.length > 0) groups.push({ kind: 'number', chars: c });
  }
  if (options.symbols) {
    const src = options.customSymbols?.trim() ? options.customSymbols : DEFAULT_SYMBOLS;
    const c = filterChars(src, options.excludeSimilar, customExcludeSet);
    if (c.length > 0) groups.push({ kind: 'symbol', chars: c });
  }

  const combinedSet = new Set<string>();
  for (const g of groups) {
    for (const ch of g.chars) combinedSet.add(ch);
  }
  return { groups, combined: Array.from(combinedSet) };
}

export function estimatePasswordStrength(options: PasswordOptions): PasswordStrength {
  const length = Math.max(1, Math.min(128, Math.floor(options.length)));
  const { combined } = buildCharacterPools(options);
  const poolSize = combined.length;
  if (poolSize <= 1) {
    return { bits: 0, poolSize, level: 'weak', label: '不可用', percent: 5 };
  }

  const bits = length * Math.log2(poolSize);
  let level: StrengthLevel;
  let label: string;
  if (bits < 40) {
    level = 'weak';
    label = '较弱';
  } else if (bits < 60) {
    level = 'fair';
    label = '一般';
  } else if (bits < 80) {
    level = 'good';
    label = '良好';
  } else if (bits < 120) {
    level = 'strong';
    label = '强';
  } else {
    level = 'very_strong';
    label = '极强';
  }

  const percent = Math.min(100, Math.max(8, Math.round((bits / 128) * 100)));
  return {
    bits: Math.round(bits * 10) / 10,
    poolSize,
    level,
    label,
    percent,
  };
}

export function generatePassword(options: PasswordOptions): string {
  const length = Math.max(4, Math.min(128, Math.floor(options.length)));
  const { groups, combined } = buildCharacterPools(options);
  if (combined.length === 0) return '';

  const chars: string[] = [];

  if (options.requireEachSelected && groups.length > 0) {
    const requiredGroups = groups.slice(0, length);
    for (const g of requiredGroups) {
      chars.push(g.chars[cryptoRandomInt(g.chars.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[cryptoRandomInt(combined.length)]);
  }

  const shuffled = cryptoShuffle(chars);

  if (options.noLeadingSymbol && groups.some((g) => g.kind !== 'symbol')) {
    const symbolSet = new Set(groups.find((g) => g.kind === 'symbol')?.chars ?? []);
    if (symbolSet.has(shuffled[0])) {
      const nonSymbolIdx = shuffled.findIndex((c) => !symbolSet.has(c));
      if (nonSymbolIdx > 0) {
        const tmp = shuffled[0];
        shuffled[0] = shuffled[nonSymbolIdx];
        shuffled[nonSymbolIdx] = tmp;
      } else {
        const nonSymbolPool = groups.filter((g) => g.kind !== 'symbol').flatMap((g) => g.chars);
        if (nonSymbolPool.length > 0) {
          shuffled[0] = nonSymbolPool[cryptoRandomInt(nonSymbolPool.length)];
        }
      }
    }
  }

  return shuffled.join('');
}

export function generatePasswordBatch(options: PasswordOptions, count: number): string[] {
  const clamped = Math.max(1, Math.min(50, Math.floor(count)));
  return Array.from({ length: clamped }, () => generatePassword(options));
}

export function classifyCharType(ch: string): 'letter' | 'number' | 'symbol' {
  if (ch >= '0' && ch <= '9') return 'number';
  if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) return 'letter';
  return 'symbol';
}
