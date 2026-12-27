import { jsPDF } from 'jspdf';
import type { QRStyleOptions } from '../types/qr';
import { renderQRSvg, renderQRToCanvas, renderQRToPngBlob } from './qrRenderer';

export function sanitizeFilename(name: string, fallback = 'qr-code'): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export async function triggerDownloadBlob(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    if (typeof chrome !== 'undefined' && chrome.downloads?.download) {
      await new Promise<void>((resolve, reject) => {
        chrome.downloads.download(
          { url, filename, saveAs: false, conflictAction: 'uniquify' },
          (downloadId) => {
            const lastErr = chrome.runtime?.lastError;
            if (lastErr || downloadId === undefined) {
              reject(new Error(lastErr?.message || 'Download failed'));
            } else {
              resolve();
            }
          },
        );
      });
      // Give Chrome a moment to consume the blob URL
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return;
    }
  } catch {
    // Fall back to standard anchor download
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function exportQRAsPng(
  content: string,
  style: QRStyleOptions,
  name: string,
  size?: number,
): Promise<void> {
  const px = size ?? style.size;
  const blob = await renderQRToPngBlob(content, style, px);
  const filename = `${sanitizeFilename(name)}-${px}px.png`;
  await triggerDownloadBlob(blob, filename);
}

export async function exportQRAsSvg(
  content: string,
  style: QRStyleOptions,
  name: string,
  size?: number,
): Promise<void> {
  const px = size ?? style.size;
  const { svg } = renderQRSvg(content, style, { overrideSize: px });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const filename = `${sanitizeFilename(name)}.svg`;
  await triggerDownloadBlob(blob, filename);
}

export async function generateQRPdfBlob(
  content: string,
  style: QRStyleOptions,
  options?: { title?: string; subtitle?: string; size?: number; includeCaption?: boolean },
): Promise<Blob> {
  const px = Math.max(512, Math.min(2048, options?.size ?? style.size));
  const canvas = await renderQRToCanvas(
    content,
    { ...style, transparentBg: false, bgColor: style.transparentBg ? '#FFFFFF' : style.bgColor },
    px,
  );
  const imgData = canvas.toDataURL('image/png');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Warm cream studio page tint
  doc.setFillColor(250, 246, 240);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Crisp white card
  const cardW = 156;
  const cardH = options?.includeCaption !== false ? 196 : 162;
  const cardX = (pageW - cardW) / 2;
  const cardY = (pageH - cardH) / 2 - 4;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(230, 224, 214);
  doc.roundedRect(cardX, cardY, cardW, cardH, 8, 8, 'FD');

  // QR Image
  const qrSizeMm = 128;
  const qrX = (pageW - qrSizeMm) / 2;
  const qrY = cardY + 16;
  doc.addImage(imgData, 'PNG', qrX, qrY, qrSizeMm, qrSizeMm);

  if (options?.includeCaption !== false) {
    const title = (options?.title || 'QR Code').slice(0, 56);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(30, 27, 36);
    doc.text(title, pageW / 2, qrY + qrSizeMm + 16, { align: 'center', maxWidth: cardW - 20 });

    const rawSubtitle = options?.subtitle ?? content.replace(/\s+/g, ' ');
    const subtitle = rawSubtitle.length > 90 ? `${rawSubtitle.slice(0, 87)}...` : rawSubtitle;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(117, 110, 133);
    doc.text(subtitle, pageW / 2, qrY + qrSizeMm + 25, { align: 'center', maxWidth: cardW - 24 });
  }

  // Subtle footer branding
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(138, 131, 152);
  doc.text('Generated locally with QR Studio', pageW / 2, pageH - 12, { align: 'center' });

  return doc.output('blob');
}

export async function exportQRAsPdf(
  content: string,
  style: QRStyleOptions,
  name: string,
  size?: number,
): Promise<void> {
  const blob = await generateQRPdfBlob(content, style, {
    title: name,
    subtitle: content,
    size,
    includeCaption: true,
  });
  const filename = `${sanitizeFilename(name)}.pdf`;
  await triggerDownloadBlob(blob, filename);
}

export async function copyQRImageToClipboard(
  content: string,
  style: QRStyleOptions,
  size = 1024,
): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard image writing is not supported in this browser context.');
  }
  const blob = await renderQRToPngBlob(content, style, size);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}
