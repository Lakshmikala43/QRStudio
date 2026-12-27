import React, { useRef, useState } from 'react';
import { ImagePlus, Palette, Shapes, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import {
  PRESET_THEMES,
  type ErrorCorrectionLevel,
  type EyeInnerStyle,
  type EyeOuterStyle,
  type PatternStyle,
  type QRStyleOptions,
} from '../types/qr';

interface StyleCustomizerProps {
  style: QRStyleOptions;
  onChange: (patch: Partial<QRStyleOptions>) => void;
  onNotify?: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

const PATTERNS: Array<{ id: PatternStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'dots', label: 'Dots' },
  { id: 'classy', label: 'Classy' },
  { id: 'classy-rounded', label: 'Soft' },
  { id: 'diamond', label: 'Diamond' },
];

const EYE_OUTER: Array<{ id: EyeOuterStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'teardrop', label: 'Drop' },
];

const EYE_INNER: Array<{ id: EyeInnerStyle; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'leaf', label: 'Leaf' },
];

const EC_LEVELS: Array<{ id: ErrorCorrectionLevel; label: string; desc: string }> = [
  { id: 'L', label: 'L (7%)', desc: 'Smallest' },
  { id: 'M', label: 'M (15%)', desc: 'Balanced' },
  { id: 'Q', label: 'Q (25%)', desc: 'Logo-safe' },
  { id: 'H', label: 'H (30%)', desc: 'Max recover' },
];

function PatternGlyph({ pattern }: { pattern: PatternStyle }) {
  if (pattern === 'dots') {
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
        <circle cx="5" cy="5" r="3.2" /><circle cx="13" cy="5" r="3.2" /><circle cx="21" cy="5" r="3.2" />
        <circle cx="5" cy="13" r="3.2" /><circle cx="21" cy="13" r="3.2" />
        <circle cx="13" cy="21" r="3.2" /><circle cx="21" cy="21" r="3.2" />
      </svg>
    );
  }
  if (pattern === 'diamond') {
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
        <polygon points="5,1 9,5 5,9 1,5" /><polygon points="13,1 17,5 13,9 9,5" /><polygon points="21,1 25,5 21,9 17,5" />
        <polygon points="5,9 9,13 5,17 1,13" /><polygon points="21,9 25,13 21,17 17,13" />
        <polygon points="13,17 17,21 13,25 9,21" /><polygon points="21,17 25,21 21,25 17,21" />
      </svg>
    );
  }
  if (pattern === 'rounded') {
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
        <rect x="2" y="2" width="6.5" height="6.5" rx="2.2" />
        <rect x="9.75" y="2" width="6.5" height="6.5" rx="2.2" />
        <rect x="17.5" y="2" width="6.5" height="6.5" rx="2.2" />
        <rect x="2" y="9.75" width="6.5" height="6.5" rx="2.2" />
        <rect x="17.5" y="9.75" width="6.5" height="6.5" rx="2.2" />
        <rect x="9.75" y="17.5" width="6.5" height="6.5" rx="2.2" />
        <rect x="17.5" y="17.5" width="6.5" height="6.5" rx="2.2" />
      </svg>
    );
  }
  if (pattern === 'classy' || pattern === 'classy-rounded') {
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
        <path d={pattern === 'classy-rounded' ? 'M6,2H24V16Q24,20 20,20H18V9H9V16H2V6Q2,2 6,2Z' : 'M5,2H24V16H17V9H9V16H2V5Q2,2 5,2Z'} />
        <rect x="9.5" y="17.5" width="14.5" height="6.5" rx={pattern === 'classy-rounded' ? 3.2 : 1.5} />
      </svg>
    );
  }
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
      <rect x="2" y="2" width="7" height="7" /><rect x="9.5" y="2" width="7" height="7" /><rect x="17" y="2" width="7" height="7" />
      <rect x="2" y="9.5" width="7" height="7" /><rect x="17" y="9.5" width="7" height="7" />
      <rect x="9.5" y="17" width="7" height="7" /><rect x="17" y="17" width="7" height="7" />
    </svg>
  );
}

const ColorField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  allowClear?: boolean;
  onClear?: () => void;
}> = ({ label, value, onChange, allowClear, onClear }) => (
  <div className="field">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span className="field-label">{label}</span>
      {allowClear && onClear && (
        <button
          type="button"
          className="btn-ghost"
          style={{ fontSize: 10.5, padding: '1px 5px', borderRadius: 5, border: 'none' }}
          onClick={onClear}
        >
          Match
        </button>
      )}
    </div>
    <div className="color-chip">
      <input
        type="color"
        aria-label={label}
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#1e1b24'}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        maxLength={7}
      />
    </div>
  </div>
);

export const StyleCustomizer: React.FC<StyleCustomizerProps> = ({ style, onChange, onNotify }) => {
  const [tab, setTab] = useState<'shapes' | 'colors' | 'logo' | 'advanced'>('shapes');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      onNotify?.('Please upload a PNG, JPG, SVG, or WebP logo.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify?.('Logo file must be under 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      // Automatically recommend Q or H error correction when adding a logo
      const nextEc = style.errorCorrectionLevel === 'L' || style.errorCorrectionLevel === 'M'
        ? 'H'
        : style.errorCorrectionLevel;
      onChange({ logoDataUrl: dataUrl, errorCorrectionLevel: nextEc });
      onNotify?.('Logo embedded locally (error correction raised to H for safety).', 'success');
    };
    reader.onerror = () => onNotify?.('Failed to read logo file.', 'error');
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Quick Presets */}
      <div>
        <div className="field-label" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
          <Sparkles size={13} color="var(--violet-500)" /> Studio Presets
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PRESET_THEMES.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onChange(preset.style)}
              style={{ gap: 6 }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: preset.style.fgColor,
                  border: `2px solid ${preset.style.bgColor || '#fff'}`,
                  boxShadow: '0 0 0 1px rgba(0,0,0,0.12)',
                }}
              />
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Customizer Tabs */}
      <div className="segmented" role="tablist">
        <button type="button" className={tab === 'shapes' ? 'active' : ''} onClick={() => setTab('shapes')}>
          <Shapes size={13} /> Shapes
        </button>
        <button type="button" className={tab === 'colors' ? 'active' : ''} onClick={() => setTab('colors')}>
          <Palette size={13} /> Colors
        </button>
        <button type="button" className={tab === 'logo' ? 'active' : ''} onClick={() => setTab('logo')}>
          <ImagePlus size={13} /> Logo
        </button>
        <button type="button" className={tab === 'advanced' ? 'active' : ''} onClick={() => setTab('advanced')}>
          <SlidersHorizontal size={13} /> Quality
        </button>
      </div>

      {tab === 'shapes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <span className="field-label">Pattern Style</span>
            <div className="swatch-grid">
              {PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`swatch-btn ${style.patternStyle === p.id ? 'active' : ''}`}
                  onClick={() => onChange({ patternStyle: p.id })}
                >
                  <PatternGlyph pattern={p.id} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Eye Frame Shape</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
              {EYE_OUTER.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`swatch-btn ${style.eyeOuterStyle === e.id ? 'active' : ''}`}
                  onClick={() => onChange({ eyeOuterStyle: e.id })}
                >
                  <span>{e.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Eye Pupil Shape</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
              {EYE_INNER.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`swatch-btn ${style.eyeInnerStyle === e.id ? 'active' : ''}`}
                  onClick={() => onChange({ eyeInnerStyle: e.id })}
                >
                  <span>{e.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="field-label">Frame Corner Rounding</span>
              <span className="field-hint">{style.cornerRadius}px</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={0}
              max={120}
              step={4}
              value={style.cornerRadius}
              onChange={(e) => onChange({ cornerRadius: Number(e.target.value) })}
            />
          </div>
        </div>
      )}

      {tab === 'colors' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field-row">
            <ColorField
              label="Foreground"
              value={style.fgColor}
              onChange={(v) => onChange({ fgColor: v })}
            />
            <ColorField
              label="Background"
              value={style.bgColor}
              onChange={(v) => onChange({ bgColor: v })}
            />
          </div>

          <label className="toggle">
            <input
              type="checkbox"
              checked={style.transparentBg}
              onChange={(e) => onChange({ transparentBg: e.target.checked })}
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>Transparent background (PNG &amp; SVG)</span>
          </label>

          <label className="toggle">
            <input
              type="checkbox"
              checked={style.useGradient}
              onChange={(e) =>
                onChange({
                  useGradient: e.target.checked,
                  fgColor2: style.fgColor2 || '#6D4AFF',
                })
              }
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>Use foreground gradient</span>
          </label>

          {style.useGradient && (
            <div className="field-row">
              <ColorField
                label="Gradient End"
                value={style.fgColor2 || '#6D4AFF'}
                onChange={(v) => onChange({ fgColor2: v })}
              />
              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="field-label">Angle</span>
                  <span className="field-hint">{style.gradientAngle}°</span>
                </div>
                <input
                  type="range"
                  className="studio-range"
                  min={0}
                  max={360}
                  step={15}
                  value={style.gradientAngle}
                  onChange={(e) => onChange({ gradientAngle: Number(e.target.value) })}
                  style={{ marginTop: 10 }}
                />
              </div>
            </div>
          )}

          <div className="field-row">
            <ColorField
              label="Eye Frame Color"
              value={style.eyeOuterColor || style.fgColor}
              onChange={(v) => onChange({ eyeOuterColor: v })}
              allowClear={Boolean(style.eyeOuterColor)}
              onClear={() => onChange({ eyeOuterColor: undefined })}
            />
            <ColorField
              label="Eye Pupil Color"
              value={style.eyeInnerColor || style.fgColor}
              onChange={(v) => onChange({ eyeInnerColor: v })}
              allowClear={Boolean(style.eyeInnerColor)}
              onClear={() => onChange({ eyeInnerColor: undefined })}
            />
          </div>
        </div>
      )}

      {tab === 'logo' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleLogoUpload(f);
              e.target.value = '';
            }}
          />

          {!style.logoDataUrl ? (
            <div
              className="dropzone"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleLogoUpload(f);
              }}
            >
              <ImagePlus size={26} color="var(--violet-500)" />
              <div style={{ fontWeight: 600, fontSize: 13 }}>Upload Center Logo</div>
              <div style={{ fontSize: 11.5, color: 'var(--charcoal-500)' }}>
                PNG, SVG, JPG, or WebP (max 2 MB) • Stored locally
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--cream-50)',
              }}
            >
              <img
                src={style.logoDataUrl}
                alt="Uploaded logo"
                style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 10, background: '#fff', padding: 4, border: '1px solid var(--border)' }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>Custom logo active</div>
                <div style={{ fontSize: 11, color: 'var(--charcoal-500)' }}>Keep EC at Q or H for best scans.</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileRef.current?.click()}
              >
                Replace
              </button>
              <button
                type="button"
                className="btn btn-danger btn-icon"
                aria-label="Remove logo"
                onClick={() => onChange({ logoDataUrl: undefined })}
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}

          <div className="field">
            <span className="field-label">Logo Mask Shape</span>
            <div className="segmented">
              {(['square', 'rounded', 'circle'] as const).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className={style.logoShape === shape ? 'active' : ''}
                  onClick={() => onChange({ logoShape: shape })}
                >
                  {shape[0].toUpperCase() + shape.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="field-label">Logo Size</span>
              <span className="field-hint">{Math.round(style.logoSizeRatio * 100)}%</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={0.12}
              max={0.30}
              step={0.01}
              value={style.logoSizeRatio}
              onChange={(e) => onChange({ logoSizeRatio: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="field-label">Logo Margin / Cutout Padding</span>
              <span className="field-hint">{style.logoPadding}px</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={0}
              max={36}
              step={2}
              value={style.logoPadding}
              onChange={(e) => onChange({ logoPadding: Number(e.target.value) })}
            />
          </div>

          <label className="toggle">
            <input
              type="checkbox"
              checked={style.logoBgTransparent}
              onChange={(e) => onChange({ logoBgTransparent: e.target.checked })}
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>Transparent cutout behind logo</span>
          </label>
        </div>
      )}

      {tab === 'advanced' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <span className="field-label">Error Correction Level</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {EC_LEVELS.map((ec) => (
                <button
                  key={ec.id}
                  type="button"
                  className={`swatch-btn ${style.errorCorrectionLevel === ec.id ? 'active' : ''}`}
                  onClick={() => onChange({ errorCorrectionLevel: ec.id })}
                >
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{ec.label}</span>
                  <span style={{ fontSize: 10, opacity: 0.75 }}>{ec.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="field-label">Quiet Zone (Margin)</span>
              <span className="field-hint">{style.margin} modules</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={0}
              max={10}
              step={1}
              value={style.margin}
              onChange={(e) => onChange({ margin: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="field-label">Export Resolution (Size)</span>
              <span className="field-hint">{style.size} × {style.size} px</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={256}
              max={4096}
              step={128}
              value={style.size}
              onChange={(e) => onChange({ size: Number(e.target.value) })}
            />
            <div style={{ display: 'flex', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
              {[256, 512, 1024, 2048, 4096].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`btn btn-sm ${style.size === sz ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onChange({ size: sz })}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
