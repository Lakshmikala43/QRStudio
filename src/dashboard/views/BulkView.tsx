import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookmarkPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { QRStyleOptions } from '../../types/qr';
import {
  buildBulkZipBlob,
  parseBulkCsv,
  SAMPLE_CSV_FULL,
  type BulkParseResult,
  type BulkZipFormat,
} from '../../lib/bulkCsv';
import { triggerDownloadBlob } from '../../lib/exporter';
import { PAYLOAD_META } from '../../lib/payloads';
import { QRPreview } from '../../components/QRPreview';

interface BulkViewProps {
  baseStyle: QRStyleOptions;
  onSaveBulkToGallery: (
    items: Array<{
      name: string;
      type: BulkParseResult['rows'][number]['type'];
      fields: Record<string, string | boolean>;
      encodedContent: string;
      tags: string[];
      fgColor?: string;
      bgColor?: string;
    }>,
  ) => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const BulkView: React.FC<BulkViewProps> = ({
  baseStyle,
  onSaveBulkToGallery,
  onNotify,
}) => {
  const [csvText, setCsvText] = useState('');
  const [parsed, setParsed] = useState<BulkParseResult | null>(null);
  const [filter, setFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [format, setFormat] = useState<BulkZipFormat>('png');
  const [size, setSize] = useState<number>(1024);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const fileRef = useRef<HTMLInputElement>(null);

  const handleParse = (text: string) => {
    setCsvText(text);
    const res = parseBulkCsv(text);
    setParsed(res);
    setFilter('all');
    if (res.rows.length > 0) {
      onNotify(`Parsed ${res.rows.length} rows (${res.validCount} valid, ${res.invalidCount} invalid).`, res.invalidCount ? 'info' : 'success');
    }
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => handleParse(String(reader.result ?? ''));
    reader.onerror = () => onNotify('Could not read CSV file.', 'error');
    reader.readAsText(file);
  };

  const downloadSample = async () => {
    const blob = new Blob([SAMPLE_CSV_FULL], { type: 'text/csv;charset=utf-8' });
    await triggerDownloadBlob(blob, 'qr-studio-sample.csv');
    onNotify('Downloaded sample CSV template.');
  };

  const handleDownloadZip = async () => {
    if (!parsed || parsed.validCount === 0) return;
    setBusy(true);
    setProgress({ done: 0, total: parsed.validCount });
    try {
      const zipBlob = await buildBulkZipBlob(parsed.rows, baseStyle, {
        format,
        size,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      await triggerDownloadBlob(zipBlob, `qr-studio-bulk-${parsed.validCount}-codes.zip`);
      onNotify(`Downloaded ZIP with ${parsed.validCount} QR codes!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ZIP export failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveValid = async () => {
    if (!parsed || parsed.validCount === 0) return;
    const valid = parsed.rows.filter((r) => r.valid);
    await onSaveBulkToGallery(
      valid.map((r) => ({
        name: r.name,
        type: r.type,
        fields: r.fields,
        encodedContent: r.encodedContent,
        tags: r.tags,
        fgColor: r.fgColor,
        bgColor: r.bgColor,
      })),
    );
  };

  const visibleRows = useMemo(() => {
    if (!parsed) return [];
    if (filter === 'valid') return parsed.rows.filter((r) => r.valid);
    if (filter === 'invalid') return parsed.rows.filter((r) => !r.valid);
    return parsed.rows;
  }, [parsed, filter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Bulk CSV Generator</h1>
          <p className="page-subtitle">
            Import a CSV, catch invalid records, apply your current Studio style, and download a ZIP collection
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={downloadSample}>
            <Download size={14} /> Sample CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleParse(SAMPLE_CSV_FULL)}
          >
            <FileSpreadsheet size={14} /> Load Demo Data
          </button>
        </div>
      </div>

      <div className="studio-grid" style={{ gridTemplateColumns: 'minmax(0, 1.35fr) minmax(290px, 0.65fr)', marginBottom: 18 }}>
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            style={{ padding: '20px 16px' }}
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
              if (f) handleFile(f);
            }}
          >
            <Upload size={26} color="var(--violet-500)" />
            <div style={{ fontWeight: 700, fontSize: 14 }}>Upload or Drop CSV File</div>
            <div style={{ fontSize: 12, color: 'var(--charcoal-500)' }}>
              Columns: <span className="mono">name, type, content, ssid, password, tags, fgColor, bgColor</span>
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="field-label" htmlFor="bulk-csv-text">Or Paste CSV Directly</label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleParse(csvText)}
                disabled={!csvText.trim()}
              >
                Validate CSV
              </button>
            </div>
            <textarea
              id="bulk-csv-text"
              className="textarea mono"
              rows={5}
              style={{ fontSize: 11.5 }}
              placeholder={'name,type,content\nMy Site,url,https://example.com\nBadge 1,text,PASS-1001'}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          </div>
        </div>

        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800 }}>Export Collection</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, background: 'var(--cream-100)', borderRadius: 'var(--radius-md)' }}>
            <QRPreview content="https://example.com" styleOptions={{ ...baseStyle, margin: 2 }} displaySize={56} />
            <div style={{ fontSize: 12 }}>
              <div style={{ fontWeight: 700 }}>Active Studio Style</div>
              <div style={{ color: 'var(--charcoal-500)' }}>
                {baseStyle.patternStyle} • ECC {baseStyle.errorCorrectionLevel} • {baseStyle.transparentBg ? 'transparent' : baseStyle.bgColor}
              </div>
            </div>
          </div>

          <div className="field">
            <span className="field-label">File Format inside ZIP</span>
            <div className="segmented">
              {(['png', 'svg', 'both'] as BulkZipFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={format === f ? 'active' : ''}
                  onClick={() => setFormat(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="bulk-size">Image Resolution</label>
            <select
              id="bulk-size"
              className="select"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              <option value={512}>512 × 512 px</option>
              <option value={1024}>1024 × 1024 px</option>
              <option value={2048}>2048 × 2048 px</option>
            </select>
          </div>

          {busy && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>
                Rendering {progress.done} / {progress.total} QR codes…
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            disabled={!parsed || parsed.validCount === 0 || busy}
            onClick={handleDownloadZip}
          >
            <Archive size={15} />
            Download ZIP ({parsed?.validCount ?? 0} QR)
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={!parsed || parsed.validCount === 0 || busy}
            onClick={handleSaveValid}
          >
            <BookmarkPlus size={15} />
            Save Valid to Gallery
          </button>
        </div>
      </div>

      {parsed && parsed.rows.length > 0 && (
        <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-charcoal">Total: {parsed.rows.length}</span>
              <span className="badge badge-mint"><CheckCircle2 size={12} /> Valid: {parsed.validCount}</span>
              {parsed.invalidCount > 0 && (
                <span className="badge badge-danger"><AlertTriangle size={12} /> Invalid: {parsed.invalidCount}</span>
              )}
            </div>
            <div className="segmented" style={{ flex: '0 0 auto', width: 250 }}>
              <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
              <button type="button" className={filter === 'valid' ? 'active' : ''} onClick={() => setFilter('valid')}>Valid</button>
              <button type="button" className={filter === 'invalid' ? 'active' : ''} onClick={() => setFilter('invalid')}>Invalid</button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Status</th>
                  <th>Preview</th>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Encoded Payload / Validation Error</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.rowIndex} className={row.valid ? '' : 'row-invalid'}>
                    <td className="mono">{row.rowIndex}</td>
                    <td>
                      {row.valid ? (
                        <span className="badge badge-mint"><CheckCircle2 size={11} /> Valid</span>
                      ) : (
                        <span className="badge badge-danger"><AlertTriangle size={11} /> Invalid</span>
                      )}
                    </td>
                    <td style={{ width: 52 }}>
                      {row.valid ? (
                        <QRPreview
                          content={row.encodedContent}
                          styleOptions={{
                            ...baseStyle,
                            fgColor: row.fgColor || baseStyle.fgColor,
                            bgColor: row.bgColor || baseStyle.bgColor,
                            margin: 1,
                          }}
                          displaySize={38}
                        />
                      ) : (
                        <span style={{ color: 'var(--danger-500)', fontSize: 11 }}>—</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{row.name}</td>
                    <td><span className="badge badge-violet">{PAYLOAD_META[row.type]?.shortLabel || row.type}</span></td>
                    <td style={{ maxWidth: 380 }}>
                      {row.valid ? (
                        <div className="mono" style={{ fontSize: 11, color: 'var(--charcoal-600)', wordBreak: 'break-all' }}>
                          {row.encodedContent.slice(0, 110)}
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--danger-600)', fontWeight: 600 }}>
                          {row.error}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
