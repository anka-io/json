import { describe, expect, it } from 'vitest';
import {
  buildEmailPayload,
  buildVCardPayload,
  buildWifiPayload,
  parseDecodedPayload,
} from './payload';
import { decodeQrFromImageData } from './qrDecoder';
import {
  computeColorContrast,
  DEFAULT_QR_OPTIONS,
  generateQrMatrix,
  normalizeHexColor,
  renderQrSvg,
  renderQrTerminal,
} from './qrEngine';

function rasterizeMatrixToRgba(
  data: boolean[][],
  scale = 6,
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const size = data.length;
  const width = size * scale;
  const height = size * scale;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const my = Math.floor(y / scale);
    for (let x = 0; x < width; x++) {
      const mx = Math.floor(x / scale);
      const dark = data[my][mx];
      const idx = (y * width + x) * 4;
      const val = dark ? 0 : 255;
      rgba[idx] = val;
      rgba[idx + 1] = val;
      rgba[idx + 2] = val;
      rgba[idx + 3] = 255;
    }
  }
  return { rgba, width, height };
}

describe('qrcode engine', () => {
  describe('payload builders and decoded payload parser', () => {
    it('builds and parses WiFi payload with special character escaping', () => {
      const wifi = buildWifiPayload({
        ssid: 'Office;5G:Lab',
        password: 'p@ss\\word,123',
        encryption: 'WPA',
        hidden: true,
      });
      expect(wifi).toBe('WIFI:T:WPA;S:Office\\;5G\\:Lab;P:p@ss\\\\word\\,123;H:true;;');

      const parsed = parseDecodedPayload(wifi);
      expect(parsed.kind).toBe('wifi');
      expect(parsed.fields.find((f) => f.label.includes('SSID'))?.value).toBe('Office;5G:Lab');
      expect(parsed.fields.find((f) => f.label === '密码')?.value).toBe('p@ss\\word,123');
      expect(parsed.fields.find((f) => f.label === '隐藏网络')?.value).toBe('是');
    });

    it('builds and parses vCard and mailto payloads', () => {
      const vcard = buildVCardPayload({
        fullName: '林青',
        phone: '+86 13800138000',
        email: 'dev@openjson.local',
        org: 'OpenJson',
        title: 'Engineer',
        url: 'https://json.997185.xyz',
      });
      expect(vcard).toContain('BEGIN:VCARD');
      expect(vcard).toContain('FN:林青');
      expect(parseDecodedPayload(vcard).kind).toBe('vcard');

      const mailto = buildEmailPayload({
        to: 'hi@openjson.local',
        subject: 'Hello',
        body: 'Test body',
      });
      expect(mailto).toContain('mailto:hi@openjson.local?');
      const parsedMail = parseDecodedPayload(mailto);
      expect(parsedMail.kind).toBe('email');
      expect(parsedMail.fields.find((f) => f.label === '收件人')?.value).toBe('hi@openjson.local');
    });

    it('only marks http/https links as safeUrl', () => {
      const ok = parseDecodedPayload('https://json.997185.xyz/tools/qrcode');
      expect(ok.kind).toBe('url');
      expect(ok.safeUrl).toBe('https://json.997185.xyz/tools/qrcode');

      const unsafe = parseDecodedPayload('javascript:alert(1)');
      expect(unsafe.kind).toBe('text');
      expect(unsafe.safeUrl).toBeUndefined();
    });
  });

  describe('matrix generation, SVG/terminal rendering & contrast checks', () => {
    it('encodes QR matrix with quiet zone toggle and ECC levels', () => {
      const empty = generateQrMatrix('', { ecc: 'M', quietZone: true, margin: 4 });
      expect(empty.status).toBe('empty');

      const withMargin = generateQrMatrix('https://json.997185.xyz', {
        ecc: 'M',
        quietZone: true,
        margin: 4,
      });
      const noMargin = generateQrMatrix('https://json.997185.xyz', {
        ecc: 'M',
        quietZone: false,
        margin: 4,
      });
      expect(withMargin.status).toBe('ready');
      expect(noMargin.status).toBe('ready');
      expect(withMargin.matrix!.size - noMargin.matrix!.size).toBe(8);
    });

    it('renders crisp SVG for square, rounded, and center logo modes', () => {
      const res = generateQrMatrix('OpenJson QR', { ecc: 'H', quietZone: true, margin: 2 });
      expect(res.status).toBe('ready');

      const squareSvg = renderQrSvg(res.matrix!, {
        ...DEFAULT_QR_OPTIONS,
        ecc: 'H',
        margin: 2,
        moduleStyle: 'square',
      });
      expect(squareSvg).toContain('<svg');
      expect(squareSvg).toContain('<path d="M');

      const roundedWithLogoSvg = renderQrSvg(res.matrix!, {
        ...DEFAULT_QR_OPTIONS,
        ecc: 'H',
        margin: 2,
        moduleStyle: 'rounded',
        logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        logoScale: 0.22,
      });
      expect(roundedWithLogoSvg).toContain('rx="0.34"');
      expect(roundedWithLogoSvg).toContain('<image href="data:image/png;base64,iVBORw0KGgo="');
    });

    it('renders compact Unicode half-block and ASCII terminal QR codes', () => {
      const res = generateQrMatrix('hello', { ecc: 'L', quietZone: true, margin: 1 });
      const unicode = renderQrTerminal(res.matrix!, 'unicode', false);
      const ascii = renderQrTerminal(res.matrix!, 'ascii', false);
      expect(unicode.split('\n').length).toBe(Math.ceil(res.matrix!.size / 2));
      expect(ascii.split('\n').length).toBe(res.matrix!.size);
      expect(unicode).toMatch(/[▀▄█ ]/);
    });

    it('computes color contrast and detects low-contrast combinations', () => {
      expect(normalizeHexColor('#ABC', '#000000')).toBe('#aabbcc');
      const strong = computeColorContrast('#000000', '#ffffff');
      expect(strong.ratio).toBe(21);
      expect(strong.isLowContrast).toBe(false);

      const weak = computeColorContrast('#cbd5e1', '#ffffff');
      expect(weak.isLowContrast).toBe(true);
    });
  });

  describe('end-to-end encode -> decode round-trip with jsQR', () => {
    it('round-trips UTF-8 Chinese, URL, and Emoji payloads losslessly', async () => {
      const payload = 'https://json.997185.xyz/?note=开源中文二维码🚀';
      const encoded = generateQrMatrix(payload, { ecc: 'M', quietZone: true, margin: 4 });
      expect(encoded.status).toBe('ready');

      const { rgba, width, height } = rasterizeMatrixToRgba(encoded.matrix!.data, 6);
      const decoded = await decodeQrFromImageData(rgba, width, height);
      expect(decoded.ok).toBe(true);
      expect(decoded.text).toBe(payload);
    });

    it('returns friendly failure on blank image without QR code', async () => {
      const blank = new Uint8ClampedArray(120 * 120 * 4).fill(255);
      const decoded = await decodeQrFromImageData(blank, 120, 120);
      expect(decoded.ok).toBe(false);
      expect(decoded.error).toBeTruthy();
    });
  });
});
