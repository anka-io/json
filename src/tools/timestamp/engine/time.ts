export type TimestampUnit = 'auto' | 's' | 'ms';

export interface ParsedTimeResult {
  ok: boolean;
  error?: string;
  detectedUnit?: 's' | 'ms' | 'us' | 'ns' | 'date';
  epochMs?: number;
  epochSec?: number;
  isoUtc?: string;
  localFormatted?: string;
  utcFormatted?: string;
  relative?: string;
  zones?: { label: string; tz: string; formatted: string }[];
}

const COMMON_ZONES = [
  { label: '北京时间 (CST)', tz: 'Asia/Shanghai' },
  { label: '协调世界时 (UTC)', tz: 'UTC' },
  { label: '东京时间 (JST)', tz: 'Asia/Tokyo' },
  { label: '伦敦时间 (GMT/BST)', tz: 'Europe/London' },
  { label: '纽约时间 (EST/EDT)', tz: 'America/New_York' },
];

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? '__local__';
  let fmt = formatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export function formatDateInZone(ms: number, timeZone?: string): string {
  return getFormatter(timeZone).format(new Date(ms)).replace(/\//g, '-');
}

export function formatRelativeMs(targetMs: number, nowMs = Date.now()): string {
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 5) return '刚刚';
  const suffix = diffSec >= 0 ? '后' : '前';
  if (abs < 60) return `${abs} 秒${suffix}`;
  if (abs < 3600) return `${Math.floor(abs / 60)} 分钟${suffix}`;
  if (abs < 86400) return `${Math.floor(abs / 3600)} 小时${suffix}`;
  if (abs < 86400 * 30) return `${Math.floor(abs / 86400)} 天${suffix}`;
  if (abs < 86400 * 365) return `${Math.floor(abs / (86400 * 30))} 个月${suffix}`;
  return `${(abs / (86400 * 365)).toFixed(1)} 年${suffix}`;
}

export function parseTimestampOrDate(
  rawInput: string,
  unit: TimestampUnit = 'auto',
  nowMs = Date.now(),
): ParsedTimeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { ok: false };

  let ms: number;
  let detectedUnit: ParsedTimeResult['detectedUnit'] = 'date';

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    const intDigits = trimmed.replace(/^-/, '').split('.')[0].length;
    if (unit === 's') {
      ms = Math.round(num * 1000);
      detectedUnit = 's';
    } else if (unit === 'ms') {
      ms = Math.round(num);
      detectedUnit = 'ms';
    } else {
      // Auto detect by digit length
      if (intDigits <= 11) {
        ms = Math.round(num * 1000);
        detectedUnit = 's';
      } else if (intDigits <= 14) {
        ms = Math.round(num);
        detectedUnit = 'ms';
      } else if (intDigits <= 17) {
        ms = Math.round(num / 1000);
        detectedUnit = 'us';
      } else {
        ms = Math.round(num / 1_000_000);
        detectedUnit = 'ns';
      }
    }
  } else {
    // Normalize date-only "YYYY-MM-DD" and "YYYY-MM-DD HH:mm:ss" consistently as local time
    let normalized = trimmed;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      normalized = `${trimmed}T00:00:00`;
    } else if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)) {
      normalized = trimmed.replace(/\s+/, 'T');
    }
    const parsed = Date.parse(normalized);
    if (Number.isNaN(parsed)) {
      return {
        ok: false,
        error: '无法识别该时间格式，请输入 Unix 时间戳或标准日期（如 2026-12-30 16:00:00）',
      };
    }
    ms = parsed;
    detectedUnit = 'date';
  }

  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) {
    return { ok: false, error: '时间戳超出有效日期范围' };
  }

  return {
    ok: true,
    detectedUnit,
    epochMs: ms,
    epochSec: Math.floor(ms / 1000),
    isoUtc: d.toISOString(),
    localFormatted: formatDateInZone(ms),
    utcFormatted: formatDateInZone(ms, 'UTC'),
    relative: formatRelativeMs(ms, nowMs),
    zones: COMMON_ZONES.map((z) => ({
      ...z,
      formatted: formatDateInZone(ms, z.tz),
    })),
  };
}

export function batchConvertLines(text: string): { input: string; output: string; ok: boolean }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const res = parseTimestampOrDate(line, 'auto');
      if (!res.ok) return { input: line, output: '格式无效', ok: false };
      if (res.detectedUnit === 'date') {
        return {
          input: line,
          output: `秒: ${res.epochSec}  |  毫秒: ${res.epochMs}`,
          ok: true,
        };
      }
      return {
        input: line,
        output: `${res.localFormatted}  (UTC: ${res.isoUtc})`,
        ok: true,
      };
    });
}
