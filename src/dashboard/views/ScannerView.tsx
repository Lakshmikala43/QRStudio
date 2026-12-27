import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Clipboard,
  Copy,
  Edit3,
  ExternalLink,
  ScanLine,
  Upload,
} from 'lucide-react';
import { decodeQRFromFile, type DecodeResult } from '../../lib/scanner';
import { detectAndParsePayload, PAYLOAD_META } from '../../lib/payloads';
import { copyTextToClipboard } from '../../lib/exporter';
import type { PayloadType } from '../../types/qr';

interface ScannerViewProps {
  onOpenInStudio: (type: PayloadType, content: string, name?: string) => void;
  onSaveScanned: (type: PayloadType, content: string, name: string) => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const ScannerView: React.FC<ScannerViewProps> = ({
  onOpenInStudio,
  onSaveScanned,
  onNotify,
}) => {
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<DecodeResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setScanning(true);
    setResult(null);
    setFileName(file.name || 'pasted-image.png');
    const url = URL.createObjectURL(file);
    setPreviewUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return url;
    });
    const decoded = await decodeQRFromFile(file);
    setResult(decoded);
    setScanning(false);
    if (decoded.found) {
      onNotify(`QR code decoded (${decoded.attempt || 'standard'} pass)!`);
    } else {
      onNotify(decoded.error || 'No QR code detected.', 'error');
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            processFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const parsed = result?.found && result.data ? detectAndParsePayload(result.data) : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">QR Scanner &amp; Validator</h1>
          <p className="page-subtitle">
            Decode uploaded or pasted QR images 100% locally with multi-pass contrast recovery
          </p>
        </div>
      </div>

      <div className="studio-grid">
        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) processFile(f);
              e.target.value = '';
            }}
          />

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            style={{ minHeight: 210 }}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) processFile(f);
            }}
          >
            <Upload size={32} color="var(--violet-500)" />
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {scanning ? 'Scanning locally…' : 'Drop a QR image here or click to browse'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--charcoal-500)' }}>
              Supports PNG, JPG, WebP, SVG, GIF • Or press <strong className="mono">Ctrl+V</strong> to paste a screenshot
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <span className="badge badge-cream"><Clipboard size={11} /> Paste ready</span>
              <span className="badge badge-mint"><ScanLine size={11} /> Multi-pass decoder</span>
            </div>
          </div>

          {previewUrl && (
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, background: 'var(--cream-100)', borderRadius: 'var(--radius-md)' }}>
              <img
                src={previewUrl}
                alt="Uploaded QR preview"
                style={{ width: 96, height: 96, objectFit: 'contain', borderRadius: 10, background: '#fff', border: '1px solid var(--border)' }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {fileName}
                </div>
                {result?.dimensions && (
                  <div style={{ fontSize: 12, color: 'var(--charcoal-500)', marginTop: 2 }}>
                    {result.dimensions.width} × {result.dimensions.height} px
                    {result.attempt ? ` • Decoded via ${result.attempt} pass` : ''}
                  </div>
                )}
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                Scan Another
              </button>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Decoded Output</h3>

          {!result && !scanning && (
            <div className="empty-state" style={{ padding: '32px 12px' }}>
              <div className="empty-icon"><ScanLine size={24} /></div>
              <div style={{ fontWeight: 700, color: 'var(--charcoal-900)' }}>Waiting for an image</div>
              <div style={{ fontSize: 12.5 }}>No data leaves your browser. Decoding runs entirely via local jsQR.</div>
            </div>
          )}

          {result && !result.found && (
            <div style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--danger-100)', color: 'var(--danger-600)', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>Could not decode QR code</div>
                <div style={{ fontSize: 12.5 }}>{result.error}</div>
              </div>
            </div>
          )}

          {result?.found && result.data && parsed && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span className="badge badge-mint" style={{ fontSize: 12, padding: '5px 10px' }}>
                  <CheckCircle2 size={13} /> Valid QR Decoded
                </span>
                <span className="badge badge-violet">{PAYLOAD_META[parsed.type].label}</span>
              </div>

              {parsed.warning && (
                <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--amber-100)', color: 'var(--amber-600)', fontSize: 12, display: 'flex', gap: 8 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                  <span>{parsed.warning}</span>
                </div>
              )}

              <div className="field">
                <span className="field-label">Raw Payload</span>
                <div
                  className="mono"
                  style={{
                    background: 'var(--cream-100)',
                    border: '1px solid var(--border)',
                    padding: 12,
                    borderRadius: 'var(--radius-sm)',
                    fontSize: 12,
                    wordBreak: 'break-all',
                    whiteSpace: 'pre-wrap',
                    maxHeight: 170,
                    overflowY: 'auto',
                  }}
                >
                  {result.data}
                </div>
              </div>

              {Object.values(parsed.fields).some((v) => String(v).trim() !== '' && v !== false) && (
                <div className="field">
                  <span className="field-label">Parsed Fields</span>
                  <div className="table-wrap">
                    <table className="data-table">
                      <tbody>
                        {Object.entries(parsed.fields)
                          .filter(([, v]) => String(v).trim() !== '' && v !== false)
                          .map(([k, v]) => (
                            <tr key={k}>
                              <td style={{ fontWeight: 600, width: 110, textTransform: 'capitalize', color: 'var(--charcoal-600)' }}>
                                {k}
                              </td>
                              <td className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{String(v)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={async () => {
                    await copyTextToClipboard(result.data!);
                    onNotify('Copied decoded text!');
                  }}
                >
                  <Copy size={14} /> Copy Text
                </button>
                {parsed.type === 'url' && /^https?:\/\//i.test(result.data) && (
                  <a
                    href={result.data}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn btn-secondary"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> Open URL
                  </a>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onSaveScanned(parsed.type, result.data!, parsed.summary.slice(0, 40))}
                >
                  <BookmarkPlus size={14} /> Save to Gallery
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenInStudio(parsed.type, result.data!, parsed.summary.slice(0, 40))}
                >
                  <Edit3 size={14} /> Recreate in Studio
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
