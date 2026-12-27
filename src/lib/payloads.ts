import type {
  PayloadType,
  UrlFields,
  TextFields,
  EmailFields,
  PhoneFields,
  SmsFields,
  WifiFields,
  VCardFields,
  EventFields,
} from '../types/qr';

export const PAYLOAD_META: Record<
  PayloadType,
  { label: string; shortLabel: string; description: string; placeholder: string }
> = {
  url: {
    label: 'Website URL',
    shortLabel: 'URL',
    description: 'Link directly to a website or landing page.',
    placeholder: 'https://example.com',
  },
  text: {
    label: 'Plain Text',
    shortLabel: 'Text',
    description: 'Encode notes, codes, instructions, or snippets.',
    placeholder: 'Enter any text...',
  },
  email: {
    label: 'Email',
    shortLabel: 'Email',
    description: 'Open a pre-filled email draft.',
    placeholder: 'hello@example.com',
  },
  phone: {
    label: 'Phone',
    shortLabel: 'Phone',
    description: 'Tap to dial a phone number.',
    placeholder: '+1 555 019 2834',
  },
  sms: {
    label: 'SMS',
    shortLabel: 'SMS',
    description: 'Pre-fill a text message to a number.',
    placeholder: '+1 555 019 2834',
  },
  wifi: {
    label: 'Wi-Fi',
    shortLabel: 'Wi-Fi',
    description: 'Join a wireless network with one scan.',
    placeholder: 'Network name (SSID)',
  },
  vcard: {
    label: 'Contact (vCard)',
    shortLabel: 'vCard',
    description: 'Share full contact details instantly.',
    placeholder: 'Full name',
  },
  event: {
    label: 'Calendar Event',
    shortLabel: 'Event',
    description: 'Add an event directly to a calendar app.',
    placeholder: 'Event title',
  },
};

export function createDefaultFields(type: PayloadType): Record<string, string | boolean> {
  switch (type) {
    case 'url':
      return { url: 'https://example.com' };
    case 'text':
      return { text: '' };
    case 'email':
      return { to: '', subject: '', body: '', cc: '' };
    case 'phone':
      return { phone: '' };
    case 'sms':
      return { phone: '', message: '' };
    case 'wifi':
      return { ssid: '', password: '', encryption: 'WPA', hidden: false };
    case 'vcard':
      return {
        firstName: '',
        lastName: '',
        organization: '',
        title: '',
        phone: '',
        email: '',
        website: '',
        address: '',
        note: '',
      };
    case 'event':
      return {
        title: '',
        location: '',
        start: '',
        end: '',
        allDay: false,
        description: '',
      };
  }
}

export function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

function unescapeWifiValue(value: string): string {
  return value.replace(/\\([\\;,:"])/g, '$1');
}

function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function unescapeVCardValue(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\;/g, ';')
    .replace(/\\,/g, ',')
    .replace(/\\\\/g, '\\');
}

function formatICalDate(input: string, allDay: boolean): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (allDay) {
    const datePart = trimmed.slice(0, 10).replace(/-/g, '');
    return /^\d{8}$/.test(datePart) ? datePart : '';
  }
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return trimmed.replace(/[-:]/g, '').slice(0, 15);
  const [, y, m, d, hh = '09', mm = '00', ss = '00'] = match;
  return `${y}${m}${d}T${hh}${mm}${ss}`;
}

function parseICalDate(input: string): { value: string; allDay: boolean } {
  const clean = input.trim().replace(/Z$/i, '');
  if (/^\d{8}$/.test(clean)) {
    return {
      value: `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`,
      allDay: true,
    };
  }
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
  if (m) {
    return {
      value: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`,
      allDay: false,
    };
  }
  return { value: input, allDay: false };
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
  if (/^mailto:|^tel:|^sms:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function validatePayload(
  type: PayloadType,
  fields: Record<string, string | boolean>,
): { valid: boolean; error?: string } {
  const str = (k: string) => String(fields[k] ?? '').trim();

  switch (type) {
    case 'url': {
      const raw = str('url');
      if (!raw) return { valid: false, error: 'Enter a website URL.' };
      const normalized = normalizeUrl(raw);
      try {
        const parsed = new URL(normalized);
        if (!['http:', 'https:', 'ftp:'].includes(parsed.protocol)) {
          return { valid: false, error: 'URL must start with http://, https://, or ftp://.' };
        }
        if (!parsed.hostname || !parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
          return { valid: false, error: 'Enter a valid domain name (e.g. example.com).' };
        }
        return { valid: true };
      } catch {
        return { valid: false, error: 'Invalid URL format.' };
      }
    }
    case 'text': {
      if (!str('text')) return { valid: false, error: 'Enter some text to encode.' };
      return { valid: true };
    }
    case 'email': {
      const to = str('to');
      if (!to) return { valid: false, error: 'Enter a recipient email address.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return { valid: false, error: 'Enter a valid email address.' };
      }
      return { valid: true };
    }
    case 'phone': {
      const phone = str('phone');
      const digits = phone.replace(/\D/g, '');
      if (!phone || digits.length < 3) {
        return { valid: false, error: 'Enter a valid phone number.' };
      }
      return { valid: true };
    }
    case 'sms': {
      const phone = str('phone');
      const digits = phone.replace(/\D/g, '');
      if (!phone || digits.length < 3) {
        return { valid: false, error: 'Enter a recipient phone number.' };
      }
      return { valid: true };
    }
    case 'wifi': {
      if (!str('ssid')) return { valid: false, error: 'Enter the Wi-Fi network name (SSID).' };
      const enc = str('encryption') || 'WPA';
      if (enc !== 'nopass' && !str('password')) {
        return { valid: false, error: 'Enter a password or choose Open (No Password).' };
      }
      return { valid: true };
    }
    case 'vcard': {
      const hasName = str('firstName') || str('lastName') || str('organization');
      if (!hasName) {
        return { valid: false, error: 'Enter at least a name or organization.' };
      }
      const email = str('email');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { valid: false, error: 'Contact email address looks invalid.' };
      }
      return { valid: true };
    }
    case 'event': {
      if (!str('title')) return { valid: false, error: 'Enter an event title.' };
      if (!str('start')) return { valid: false, error: 'Choose a start date/time.' };
      return { valid: true };
    }
  }
}

export function buildPayload(
  type: PayloadType,
  fields: Record<string, string | boolean>,
): string {
  const s = (k: string) => String(fields[k] ?? '').trim();

  switch (type) {
    case 'url': {
      const f = fields as unknown as UrlFields;
      return normalizeUrl(String(f.url ?? ''));
    }
    case 'text': {
      const f = fields as unknown as TextFields;
      return String(f.text ?? '');
    }
    case 'email': {
      const f = fields as unknown as EmailFields;
      const to = String(f.to ?? '').trim();
      const params = new URLSearchParams();
      if (f.cc?.trim()) params.set('cc', f.cc.trim());
      if (f.subject?.trim()) params.set('subject', f.subject.trim());
      if (f.body?.trim()) params.set('body', f.body.trim());
      const query = params.toString().replace(/\+/g, '%20');
      return `mailto:${to}${query ? `?${query}` : ''}`;
    }
    case 'phone': {
      const f = fields as unknown as PhoneFields;
      const cleaned = String(f.phone ?? '').replace(/[^+\d*#]/g, '');
      return `tel:${cleaned}`;
    }
    case 'sms': {
      const f = fields as unknown as SmsFields;
      const cleaned = String(f.phone ?? '').replace(/[^+\d]/g, '');
      const message = String(f.message ?? '').trim();
      return message ? `SMSTO:${cleaned}:${message}` : `SMSTO:${cleaned}`;
    }
    case 'wifi': {
      const f = fields as unknown as WifiFields;
      const enc = f.encryption || 'WPA';
      const ssid = escapeWifiValue(String(f.ssid ?? '').trim());
      const password = enc === 'nopass' ? '' : escapeWifiValue(String(f.password ?? ''));
      const hidden = Boolean(f.hidden);
      return `WIFI:T:${enc};S:${ssid};${enc === 'nopass' ? '' : `P:${password};`}${hidden ? 'H:true;' : ''};`;
    }
    case 'vcard': {
      const f = fields as unknown as VCardFields;
      const first = escapeVCardValue(String(f.firstName ?? '').trim());
      const last = escapeVCardValue(String(f.lastName ?? '').trim());
      const fullName = [String(f.firstName ?? '').trim(), String(f.lastName ?? '').trim()]
        .filter(Boolean)
        .join(' ') || String(f.organization ?? '').trim();
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${last};${first};;;`,
        `FN:${escapeVCardValue(fullName)}`,
      ];
      if (f.organization?.trim()) lines.push(`ORG:${escapeVCardValue(f.organization.trim())}`);
      if (f.title?.trim()) lines.push(`TITLE:${escapeVCardValue(f.title.trim())}`);
      if (f.phone?.trim()) lines.push(`TEL;TYPE=CELL:${f.phone.trim()}`);
      if (f.email?.trim()) lines.push(`EMAIL:${f.email.trim()}`);
      if (f.website?.trim()) lines.push(`URL:${normalizeUrl(f.website.trim())}`);
      if (f.address?.trim()) lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(f.address.trim())};;;;`);
      if (f.note?.trim()) lines.push(`NOTE:${escapeVCardValue(f.note.trim())}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'event': {
      const f = fields as unknown as EventFields;
      const allDay = Boolean(f.allDay);
      const dtStart = formatICalDate(String(f.start ?? ''), allDay);
      const dtEnd = f.end ? formatICalDate(String(f.end), allDay) : '';
      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//QR Studio//EN',
        'BEGIN:VEVENT',
        `SUMMARY:${escapeVCardValue(s('title'))}`,
      ];
      if (dtStart) lines.push(allDay ? `DTSTART;VALUE=DATE:${dtStart}` : `DTSTART:${dtStart}`);
      if (dtEnd) lines.push(allDay ? `DTEND;VALUE=DATE:${dtEnd}` : `DTEND:${dtEnd}`);
      if (s('location')) lines.push(`LOCATION:${escapeVCardValue(s('location'))}`);
      if (s('description')) lines.push(`DESCRIPTION:${escapeVCardValue(s('description'))}`);
      lines.push('END:VEVENT', 'END:VCALENDAR');
      return lines.join('\n');
    }
  }
}

export interface ParsedPayload {
  type: PayloadType;
  fields: Record<string, string | boolean>;
  summary: string;
  warning?: string;
}

export function detectAndParsePayload(raw: string): ParsedPayload {
  const trimmed = raw.trim();

  // Wi-Fi
  if (/^WIFI:/i.test(trimmed)) {
    const body = trimmed.slice(5);
    const readTag = (tag: string): string => {
      const re = new RegExp(`(?:^|;)${tag}:((?:\\\\.|[^;])*)`, 'i');
      const m = body.match(re);
      return m ? unescapeWifiValue(m[1]) : '';
    };
    const encryptionRaw = readTag('T').toUpperCase();
    const encryption: 'WPA' | 'WEP' | 'nopass' =
      encryptionRaw === 'WEP' ? 'WEP' : encryptionRaw === 'NOPASS' || encryptionRaw === '' ? 'nopass' : 'WPA';
    const ssid = readTag('S');
    const password = readTag('P');
    const hidden = readTag('H').toLowerCase() === 'true';
    return {
      type: 'wifi',
      fields: { ssid, password, encryption, hidden },
      summary: ssid ? `Wi-Fi: ${ssid} (${encryption})` : 'Wi-Fi Network',
    };
  }

  // vCard
  if (/^BEGIN:VCARD/i.test(trimmed)) {
    const getProp = (name: string): string => {
      const re = new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, 'im');
      const m = trimmed.match(re);
      return m ? m[1].trim() : '';
    };
    const nParts = getProp('N').split(';');
    const fn = unescapeVCardValue(getProp('FN'));
    const lastName = unescapeVCardValue(nParts[0] || '');
    const firstName = unescapeVCardValue(nParts[1] || (fn ? fn.split(' ')[0] : ''));
    const organization = unescapeVCardValue(getProp('ORG'));
    const title = unescapeVCardValue(getProp('TITLE'));
    const phone = getProp('TEL');
    const email = getProp('EMAIL');
    const website = getProp('URL');
    const adrParts = getProp('ADR').split(';');
    const address = unescapeVCardValue(adrParts.filter(Boolean).join(', '));
    const note = unescapeVCardValue(getProp('NOTE'));
    return {
      type: 'vcard',
      fields: { firstName, lastName, organization, title, phone, email, website, address, note },
      summary: fn || [firstName, lastName].filter(Boolean).join(' ') || organization || 'Contact Card',
    };
  }

  // Calendar Event
  if (/BEGIN:VEVENT/i.test(trimmed)) {
    const getProp = (name: string): { raw: string; params: string } => {
      const re = new RegExp(`^${name}(;[^:]*)?:(.*)$`, 'im');
      const m = trimmed.match(re);
      return m ? { params: m[1] || '', raw: m[2].trim() } : { params: '', raw: '' };
    };
    const title = unescapeVCardValue(getProp('SUMMARY').raw);
    const location = unescapeVCardValue(getProp('LOCATION').raw);
    const description = unescapeVCardValue(getProp('DESCRIPTION').raw);
    const startParsed = parseICalDate(getProp('DTSTART').raw);
    const endParsed = parseICalDate(getProp('DTEND').raw);
    return {
      type: 'event',
      fields: {
        title,
        location,
        start: startParsed.value,
        end: endParsed.value,
        allDay: startParsed.allDay,
        description,
      },
      summary: title ? `Event: ${title}` : 'Calendar Event',
    };
  }

  // Email
  if (/^mailto:/i.test(trimmed)) {
    const rest = trimmed.slice(7);
    const [toPart, queryPart = ''] = rest.split('?');
    const params = new URLSearchParams(queryPart);
    const to = decodeURIComponent(toPart);
    const subject = params.get('subject') || '';
    const body = params.get('body') || '';
    const cc = params.get('cc') || '';
    return {
      type: 'email',
      fields: { to, subject, body, cc },
      summary: to ? `Email: ${to}` : 'Email Draft',
    };
  }

  // Phone
  if (/^tel:/i.test(trimmed)) {
    const phone = trimmed.slice(4);
    return {
      type: 'phone',
      fields: { phone },
      summary: `Phone: ${phone}`,
    };
  }

  // SMS
  if (/^smsto:/i.test(trimmed) || /^sms:/i.test(trimmed)) {
    const isSmsto = /^smsto:/i.test(trimmed);
    const rest = trimmed.slice(isSmsto ? 6 : 4);
    if (isSmsto) {
      const idx = rest.indexOf(':');
      const phone = idx >= 0 ? rest.slice(0, idx) : rest;
      const message = idx >= 0 ? rest.slice(idx + 1) : '';
      return {
        type: 'sms',
        fields: { phone, message },
        summary: `SMS: ${phone}`,
      };
    } else {
      const [phonePart, queryPart = ''] = rest.split('?');
      const params = new URLSearchParams(queryPart);
      return {
        type: 'sms',
        fields: { phone: phonePart, message: params.get('body') || '' },
        summary: `SMS: ${phonePart}`,
      };
    }
  }

  // URL
  if (/^https?:\/\//i.test(trimmed)) {
    let warning: string | undefined;
    if (/^http:\/\//i.test(trimmed)) {
      warning = 'Unencrypted HTTP link. Verify the destination before opening.';
    }
    return {
      type: 'url',
      fields: { url: trimmed },
      summary: trimmed.length > 64 ? `${trimmed.slice(0, 61)}...` : trimmed,
      warning,
    };
  }

  // Dangerous URI schemes warning
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return {
      type: 'text',
      fields: { text: raw },
      summary: 'Potentially unsafe URI payload',
      warning: 'This QR contains an executable URI scheme. Do not open it blindly.',
    };
  }

  return {
    type: 'text',
    fields: { text: raw },
    summary: trimmed.length > 64 ? `${trimmed.slice(0, 61)}...` : trimmed || 'Empty text',
  };
}

export function deriveDefaultName(
  type: PayloadType,
  fields: Record<string, string | boolean>,
  encoded: string,
): string {
  const s = (k: string) => String(fields[k] ?? '').trim();
  switch (type) {
    case 'url': {
      try {
        const u = new URL(normalizeUrl(s('url')));
        const path = u.pathname && u.pathname !== '/' ? u.pathname.slice(0, 18) : '';
        return `${u.hostname.replace(/^www\./, '')}${path}`;
      } catch {
        return 'Website QR';
      }
    }
    case 'text': {
      const t = s('text').replace(/\s+/g, ' ');
      return t ? (t.length > 28 ? `${t.slice(0, 26)}…` : t) : 'Text Note';
    }
    case 'email':
      return s('subject') || (s('to') ? `Email ${s('to')}` : 'Email QR');
    case 'phone':
      return s('phone') ? `Call ${s('phone')}` : 'Phone QR';
    case 'sms':
      return s('phone') ? `SMS ${s('phone')}` : 'SMS QR';
    case 'wifi':
      return s('ssid') ? `Wi-Fi: ${s('ssid')}` : 'Wi-Fi QR';
    case 'vcard': {
      const name = [s('firstName'), s('lastName')].filter(Boolean).join(' ') || s('organization');
      return name ? `Contact: ${name}` : 'Contact Card';
    }
    case 'event':
      return s('title') || 'Calendar Event';
    default:
      return encoded.slice(0, 24) || 'QR Code';
  }
}
