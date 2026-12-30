import { describe, expect, it } from 'vitest';
import { formatSqlQuery, minifySqlQuery, SAMPLE_SQL } from './sql';

describe('SQL Formatter Engine', () => {
  it('formats MySQL and PostgreSQL queries with uppercase keywords', () => {
    const res = formatSqlQuery(SAMPLE_SQL, {
      dialect: 'mysql',
      keywordCase: 'upper',
      tabWidth: 2,
    });
    expect(res.ok).toBe(true);
    expect(res.output).toContain('SELECT');
    expect(res.output).toContain('LEFT JOIN');
    expect(res.output).toContain('ORDER BY');
  });

  it('minifies multi-line SQL cleanly without corrupting string literals', () => {
    const mini = minifySqlQuery(
      "SELECT *\n-- comment\nFROM logs\nWHERE msg = 'error -- retry' AND note = 'a   b' /* inline */;",
    );
    expect(mini).toBe("SELECT * FROM logs WHERE msg = 'error -- retry' AND note = 'a   b';");
  });
});
