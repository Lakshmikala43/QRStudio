import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { createQRMatrix, renderQRSvg } from '../src/lib/qrRenderer';
import { analyzeScannability, getContrastRatio } from '../src/lib/contrast';
import {
  DEFAULT_STYLE,
  type EyeInnerStyle,
  type EyeOuterStyle,
  type PatternStyle,
} from '../src/types/qr';

function rasterizeMatrix(content: string, ec: 'L' | 'M' | 'Q' | 'H' = 'M', scale = 6, margin = 4) {
  const matrix = createQRMatrix(content, ec);
  const total = matrix.size + margin * 2;
  const width = total * scale;
  const height = width;
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255); // solid white background

  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (c + margin) * scale + dx;
          const py = (r + margin) * scale + dy;
          const idx = (py * width + px) * 4;
          data[idx] = 30;
          data[idx + 1] = 27;
          data[idx + 2] = 36;
          data[idx + 3] = 255;
        }
      }
    }
  }
  return { data, width, height, matrix };
}

describe('QR Matrix Roundtrip & SVG Customization', () => {
  const payloads = [
    'https://github.com/qr-studio',
    'Hello QR Studio — 100% local!',
    'mailto:hello@example.com?subject=Test',
    'tel:+15550192834',
    'SMSTO:+15550192834:Checking in',
    'WIFI:T:WPA;S:StudioNet;P:Secret2026;;',
    'BEGIN:VCARD\nVERSION:3.0\nN:Lin;Maya;;;\nFN:Maya Lin\nEMAIL:maya@example.com\nEND:VCARD',
    'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:Demo\nDTSTART:20261228T100000\nEND:VEVENT\nEND:VCALENDAR',
  ];

  it('encodes and decodes all 8 payload types accurately with jsQR', () => {
    for (const payload of payloads) {
      const { data, width, height } = rasterizeMatrix(payload, 'M', 6, 4);
      const decoded = jsQR(data, width, height);
      expect(decoded, `Failed to decode: ${payload}`).not.toBeNull();
      expect(decoded?.data).toBe(payload);
    }
  });

  it('renders crisp SVG for every pattern, eye outer, and eye inner combination', () => {
    const patterns: PatternStyle[] = ['square', 'rounded', 'dots', 'classy', 'classy-rounded', 'diamond'];
    const outerEyes: EyeOuterStyle[] = ['square', 'rounded', 'circle', 'leaf', 'teardrop'];
    const innerEyes: EyeInnerStyle[] = ['square', 'rounded', 'circle', 'diamond', 'leaf'];

    for (const patternStyle of patterns) {
      const { svg } = renderQRSvg('https://example.com', { ...DEFAULT_STYLE, patternStyle });
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).toContain('fill-rule="evenodd"');
    }
    for (const eyeOuterStyle of outerEyes) {
      const { svg } = renderQRSvg('https://example.com', { ...DEFAULT_STYLE, eyeOuterStyle });
      expect(svg).toContain('<path d="');
    }
    for (const eyeInnerStyle of innerEyes) {
      const { svg } = renderQRSvg('https://example.com', { ...DEFAULT_STYLE, eyeInnerStyle });
      expect(svg).toContain('<path d="');
    }
  });

  it('supports transparent background, gradients, and embedded logos in SVG', () => {
    const fakeLogo = 'data:image/png;base64,iVBORw0KGgo=';
    const { svg } = renderQRSvg('https://example.com', {
      ...DEFAULT_STYLE,
      transparentBg: true,
      useGradient: true,
      fgColor: '#6D4AFF',
      fgColor2: '#22C59E',
      logoDataUrl: fakeLogo,
      errorCorrectionLevel: 'H',
    });
    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('<clipPath');
    expect(svg).toContain('<image href="data:image/png;base64,iVBORw0KGgo="');
    // Should not contain full-size background rect when transparentBg is true
    expect(svg).not.toContain('<rect x="0" y="0" width="1000" height="1000"');
  });

  it('detects unscannable designs in scannability analyzer', () => {
    expect(getContrastRatio('#1E1B24', '#FFFFFF')).toBeGreaterThan(15);

    const safe = analyzeScannability({ ...DEFAULT_STYLE, margin: 4 }, 25, 20);
    expect(safe.status).toBe('excellent');
    expect(safe.issues).toHaveLength(0);

    const risky = analyzeScannability(
      {
        ...DEFAULT_STYLE,
        fgColor: '#EAEAEA',
        bgColor: '#FFFFFF',
        margin: 0,
        logoDataUrl: 'data:image/png;base64,abc',
        errorCorrectionLevel: 'L',
      },
      25,
      20,
    );
    expect(risky.status).toBe('risk');
    const codes = risky.issues.map((i) => i.code);
    expect(codes).toContain('CONTRAST_CRITICAL');
    expect(codes).toContain('MARGIN_NONE');
    expect(codes).toContain('LOGO_EC_LOW');
  });

  it('flags inverted colors with a helpful warning', () => {
    const report = analyzeScannability(
      { ...DEFAULT_STYLE, fgColor: '#FAF6F0', bgColor: '#1E1B24', margin: 4 },
      25,
      20,
    );
    expect(report.issues.some((i) => i.code === 'INVERTED_COLORS')).toBe(true);
  });
});
