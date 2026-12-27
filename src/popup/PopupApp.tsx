import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  ScanLine,
  Upload,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { QRPreview } from '../components/QRPreview';
import { ToastHost, useToasts } from '../components/ToastHost';
import { DEFAULT_STYLE, type PendingAction, type RecentItem } from '../types/qr';
import { createQRMatrix } from '../lib/qrRenderer';
import { analyzeScannability } from '../lib/contrast';
import {
  copyQRImageToClipboard,
  copyTextToClipboard,
  exportQRAsPng,
  exportQRAsSvg,
} from '../lib/exporter';
import { getRecentItems, pushRecentItem, setPendingAction } from '../lib/chromeStorage';
import { makeId, saveQRCode } from '../lib/db';
import { decodeQRFromFile, type DecodeResult } from '../lib/scanner';
import { detectAndParsePayload } from '../lib/payloads';

type PopupTab = 'page' | 'text' | 'scan' | 'recent';

export const PopupApp: React.FC = () => {
  const { toasts, notify } = useToasts();
  const [tab, setTab] = useState<PopupTab>('page');
  const [pageUrl, setPageUrl] = useState('https://example.com');
  const [pageTitle, setPageTitle] = useState('Current Webpage');
  const [textInput, setTextInput] = useState('');
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [scanResult, setScanResult] = useState<DecodeResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const popupStyle = useMemo(
    () => ({
      ...DEFAULT_STYLE,
      fgColor: '#1E1B24',
      bgColor: '#FFFFFF',
      patternStyle: 'rounded' as const,
      eyeOuterStyle: 'rounded' as const,
      eyeInnerStyle: 'rounded' as const,
      size: 1024,
      margin: 4,
    }),
    [],
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const items = await getRecentItems();
      if (mounted) setRecent(items);

      if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
        try {
          const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (mounted && active?.url) {
            const url = active.url;
            if (/^https?:\/\//i.test(url) || url.length > 0) {
              setPageUrl(url);
              setPageTitle(active.title || 'Current Webpage');
            }
          }
        } catch {
          // Keep default URL gracefully
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const activeContent = tab === 'text' ? textInput.trim() : pageUrl.trim();
  const activeName = tab === 'text' ? textInput.trim().slice(0, 28) || 'Text QR' : pageTitle || 'Webpage QR';
  const activeType = tab === 'text' ? 'text' : 'url';

  const scanScore = useMemo(() => {
    try {
      const content = activeContent || 'https://example.com';
      const matrix = createQRMatrix(content, popupStyle.errorCorrectionLevel);
      return analyzeScannability(popupStyle, matrix.size, content.length);
    } catch {
      return null;
    }
  }, [activeContent, popupStyle]);

  const recordRecent = async (content: string, name: string, type: 'url' | 'text') => {
    const updated = await pushRecentItem({
      id: makeId('rec'),
      name,
      payloadType: type,
      encodedContent: content,
      fgColor: popupStyle.fgColor,
      bgColor: popupStyle.bgColor,
      createdAt: Date.now(),
    });
    setRecent(updated);
  };

  const openDashboard = async (action?: PendingAction) => {
    if (action) {
      await setPendingAction(action);
    }
    const url =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL('dashboard.html')
        : 'dashboard.html';
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      await chrome.tabs.create({ url });
      window.close();
    } else {
      window.open(url, '_blank');
    }
  };

  const handleCopyImage = async () => {
    if (!activeContent) return;
    try {
      await copyQRImageToClipboard(activeContent, popupStyle, 1024);
      await recordRecent(activeContent, activeName, activeType);
      notify('QR image copied to clipboard!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Copy failed.', 'error');
    }
  };

  const handleDownload = async (format: 'png' | 'svg') => {
    if (!activeContent) return;
    try {
      if (format === 'png') {
        await exportQRAsPng(activeContent, popupStyle, activeName, 1024);
      } else {
        await exportQRAsSvg(activeContent, popupStyle, activeName, 1024);
      }
      await recordRecent(activeContent, activeName, activeType);
      notify(`Downloaded ${format.toUpperCase()}!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleSave = async () => {
    if (!activeContent) return;
    try {
      const now = Date.now();
      await saveQRCode({
        id: makeId('qr'),
        name: activeName,
        payloadType: activeType,
        fields: activeType === 'url' ? { url: activeContent } : { text: activeContent },
        encodedContent: activeContent,
        style: popupStyle,
        folderId: null,
        tags: ['popup'],
        favorite: false,
        createdAt: now,
        updatedAt: now,
        source: 'popup',
      });
      await recordRecent(activeContent, activeName, activeType);
      notify('Saved to QR Studio gallery!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const handleScanFile = async (file: File) => {
    setScanning(true);
    setScanResult(null);
    const res = await decodeQRFromFile(file);
    setScanResult(res);
    setScanning(false);
    if (res.found && res.data) {
      const parsed = detectAndParsePayload(res.data);
      await pushRecentItem({
        id: makeId('rec'),
        name: parsed.summary.slice(0, 32),
        payloadType: parsed.type,
        encodedContent: res.data,
        fgColor: '#6D4AFF',
        bgColor: '#FAF6F0',
        createdAt: Date.now(),
      }).then(setRecent);
      notify('QR decoded locally!');
    } else {
      notify(res.error || 'No QR code detected.', 'error');
    }
  };

  const parsedScan = scanResult?.found && scanResult.data ? detectAndParsePayload(scanResult.data) : null;

  return (
    <div className="popup-shell">
      <header className="popup-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <BrandMark size={28} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
              QR Studio
            </div>
            <div style={{ fontSize: 10.5, color: '#b8b0c8' }}>100% local • Manifest V3</div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-mint btn-sm"
          onClick={() => openDashboard()}
        >
          <ExternalLink size={12} /> Studio
        </button>
      </header>

      <nav className="popup-nav" aria-label="Popup sections">
        <button
          type="button"
          className={`popup-nav-btn ${tab === 'page' ? 'active' : ''}`}
          onClick={() => setTab('page')}
        >
          <Globe size={13} /> Page
        </button>
        <button
          type="button"
          className={`popup-nav-btn ${tab === 'text' ? 'active' : ''}`}
          onClick={() => setTab('text')}
        >
          <FileText size={13} /> Text
        </button>
        <button
          type="button"
          className={`popup-nav-btn ${tab === 'scan' ? 'active' : ''}`}
          onClick={() => setTab('scan')}
        >
          <ScanLine size={13} /> Scan
        </button>
        <button
          type="button"
          className={`popup-nav-btn ${tab === 'recent' ? 'active' : ''}`}
          onClick={() => setTab('recent')}
        >
          <Clock size={13} /> Recent
        </button>
      </nav>

      <main className="popup-content">
        {(tab === 'page' || tab === 'text') && (
          <>
            <div className="qr-stage" style={{ padding: 14 }}>
              <QRPreview
                content={activeContent || 'https://example.com'}
                styleOptions={popupStyle}
                displaySize={186}
              />
            </div>

            {scanScore && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
                <span className={`badge ${scanScore.score >= 70 ? 'badge-mint' : 'badge-amber'}`}>
                  Scannable {scanScore.score}/100
                </span>
                <span style={{ color: 'var(--charcoal-500)' }}>
                  {activeContent.length} chars • ECC M
                </span>
              </div>
            )}

            {tab === 'page' ? (
              <div className="field">
                <label className="field-label" htmlFor="popup-url">Current Webpage URL</label>
                <input
                  id="popup-url"
                  className="input mono"
                  style={{ fontSize: 11.5, padding: '7px 10px' }}
                  value={pageUrl}
                  onChange={(e) => setPageUrl(e.target.value)}
                />
              </div>
            ) : (
              <div className="field">
                <label className="field-label" htmlFor="popup-text">Quick Text QR</label>
                <textarea
                  id="popup-text"
                  className="textarea"
                  rows={2}
                  style={{ minHeight: 58, fontSize: 12.5, padding: '7px 10px' }}
                  placeholder="Type or paste any text to generate instantly..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyImage} disabled={!activeContent}>
                <Copy size={13} /> Copy
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownload('png')} disabled={!activeContent}>
                <Download size={13} /> PNG
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownload('svg')} disabled={!activeContent}>
                <Download size={13} /> SVG
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSave} disabled={!activeContent}>
                <BookmarkPlus size={13} /> Save
              </button>
            </div>
          </>
        )}

        {tab === 'scan' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleScanFile(f);
                e.target.value = '';
              }}
            />
            <div
              className="dropzone"
              style={{ padding: '26px 14px' }}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleScanFile(f);
              }}
            >
              <Upload size={24} color="var(--violet-500)" />
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {scanning ? 'Decoding image locally…' : 'Drop or Upload QR Image'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--charcoal-500)' }}>
                PNG, JPG, WebP, or SVG • Processed 100% offline
              </div>
            </div>

            {scanResult?.found && scanResult.data && parsedScan && (
              <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="badge badge-mint">Decoded • {parsedScan.type.toUpperCase()}</span>
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11.5,
                    background: 'var(--cream-100)',
                    padding: 8,
                    borderRadius: 8,
                    wordBreak: 'break-all',
                    maxHeight: 96,
                    overflowY: 'auto',
                  }}
                >
                  {scanResult.data}
                </div>
                {parsedScan.warning && (
                  <div className="badge badge-amber" style={{ borderRadius: 8, padding: '6px 8px', whiteSpace: 'normal' }}>
                    {parsedScan.warning}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={async () => {
                      await copyTextToClipboard(scanResult.data!);
                      notify('Copied decoded content!');
                    }}
                  >
                    <Copy size={12} /> Copy Text
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() =>
                      openDashboard({
                        type: 'generate',
                        payloadType: parsedScan.type,
                        content: scanResult.data!,
                        source: 'scanner',
                        timestamp: Date.now(),
                      })
                    }
                  >
                    Customize
                  </button>
                </div>
              </div>
            )}

            {scanResult && !scanResult.found && (
              <div className="card" style={{ padding: 12, color: 'var(--danger-600)', fontSize: 12, background: 'var(--danger-100)' }}>
                {scanResult.error}
              </div>
            )}
          </div>
        )}

        {tab === 'recent' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recent.length === 0 ? (
              <div className="empty-state" style={{ padding: '36px 12px' }}>
                <div className="empty-icon"><Clock size={22} /></div>
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--charcoal-900)' }}>No recent QR codes yet</div>
                <div style={{ fontSize: 11.5 }}>Copy, save, export, or scan a QR to see it here.</div>
              </div>
            ) : (
              recent.map((item) => (
                <div
                  key={item.id}
                  className="card"
                  style={{ padding: 9, display: 'flex', alignItems: 'center', gap: 10 }}
                >
                  <QRPreview
                    content={item.encodedContent}
                    styleOptions={{
                      ...popupStyle,
                      fgColor: item.fgColor || '#1E1B24',
                      bgColor: item.bgColor || '#FFFFFF',
                      margin: 2,
                    }}
                    displaySize={44}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--charcoal-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.encodedContent}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon"
                    title="Open in Studio"
                    onClick={() =>
                      openDashboard({
                        type: 'generate',
                        payloadType: item.payloadType,
                        content: item.encodedContent,
                        name: item.name,
                        source: 'popup',
                        timestamp: Date.now(),
                      })
                    }
                  >
                    <ExternalLink size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <footer className="popup-footer">
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%' }}
          onClick={() =>
            openDashboard(
              (tab === 'page' || tab === 'text') && activeContent
                ? {
                    type: 'generate',
                    payloadType: activeType,
                    content: activeContent,
                    name: activeName,
                    source: 'popup',
                    timestamp: Date.now(),
                  }
                : undefined,
            )
          }
        >
          <ExternalLink size={14} /> Open Full QR Studio Dashboard
        </button>
      </footer>

      <ToastHost toasts={toasts} />
    </div>
  );
};
