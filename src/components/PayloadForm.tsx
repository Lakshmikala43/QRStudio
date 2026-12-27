import React from 'react';
import {
  Calendar,
  Contact,
  FileText,
  Globe,
  Mail,
  MessageSquare,
  Phone,
  Wifi,
} from 'lucide-react';
import type { PayloadType } from '../types/qr';
import { PAYLOAD_META } from '../lib/payloads';

interface PayloadFormProps {
  type: PayloadType;
  fields: Record<string, string | boolean>;
  onTypeChange: (type: PayloadType) => void;
  onFieldChange: (key: string, value: string | boolean) => void;
  validationError?: string;
}

const TYPE_ORDER: PayloadType[] = [
  'url',
  'text',
  'email',
  'phone',
  'sms',
  'wifi',
  'vcard',
  'event',
];

const TYPE_ICONS: Record<PayloadType, React.ReactNode> = {
  url: <Globe size={16} />,
  text: <FileText size={16} />,
  email: <Mail size={16} />,
  phone: <Phone size={16} />,
  sms: <MessageSquare size={16} />,
  wifi: <Wifi size={16} />,
  vcard: <Contact size={16} />,
  event: <Calendar size={16} />,
};

export const PayloadForm: React.FC<PayloadFormProps> = ({
  type,
  fields,
  onTypeChange,
  onFieldChange,
  validationError,
}) => {
  const s = (k: string) => String(fields[k] ?? '');
  const b = (k: string) => Boolean(fields[k]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="type-grid" role="tablist" aria-label="QR Code Type">
        {TYPE_ORDER.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            className={`type-pill ${type === t ? 'active' : ''}`}
            onClick={() => onTypeChange(t)}
          >
            {TYPE_ICONS[t]}
            <span>{PAYLOAD_META[t].shortLabel}</span>
          </button>
        ))}
      </div>

      <div style={{ fontSize: 12, color: 'var(--charcoal-500)' }}>
        {PAYLOAD_META[type].description}
      </div>

      {type === 'url' && (
        <div className="field">
          <label className="field-label" htmlFor="qr-url">Website URL</label>
          <input
            id="qr-url"
            className="input"
            type="url"
            placeholder="https://example.com"
            value={s('url')}
            onChange={(e) => onFieldChange('url', e.target.value)}
          />
          <span className="field-hint">Tip: Missing https:// is added automatically.</span>
        </div>
      )}

      {type === 'text' && (
        <div className="field">
          <label className="field-label" htmlFor="qr-text">Plain Text</label>
          <textarea
            id="qr-text"
            className="textarea"
            rows={4}
            placeholder="Write a message, code, note, or instructions..."
            value={s('text')}
            onChange={(e) => onFieldChange('text', e.target.value)}
          />
          <span className="field-hint">{s('text').length} characters</span>
        </div>
      )}

      {type === 'email' && (
        <>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-email-to">Recipient Email *</label>
              <input
                id="qr-email-to"
                className="input"
                type="email"
                placeholder="hello@example.com"
                value={s('to')}
                onChange={(e) => onFieldChange('to', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-email-cc">CC (optional)</label>
              <input
                id="qr-email-cc"
                className="input"
                type="email"
                placeholder="team@example.com"
                value={s('cc')}
                onChange={(e) => onFieldChange('cc', e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-email-subject">Subject</label>
            <input
              id="qr-email-subject"
              className="input"
              placeholder="Quick question"
              value={s('subject')}
              onChange={(e) => onFieldChange('subject', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-email-body">Message Body</label>
            <textarea
              id="qr-email-body"
              className="textarea"
              rows={3}
              placeholder="Write a pre-filled message..."
              value={s('body')}
              onChange={(e) => onFieldChange('body', e.target.value)}
            />
          </div>
        </>
      )}

      {type === 'phone' && (
        <div className="field">
          <label className="field-label" htmlFor="qr-phone">Phone Number</label>
          <input
            id="qr-phone"
            className="input"
            type="tel"
            placeholder="+1 555 019 2834"
            value={s('phone')}
            onChange={(e) => onFieldChange('phone', e.target.value)}
          />
        </div>
      )}

      {type === 'sms' && (
        <>
          <div className="field">
            <label className="field-label" htmlFor="qr-sms-phone">Phone Number *</label>
            <input
              id="qr-sms-phone"
              className="input"
              type="tel"
              placeholder="+1 555 019 2834"
              value={s('phone')}
              onChange={(e) => onFieldChange('phone', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-sms-msg">Pre-filled Message</label>
            <textarea
              id="qr-sms-msg"
              className="textarea"
              rows={3}
              placeholder="Hey, I scanned your QR code!"
              value={s('message')}
              onChange={(e) => onFieldChange('message', e.target.value)}
            />
          </div>
        </>
      )}

      {type === 'wifi' && (
        <>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-wifi-ssid">Network Name (SSID) *</label>
              <input
                id="qr-wifi-ssid"
                className="input"
                placeholder="Studio Guest"
                value={s('ssid')}
                onChange={(e) => onFieldChange('ssid', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-wifi-enc">Encryption</label>
              <select
                id="qr-wifi-enc"
                className="select"
                value={s('encryption') || 'WPA'}
                onChange={(e) => onFieldChange('encryption', e.target.value)}
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP (Legacy)</option>
                <option value="nopass">Open (No Password)</option>
              </select>
            </div>
          </div>
          {s('encryption') !== 'nopass' && (
            <div className="field">
              <label className="field-label" htmlFor="qr-wifi-pass">Password *</label>
              <input
                id="qr-wifi-pass"
                className="input mono"
                type="text"
                placeholder="Enter Wi-Fi password"
                value={s('password')}
                onChange={(e) => onFieldChange('password', e.target.value)}
              />
            </div>
          )}
          <label className="toggle">
            <input
              type="checkbox"
              checked={b('hidden')}
              onChange={(e) => onFieldChange('hidden', e.target.checked)}
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>Hidden network (SSID not broadcast)</span>
          </label>
        </>
      )}

      {type === 'vcard' && (
        <>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-fn">First Name</label>
              <input
                id="qr-vc-fn"
                className="input"
                placeholder="Maya"
                value={s('firstName')}
                onChange={(e) => onFieldChange('firstName', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-ln">Last Name</label>
              <input
                id="qr-vc-ln"
                className="input"
                placeholder="Lin"
                value={s('lastName')}
                onChange={(e) => onFieldChange('lastName', e.target.value)}
              />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-org">Organization</label>
              <input
                id="qr-vc-org"
                className="input"
                placeholder="Studio Atelier"
                value={s('organization')}
                onChange={(e) => onFieldChange('organization', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-title">Job Title</label>
              <input
                id="qr-vc-title"
                className="input"
                placeholder="Design Lead"
                value={s('title')}
                onChange={(e) => onFieldChange('title', e.target.value)}
              />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-phone">Phone</label>
              <input
                id="qr-vc-phone"
                className="input"
                type="tel"
                placeholder="+1 555 019 2834"
                value={s('phone')}
                onChange={(e) => onFieldChange('phone', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-email">Email</label>
              <input
                id="qr-vc-email"
                className="input"
                type="email"
                placeholder="maya@example.com"
                value={s('email')}
                onChange={(e) => onFieldChange('email', e.target.value)}
              />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-web">Website</label>
              <input
                id="qr-vc-web"
                className="input"
                placeholder="https://example.com"
                value={s('website')}
                onChange={(e) => onFieldChange('website', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-vc-addr">Address</label>
              <input
                id="qr-vc-addr"
                className="input"
                placeholder="123 Market St, SF"
                value={s('address')}
                onChange={(e) => onFieldChange('address', e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-vc-note">Note</label>
            <input
              id="qr-vc-note"
              className="input"
              placeholder="Met at Design Conf 2026"
              value={s('note')}
              onChange={(e) => onFieldChange('note', e.target.value)}
            />
          </div>
        </>
      )}

      {type === 'event' && (
        <>
          <div className="field">
            <label className="field-label" htmlFor="qr-ev-title">Event Title *</label>
            <input
              id="qr-ev-title"
              className="input"
              placeholder="Product Launch Keynote"
              value={s('title')}
              onChange={(e) => onFieldChange('title', e.target.value)}
            />
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={b('allDay')}
              onChange={(e) => onFieldChange('allDay', e.target.checked)}
            />
            <span className="toggle-track"><span className="toggle-thumb" /></span>
            <span>All-day event</span>
          </label>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="qr-ev-start">Start *</label>
              <input
                id="qr-ev-start"
                className="input"
                type={b('allDay') ? 'date' : 'datetime-local'}
                value={b('allDay') ? s('start').slice(0, 10) : s('start')}
                onChange={(e) => onFieldChange('start', e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qr-ev-end">End</label>
              <input
                id="qr-ev-end"
                className="input"
                type={b('allDay') ? 'date' : 'datetime-local'}
                value={b('allDay') ? s('end').slice(0, 10) : s('end')}
                onChange={(e) => onFieldChange('end', e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-ev-loc">Location</label>
            <input
              id="qr-ev-loc"
              className="input"
              placeholder="Hall B, Main Campus"
              value={s('location')}
              onChange={(e) => onFieldChange('location', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="qr-ev-desc">Description</label>
            <textarea
              id="qr-ev-desc"
              className="textarea"
              rows={2}
              placeholder="Doors open 30 minutes before start..."
              value={s('description')}
              onChange={(e) => onFieldChange('description', e.target.value)}
            />
          </div>
        </>
      )}

      {validationError && <div className="field-error">{validationError}</div>}
    </div>
  );
};
