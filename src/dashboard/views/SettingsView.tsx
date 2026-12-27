import React, { useRef, useState } from 'react';
import {
  Download,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ErrorCorrectionLevel, ExportFormat, StudioSettings } from '../../types/qr';
import {
  clearAllDatabaseData,
  exportDatabaseBackup,
  importDatabaseBackup,
} from '../../lib/db';
import { clearRecentItems } from '../../lib/chromeStorage';
import { triggerDownloadBlob } from '../../lib/exporter';

interface SettingsViewProps {
  settings: StudioSettings;
  onUpdateSettings: (partial: Partial<StudioSettings>) => Promise<void>;
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onDataChanged,
  onNotify,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExportBackup = async () => {
    const backup = await exportDatabaseBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    await triggerDownloadBlob(blob, `qr-studio-backup-${new Date().toISOString().slice(0, 10)}.json`);
    onNotify(`Exported ${backup.qrcodes.length} QR codes and ${backup.folders.length} folders.`);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importDatabaseBackup(parsed);
      await onDataChanged();
      onNotify(`Imported ${res.qrcodesAdded} QR codes and ${res.foldersAdded} folders!`);
    } catch {
      onNotify('Invalid backup JSON file.', 'error');
    }
  };

  const handleClearAll = async () => {
    await clearAllDatabaseData();
    await clearRecentItems();
    await onDataChanged();
    setConfirmClear(false);
    onNotify('All local QR data cleared.', 'info');
  };

  return (
    <div style={{ maxWidth: 780 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Privacy</h1>
          <p className="page-subtitle">Configure studio defaults, local backups, and extension behavior</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Studio Defaults</h3>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="set-format">Default Export Format</label>
              <select
                id="set-format"
                className="select"
                value={settings.defaultExportFormat}
                onChange={(e) => onUpdateSettings({ defaultExportFormat: e.target.value as ExportFormat })}
              >
                <option value="png">PNG Image</option>
                <option value="svg">SVG Vector</option>
                <option value="pdf">PDF Print Sheet</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="set-size">Default Export Size</label>
              <select
                id="set-size"
                className="select"
                value={settings.defaultExportSize}
                onChange={(e) => onUpdateSettings({ defaultExportSize: Number(e.target.value) })}
              >
                <option value={512}>512 × 512 px</option>
                <option value={1024}>1024 × 1024 px</option>
                <option value={2048}>2048 × 2048 px</option>
                <option value={4096}>4096 × 4096 px</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="set-ec">Default Error Correction</label>
            <select
              id="set-ec"
              className="select"
              style={{ maxWidth: 260 }}
              value={settings.defaultErrorCorrection}
              onChange={(e) => onUpdateSettings({ defaultErrorCorrection: e.target.value as ErrorCorrectionLevel })}
            >
              <option value="L">L — 7% recovery (compact)</option>
              <option value="M">M — 15% recovery (standard)</option>
              <option value="Q">Q — 25% recovery (logo friendly)</option>
              <option value="H">H — 30% recovery (maximum safety)</option>
            </select>
          </div>

          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.showGridOnTransparent}
              onChange={(e) => onUpdateSettings({ showGridOnTransparent: e.target.checked })}
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>Show checkerboard behind transparent QR previews</span>
          </label>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Backup &amp; Restore</h3>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--charcoal-500)' }}>
            Export your entire IndexedDB library (saved QR codes, styles, folders, and tags) to a local JSON file.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportBackup(f);
              e.target.value = '';
            }}
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleExportBackup}>
              <Download size={14} /> Export JSON Backup
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Import JSON Backup
            </button>
            {!confirmClear ? (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmClear(true)}>
                <Trash2 size={14} /> Clear All Data
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button type="button" className="btn btn-danger" onClick={handleClearAll}>
                  Confirm Erase
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmClear(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 20, background: 'var(--charcoal-900)', color: 'var(--cream-100)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} color="var(--mint-400)" />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Offline &amp; Privacy Guarantee</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, fontSize: 12.5, color: '#d6d0e2' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Lock size={14} color="var(--violet-400)" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>Zero external APIs, analytics, trackers, or API keys.</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Lock size={14} color="var(--mint-400)" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>All generation, styling, PDF/ZIP export, and decoding run locally.</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Lock size={14} color="var(--violet-400)" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>Minimal MV3 permissions: activeTab, contextMenus, storage, downloads.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
