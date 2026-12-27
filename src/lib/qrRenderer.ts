import QRCode from 'qrcode';
import type {
  ErrorCorrectionLevel,
  EyeInnerStyle,
  EyeOuterStyle,
  PatternStyle,
  QRStyleOptions,
} from '../types/qr';

export interface QRMatrixData {
  size: number;
  data: Uint8Array;
  get: (row: number, col: number) => boolean;
  version: number;
}

export function createQRMatrix(
  content: string,
  errorCorrectionLevel: ErrorCorrectionLevel = 'M',
): QRMatrixData {
  const safeContent = content.length > 0 ? content : ' ';
  const qr = QRCode.create(safeContent, { errorCorrectionLevel });
  const size = qr.modules.size;
  const raw = qr.modules.data;
  return {
    size,
    data: raw,
    version: qr.version,
    get: (row: number, col: number) => {
      if (row < 0 || col < 0 || row >= size || col >= size) return false;
      return Boolean(raw[row * size + col]);
    },
  };
}

function isInFinderPattern(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= size - 7;
  const inBottomLeft = row >= size - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderDataModule(
  row: number,
  col: number,
  x: number,
  y: number,
  m: number,
  pattern: PatternStyle,
  matrix: QRMatrixData,
): string {
  const n = (v: number) => Number(v.toFixed(2));
  switch (pattern) {
    case 'square':
      return `M${n(x)},${n(y)}h${n(m + 0.04)}v${n(m + 0.04)}h${n(-(m + 0.04))}Z`;
    case 'rounded': {
      const r = m * 0.34;
      const w = m * 0.96;
      const ox = x + (m - w) / 2;
      const oy = y + (m - w) / 2;
      return roundedRectPath(ox, oy, w, w, r, r, r, r);
    }
    case 'dots': {
      const cx = x + m / 2;
      const cy = y + m / 2;
      const r = m * 0.43;
      return `M${n(cx - r)},${n(cy)}a${n(r)},${n(r)} 0 1,0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1,0 ${n(-r * 2)},0Z`;
    }
    case 'diamond': {
      const cx = x + m / 2;
      const cy = y + m / 2;
      const r = m * 0.48;
      return `M${n(cx)},${n(cy - r)}L${n(cx + r)},${n(cy)}L${n(cx)},${n(cy + r)}L${n(cx - r)},${n(cy)}Z`;
    }
    case 'classy':
    case 'classy-rounded': {
      const top = matrix.get(row - 1, col);
      const right = matrix.get(row, col + 1);
      const bottom = matrix.get(row + 1, col);
      const left = matrix.get(row, col - 1);
      const r = pattern === 'classy-rounded' ? m * 0.45 : m * 0.32;
      const tl = !top && !left ? r : 0;
      const tr = !top && !right ? r : 0;
      const br = !bottom && !right ? r : 0;
      const bl = !bottom && !left ? r : 0;
      return roundedRectPath(x, y, m + 0.03, m + 0.03, tl, tr, br, bl);
    }
  }
}

function roundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  const n = (v: number) => Number(v.toFixed(2));
  const maxR = Math.min(w, h) / 2;
  const rTL = Math.min(Math.max(0, tl), maxR);
  const rTR = Math.min(Math.max(0, tr), maxR);
  const rBR = Math.min(Math.max(0, br), maxR);
  const rBL = Math.min(Math.max(0, bl), maxR);
  return [
    `M${n(x + rTL)},${n(y)}`,
    `L${n(x + w - rTR)},${n(y)}`,
    rTR ? `Q${n(x + w)},${n(y)} ${n(x + w)},${n(y + rTR)}` : '',
    `L${n(x + w)},${n(y + h - rBR)}`,
    rBR ? `Q${n(x + w)},${n(y + h)} ${n(x + w - rBR)},${n(y + h)}` : '',
    `L${n(x + rBL)},${n(y + h)}`,
    rBL ? `Q${n(x)},${n(y + h)} ${n(x)},${n(y + h - rBL)}` : '',
    `L${n(x)},${n(y + rTL)}`,
    rTL ? `Q${n(x)},${n(y)} ${n(x + rTL)},${n(y)}` : '',
    'Z',
  ].join('');
}

function renderEyeOuterPath(
  x: number,
  y: number,
  m: number,
  style: EyeOuterStyle,
  corner: 'tl' | 'tr' | 'bl',
): string {
  const outer = m * 7;
  const inner = m * 5;
  const ix = x + m;
  const iy = y + m;

  switch (style) {
    case 'square':
      return `${roundedRectPath(x, y, outer, outer, 0, 0, 0, 0)} ${roundedRectPath(ix, iy, inner, inner, 0, 0, 0, 0)}`;
    case 'rounded':
      return `${roundedRectPath(x, y, outer, outer, m * 1.6, m * 1.6, m * 1.6, m * 1.6)} ${roundedRectPath(ix, iy, inner, inner, m * 1.0, m * 1.0, m * 1.0, m * 1.0)}`;
    case 'circle': {
      const cx = x + outer / 2;
      const cy = y + outer / 2;
      const ro = outer / 2;
      const ri = inner / 2;
      const n = (v: number) => Number(v.toFixed(2));
      return `M${n(cx - ro)},${n(cy)}a${n(ro)},${n(ro)} 0 1,0 ${n(ro * 2)},0a${n(ro)},${n(ro)} 0 1,0 ${n(-ro * 2)},0Z ` +
             `M${n(cx - ri)},${n(cy)}a${n(ri)},${n(ri)} 0 1,0 ${n(ri * 2)},0a${n(ri)},${n(ri)} 0 1,0 ${n(-ri * 2)},0Z`;
    }
    case 'leaf': {
      const ro = m * 2.5;
      const ri = m * 1.6;
      const [otl, otr, obr, obl] =
        corner === 'tl' ? [ro, ro, 0, ro] : corner === 'tr' ? [ro, ro, ro, 0] : [ro, 0, ro, ro];
      const [itl, itr, ibr, ibl] =
        corner === 'tl' ? [ri, ri, 0, ri] : corner === 'tr' ? [ri, ri, ri, 0] : [ri, 0, ri, ri];
      return `${roundedRectPath(x, y, outer, outer, otl, otr, obr, obl)} ${roundedRectPath(ix, iy, inner, inner, itl, itr, ibr, ibl)}`;
    }
    case 'teardrop': {
      const ro = m * 3.1;
      const ri = m * 2.0;
      const s = m * 0.5;
      const [otl, otr, obr, obl] =
        corner === 'tl' ? [s, ro, ro, ro] : corner === 'tr' ? [ro, s, ro, ro] : [ro, ro, ro, s];
      const [itl, itr, ibr, ibl] =
        corner === 'tl' ? [s * 0.5, ri, ri, ri] : corner === 'tr' ? [ri, s * 0.5, ri, ri] : [ri, ri, ri, s * 0.5];
      return `${roundedRectPath(x, y, outer, outer, otl, otr, obr, obl)} ${roundedRectPath(ix, iy, inner, inner, itl, itr, ibr, ibl)}`;
    }
  }
}

function renderEyeInnerPath(
  x: number,
  y: number,
  m: number,
  style: EyeInnerStyle,
  corner: 'tl' | 'tr' | 'bl',
): string {
  const ix = x + m * 2;
  const iy = y + m * 2;
  const s = m * 3;
  const n = (v: number) => Number(v.toFixed(2));

  switch (style) {
    case 'square':
      return roundedRectPath(ix, iy, s, s, 0, 0, 0, 0);
    case 'rounded':
      return roundedRectPath(ix, iy, s, s, m * 0.85, m * 0.85, m * 0.85, m * 0.85);
    case 'circle': {
      const cx = ix + s / 2;
      const cy = iy + s / 2;
      const r = s / 2;
      return `M${n(cx - r)},${n(cy)}a${n(r)},${n(r)} 0 1,0 ${n(r * 2)},0a${n(r)},${n(r)} 0 1,0 ${n(-r * 2)},0Z`;
    }
    case 'diamond': {
      const cx = ix + s / 2;
      const cy = iy + s / 2;
      const r = s * 0.56;
      return `M${n(cx)},${n(cy - r)}L${n(cx + r)},${n(cy)}L${n(cx)},${n(cy + r)}L${n(cx - r)},${n(cy)}Z`;
    }
    case 'leaf': {
      const r = m * 1.15;
      const [tl, tr, br, bl] =
        corner === 'tl' ? [r, r, 0, r] : corner === 'tr' ? [r, r, r, 0] : [r, 0, r, r];
      return roundedRectPath(ix, iy, s, s, tl, tr, br, bl);
    }
  }
}

export interface RenderedQR {
  svg: string;
  matrix: QRMatrixData;
  viewBoxSize: number;
}

export function renderQRSvg(
  content: string,
  style: QRStyleOptions,
  options?: { overrideSize?: number; matrix?: QRMatrixData },
): RenderedQR {
  const matrix = options?.matrix ?? createQRMatrix(content, style.errorCorrectionLevel);
  const viewBoxSize = 1000;
  const exportSize = options?.overrideSize ?? style.size;
  const marginModules = Math.max(0, Math.min(10, style.margin));
  const totalModules = matrix.size + marginModules * 2;
  const moduleSize = viewBoxSize / totalModules;
  const offset = marginModules * moduleSize;

  // Logo exclusion area in module coordinates
  const hasLogo = Boolean(style.logoDataUrl);
  const logoBoxSize = viewBoxSize * Math.min(0.32, Math.max(0.1, style.logoSizeRatio));
  const logoX = (viewBoxSize - logoBoxSize) / 2;
  const logoY = (viewBoxSize - logoBoxSize) / 2;
  const pad = hasLogo ? Math.max(0, style.logoPadding) : 0;
  const clearMin = logoX - pad;
  const clearMax = logoX + logoBoxSize + pad;

  const isCoveredByLogo = (x: number, y: number): boolean => {
    if (!hasLogo) return false;
    const cx = x + moduleSize / 2;
    const cy = y + moduleSize / 2;
    if (style.logoShape === 'circle') {
      const dx = cx - viewBoxSize / 2;
      const dy = cy - viewBoxSize / 2;
      const r = logoBoxSize / 2 + pad;
      return dx * dx + dy * dy <= r * r;
    }
    return cx >= clearMin && cx <= clearMax && cy >= clearMin && cy <= clearMax;
  };

  // Gradient coords
  const angleRad = ((style.gradientAngle % 360) * Math.PI) / 180;
  const x1 = Number((50 - Math.cos(angleRad) * 50).toFixed(2));
  const y1 = Number((50 - Math.sin(angleRad) * 50).toFixed(2));
  const x2 = Number((50 + Math.cos(angleRad) * 50).toFixed(2));
  const y2 = Number((50 + Math.sin(angleRad) * 50).toFixed(2));

  const gradId = 'qrs-fg-grad';
  const clipId = 'qrs-logo-clip';
  const fgFill = style.useGradient && style.fgColor2 ? `url(#${gradId})` : escapeAttr(style.fgColor);
  const eyeOuterFill = style.eyeOuterColor ? escapeAttr(style.eyeOuterColor) : fgFill;
  const eyeInnerFill = style.eyeInnerColor ? escapeAttr(style.eyeInnerColor) : fgFill;

  const defs: string[] = [];
  if (style.useGradient && style.fgColor2) {
    defs.push(
      `<linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">` +
        `<stop offset="0%" stop-color="${escapeAttr(style.fgColor)}" />` +
        `<stop offset="100%" stop-color="${escapeAttr(style.fgColor2)}" />` +
      `</linearGradient>`,
    );
  }
  if (hasLogo && style.logoDataUrl) {
    const r =
      style.logoShape === 'circle'
        ? logoBoxSize / 2
        : style.logoShape === 'rounded'
          ? logoBoxSize * 0.18
          : 0;
    defs.push(
      `<clipPath id="${clipId}">` +
        `<rect x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoBoxSize.toFixed(2)}" height="${logoBoxSize.toFixed(2)}" rx="${r.toFixed(2)}" ry="${r.toFixed(2)}" />` +
      `</clipPath>`,
    );
  }

  // Build data modules path
  const dataPaths: string[] = [];
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (!matrix.get(r, c)) continue;
      if (isInFinderPattern(r, c, matrix.size)) continue;
      const x = offset + c * moduleSize;
      const y = offset + r * moduleSize;
      if (isCoveredByLogo(x, y)) continue;
      dataPaths.push(renderDataModule(r, c, x, y, moduleSize, style.patternStyle, matrix));
    }
  }

  // Build 3 finder eyes
  const eyeCoords: Array<{ r: number; c: number; corner: 'tl' | 'tr' | 'bl' }> = [
    { r: 0, c: 0, corner: 'tl' },
    { r: 0, c: matrix.size - 7, corner: 'tr' },
    { r: matrix.size - 7, c: 0, corner: 'bl' },
  ];

  const eyeOuterPaths = eyeCoords.map((e) =>
    renderEyeOuterPath(
      offset + e.c * moduleSize,
      offset + e.r * moduleSize,
      moduleSize,
      style.eyeOuterStyle,
      e.corner,
    ),
  );
  const eyeInnerPaths = eyeCoords.map((e) =>
    renderEyeInnerPath(
      offset + e.c * moduleSize,
      offset + e.r * moduleSize,
      moduleSize,
      style.eyeInnerStyle,
      e.corner,
    ),
  );

  // Background rect
  const bgRect = style.transparentBg
    ? ''
    : `<rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" rx="${style.cornerRadius || 0}" ry="${style.cornerRadius || 0}" fill="${escapeAttr(style.bgColor)}" />`;

  // Logo elements
  let logoLayer = '';
  if (hasLogo && style.logoDataUrl) {
    const bgX = logoX - pad;
    const bgY = logoY - pad;
    const bgSize = logoBoxSize + pad * 2;
    const bgR =
      style.logoShape === 'circle'
        ? bgSize / 2
        : style.logoShape === 'rounded'
          ? bgSize * 0.2
          : 0;
    const logoBg =
      !style.logoBgTransparent && !style.transparentBg
        ? `<rect x="${bgX.toFixed(2)}" y="${bgY.toFixed(2)}" width="${bgSize.toFixed(2)}" height="${bgSize.toFixed(2)}" rx="${bgR.toFixed(2)}" ry="${bgR.toFixed(2)}" fill="${escapeAttr(style.bgColor)}" />`
        : '';
    logoLayer =
      logoBg +
      `<image href="${escapeAttr(style.logoDataUrl)}" x="${logoX.toFixed(2)}" y="${logoY.toFixed(2)}" width="${logoBoxSize.toFixed(2)}" height="${logoBoxSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`;
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${exportSize}" height="${exportSize}" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" shape-rendering="geometricPrecision">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') +
    bgRect +
    `<path d="${dataPaths.join(' ')}" fill="${fgFill}" />` +
    `<path d="${eyeOuterPaths.join(' ')}" fill="${eyeOuterFill}" fill-rule="evenodd" />` +
    `<path d="${eyeInnerPaths.join(' ')}" fill="${eyeInnerFill}" />` +
    logoLayer +
    `</svg>`;

  return { svg, matrix, viewBoxSize };
}

export async function renderQRToCanvas(
  content: string,
  style: QRStyleOptions,
  pixelSize?: number,
): Promise<HTMLCanvasElement> {
  const size = Math.max(64, Math.min(4096, Math.round(pixelSize ?? style.size)));
  const { svg } = renderQRSvg(content, style, { overrideSize: size });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context.');
    if (!style.transparentBg) {
      ctx.fillStyle = style.bgColor;
      ctx.fillRect(0, 0, size, size);
    } else {
      ctx.clearRect(0, 0, size, size);
    }
    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function renderQRToPngBlob(
  content: string,
  style: QRStyleOptions,
  pixelSize?: number,
): Promise<Blob> {
  const canvas = await renderQRToCanvas(content, style, pixelSize);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob.'));
    }, 'image/png');
  });
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image data.'));
    img.src = src;
  });
}

export function svgToDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}
