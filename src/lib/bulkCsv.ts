import Papa from 'papaparse';
import JSZip from 'jszip';
import type { PayloadType, QRStyleOptions } from '../types/qr';
import { buildPayload, deriveDefaultName, normalizeUrl, validatePayload } from './payloads';
import { renderQRSvg, renderQRToPngBlob } from './qrRenderer';
import { sanitizeFilename } from './exporter';

export interface BulkRowRecord {
  rowIndex: number; // 1-based data row number
  name: string;
  type: PayloadType;
  fields: Record<string, string | boolean>;
  encodedContent: string;
  tags: string[];
  fgColor?: string;
  bgColor?: string;
  valid: boolean;
  error?: string;
  raw: Record<string, string>;
}

export interface BulkParseResult {
  headers: string[];
  rows: BulkRowRecord[];
  validCount: number;
  invalidCount: number;
}

const VALID_TYPES = new Set<PayloadType>([
  'url',
  'text',
  'email',
  'phone',
  'sms',
  'wifi',
  'vcard',
  'event',
]);

function getCol(row: Record<string, string>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const found = entries.find(([k]) => k.trim().toLowerCase() === cand.toLowerCase());
    if (found && found[1] !== undefined && String(found[1]).trim() !== '') {
      return String(found[1]).trim();
    }
  }
  return '';
}

export function parseBulkCsv(csvText: string): BulkParseResult {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { headers: [], rows: [], validCount: 0, invalidCount: 0 };
  }

  const parsed = Papa.parse<Record<string, string>>(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const headers = parsed.meta.fields ?? [];
  const rows: BulkRowRecord[] = parsed.data.map((raw, idx) => {
    const rowIndex = idx + 1;
    const rawType = getCol(raw, ['type', 'payload_type', 'kind']).toLowerCase() as PayloadType;
    const explicitContent = getCol(raw, ['content', 'value', 'data', 'payload', 'url', 'link', 'text']);
    const explicitName = getCol(raw, ['name', 'title', 'label', 'filename']);
    const tagsRaw = getCol(raw, ['tags', 'tag', 'labels']);
    const tags = tagsRaw
      ? tagsRaw.split(/[;|]/).map((t) => t.trim()).filter(Boolean)
      : [];
    const fgColor = getCol(raw, ['fgcolor', 'fg_color', 'color', 'foreground']) || undefined;
    const bgColor = getCol(raw, ['bgcolor', 'bg_color', 'background']) || undefined;

    // Infer type if omitted
    let type: PayloadType = VALID_TYPES.has(rawType) ? rawType : 'text';
    if (!rawType) {
      if (getCol(raw, ['ssid'])) type = 'wifi';
      else if (getCol(raw, ['firstname', 'first_name', 'email']) && getCol(raw, ['phone', 'tel', 'organization', 'org'])) type = 'vcard';
      else if (getCol(raw, ['url', 'link']) || /^https?:\/\//i.test(explicitContent) || /^[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(explicitContent)) type = 'url';
      else if (getCol(raw, ['to']) || /^mailto:/i.test(explicitContent)) type = 'email';
      else if (getCol(raw, ['phone', 'tel']) && getCol(raw, ['message', 'body'])) type = 'sms';
      else if (getCol(raw, ['phone', 'tel'])) type = 'phone';
      else type = 'text';
    } else if (!VALID_TYPES.has(rawType)) {
      return {
        rowIndex,
        name: explicitName || `Row ${rowIndex}`,
        type: 'text',
        fields: {},
        encodedContent: '',
        tags,
        valid: false,
        error: `Unsupported QR type "${rawType}". Use: url, text, email, phone, sms, wifi, vcard, or event.`,
        raw,
      };
    }

    let fields: Record<string, string | boolean> = {};
    switch (type) {
      case 'url':
        fields = { url: getCol(raw, ['url', 'link', 'content', 'value', 'data']) };
        break;
      case 'text':
        fields = { text: getCol(raw, ['text', 'content', 'value', 'data', 'message']) };
        break;
      case 'email':
        fields = {
          to: getCol(raw, ['to', 'email', 'content', 'value']),
          subject: getCol(raw, ['subject']),
          body: getCol(raw, ['body', 'message']),
          cc: getCol(raw, ['cc']),
        };
        break;
      case 'phone':
        fields = { phone: getCol(raw, ['phone', 'tel', 'number', 'content', 'value']) };
        break;
      case 'sms':
        fields = {
          phone: getCol(raw, ['phone', 'tel', 'number', 'content', 'value']),
          message: getCol(raw, ['message', 'body', 'text']),
        };
        break;
      case 'wifi':
        fields = {
          ssid: getCol(raw, ['ssid', 'network', 'name', 'content']),
          password: getCol(raw, ['password', 'pass', 'key']),
          encryption: (getCol(raw, ['encryption', 'auth', 'security']) || 'WPA').toUpperCase() === 'NOPASS'
            ? 'nopass'
            : (getCol(raw, ['encryption', 'auth', 'security']) || 'WPA').toUpperCase() === 'WEP'
              ? 'WEP'
              : 'WPA',
          hidden: ['true', '1', 'yes'].includes(getCol(raw, ['hidden']).toLowerCase()),
        };
        break;
      case 'vcard':
        fields = {
          firstName: getCol(raw, ['firstname', 'first_name', 'first']),
          lastName: getCol(raw, ['lastname', 'last_name', 'last']),
          organization: getCol(raw, ['organization', 'org', 'company']),
          title: getCol(raw, ['jobtitle', 'role', 'title']),
          phone: getCol(raw, ['phone', 'tel', 'mobile']),
          email: getCol(raw, ['email']),
          website: getCol(raw, ['website', 'url']),
          address: getCol(raw, ['address']),
          note: getCol(raw, ['note', 'notes']),
        };
        break;
      case 'event':
        fields = {
          title: getCol(raw, ['event_title', 'summary', 'title', 'name']),
          location: getCol(raw, ['location', 'venue']),
          start: getCol(raw, ['start', 'dtstart', 'date']),
          end: getCol(raw, ['end', 'dtend']),
          allDay: ['true', '1', 'yes'].includes(getCol(raw, ['allday', 'all_day']).toLowerCase()),
          description: getCol(raw, ['description', 'details']),
        };
        break;
    }

    // Validate color overrides if provided
    if (fgColor && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fgColor)) {
      return {
        rowIndex,
        name: explicitName || `Row ${rowIndex}`,
        type,
        fields,
        encodedContent: '',
        tags,
        fgColor,
        bgColor,
        valid: false,
        error: `Invalid fgColor "${fgColor}". Use hex like #1E1B24.`,
        raw,
      };
    }
    if (bgColor && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bgColor)) {
      return {
        rowIndex,
        name: explicitName || `Row ${rowIndex}`,
        type,
        fields,
        encodedContent: '',
        tags,
        fgColor,
        bgColor,
        valid: false,
        error: `Invalid bgColor "${bgColor}". Use hex like #FFFFFF.`,
        raw,
      };
    }

    const validation = validatePayload(type, fields);
    if (!validation.valid) {
      return {
        rowIndex,
        name: explicitName || `Row ${rowIndex}`,
        type,
        fields,
        encodedContent: '',
        tags,
        fgColor,
        bgColor,
        valid: false,
        error: validation.error,
        raw,
      };
    }

    const encodedContent = buildPayload(type, fields);
    if (encodedContent.length > 2900) {
      return {
        rowIndex,
        name: explicitName || `Row ${rowIndex}`,
        type,
        fields,
        encodedContent,
        tags,
        fgColor,
        bgColor,
        valid: false,
        error: 'Payload exceeds QR capacity (2900 chars).',
        raw,
      };
    }

    if (type === 'url') {
      fields.url = normalizeUrl(String(fields.url));
    }

    const name = explicitName || deriveDefaultName(type, fields, encodedContent);
    return {
      rowIndex,
      name,
      type,
      fields,
      encodedContent,
      tags,
      fgColor,
      bgColor,
      valid: true,
      raw,
    };
  });

  const validCount = rows.filter((r) => r.valid).length;
  return {
    headers,
    rows,
    validCount,
    invalidCount: rows.length - validCount,
  };
}

export const SAMPLE_CSV = `name,type,content,tags,fgColor,bgColor
QR Studio Home,url,https://example.com/qr-studio,launch;web,#6D4AFF,#FAF6F0
Support Email,email,support@example.com,support,#1E1B24,#FFFFFF
Office Wi-Fi,wifi,,office;guest,#0E7A61,#F3FCF9
Event Pass,text,PASS-2026-ALPHA-01,badge;vip,#1E1B24,#FFFFFF
Invalid Link,url,not-a-valid-url,bad,,
Bad Type Row,unknown,hello,,,`;

export const SAMPLE_CSV_FULL = `name,type,content,ssid,password,encryption,subject,body,tags,fgColor
Homepage,url,https://example.com,,,,,,marketing;web,#6D4AFF
Docs Portal,url,https://docs.example.com,,,,,,docs,#1E1B24
Guest Wi-Fi,wifi,,Studio-Guest,welcome2026,WPA,,,office,#0E7A61
Helpdesk Email,email,help@example.com,,,,QR Inquiry,Hello team!,support,#2B2735
Ticket 001,text,TICKET-001-VIP,,,,,,event,#1E1B24
Broken Row,url,not a url,,,,,,error,`;

export type BulkZipFormat = 'png' | 'svg' | 'both';

export async function buildBulkZipBlob(
  records: BulkRowRecord[],
  baseStyle: QRStyleOptions,
  options: {
    format: BulkZipFormat;
    size: number;
    onProgress?: (completed: number, total: number) => void;
  },
): Promise<Blob> {
  const validRecords = records.filter((r) => r.valid);
  const zip = new JSZip();
  const usedNames = new Map<string, number>();
  const summaryLines = ['index,name,type,filename,encoded_content'];

  const uniqueBase = (name: string, idx: number) => {
    const slug = sanitizeFilename(name, `qr-${idx}`);
    const count = usedNames.get(slug) ?? 0;
    usedNames.set(slug, count + 1);
    return count === 0 ? slug : `${slug}-${count + 1}`;
  };

  for (let i = 0; i < validRecords.length; i++) {
    const rec = validRecords[i];
    const baseName = `${String(i + 1).padStart(3, '0')}-${uniqueBase(rec.name, i + 1)}`;
    const rowStyle: QRStyleOptions = {
      ...baseStyle,
      size: options.size,
      fgColor: rec.fgColor || baseStyle.fgColor,
      bgColor: rec.bgColor || baseStyle.bgColor,
    };

    const writtenFiles: string[] = [];

    if (options.format === 'svg' || options.format === 'both') {
      const { svg } = renderQRSvg(rec.encodedContent, rowStyle, { overrideSize: options.size });
      const fileName = `${baseName}.svg`;
      zip.file(fileName, svg);
      writtenFiles.push(fileName);
    }
    if (options.format === 'png' || options.format === 'both') {
      const pngBlob = await renderQRToPngBlob(rec.encodedContent, rowStyle, options.size);
      const fileName = `${baseName}.png`;
      zip.file(fileName, pngBlob);
      writtenFiles.push(fileName);
    }

    const csvEscape = (v: string) => `"${v.replace(/"/g, '""')}"`;
    summaryLines.push(
      [
        String(i + 1),
        csvEscape(rec.name),
        rec.type,
        csvEscape(writtenFiles.join(' | ')),
        csvEscape(rec.encodedContent.replace(/\r?\n/g, ' ')),
      ].join(','),
    );

    options.onProgress?.(i + 1, validRecords.length);
  }

  zip.file('index.csv', summaryLines.join('\n'));
  return zip.generateAsync({ type: 'blob' });
}
