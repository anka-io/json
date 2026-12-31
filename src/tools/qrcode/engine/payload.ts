export type QrTemplateId = 'text' | 'wifi' | 'vcard' | 'email';
export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';

export interface WifiPayloadInput {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden?: boolean;
}

export interface VCardPayloadInput {
  fullName: string;
  phone: string;
  email: string;
  org: string;
  title: string;
  url: string;
}

export interface EmailPayloadInput {
  to: string;
  subject: string;
  body: string;
}

export interface DecodedField {
  label: string;
  value: string;
  sensitive?: boolean;
}

export interface ParsedDecodedPayload {
  kind: 'url' | 'wifi' | 'vcard' | 'email' | 'text';
  kindLabel: string;
  raw: string;
  safeUrl?: string;
  fields: DecodedField[];
}

export const SAMPLE_QR_URL = 'https://json.997185.xyz';

export const SAMPLE_WIFI_INPUT: WifiPayloadInput = {
  ssid: 'OpenJson-Office-5G',
  password: 'Dev@2026#Secure',
  encryption: 'WPA',
  hidden: false,
};

export const SAMPLE_VCARD_INPUT: VCardPayloadInput = {
  fullName: '林青',
  phone: '+86 138-0013-8000',
  email: 'dev@openjson.local',
  org: 'OpenJson 开源社区',
  title: '前端工程师',
  url: 'https://json.997185.xyz',
};

export const SAMPLE_EMAIL_INPUT: EmailPayloadInput = {
  to: 'hello@openjson.local',
  subject: 'OpenJson 工具反馈',
  body: '你好，我在使用 OpenJson 二维码工具时想分享一条建议：',
};

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

function unescapeWifiField(value: string): string {
  return value.replace(/\\([\\;,:"])/g, '$1');
}

export function buildWifiPayload(input: WifiPayloadInput): string {
  const ssid = input.ssid.trim();
  if (!ssid) return '';
  const enc = input.encryption;
  const parts = [`T:${enc}`, `S:${escapeWifiField(ssid)}`];
  if (enc !== 'nopass' && input.password) {
    parts.push(`P:${escapeWifiField(input.password)}`);
  }
  if (input.hidden) {
    parts.push('H:true');
  }
  return `WIFI:${parts.join(';')};;`;
}

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildVCardPayload(input: VCardPayloadInput): string {
  const name = input.fullName.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  const org = input.org.trim();
  const title = input.title.trim();
  const url = input.url.trim();

  if (!name && !phone && !email && !org && !title && !url) return '';

  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  if (name) {
    lines.push(`FN:${escapeVCardText(name)}`);
    lines.push(`N:;${escapeVCardText(name)};;;`);
  }
  if (org) lines.push(`ORG:${escapeVCardText(org)}`);
  if (title) lines.push(`TITLE:${escapeVCardText(title)}`);
  if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
  if (email) lines.push(`EMAIL:${email}`);
  if (url) lines.push(`URL:${url}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export function buildEmailPayload(input: EmailPayloadInput): string {
  const to = input.to.trim();
  if (!to) return '';
  const params = new URLSearchParams();
  if (input.subject.trim()) params.set('subject', input.subject.trim());
  if (input.body.trim()) params.set('body', input.body.trim());
  const qs = params.toString();
  return qs ? `mailto:${to}?${qs}` : `mailto:${to}`;
}

function parseWifiString(raw: string): DecodedField[] {
  const body = raw.slice(5).replace(/;;$/, '');
  const fields: DecodedField[] = [];
  // Split on unescaped semicolons
  const tokens: string[] = [];
  let current = '';
  let escaped = false;
  for (const ch of body) {
    if (escaped) {
      current += `\\${ch}`;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === ';') {
      if (current) tokens.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);

  for (const tok of tokens) {
    const colon = tok.indexOf(':');
    if (colon === -1) continue;
    const key = tok.slice(0, colon).toUpperCase();
    const val = unescapeWifiField(tok.slice(colon + 1));
    if (key === 'S') fields.push({ label: 'WiFi 名称 (SSID)', value: val });
    else if (key === 'P') fields.push({ label: '密码', value: val, sensitive: true });
    else if (key === 'T') {
      const encLabel = val === 'nopass' ? '无密码（开放）' : val;
      fields.push({ label: '加密方式', value: encLabel });
    } else if (key === 'H' && val.toLowerCase() === 'true') {
      fields.push({ label: '隐藏网络', value: '是' });
    }
  }
  return fields;
}

function parseVCardString(raw: string): DecodedField[] {
  const fields: DecodedField[] = [];
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const keyPart = line.slice(0, idx).toUpperCase();
    const value = line.slice(idx + 1).trim();
    if (!value) continue;
    if (keyPart === 'FN') fields.push({ label: '姓名', value });
    else if (keyPart.startsWith('TEL')) fields.push({ label: '电话', value });
    else if (keyPart.startsWith('EMAIL')) fields.push({ label: '邮箱', value });
    else if (keyPart.startsWith('ORG')) fields.push({ label: '公司/组织', value });
    else if (keyPart.startsWith('TITLE')) fields.push({ label: '职位', value });
    else if (keyPart.startsWith('URL')) fields.push({ label: '网址', value });
  }
  return fields;
}

function parseMailtoString(raw: string): DecodedField[] {
  const fields: DecodedField[] = [];
  const rest = raw.slice(7);
  const qIdx = rest.indexOf('?');
  const to = decodeURIComponent(qIdx === -1 ? rest : rest.slice(0, qIdx));
  if (to) fields.push({ label: '收件人', value: to });
  if (qIdx !== -1) {
    const params = new URLSearchParams(rest.slice(qIdx + 1));
    const subject = params.get('subject');
    const body = params.get('body');
    if (subject) fields.push({ label: '主题', value: subject });
    if (body) fields.push({ label: '正文', value: body });
  }
  return fields;
}

export function parseDecodedPayload(raw: string): ParsedDecodedPayload {
  const trimmed = raw.trim();
  if (/^WIFI:/i.test(trimmed)) {
    return {
      kind: 'wifi',
      kindLabel: 'WiFi 配置',
      raw,
      fields: parseWifiString(trimmed),
    };
  }
  if (/^BEGIN:VCARD/i.test(trimmed)) {
    return {
      kind: 'vcard',
      kindLabel: '电子名片 (vCard)',
      raw,
      fields: parseVCardString(trimmed),
    };
  }
  if (/^mailto:/i.test(trimmed)) {
    return {
      kind: 'email',
      kindLabel: '电子邮件',
      raw,
      fields: parseMailtoString(trimmed),
    };
  }
  try {
    const parsedUrl = new URL(trimmed);
    if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
      return {
        kind: 'url',
        kindLabel: '网址链接',
        raw,
        safeUrl: parsedUrl.href,
        fields: [
          { label: '协议', value: parsedUrl.protocol.replace(/:$/, '').toUpperCase() },
          { label: '主机', value: parsedUrl.host },
          ...(parsedUrl.pathname !== '/' ? [{ label: '路径', value: parsedUrl.pathname }] : []),
        ],
      };
    }
  } catch {
    // plain text
  }

  return {
    kind: 'text',
    kindLabel: '纯文本',
    raw,
    fields: [],
  };
}
