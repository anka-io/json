import { format as formatSqlLib, type SqlLanguage } from 'sql-formatter';

export type SqlDialect = 'sql' | 'mysql' | 'postgresql' | 'sqlite' | 'tsql';
export type SqlKeywordCase = 'upper' | 'lower' | 'preserve';

export interface SqlFormatOptions {
  dialect: SqlDialect;
  keywordCase: SqlKeywordCase;
  tabWidth: 2 | 4;
}

export interface SqlFormatResult {
  ok: boolean;
  output: string;
  error?: string;
}

export const SAMPLE_SQL = `select u.id, u.username, count(o.id) as order_count, sum(o.total_amount) as total_spent from users u left join orders o on o.user_id = u.id and o.status in ('paid','shipped') where u.is_active = 1 and u.created_at >= '2026-01-01' group by u.id, u.username having count(o.id) > 0 order by total_spent desc limit 20;`;

export function formatSqlQuery(input: string, options: SqlFormatOptions): SqlFormatResult {
  if (!input.trim()) return { ok: true, output: '' };
  try {
    const formatted = formatSqlLib(input, {
      language: options.dialect as SqlLanguage,
      keywordCase: options.keywordCase,
      tabWidth: options.tabWidth,
    });
    return { ok: true, output: formatted };
  } catch (err) {
    return {
      ok: false,
      output: '',
      error: err instanceof Error ? err.message : 'SQL 格式化失败',
    };
  }
}

export function minifySqlQuery(input: string): string {
  let out = '';
  let i = 0;
  const len = input.length;
  let pendingSpace = false;

  while (i < len) {
    const ch = input[i];
    const next = input[i + 1];

    // String literals or quoted identifiers: preserve verbatim
    if (ch === "'" || ch === '"' || ch === '`') {
      if (pendingSpace && out.length > 0) {
        out += ' ';
        pendingSpace = false;
      }
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        const cur = input[i];
        out += cur;
        if (cur === '\\' && quote !== '`' && i + 1 < len) {
          out += input[i + 1];
          i += 2;
          continue;
        }
        if (cur === quote) {
          if (input[i + 1] === quote) {
            // SQL doubled-quote escape (e.g. '')
            out += quote;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Single-line comment -- ...
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < len && input[i] !== '\n') i++;
      pendingSpace = true;
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      if (i < len) i += 2;
      pendingSpace = true;
      continue;
    }

    // Collapse unquoted whitespace to single space
    if (/\s/.test(ch)) {
      pendingSpace = true;
      i++;
      continue;
    }

    if (pendingSpace && out.length > 0) {
      if (ch !== ';' && ch !== ',' && ch !== ')') {
        out += ' ';
      }
      pendingSpace = false;
    }
    out += ch;
    i++;
  }

  return out.trim();
}
