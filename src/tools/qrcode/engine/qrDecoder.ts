export interface QrDecodeResult {
  ok: boolean;
  text?: string;
  version?: number;
  error?: string;
}

export const MAX_DECODE_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_DECODE_DIMENSION = 2048;

export async function decodeQrFromImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<QrDecodeResult> {
  const mod = await import('jsqr');
  const jsQR = mod.default;
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  if (!result) {
    return {
      ok: false,
      error: '未在图片中检测到有效二维码，请确认二维码清晰、完整且有适当留白',
    };
  }

  // Prefer lossless UTF-8 decoding from binaryData when valid UTF-8 (fixes Chinese/Emoji without ECI)
  let decodedText = result.data;
  if (result.binaryData && result.binaryData.length > 0) {
    try {
      decodedText = new TextDecoder('utf-8', { fatal: true }).decode(
        new Uint8Array(result.binaryData),
      );
    } catch {
      decodedText = result.data;
    }
  }

  return {
    ok: true,
    text: decodedText,
    version: result.version,
  };
}

export async function decodeQrFromFile(
  file: File,
): Promise<QrDecodeResult & { previewUrl?: string; width?: number; height?: number }> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: '请选择图片文件（PNG / JPG / WebP / GIF / SVG）' };
  }
  if (file.size > MAX_DECODE_IMAGE_BYTES) {
    return { ok: false, error: '图片体积过大，本地识别建议不超过 15 MB' };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片读取失败，请确认文件未损坏'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (naturalW <= 0 || naturalH <= 0) {
      return { ok: false, error: '无法获取图片尺寸' };
    }

    const scale = Math.min(1, MAX_DECODE_DIMENSION / Math.max(naturalW, naturalH));
    const drawW = Math.max(1, Math.round(naturalW * scale));
    const drawH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = drawW;
    canvas.height = drawH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: '浏览器 Canvas 不可用' };
    }

    // Fill white backing for transparent PNG/SVG QR codes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, drawW, drawH);
    ctx.drawImage(img, 0, 0, drawW, drawH);

    const imageData = ctx.getImageData(0, 0, drawW, drawH);
    const decoded = await decodeQrFromImageData(imageData.data, drawW, drawH);

    return {
      ...decoded,
      previewUrl: objectUrl,
      width: naturalW,
      height: naturalH,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    return {
      ok: false,
      error: err instanceof Error ? err.message : '图片解码失败',
    };
  }
}
