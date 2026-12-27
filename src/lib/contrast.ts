import type { QRStyleOptions, ScannabilityIssue, ScannabilityReport } from '../types/qr';

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0;
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function getContrastRatio(colorA: string, colorB: string): number {
  const lumA = relativeLuminance(colorA);
  const lumB = relativeLuminance(colorB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function isLightOnDark(fgColor: string, bgColor: string): boolean {
  return relativeLuminance(fgColor) > relativeLuminance(bgColor);
}

export function analyzeScannability(
  style: QRStyleOptions,
  moduleCount: number,
  contentLength: number,
): ScannabilityReport {
  const issues: ScannabilityIssue[] = [];
  let score = 100;

  const effectiveBg = style.transparentBg ? '#FFFFFF' : style.bgColor;
  const fgLum = relativeLuminance(style.fgColor);
  const bgLum = relativeLuminance(effectiveBg);
  let contrastRatio = getContrastRatio(style.fgColor, effectiveBg);

  if (style.useGradient && style.fgColor2) {
    const secondaryContrast = getContrastRatio(style.fgColor2, effectiveBg);
    contrastRatio = Math.min(contrastRatio, secondaryContrast);
  }

  // 1. Contrast check
  if (contrastRatio < 2.2) {
    score -= 48;
    issues.push({
      level: 'error',
      code: 'CONTRAST_CRITICAL',
      title: 'Very low contrast',
      detail: `Contrast ratio is ${contrastRatio}:1. Most cameras cannot read below 3:1.`,
    });
  } else if (contrastRatio < 3.5) {
    score -= 26;
    issues.push({
      level: 'warning',
      code: 'CONTRAST_LOW',
      title: 'Low contrast ratio',
      detail: `Contrast is ${contrastRatio}:1. Aim for 4.5:1 or higher for reliable scanning.`,
    });
  } else if (contrastRatio < 4.5) {
    score -= 10;
    issues.push({
      level: 'info',
      code: 'CONTRAST_FAIR',
      title: 'Moderate contrast',
      detail: `Contrast is ${contrastRatio}:1. Works on bright screens, stronger is safer in print.`,
    });
  }

  // 2. Inverted color check
  if (fgLum > bgLum && !style.transparentBg) {
    score -= 14;
    issues.push({
      level: 'warning',
      code: 'INVERTED_COLORS',
      title: 'Light pattern on dark background',
      detail: 'Some older scanners fail on inverted QR codes. Test on target devices.',
    });
  }

  // 3. Quiet zone margin
  if (style.margin < 1) {
    score -= 30;
    issues.push({
      level: 'error',
      code: 'MARGIN_NONE',
      title: 'Missing quiet zone',
      detail: 'Add at least 2 modules of border so scanners can locate the QR edges.',
    });
  } else if (style.margin < 2) {
    score -= 15;
    issues.push({
      level: 'warning',
      code: 'MARGIN_SMALL',
      title: 'Tight quiet zone',
      detail: 'Standard QR specs recommend a 4-module quiet zone (minimum 2).',
    });
  }

  // 4. Transparent background advisory
  if (style.transparentBg) {
    score -= 4;
    issues.push({
      level: 'info',
      code: 'TRANSPARENT_BG',
      title: 'Transparent background',
      detail: 'Place only on clean, high-contrast surfaces matching your design.',
    });
  }

  // 5. Logo coverage vs error correction
  if (style.logoDataUrl) {
    const ecCapacity = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 }[style.errorCorrectionLevel];
    // Approximate obscured area ratio of QR matrix
    const approxArea = style.logoSizeRatio * style.logoSizeRatio;
    if (style.errorCorrectionLevel === 'L') {
      score -= 32;
      issues.push({
        level: 'error',
        code: 'LOGO_EC_LOW',
        title: 'Error correction too low for logo',
        detail: 'Switch Error Correction to Q or H whenever embedding a center logo.',
      });
    } else if (style.errorCorrectionLevel === 'M' && style.logoSizeRatio > 0.2) {
      score -= 18;
      issues.push({
        level: 'warning',
        code: 'LOGO_EC_MEDIUM',
        title: 'Logo may crowd level M correction',
        detail: 'Reduce logo size below 20% or raise Error Correction to Q/H.',
      });
    } else if (approxArea > ecCapacity * 0.65) {
      score -= 16;
      issues.push({
        level: 'warning',
        code: 'LOGO_TOO_LARGE',
        title: 'Logo is quite large',
        detail: 'Shrink the logo slightly to keep extra error-recovery headroom.',
      });
    }
  }

  // 6. Data density
  if (moduleCount >= 53 || contentLength > 400) {
    score -= 10;
    issues.push({
      level: 'warning',
      code: 'HIGH_DENSITY',
      title: 'High data density',
      detail: `Matrix is ${moduleCount}×${moduleCount}. Export at 1024px+ or print larger.`,
    });
  }

  // 7. Tiny dots/diamond aesthetic warning on dense codes
  if ((style.patternStyle === 'dots' || style.patternStyle === 'diamond') && moduleCount >= 45) {
    score -= 8;
    issues.push({
      level: 'info',
      code: 'PATTERN_DENSE',
      title: 'Fine pattern on dense QR',
      detail: 'Rounded or square modules are slightly easier to scan at high density.',
    });
  }

  // 8. Export pixel resolution check
  const modulesWithMargin = moduleCount + style.margin * 2;
  const pxPerModule = style.size / Math.max(1, modulesWithMargin);
  if (pxPerModule < 4) {
    score -= 16;
    issues.push({
      level: 'warning',
      code: 'LOW_RESOLUTION',
      title: 'Low pixel resolution',
      detail: `Only ${pxPerModule.toFixed(1)} px per module. Increase size to avoid blur.`,
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const status: ScannabilityReport['status'] =
    score >= 88 ? 'excellent' : score >= 70 ? 'good' : score >= 45 ? 'caution' : 'risk';

  return { score, status, contrastRatio, issues };
}
