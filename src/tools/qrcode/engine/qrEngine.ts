import { encode, QrCodeDataType, type QrCodeGenerateResult } from 'uqr';

export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';
export type QrModuleStyle = 'square' | 'rounded';
export type QrExportSize = 256 | 512 | 1024 | 2048;
export type QrTerminalMode = 'unicode' | 'ascii';

export interface QrRenderOptions {
  ecc: QrEccLevel;
  quietZone: boolean;
  margin: number;
  fgColor: string;
  bgColor: string;
  moduleStyle: QrModuleStyle;
  logoDataUrl?: string | null;
  logoScale?: number;
}

export interface QrMatrixResult {
  status: 'empty' | 'error' | 'ready';
  error?: string;
  byteLength: number;
  matrix?: QrCodeGenerateResult;
  effectiveMargin: number;
}

export interface ContrastCheckResult {
  valid: boolean;
  ratio: number;
  isLowContrast: boolean;
  isInverted: boolean;
}

export const DEFAULT_QR_OPTIONS: QrRenderOptions = {
  ecc: 'M',
  quietZone: true,
  margin: 4,
  fgColor: '#0f172a',
  bgColor: '#ffffff',
  moduleStyle: 'square',
  logoDataUrl: null,
  logoScale: 0.2,
};

export const QR_EXPORT_SIZES: QrExportSize[] = [256, 512, 1024, 2048];

export function normalizeHexColor(input: string, fallback: string): string {
  const cleaned = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHexColor(hex, '');
  if (!norm) return null;
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeColorContrast(fgHex: string, bgHex: string): ContrastCheckResult {
  const fgRgb = hexToRgb(fgHex);
  const bgRgb = hexToRgb(bgHex);
  if (!fgRgb || !bgRgb) {
    return { valid: false, ratio: 1, isLowContrast: true, isInverted: false };
  }
  const lumFg = relativeLuminance(fgRgb);
  const lumBg = relativeLuminance(bgRgb);
  const lighter = Math.max(lumFg, lumBg);
  const darker = Math.min(lumFg, lumBg);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return {
    valid: true,
    ratio: Math.round(ratio * 100) / 100,
    isLowContrast: ratio < 3,
    isInverted: lumFg > lumBg,
  };
}

export function generateQrMatrix(
  text: string,
  options: Pick<QrRenderOptions, 'ecc' | 'quietZone' | 'margin'>,
): QrMatrixResult {
  if (!text) {
    return { status: 'empty', byteLength: 0, effectiveMargin: options.quietZone ? options.margin : 0 };
  }

  const byteLength = new TextEncoder().encode(text).length;
  const effectiveMargin = options.quietZone ? Math.max(1, Math.min(8, Math.round(options.margin))) : 0;

  try {
    const matrix = encode(text, {
      ecc: options.ecc,
      border: effectiveMargin,
    });
    return {
      status: 'ready',
      byteLength,
      matrix,
      effectiveMargin,
    };
  } catch {
    return {
      status: 'error',
      byteLength,
      effectiveMargin,
      error: `内容长度（${byteLength} 字节）超出二维码当前容错等级（${options.ecc}）的最大容量，请精简内容或降低容错率`,
    };
  }
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildLogoLayout(size: number, effectiveMargin: number, logoScale: number) {
  const innerSize = Math.max(1, size - effectiveMargin * 2);
  const clampedScale = Math.max(0.14, Math.min(0.28, logoScale));
  const boxSize = innerSize * clampedScale;
  const pad = Math.max(0.45, boxSize * 0.14);
  const bgSize = boxSize + pad * 2;
  const bgPos = (size - bgSize) / 2;
  const imgPos = (size - boxSize) / 2;
  return {
    bgPos,
    bgSize,
    bgRadius: bgSize * 0.22,
    imgPos,
    imgSize: boxSize,
    imgRadius: boxSize * 0.16,
  };
}

export function renderQrSvg(
  matrix: QrCodeGenerateResult,
  options: QrRenderOptions,
  effectiveMargin = options.quietZone ? options.margin : 0,
): string {
  const { size, data, types } = matrix;
  const fg = normalizeHexColor(options.fgColor, '#0f172a');
  const bg = normalizeHexColor(options.bgColor, '#ffffff');
  const hasLogo = Boolean(options.logoDataUrl);
  const logoLayout = hasLogo
    ? buildLogoLayout(size, effectiveMargin, options.logoScale ?? 0.2)
    : null;

  const isInsideLogo = (x: number, y: number): boolean => {
    if (!logoLayout) return false;
    const cx = x + 0.5;
    const cy = y + 0.5;
    return (
      cx >= logoLayout.bgPos &&
      cx <= logoLayout.bgPos + logoLayout.bgSize &&
      cy >= logoLayout.bgPos &&
      cy <= logoLayout.bgPos + logoLayout.bgSize
    );
  };

  let modulesMarkup = '';

  if (options.moduleStyle === 'rounded') {
    const parts: string[] = [];
    const finderPathParts: string[] = [];
    for (let y = 0; y < size; y++) {
      let runStart = -1;
      for (let x = 0; x <= size; x++) {
        const isDark = x < size && data[y][x] && !isInsideLogo(x, y);
        const isFinder = isDark && types[y]?.[x] === QrCodeDataType.Position;

        if (isFinder) {
          if (runStart === -1) runStart = x;
        } else {
          if (runStart !== -1) {
            const w = x - runStart;
            finderPathParts.push(`M${runStart} ${y}h${w}v1h-${w}z`);
            runStart = -1;
          }
          if (isDark) {
            parts.push(
              `<rect x="${(x + 0.06).toFixed(2)}" y="${(y + 0.06).toFixed(2)}" width="0.88" height="0.88" rx="0.34" ry="0.34"/>`,
            );
          }
        }
      }
    }
    const finderTag =
      finderPathParts.length > 0
        ? `<path d="${finderPathParts.join('')}" fill="${fg}" shape-rendering="crispEdges"/>`
        : '';
    const dotsTag = parts.length > 0 ? `<g fill="${fg}">${parts.join('')}</g>` : '';
    modulesMarkup = `${finderTag}${dotsTag}`;
  } else {
    // Merge contiguous horizontal dark runs into a single crisp SVG path
    const pathParts: string[] = [];
    for (let y = 0; y < size; y++) {
      let runStart = -1;
      for (let x = 0; x <= size; x++) {
        const isDark = x < size && data[y][x] && !isInsideLogo(x, y);
        if (isDark) {
          if (runStart === -1) runStart = x;
        } else if (runStart !== -1) {
          const w = x - runStart;
          pathParts.push(`M${runStart} ${y}h${w}v1h-${w}z`);
          runStart = -1;
        }
      }
    }
    modulesMarkup = `<path d="${pathParts.join('')}" fill="${fg}" shape-rendering="crispEdges"/>`;
  }

  let defsMarkup = '';
  let logoMarkup = '';
  if (hasLogo && logoLayout && options.logoDataUrl) {
    const clipId = 'qr-logo-clip';
    defsMarkup = `<defs><clipPath id="${clipId}"><rect x="${logoLayout.imgPos.toFixed(2)}" y="${logoLayout.imgPos.toFixed(2)}" width="${logoLayout.imgSize.toFixed(2)}" height="${logoLayout.imgSize.toFixed(2)}" rx="${logoLayout.imgRadius.toFixed(2)}" ry="${logoLayout.imgRadius.toFixed(2)}"/></clipPath></defs>`;
    logoMarkup =
      `<rect x="${logoLayout.bgPos.toFixed(2)}" y="${logoLayout.bgPos.toFixed(2)}" width="${logoLayout.bgSize.toFixed(2)}" height="${logoLayout.bgSize.toFixed(2)}" rx="${logoLayout.bgRadius.toFixed(2)}" ry="${logoLayout.bgRadius.toFixed(2)}" fill="${bg}"/>` +
      `<image href="${escapeXmlAttr(options.logoDataUrl)}" x="${logoLayout.imgPos.toFixed(2)}" y="${logoLayout.imgPos.toFixed(2)}" width="${logoLayout.imgSize.toFixed(2)}" height="${logoLayout.imgSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" role="img" aria-label="QR Code">${defsMarkup}<rect width="${size}" height="${size}" fill="${bg}"/>${modulesMarkup}${logoMarkup}</svg>`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Logo 图片加载失败'));
    img.src = src;
  });
}

export async function renderQrToCanvas(
  matrix: QrCodeGenerateResult,
  options: QrRenderOptions,
  exportSize: QrExportSize,
  effectiveMargin = options.quietZone ? options.margin : 0,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = exportSize;
  canvas.height = exportSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器 Canvas 上下文不可用');

  const { size, data, types } = matrix;
  const fg = normalizeHexColor(options.fgColor, '#0f172a');
  const bg = normalizeHexColor(options.bgColor, '#ffffff');
  const cell = exportSize / size;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, exportSize, exportSize);

  const hasLogo = Boolean(options.logoDataUrl);
  const logoLayout = hasLogo
    ? buildLogoLayout(size, effectiveMargin, options.logoScale ?? 0.2)
    : null;

  const isInsideLogo = (x: number, y: number): boolean => {
    if (!logoLayout) return false;
    const cx = x + 0.5;
    const cy = y + 0.5;
    return (
      cx >= logoLayout.bgPos &&
      cx <= logoLayout.bgPos + logoLayout.bgSize &&
      cy >= logoLayout.bgPos &&
      cy <= logoLayout.bgPos + logoLayout.bgSize
    );
  };

  ctx.fillStyle = fg;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!data[y][x] || isInsideLogo(x, y)) continue;
      const isFinder = types[y]?.[x] === QrCodeDataType.Position;
      if (options.moduleStyle === 'rounded' && !isFinder) {
        const inset = cell * 0.06;
        const w = cell * 0.88;
        drawRoundedRect(ctx, x * cell + inset, y * cell + inset, w, w, cell * 0.34);
        ctx.fill();
      } else {
        const px = Math.floor(x * cell);
        const py = Math.floor(y * cell);
        const pw = Math.ceil((x + 1) * cell) - px;
        const ph = Math.ceil((y + 1) * cell) - py;
        ctx.fillRect(px, py, pw, ph);
      }
    }
  }

  if (hasLogo && logoLayout && options.logoDataUrl) {
    try {
      const img = await loadImage(options.logoDataUrl);
      ctx.fillStyle = bg;
      drawRoundedRect(
        ctx,
        logoLayout.bgPos * cell,
        logoLayout.bgPos * cell,
        logoLayout.bgSize * cell,
        logoLayout.bgSize * cell,
        logoLayout.bgRadius * cell,
      );
      ctx.fill();

      ctx.save();
      drawRoundedRect(
        ctx,
        logoLayout.imgPos * cell,
        logoLayout.imgPos * cell,
        logoLayout.imgSize * cell,
        logoLayout.imgSize * cell,
        logoLayout.imgRadius * cell,
      );
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        img,
        logoLayout.imgPos * cell,
        logoLayout.imgPos * cell,
        logoLayout.imgSize * cell,
        logoLayout.imgSize * cell,
      );
      ctx.restore();
    } catch {
      // Fallback gracefully without logo if image fails to decode
    }
  }

  return canvas;
}

export async function exportQrRasterBlob(
  matrix: QrCodeGenerateResult,
  options: QrRenderOptions,
  exportSize: QrExportSize,
  format: 'png' | 'jpeg',
  effectiveMargin = options.quietZone ? options.margin : 0,
): Promise<Blob> {
  const canvas = await renderQrToCanvas(matrix, options, exportSize, effectiveMargin);
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('导出图片失败'));
      },
      mime,
      format === 'jpeg' ? 0.95 : undefined,
    );
  });
}

export function renderQrTerminal(
  matrix: QrCodeGenerateResult,
  mode: QrTerminalMode = 'unicode',
  invert = false,
): string {
  const { size, data } = matrix;
  const isDark = (y: number, x: number): boolean => {
    const raw = y < size && x < size ? data[y][x] : false;
    return invert ? !raw : raw;
  };

  if (mode === 'ascii') {
    const lines: string[] = [];
    for (let y = 0; y < size; y++) {
      let line = '';
      for (let x = 0; x < size; x++) {
        line += isDark(y, x) ? '##' : '  ';
      }
      lines.push(line);
    }
    return lines.join('\n');
  }

  // Compact Unicode half-block rendering (2 matrix rows per terminal line)
  const lines: string[] = [];
  for (let y = 0; y < size; y += 2) {
    let line = '';
    for (let x = 0; x < size; x++) {
      const top = isDark(y, x);
      const bottom = y + 1 < size ? isDark(y + 1, x) : invert;
      if (top && bottom) line += '█';
      else if (top) line += '▀';
      else if (bottom) line += '▄';
      else line += ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}
