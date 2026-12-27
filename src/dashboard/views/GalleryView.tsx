import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  FolderOpen,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { FolderRecord, PayloadType, QRRecord } from '../../types/qr';
import { QRPreview } from '../../components/QRPreview';
import {
  copyQRImageToClipboard,
  exportQRAsPdf,
  exportQRAsPng,
  exportQRAsSvg,
} from '../../lib/exporter';
import { PAYLOAD_META } from '../../lib/payloads';

interface GalleryViewProps {
  records: QRRecord[];
  folders: FolderRecord[];
  selectedFolderId: string | null | 'all' | 'favorites';
  onSelectFolder: (id: string | null | 'all' | 'favorites') => void;
  onEditInStudio: (record: QRRecord) => void;
  onUpdateRecord: (record: QRRecord) => Promise<void>;
  onDuplicateRecord: (record: QRRecord) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
  onCreateNew: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  records,
  folders,
  selectedFolderId,
  onSelectFolder,
  onEditInStudio,
  onUpdateRecord,
  onDuplicateRecord,
  onDeleteRecord,
  onCreateNew,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<PayloadType | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'created'>('updated');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [editing, setEditing] = useState<QRRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editFolder, setEditFolder] = useState<string>('');
  const [editTags, setEditTags] = useState('');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      for (const t of r.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [records]);

  const folderMap = useMemo(() => {
    const map = new Map<string, FolderRecord>();
    folders.forEach((f) => map.set(f.id, f));
    return map;
  }, [folders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((r) => {
        if (selectedFolderId === 'favorites' && !r.favorite) return false;
        if (
          selectedFolderId !== 'all' &&
          selectedFolderId !== 'favorites' &&
          (selectedFolderId === null ? r.folderId !== null : r.folderId !== selectedFolderId)
        ) {
          return false;
        }
        if (typeFilter !== 'all' && r.payloadType !== typeFilter) return false;
        if (tagFilter !== 'all' && !r.tags.includes(tagFilter)) return false;
        if (q) {
          const hay = `${r.name} ${r.encodedContent} ${r.tags.join(' ')} ${r.payloadType}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'created') return b.createdAt - a.createdAt;
        return b.updatedAt - a.updatedAt;
      });
  }, [records, selectedFolderId, typeFilter, tagFilter, query, sortBy]);

  const openEditModal = (rec: QRRecord) => {
    setEditing(rec);
    setEditName(rec.name);
    setEditFolder(rec.folderId || '');
    setEditTags(rec.tags.join(', '));
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanName = editName.trim() || editing.name;
    const cleanTags = editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await onUpdateRecord({
      ...editing,
      name: cleanName,
      folderId: editFolder || null,
      tags: Array.from(new Set(cleanTags)),
      updatedAt: Date.now(),
    });
    setEditing(null);
    onNotify('QR details updated.');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">QR Gallery</h1>
          <p className="page-subtitle">
            {filtered.length} of {records.length} saved QR codes • Stored privately in IndexedDB
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCreateNew}>
          <Plus size={15} /> Create QR Code
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="card" style={{ padding: 14, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={15}
              color="var(--charcoal-400)"
              style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search by name, URL, text, or tag..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 145 }}
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as PayloadType | 'all')}
          >
            <option value="all">All Types</option>
            {(Object.keys(PAYLOAD_META) as PayloadType[]).map((t) => (
              <option key={t} value={t}>{PAYLOAD_META[t].label}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 140 }}
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
          >
            <option value="all">All Tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>#{t}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 145 }}
            aria-label="Sort QR codes"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'created')}
          >
            <option value="updated">Recently Updated</option>
            <option value="created">Newest First</option>
            <option value="name">Name (A–Z)</option>
          </select>

          <div className="segmented" style={{ flex: '0 0 auto' }}>
            <button
              type="button"
              className={layout === 'grid' ? 'active' : ''}
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              className={layout === 'list' ? 'active' : ''}
              onClick={() => setLayout('list')}
              aria-label="List view"
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Folder pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${selectedFolderId === 'all' ? 'btn-dark' : 'btn-secondary'}`}
            onClick={() => onSelectFolder('all')}
          >
            All ({records.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${selectedFolderId === 'favorites' ? 'btn-dark' : 'btn-secondary'}`}
            onClick={() => onSelectFolder('favorites')}
          >
            <Star size={12} /> Favorites ({records.filter((r) => r.favorite).length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${selectedFolderId === null ? 'btn-dark' : 'btn-secondary'}`}
            onClick={() => onSelectFolder(null)}
          >
            Unfiled ({records.filter((r) => !r.folderId).length})
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`btn btn-sm ${selectedFolderId === f.id ? 'btn-dark' : 'btn-secondary'}`}
              onClick={() => onSelectFolder(f.id)}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: f.color }} />
              {f.name} ({records.filter((r) => r.folderId === f.id).length})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon"><FolderOpen size={24} /></div>
          <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--charcoal-900)' }}>
            {records.length === 0 ? 'Your gallery is empty' : 'No QR codes match these filters'}
          </div>
          <div style={{ maxWidth: 340, fontSize: 13 }}>
            {records.length === 0
              ? 'Save QR codes from the Studio, extension popup, or bulk CSV importer to organize them here.'
              : 'Try clearing your search query or switching folders.'}
          </div>
          {records.length === 0 && (
            <button type="button" className="btn btn-primary" onClick={onCreateNew}>
              <Plus size={14} /> Open Studio
            </button>
          )}
        </div>
      ) : layout === 'grid' ? (
        <div className="gallery-grid">
          {filtered.map((rec) => {
            const folder = rec.folderId ? folderMap.get(rec.folderId) : undefined;
            return (
              <article key={rec.id} className="card gallery-card">
                <div className="gallery-thumb">
                  <QRPreview content={rec.encodedContent} styleOptions={rec.style} displaySize={148} />
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon"
                    title={rec.favorite ? 'Remove favorite' : 'Add to favorites'}
                    onClick={() => onUpdateRecord({ ...rec, favorite: !rec.favorite, updatedAt: Date.now() })}
                    style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28 }}
                  >
                    <Star
                      size={14}
                      fill={rec.favorite ? '#F59E0B' : 'none'}
                      color={rec.favorite ? '#D97706' : 'var(--charcoal-500)'}
                    />
                  </button>
                  <span
                    className="badge badge-violet"
                    style={{ position: 'absolute', top: 10, left: 10 }}
                  >
                    {PAYLOAD_META[rec.payloadType].shortLabel}
                  </span>
                </div>

                <div className="gallery-card-body">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--charcoal-900)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {rec.name}
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 11,
                        color: 'var(--charcoal-500)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        marginTop: 2,
                      }}
                    >
                      {rec.encodedContent}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', minHeight: 20 }}>
                    {folder && (
                      <span className="badge badge-cream">
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: folder.color }} />
                        {folder.name}
                      </span>
                    )}
                    {rec.tags.slice(0, 3).map((t) => (
                      <span key={t} className="badge badge-mint">
                        <Tag size={10} /> {t}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 5, marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onEditInStudio(rec)}
                    >
                      <Edit3 size={12} /> Studio
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      title="Rename & organize"
                      onClick={() => openEditModal(rec)}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      title="Duplicate"
                      onClick={() => onDuplicateRecord(rec)}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      title="Download PNG"
                      onClick={async () => {
                        await exportQRAsPng(rec.encodedContent, rec.style, rec.name);
                        onNotify(`Downloaded ${rec.name}.png`);
                      }}
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-icon"
                      title="Delete"
                      onClick={() => onDeleteRecord(rec.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>QR</th>
                <th>Name &amp; Payload</th>
                <th>Type</th>
                <th>Folder</th>
                <th>Tags</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((rec) => {
                const folder = rec.folderId ? folderMap.get(rec.folderId) : undefined;
                return (
                  <tr key={rec.id}>
                    <td style={{ width: 62 }}>
                      <QRPreview content={rec.encodedContent} styleOptions={rec.style} displaySize={46} />
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {rec.favorite && <Star size={12} fill="#F59E0B" color="#D97706" />}
                        {rec.name}
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--charcoal-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {rec.encodedContent}
                      </div>
                    </td>
                    <td><span className="badge badge-violet">{PAYLOAD_META[rec.payloadType].shortLabel}</span></td>
                    <td>{folder ? <span className="badge badge-cream">{folder.name}</span> : <span style={{ color: 'var(--charcoal-400)' }}>—</span>}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {rec.tags.map((t) => <span key={t} className="badge badge-mint">#{t}</span>)}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => onEditInStudio(rec)}>Edit</button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await copyQRImageToClipboard(rec.encodedContent, rec.style);
                            onNotify('Copied PNG!');
                          }}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await exportQRAsSvg(rec.encodedContent, rec.style, rec.name);
                            onNotify('Downloaded SVG!');
                          }}
                        >
                          SVG
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await exportQRAsPdf(rec.encodedContent, rec.style, rec.name);
                            onNotify('Downloaded PDF!');
                          }}
                        >
                          PDF
                        </button>
                        <button type="button" className="btn btn-danger btn-icon" onClick={() => onDeleteRecord(rec.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Rename / Organize Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitEdit}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Rename &amp; Organize</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setEditing(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="edit-qr-name">Name</label>
              <input
                id="edit-qr-name"
                className="input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="edit-qr-folder">Folder</label>
              <select
                id="edit-qr-folder"
                className="select"
                value={editFolder}
                onChange={(e) => setEditFolder(e.target.value)}
              >
                <option value="">Unfiled</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="edit-qr-tags">Tags (comma separated)</label>
              <input
                id="edit-qr-tags"
                className="input"
                placeholder="marketing, print, event"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
