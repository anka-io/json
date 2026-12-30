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
  return input
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
