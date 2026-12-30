export interface QueryParamRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface ParsedUrlState {
  ok: boolean;
  error?: string;
  protocol: string;
  username?: string;
  password?: string;
  hostname: string;
  port: string;
  pathname: string;
  hash: string;
  params: QueryParamRow[];
}

export const SAMPLE_URL =
  'https://api.openjson.dev:8443/v2/users/search?q=%E5%BC%A0%E4%B8%89&role=admin&page=1&limit=20&sort=created_at:desc#results';

let paramSeq = 0;

export function parseUrlString(raw: string): ParsedUrlState {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      protocol: '',
      hostname: '',
      port: '',
      pathname: '',
      hash: '',
      params: [],
    };
  }

  const normalized = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(normalized);
    const params: QueryParamRow[] = [];
    url.searchParams.forEach((value, key) => {
      params.push({
        id: `qp-${++paramSeq}`,
        key,
        value,
        enabled: true,
      });
    });

    return {
      ok: true,
      protocol: url.protocol.replace(/:$/, ''),
      username: url.username,
      password: url.password,
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname,
      hash: url.hash.replace(/^#/, ''),
      params,
    };
  } catch {
    return {
      ok: false,
      error: 'URL 格式无效，请输入完整链接（例如 https://example.com/path?a=1）',
      protocol: '',
      hostname: '',
      port: '',
      pathname: '',
      hash: '',
      params: [],
    };
  }
}

export function buildUrlFromParts(parts: Omit<ParsedUrlState, 'ok' | 'error'>): string {
  const proto = parts.protocol || 'https';
  const authPart = parts.username
    ? `${parts.username}${parts.password ? `:${parts.password}` : ''}@`
    : '';
  const host = parts.hostname || 'example.com';
  const portPart = parts.port ? `:${parts.port}` : '';
  const pathPart = parts.pathname.startsWith('/') ? parts.pathname : `/${parts.pathname}`;

  const search = new URLSearchParams();
  for (const p of parts.params) {
    if (p.enabled && p.key !== '') {
      search.append(p.key, p.value);
    }
  }
  const qs = search.toString();
  const hashPart = parts.hash ? `#${parts.hash}` : '';
  return `${proto}://${authPart}${host}${portPart}${pathPart}${qs ? `?${qs}` : ''}${hashPart}`;
}

export function safeDecodeUriComponent(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}
