import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { buildBulkZipBlob, parseBulkCsv, SAMPLE_CSV_FULL } from '../src/lib/bulkCsv';
import { DEFAULT_STYLE } from '../src/types/qr';

describe('Bulk CSV Parsing & ZIP Collection Export', () => {
  it('parses valid and invalid rows accurately from sample CSV', () => {
    const result = parseBulkCsv(SAMPLE_CSV_FULL);
    expect(result.rows.length).toBe(6);
    expect(result.validCount).toBe(5);
    expect(result.invalidCount).toBe(1);

    const broken = result.rows.find((r) => r.name === 'Broken Row');
    expect(broken?.valid).toBe(false);
    expect(broken?.error).toBeTruthy();

    const wifi = result.rows.find((r) => r.name === 'Guest Wi-Fi');
    expect(wifi?.valid).toBe(true);
    expect(wifi?.type).toBe('wifi');
    expect(wifi?.encodedContent).toContain('WIFI:T:WPA;S:Studio-Guest;P:welcome2026;');
  });

  it('catches invalid types, invalid hex colors, and missing Wi-Fi passwords', () => {
    const csv = [
      'name,type,content,password,fgColor',
      'Bad Type,bogus,hello,,',
      'Bad Color,text,hello,,not-hex',
      'No Pass Wifi,wifi,MyNetwork,,#1E1B24',
      'Good Item,text,Hello World,,#6D4AFF',
    ].join('\n');

    const res = parseBulkCsv(csv);
    expect(res.rows.length).toBe(4);
    expect(res.validCount).toBe(1);
    expect(res.invalidCount).toBe(3);
    expect(res.rows[0].error).toContain('Unsupported QR type');
    expect(res.rows[1].error).toContain('Invalid fgColor');
    expect(res.rows[2].error).toContain('password');
    expect(res.rows[3].valid).toBe(true);
  });

  it('builds a real ZIP archive containing SVG QR codes and index.csv', async () => {
    const parsed = parseBulkCsv(SAMPLE_CSV_FULL);
    const zipBlob = await buildBulkZipBlob(parsed.rows, DEFAULT_STYLE, {
      format: 'svg',
      size: 512,
    });

    const buffer = await zipBlob.arrayBuffer();
    const loaded = await JSZip.loadAsync(buffer);
    const files = Object.keys(loaded.files).sort();

    expect(files).toContain('index.csv');
    const svgFiles = files.filter((f) => f.endsWith('.svg'));
    expect(svgFiles.length).toBe(5);

    const firstSvg = await loaded.file(svgFiles[0])!.async('string');
    expect(firstSvg.startsWith('<svg ')).toBe(true);
    expect(firstSvg).toContain('width="512"');

    const indexCsv = await loaded.file('index.csv')!.async('string');
    expect(indexCsv).toContain('Homepage');
    expect(indexCsv).toContain('Studio-Guest');
  });
});
