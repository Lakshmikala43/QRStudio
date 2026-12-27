import { describe, expect, it } from 'vitest';
import {
  buildPayload,
  deriveDefaultName,
  detectAndParsePayload,
  escapeWifiValue,
  validatePayload,
} from '../src/lib/payloads';

describe('QR Payload Builders & Validators', () => {
  it('builds and validates website URLs', () => {
    expect(validatePayload('url', { url: 'example.com/hello' }).valid).toBe(true);
    expect(buildPayload('url', { url: 'example.com/hello' })).toBe('https://example.com/hello');
    expect(validatePayload('url', { url: 'not a url' }).valid).toBe(false);
    expect(validatePayload('url', { url: '' }).valid).toBe(false);
  });

  it('builds plain text payloads', () => {
    expect(validatePayload('text', { text: '' }).valid).toBe(false);
    expect(validatePayload('text', { text: 'Hello QR Studio' }).valid).toBe(true);
    expect(buildPayload('text', { text: 'Hello QR Studio' })).toBe('Hello QR Studio');
  });

  it('builds and parses email mailto payloads', () => {
    const fields = {
      to: 'team@example.com',
      cc: 'lead@example.com',
      subject: 'Project Update',
      body: 'Ready to ship!',
    };
    expect(validatePayload('email', fields).valid).toBe(true);
    expect(validatePayload('email', { to: 'bad-email' }).valid).toBe(false);
    const encoded = buildPayload('email', fields);
    expect(encoded).toContain('mailto:team@example.com?');
    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('email');
    expect(parsed.fields.to).toBe('team@example.com');
    expect(parsed.fields.subject).toBe('Project Update');
    expect(parsed.fields.body).toBe('Ready to ship!');
  });

  it('builds and parses phone payloads', () => {
    expect(validatePayload('phone', { phone: '+1 555 019 2834' }).valid).toBe(true);
    expect(validatePayload('phone', { phone: 'ab' }).valid).toBe(false);
    const encoded = buildPayload('phone', { phone: '+1 555 019 2834' });
    expect(encoded).toBe('tel:+15550192834');
    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('phone');
    expect(parsed.fields.phone).toBe('+15550192834');
  });

  it('builds and parses SMS payloads', () => {
    const encoded = buildPayload('sms', { phone: '+1 555 111 2222', message: 'Hi there!' });
    expect(encoded).toBe('SMSTO:+15551112222:Hi there!');
    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('sms');
    expect(parsed.fields.phone).toBe('+15551112222');
    expect(parsed.fields.message).toBe('Hi there!');
  });

  it('escapes and roundtrips Wi-Fi payloads with special characters', () => {
    expect(escapeWifiValue('My;Net:Work"1\\2')).toBe('My\\;Net\\:Work\\"1\\\\2');
    const fields = {
      ssid: 'Cafe;Guest',
      password: 'p@ss:word;1',
      encryption: 'WPA',
      hidden: true,
    };
    expect(validatePayload('wifi', fields).valid).toBe(true);
    expect(validatePayload('wifi', { ssid: 'Home', encryption: 'WPA', password: '' }).valid).toBe(false);
    expect(validatePayload('wifi', { ssid: 'Free', encryption: 'nopass', password: '' }).valid).toBe(true);

    const encoded = buildPayload('wifi', fields);
    expect(encoded).toContain('WIFI:T:WPA;');
    expect(encoded).toContain('H:true;');
    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('wifi');
    expect(parsed.fields.ssid).toBe('Cafe;Guest');
    expect(parsed.fields.password).toBe('p@ss:word;1');
    expect(parsed.fields.hidden).toBe(true);
  });

  it('builds and parses vCard 3.0 contact cards', () => {
    const fields = {
      firstName: 'Maya',
      lastName: 'Lin',
      organization: 'QR Atelier',
      title: 'Lead Designer',
      phone: '+1 555 010 9988',
      email: 'maya@example.com',
      website: 'example.com',
      address: '100 Market St, SF',
      note: 'Design conference',
    };
    expect(validatePayload('vcard', fields).valid).toBe(true);
    const encoded = buildPayload('vcard', fields);
    expect(encoded).toContain('BEGIN:VCARD');
    expect(encoded).toContain('VERSION:3.0');
    expect(encoded).toContain('FN:Maya Lin');
    expect(encoded).toContain('END:VCARD');

    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('vcard');
    expect(parsed.fields.firstName).toBe('Maya');
    expect(parsed.fields.lastName).toBe('Lin');
    expect(parsed.fields.organization).toBe('QR Atelier');
    expect(parsed.fields.email).toBe('maya@example.com');
  });

  it('builds and parses iCalendar events', () => {
    const fields = {
      title: 'Launch Keynote',
      location: 'Hall A',
      start: '2026-12-28T10:00',
      end: '2026-12-28T11:30',
      allDay: false,
      description: 'Live demo session',
    };
    expect(validatePayload('event', fields).valid).toBe(true);
    const encoded = buildPayload('event', fields);
    expect(encoded).toContain('BEGIN:VCALENDAR');
    expect(encoded).toContain('SUMMARY:Launch Keynote');
    expect(encoded).toContain('DTSTART:20261228T100000');

    const parsed = detectAndParsePayload(encoded);
    expect(parsed.type).toBe('event');
    expect(parsed.fields.title).toBe('Launch Keynote');
    expect(parsed.fields.location).toBe('Hall A');
    expect(parsed.fields.start).toBe('2026-12-28T10:00');
  });

  it('flags insecure HTTP and dangerous URI schemes', () => {
    const httpRes = detectAndParsePayload('http://insecure.example.com');
    expect(httpRes.type).toBe('url');
    expect(httpRes.warning).toBeTruthy();

    const jsRes = detectAndParsePayload('javascript:alert(1)');
    expect(jsRes.warning).toContain('executable URI scheme');
  });

  it('derives readable default names', () => {
    expect(deriveDefaultName('url', { url: 'https://www.github.com/features' }, '')).toBe('github.com/features');
    expect(deriveDefaultName('wifi', { ssid: 'Studio' }, '')).toBe('Wi-Fi: Studio');
  });
});
