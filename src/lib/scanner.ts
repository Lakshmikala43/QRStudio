import jsQR from 'jsqr';
import { loadImage, renderQRToCanvas } from './qrRenderer';
import type { QRStyleOptions } from '../types/qr';

export interface DecodeResult {
  found: boolean;
  data?: string;
  error?: string;
  attempt?: string;
  dimensions?: { width: number; height: number };
}

export function decodeImageData(
  imageData: ImageData | { data: Uint8ClampedArray; width: number; height: number },
  inversionAttempts: 'attemptBoth' | 'dontInvert' | 'onlyInvert' = 'attemptBoth',
): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts,
  });
  return result?.data ?? null;
}

function drawWithPadding(
  img: HTMLImageElement | HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  paddingPx: number,
  fillBg: string | null,
): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth + paddingPx * 2;
  canvas.height = targetHeight + paddingPx * 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  if (fillBg) {
    ctx.fillStyle = fillBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, paddingPx, paddingPx, targetWidth, targetHeight);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

export async function decodeQRFromImageSource(src: string): Promise<DecodeResult> {
  try {
    const img = await loadImage(src);
    const origW = img.naturalWidth || img.width || 512;
    const origH = img.naturalHeight || img.height || 512;

    if (origW <= 0 || origH <= 0) {
      return { found: false, error: 'Image appears to have zero dimensions.' };
    }

    // Attempt 1: Native size (capped at 1600px for speed) with white backing for transparent PNG/SVG
    const maxDim = 1600;
    const scale1 = Math.min(1, maxDim / Math.max(origW, origH));
    const w1 = Math.max(1, Math.round(origW * scale1));
    const h1 = Math.max(1, Math.round(origH * scale1));
    const imgData1 = drawWithPadding(img, w1, h1, 0, '#FFFFFF');
    if (imgData1) {
      const hit = decodeImageData(imgData1, 'attemptBoth');
      if (hit !== null) {
        return { found: true, data: hit, attempt: 'standard', dimensions: { width: origW, height: origH } };
      }
    }

    // Attempt 2: With added quiet-zone white padding (helps cropped screenshots!)
    const pad = Math.round(Math.max(w1, h1) * 0.08);
    const imgData2 = drawWithPadding(img, w1, h1, pad, '#FFFFFF');
    if (imgData2) {
      const hit = decodeImageData(imgData2, 'attemptBoth');
      if (hit !== null) {
        return { found: true, data: hit, attempt: 'padded', dimensions: { width: origW, height: origH } };
      }
    }

    // Attempt 3: Scaled down / normalized to 640px (helps noisy or very high-res photos)
    const scale3 = 640 / Math.max(origW, origH);
    const w3 = Math.max(1, Math.round(origW * scale3));
    const h3 = Math.max(1, Math.round(origH * scale3));
    const imgData3 = drawWithPadding(img, w3, h3, 32, '#FFFFFF');
    if (imgData3) {
      const hit = decodeImageData(imgData3, 'attemptBoth');
      if (hit !== null) {
        return { found: true, data: hit, attempt: 'rescaled', dimensions: { width: origW, height: origH } };
      }
    }

    // Attempt 4: Grayscale high-contrast binarization (helps faint/tinted codes)
    if (imgData2) {
      const boosted = new Uint8ClampedArray(imgData2.data);
      let lumSum = 0;
      const pixels = imgData2.width * imgData2.height;
      for (let i = 0; i < boosted.length; i += 4) {
        lumSum += 0.299 * boosted[i] + 0.587 * boosted[i + 1] + 0.114 * boosted[i + 2];
      }
      const avg = lumSum / Math.max(1, pixels);
      const threshold = Math.max(90, Math.min(185, avg * 0.92));
      for (let i = 0; i < boosted.length; i += 4) {
        const lum = 0.299 * boosted[i] + 0.587 * boosted[i + 1] + 0.114 * boosted[i + 2];
        const v = lum < threshold ? 0 : 255;
        boosted[i] = v;
        boosted[i + 1] = v;
        boosted[i + 2] = v;
        boosted[i + 3] = 255;
      }
      const hit = decodeImageData(
        { data: boosted, width: imgData2.width, height: imgData2.height },
        'attemptBoth',
      );
      if (hit !== null) {
        return { found: true, data: hit, attempt: 'contrast-boost', dimensions: { width: origW, height: origH } };
      }
    }

    return {
      found: false,
      error: 'No readable QR code was found in this image. Try a clearer, well-lit image with quiet margins.',
      dimensions: { width: origW, height: origH },
    };
  } catch (err) {
    return {
      found: false,
      error: err instanceof Error ? err.message : 'Unable to read the uploaded image.',
    };
  }
}

export async function decodeQRFromFile(file: File): Promise<DecodeResult> {
  if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name)) {
    return { found: false, error: 'Please choose an image file (PNG, JPG, WebP, GIF, BMP, or SVG).' };
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
  return decodeQRFromImageSource(dataUrl);
}

export interface VerificationResult {
  verified: boolean;
  matches: boolean;
  decoded?: string;
  error?: string;
}

export async function verifyGeneratedQR(
  expectedContent: string,
  style: QRStyleOptions,
): Promise<VerificationResult> {
  try {
    const canvas = await renderQRToCanvas(expectedContent, { ...style }, 512);
    const padded = drawWithPadding(canvas, canvas.width, canvas.height, 24, style.transparentBg ? '#FFFFFF' : style.bgColor);
    if (!padded) return { verified: false, matches: false, error: 'Canvas context unavailable.' };
    const decoded = decodeImageData(padded, 'attemptBoth');
    if (decoded === null) {
      return {
        verified: false,
        matches: false,
        error: 'Scanner could not decode this design. Increase contrast, margin, or error correction.',
      };
    }
    const matches = decoded === expectedContent;
    return {
      verified: true,
      matches,
      decoded,
      error: matches ? undefined : 'Decoded payload differed from input.',
    };
  } catch (err) {
    return {
      verified: false,
      matches: false,
      error: err instanceof Error ? err.message : 'Verification failed.',
    };
  }
}
