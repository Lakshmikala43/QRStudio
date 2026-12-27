import React, { useMemo } from 'react';
import { renderQRSvg } from '../lib/qrRenderer';
import { analyzeScannability } from '../lib/contrast';
import type { QRStyleOptions, ScannabilityReport } from '../types/qr';

interface QRPreviewProps {
  content: string;
  styleOptions: QRStyleOptions;
  displaySize?: number;
  showCheckerboard?: boolean;
  onReport?: (report: ScannabilityReport) => void;
  className?: string;
}

export const QRPreview: React.FC<QRPreviewProps> = ({
  content,
  styleOptions,
  displaySize = 240,
  showCheckerboard = true,
  className = '',
}) => {
  const rendered = useMemo(() => {
    try {
      const safeContent = content.trim() || 'https://example.com';
      const result = renderQRSvg(safeContent, styleOptions, { overrideSize: displaySize });
      const report = analyzeScannability(styleOptions, result.matrix.size, safeContent.length);
      return { svg: result.svg, report, error: null };
    } catch (err) {
      return {
        svg: '',
        report: null,
        error: err instanceof Error ? err.message : 'Unable to generate QR code.',
      };
    }
  }, [content, styleOptions, displaySize]);

  if (rendered.error) {
    return (
      <div
        className={`qr-frame ${className}`}
        style={{
          width: displaySize,
          height: displaySize,
          background: '#fdecec',
          color: '#c53030',
          padding: 16,
          textAlign: 'center',
          fontSize: 12,
        }}
      >
        {rendered.error}
      </div>
    );
  }

  return (
    <div
      className={`qr-frame ${styleOptions.transparentBg && showCheckerboard ? 'checkerboard' : ''} ${className}`}
      style={{
        width: displaySize,
        height: displaySize,
        borderRadius: styleOptions.cornerRadius ? Math.min(24, styleOptions.cornerRadius / 3) : 14,
      }}
      // SVG is generated strictly by our local deterministic renderQRSvg() with escaped attributes.
      dangerouslySetInnerHTML={{ __html: rendered.svg }}
    />
  );
};
