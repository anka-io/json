export interface NormalizedImageData {
  ok: boolean;
  dataUrl: string;
  pureBase64: string;
  mime: string;
  ext: string;
  estimatedBytes: number;
  error?: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'image/tiff': 'tiff',
};

function detectMimeFromRawBase64(b64: string): string {
  if (b64.startsWith('iVBORw0KGgo')) return 'image/png';
  if (b64.startsWith('/9j/')) return 'image/jpeg';
  if (b64.startsWith('R0lGOD')) return 'image/gif';
  if (b64.startsWith('UklGR')) return 'image/webp';
  if (b64.startsWith('PHN2Zy') || b64.startsWith('PD94bW')) return 'image/svg+xml';
  if (b64.startsWith('Qk')) return 'image/bmp';
  return 'image/png';
}

export function normalizeImageBase64(raw: string): NormalizedImageData {
  let trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, dataUrl: '', pureBase64: '', mime: '', ext: 'png', estimatedBytes: 0 };
  }

  // Extract data URL if pasted inside <img src="..."> or CSS url("...")
  const embeddedDataUrl = trimmed.match(/data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)/);
  if (embeddedDataUrl) {
    trimmed = `data:${embeddedDataUrl[1]};base64,${embeddedDataUrl[2]}`;
  }

  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  let mime: string;
  let pureBase64: string;

  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    pureBase64 = dataUrlMatch[2].replace(/\s+/g, '');
  } else {
    pureBase64 = trimmed.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(pureBase64) || pureBase64.length < 16) {
      return {
        ok: false,
        dataUrl: '',
        pureBase64: '',
        mime: '',
        ext: 'png',
        estimatedBytes: 0,
        error: '请输入有效的图片 Data URL（data:image/...;base64,...）或纯 Base64 字符串',
      };
    }
    mime = detectMimeFromRawBase64(pureBase64);
  }

  const padding = pureBase64.endsWith('==') ? 2 : pureBase64.endsWith('=') ? 1 : 0;
  const estimatedBytes = Math.max(0, Math.floor((pureBase64.length * 3) / 4) - padding);
  const ext = MIME_TO_EXT[mime] ?? 'png';

  return {
    ok: true,
    dataUrl: `data:${mime};base64,${pureBase64}`,
    pureBase64,
    mime,
    ext,
    estimatedBytes,
  };
}

export function formatImageOutput(
  data: NormalizedImageData,
  mode: 'dataurl' | 'raw' | 'html' | 'css',
): string {
  if (!data.ok) return '';
  switch (mode) {
    case 'dataurl':
      return data.dataUrl;
    case 'raw':
      return data.pureBase64;
    case 'html':
      return `<img src="${data.dataUrl}" alt="image" />`;
    case 'css':
      return `background-image: url("${data.dataUrl}");`;
  }
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140" viewBox="0 0 240 140"><rect width="240" height="140" rx="16" fill="#00b96b"/><text x="120" y="78" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="28" font-weight="700">{ OpenJson }</text></svg>`;

export const SAMPLE_IMAGE_DATA_URL = `data:image/svg+xml;base64,${btoa(SAMPLE_SVG)}`;
