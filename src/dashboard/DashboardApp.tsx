import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  ScanLine,
  Settings,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STYLE,
  type FolderRecord,
  type PayloadType,
  type PendingAction,
  type QRRecord,
  type QRStyleOptions,
  type StudioSettings,
} from '../types/qr';
import { BrandMark } from '../components/BrandMark';
import { PayloadForm } from '../components/PayloadForm';
import { StyleCustomizer } from '../components/StyleCustomizer';
import { QRPreview } from '../components/QRPreview';
import { ScannabilityCard } from '../components/ScannabilityCard';
import { ToastHost, useToasts } from '../components/ToastHost';
import { GalleryView } from './views/GalleryView';
import { BulkView } from './views/BulkView';
import { ScannerView } from './views/ScannerView';
import { SettingsView } from './views/SettingsView';
import {
  buildPayload,
  createDefaultFields,
  deriveDefaultName,
  detectAndParsePayload,
  validatePayload,
} from '../lib/payloads';
import { createQRMatrix } from '../lib/qrRenderer';
import { analyzeScannability } from '../lib/contrast';
import {
  copyQRImageToClipboard,
  copyTextToClipboard,
  exportQRAsPdf,
  exportQRAsPng,
  exportQRAsSvg,
} from '../lib/exporter';
import { verifyGeneratedQR, type VerificationResult } from '../lib/scanner';
import {
  deleteFolder,
  deleteQRCode,
  getAllFolders,
  getAllQRCodes,
  makeId,
  saveFolder,
  saveManyQRCodes,
  saveQRCode,
} from '../lib/db';
import {
  consumePendingAction,
  getSettings,
  pushRecentItem,
  saveSettings,
} from '../lib/chromeStorage';

type NavView = 'studio' | 'gallery' | 'bulk' | 'scanner' | 'settings';

const FOLDER_COLORS = ['#6D4AFF', '#22C59E', '#1E1B24', '#EC4899', '#D97706', '#0EA5E9'];

export const DashboardApp: React.FC = () => {
  const { toasts, notify } = useToasts();
  const [view, setView] = useState<NavView>('studio');
  const [records, setRecords] = useState<QRRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string | null | 'all' | 'favorites'>('all');

  // Active Studio state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [payloadType, setPayloadType] = useState<PayloadType>('url');
  const [fields, setFields] = useState<Record<string, string | boolean>>({
    url: 'https://github.com',
  });
  const [style, setStyle] = useState<QRStyleOptions>(DEFAULT_STYLE);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [showRaw, setShowRaw] = useState(false);

  // Verification state
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  // New folder modal
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);

  const applyPendingAction = useCallback(
    (action: PendingAction) => {
      const parsed = detectAndParsePayload(action.content);
      setEditingId(null);
      setPayloadType(parsed.type);
      setFields(parsed.fields);
      setName(action.name || deriveDefaultName(parsed.type, parsed.fields, action.content));
      setVerification(null);
      setView('studio');
      notify(
        action.source === 'context-menu'
          ? 'Loaded content from right-click menu!'
          : 'Loaded QR into Studio!',
        'info',
      );
    },
    [notify],
  );

  const reloadData = useCallback(async () => {
    const [loadedRecords, loadedFolders, loadedSettings] = await Promise.all([
      getAllQRCodes(),
      getAllFolders(),
      getSettings(),
    ]);
    setRecords(loadedRecords);
    setFolders(loadedFolders);
    setSettings(loadedSettings);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await reloadData();
        const pending = await consumePendingAction();
        if (active && pending) {
          applyPendingAction(pending);
        }
      } catch (err) {
        console.error('[QR Studio] Init error:', err);
        notify('Storage initialization encountered an issue.', 'error');
      }
    })();

    // Listen for live handoffs from background service worker when dashboard tab is already open
    const msgListener = (msg: { type?: string; action?: PendingAction }) => {
      if (msg?.type === 'QR_STUDIO_PENDING_ACTION' && msg.action) {
        consumePendingAction().catch(() => undefined);
        applyPendingAction(msg.action);
      }
    };
    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(msgListener);
    }
    return () => {
      active = false;
      if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.removeListener(msgListener);
      }
    };
  }, [applyPendingAction, notify, reloadData]);

  const validation = useMemo(() => validatePayload(payloadType, fields), [payloadType, fields]);
  const encodedContent = useMemo(
    () => (validation.valid ? buildPayload(payloadType, fields) : ''),
    [payloadType, fields, validation.valid],
  );
  const previewContent = encodedContent || 'https://example.com';

  const scannability = useMemo(() => {
    try {
      const matrix = createQRMatrix(previewContent, style.errorCorrectionLevel);
      return analyzeScannability(style, matrix.size, previewContent.length);
    } catch {
      return {
        score: 0,
        status: 'risk' as const,
        contrastRatio: 1,
        issues: [
          {
            level: 'error' as const,
            code: 'OVERFLOW',
            title: 'Payload too large',
            detail: 'Reduce text length or lower error correction level.',
          },
        ],
      };
    }
  }, [previewContent, style]);

  // Clear verification badge when QR changes
  useEffect(() => {
    setVerification(null);
  }, [previewContent, style]);

  const handleTypeChange = (nextType: PayloadType) => {
    setPayloadType(nextType);
    setFields(createDefaultFields(nextType));
    setEditingId(null);
    setName('');
  };

  const handleFieldChange = (key: string, value: string | boolean) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleStyleChange = (patch: Partial<QRStyleOptions>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
  };

  const handleVerify = async () => {
    if (!encodedContent) return;
    setVerifying(true);
    const res = await verifyGeneratedQR(encodedContent, style);
    setVerification(res);
    setVerifying(false);
    if (res.matches) notify('Verified! Local decoder matched exact payload.');
    else notify(res.error || 'Decoder could not read this QR design.', 'error');
  };

  const activeDisplayName = name.trim() || deriveDefaultName(payloadType, fields, previewContent);

  const trackRecent = async (content: string, label: string, type: PayloadType) => {
    await pushRecentItem({
      id: makeId('rec'),
      name: label,
      payloadType: type,
      encodedContent: content,
      fgColor: style.fgColor,
      bgColor: style.bgColor,
      createdAt: Date.now(),
    });
  };

  const handleSaveToGallery = async () => {
    if (!validation.valid || !encodedContent) {
      notify(validation.error || 'Please fix the input fields before saving.', 'error');
      return;
    }
    const now = Date.now();
    const tags = Array.from(
      new Set(
        tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    );
    const existing = editingId ? records.find((r) => r.id === editingId) : undefined;
    const record: QRRecord = {
      id: existing?.id ?? makeId('qr'),
      name: activeDisplayName,
      payloadType,
      fields: { ...fields },
      encodedContent,
      style: { ...style },
      folderId,
      tags,
      favorite: existing?.favorite ?? false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      source: 'studio',
    };
    await saveQRCode(record);
    await trackRecent(encodedContent, record.name, payloadType);
    setEditingId(record.id);
    await reloadData();
    notify(existing ? 'QR code updated in gallery!' : 'Saved to QR Gallery!');
  };

  const handleExport = async (format: 'png' | 'svg' | 'pdf') => {
    if (!validation.valid || !encodedContent) {
      notify(validation.error || 'Fix input fields before exporting.', 'error');
      return;
    }
    try {
      if (format === 'png') await exportQRAsPng(encodedContent, style, activeDisplayName, style.size);
      if (format === 'svg') await exportQRAsSvg(encodedContent, style, activeDisplayName, style.size);
      if (format === 'pdf') await exportQRAsPdf(encodedContent, style, activeDisplayName, style.size);
      await trackRecent(encodedContent, activeDisplayName, payloadType);
      notify(`Exported ${format.toUpperCase()} (${style.size}px)!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  const handleCopyPng = async () => {
    if (!validation.valid || !encodedContent) return;
    try {
      await copyQRImageToClipboard(encodedContent, style, style.size);
      await trackRecent(encodedContent, activeDisplayName, payloadType);
      notify('QR image copied to clipboard!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Clipboard copy failed.', 'error');
    }
  };

  const handleEditInStudio = (rec: QRRecord) => {
    setEditingId(rec.id);
    setName(rec.name);
    setPayloadType(rec.payloadType);
    setFields({ ...rec.fields });
    setStyle({ ...DEFAULT_STYLE, ...rec.style });
    setFolderId(rec.folderId);
    setTagsInput(rec.tags.join(', '));
    setView('studio');
    notify(`Loaded "${rec.name}" into Studio.`, 'info');
  };

  const handleDuplicate = async (rec: QRRecord) => {
    const now = Date.now();
    await saveQRCode({
      ...rec,
      id: makeId('qr'),
      name: `${rec.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    });
    await reloadData();
    notify('Duplicated QR code.');
  };

  const handleDeleteRecord = async (id: string) => {
    await deleteQRCode(id);
    if (editingId === id) setEditingId(null);
    await reloadData();
    notify('QR code deleted.', 'info');
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    await saveFolder({
      id: makeId('folder'),
      name: trimmed,
      color: newFolderColor,
      createdAt: Date.now(),
    });
    setNewFolderName('');
    setFolderModalOpen(false);
    await reloadData();
    notify(`Folder "${trimmed}" created.`);
  };

  const handleDeleteFolder = async (id: string) => {
    await deleteFolder(id);
    if (selectedFolderFilter === id) setSelectedFolderFilter('all');
    if (folderId === id) setFolderId(null);
    await reloadData();
    notify('Folder removed (QR codes kept as Unfiled).', 'info');
  };

  const handleStartFresh = () => {
    setEditingId(null);
    setName('');
    setPayloadType('url');
    setFields({ url: 'https://example.com' });
    setStyle({ ...DEFAULT_STYLE, errorCorrectionLevel: settings.defaultErrorCorrection, size: settings.defaultExportSize });
    setTagsInput('');
    setView('studio');
  };

  return (
    <div className="dash-shell">
      {/* Charcoal Studio Sidebar */}
      <aside className="dash-sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 6px' }}>
          <BrandMark size={34} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: '-0.025em', color: '#ffffff' }}>
              QR Studio
            </div>
            <div style={{ fontSize: 11, color: '#9c93b0' }}>Local Design Workspace</div>
          </div>
        </div>

        <nav className="dash-nav-group" aria-label="Primary navigation">
          <div className="dash-nav-label">Workspace</div>
          <button
            type="button"
            className={`dash-nav-item ${view === 'studio' ? 'active' : ''}`}
            onClick={() => setView('studio')}
          >
            <span className="dash-nav-item-left"><Sparkles size={16} /> Studio</span>
          </button>
          <button
            type="button"
            className={`dash-nav-item ${view === 'gallery' ? 'active' : ''}`}
            onClick={() => setView('gallery')}
          >
            <span className="dash-nav-item-left"><LayoutGrid size={16} /> Gallery</span>
            <span className="dash-count">{records.length}</span>
          </button>
          <button
            type="button"
            className={`dash-nav-item ${view === 'bulk' ? 'active' : ''}`}
            onClick={() => setView('bulk')}
          >
            <span className="dash-nav-item-left"><FileSpreadsheet size={16} /> Bulk CSV</span>
          </button>
          <button
            type="button"
            className={`dash-nav-item ${view === 'scanner' ? 'active' : ''}`}
            onClick={() => setView('scanner')}
          >
            <span className="dash-nav-item-left"><ScanLine size={16} /> Scanner</span>
          </button>
          <button
            type="button"
            className={`dash-nav-item ${view === 'settings' ? 'active' : ''}`}
            onClick={() => setView('settings')}
          >
            <span className="dash-nav-item-left"><Settings size={16} /> Settings</span>
          </button>
        </nav>

        <div className="dash-nav-group" style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 6px 4px 10px' }}>
            <span className="dash-nav-label" style={{ padding: 0 }}>Folders</span>
            <button
              type="button"
              onClick={() => setFolderModalOpen(true)}
              title="New Folder"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#e4def0',
                borderRadius: 6,
                width: 22,
                height: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FolderPlus size={13} />
            </button>
          </div>
          <button
            type="button"
            className="dash-nav-item"
            onClick={() => {
              setSelectedFolderFilter('favorites');
              setView('gallery');
            }}
          >
            <span className="dash-nav-item-left"><Star size={14} color="#F59E0B" /> Favorites</span>
            <span className="dash-count">{records.filter((r) => r.favorite).length}</span>
          </button>
          {folders.map((f) => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                type="button"
                className="dash-nav-item"
                style={{ flex: 1 }}
                onClick={() => {
                  setSelectedFolderFilter(f.id);
                  setView('gallery');
                }}
              >
                <span className="dash-nav-item-left">
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: f.color, flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
                </span>
                <span className="dash-count">{records.filter((r) => r.folderId === f.id).length}</span>
              </button>
              <button
                type="button"
                title={`Delete folder ${f.name}`}
                onClick={() => handleDeleteFolder(f.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#7f7692',
                  padding: 5,
                  borderRadius: 6,
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 'var(--radius-md)',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.07)',
            fontSize: 11.5,
            color: '#c9c2d8',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--mint-400)' }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--mint-400)' }} />
            100% Local Engine
          </div>
          <div>Zero external APIs. Every QR is rendered &amp; decoded inside Chrome.</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="dash-main">
        {view === 'studio' && (
          <div>
            <div className="page-header">
              <div>
                <h1 className="page-title">
                  {editingId ? `Editing: ${activeDisplayName}` : 'QR Design Studio'}
                </h1>
                <p className="page-subtitle">
                  Craft high-contrast, custom-styled QR codes with live scannability validation
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {editingId && (
                  <button type="button" className="btn btn-secondary" onClick={handleStartFresh}>
                    New QR
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={handleSaveToGallery}>
                  <BookmarkPlus size={15} />
                  {editingId ? 'Update Saved QR' : 'Save to Gallery'}
                </button>
              </div>
            </div>

            <div className="studio-grid">
              {/* Left Editor Column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>1. Content &amp; Payload</h2>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowRaw((v) => !v)}
                    >
                      <Code2 size={13} /> {showRaw ? 'Hide Raw' : 'Raw Payload'}
                    </button>
                  </div>

                  <PayloadForm
                    type={payloadType}
                    fields={fields}
                    onTypeChange={handleTypeChange}
                    onFieldChange={handleFieldChange}
                    validationError={!validation.valid ? validation.error : undefined}
                  />

                  {showRaw && (
                    <div className="field">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="field-label">Encoded QR String</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await copyTextToClipboard(encodedContent);
                            notify('Copied raw payload!');
                          }}
                          disabled={!encodedContent}
                        >
                          <Copy size={12} /> Copy
                        </button>
                      </div>
                      <pre
                        className="mono"
                        style={{
                          margin: 0,
                          padding: 11,
                          background: 'var(--charcoal-900)',
                          color: 'var(--mint-400)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: 11.5,
                          overflowX: 'auto',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-all',
                        }}
                      >
                        {encodedContent || '(Complete required fields to preview encoded payload)'}
                      </pre>
                    </div>
                  )}
                </section>

                <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>2. Customize Design</h2>
                  <StyleCustomizer style={style} onChange={handleStyleChange} onNotify={notify} />
                </section>

                <section className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>3. Save Details (Optional)</h2>
                  <div className="field-row">
                    <div className="field">
                      <label className="field-label" htmlFor="studio-name">QR Name</label>
                      <input
                        id="studio-name"
                        className="input"
                        placeholder={activeDisplayName}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="studio-folder">Folder</label>
                      <select
                        id="studio-folder"
                        className="select"
                        value={folderId || ''}
                        onChange={(e) => setFolderId(e.target.value || null)}
                      >
                        <option value="">Unfiled</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="studio-tags">Tags (comma separated)</label>
                    <input
                      id="studio-tags"
                      className="input"
                      placeholder="launch, print, flyer"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                    />
                  </div>
                </section>
              </div>

              {/* Right Sticky Preview Column */}
              <aside className="studio-preview-col">
                <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: 14 }}>Live Preview</span>
                    <span className="badge badge-cream">
                      {style.size}px • ECC {style.errorCorrectionLevel}
                    </span>
                  </div>

                  <div className="qr-stage" style={{ padding: 26 }}>
                    <QRPreview
                      content={previewContent}
                      styleOptions={style}
                      displaySize={268}
                      showCheckerboard={settings.showGridOnTransparent}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!validation.valid}
                      onClick={() => handleExport('png')}
                    >
                      <Download size={14} /> PNG
                    </button>
                    <button
                      type="button"
                      className="btn btn-dark"
                      disabled={!validation.valid}
                      onClick={() => handleExport('svg')}
                    >
                      <Download size={14} /> SVG
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={!validation.valid}
                      onClick={() => handleExport('pdf')}
                    >
                      <Download size={14} /> PDF
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                      disabled={!validation.valid}
                      onClick={handleCopyPng}
                    >
                      <Copy size={14} /> Copy Image
                    </button>
                    <button
                      type="button"
                      className="btn btn-mint"
                      style={{ flex: 1 }}
                      disabled={!validation.valid}
                      onClick={handleSaveToGallery}
                    >
                      <BookmarkPlus size={14} /> {editingId ? 'Update' : 'Save'}
                    </button>
                  </div>
                </div>

                <ScannabilityCard
                  report={scannability}
                  verification={verification}
                  verifying={verifying}
                  onVerify={validation.valid ? handleVerify : undefined}
                />
              </aside>
            </div>
          </div>
        )}

        {view === 'gallery' && (
          <GalleryView
            records={records}
            folders={folders}
            selectedFolderId={selectedFolderFilter}
            onSelectFolder={setSelectedFolderFilter}
            onEditInStudio={handleEditInStudio}
            onUpdateRecord={async (updated) => {
              await saveQRCode(updated);
              await reloadData();
            }}
            onDuplicateRecord={handleDuplicate}
            onDeleteRecord={handleDeleteRecord}
            onCreateNew={handleStartFresh}
            onNotify={notify}
          />
        )}

        {view === 'bulk' && (
          <BulkView
            baseStyle={style}
            onSaveBulkToGallery={async (items) => {
              const now = Date.now();
              const recordsToSave: QRRecord[] = items.map((it, idx) => ({
                id: makeId('qr'),
                name: it.name,
                payloadType: it.type,
                fields: it.fields,
                encodedContent: it.encodedContent,
                style: {
                  ...style,
                  fgColor: it.fgColor || style.fgColor,
                  bgColor: it.bgColor || style.bgColor,
                },
                folderId: null,
                tags: Array.from(new Set(['bulk', ...it.tags])),
                favorite: false,
                createdAt: now + idx,
                updatedAt: now + idx,
                source: 'bulk',
              }));
              await saveManyQRCodes(recordsToSave);
              await reloadData();
              notify(`Saved ${recordsToSave.length} bulk QR codes to Gallery!`);
            }}
            onNotify={notify}
          />
        )}

        {view === 'scanner' && (
          <ScannerView
            onOpenInStudio={(type, content, suggestedName) => {
              const parsed = detectAndParsePayload(content);
              setEditingId(null);
              setPayloadType(type);
              setFields(parsed.fields);
              setName(suggestedName || '');
              setView('studio');
              notify('Opened decoded QR in Studio.');
            }}
            onSaveScanned={async (type, content, scannedName) => {
              const parsed = detectAndParsePayload(content);
              const now = Date.now();
              await saveQRCode({
                id: makeId('qr'),
                name: scannedName || 'Scanned QR',
                payloadType: type,
                fields: parsed.fields,
                encodedContent: content,
                style: { ...DEFAULT_STYLE },
                folderId: null,
                tags: ['scanned'],
                favorite: false,
                createdAt: now,
                updatedAt: now,
                source: 'scanner',
              });
              await reloadData();
              notify('Saved scanned QR to Gallery!');
            }}
            onNotify={notify}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={async (partial) => {
              const next = await saveSettings(partial);
              setSettings(next);
              notify('Settings saved.');
            }}
            onDataChanged={reloadData}
            onNotify={notify}
          />
        )}
      </main>

      {/* Create Folder Modal */}
      {folderModalOpen && (
        <div className="modal-backdrop" onClick={() => setFolderModalOpen(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateFolder}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>New Folder</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setFolderModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="new-folder-name">Folder Name</label>
              <input
                id="new-folder-name"
                className="input"
                placeholder="Client Campaigns"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="field">
              <span className="field-label">Color</span>
              <div style={{ display: 'flex', gap: 8 }}>
                {FOLDER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewFolderColor(c)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: c,
                      border: newFolderColor === c ? '3px solid var(--charcoal-900)' : '2px solid transparent',
                      boxShadow: newFolderColor === c ? '0 0 0 2px #fff inset' : 'none',
                    }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setFolderModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!newFolderName.trim()}>
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}

      <ToastHost toasts={toasts} />
    </div>
  );
};
