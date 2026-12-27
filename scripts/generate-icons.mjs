import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal pure-Node PNG encoder (RGBA -> PNG) with CRC32
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter None
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function clamp(v, lo = 0, hi = 255) {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function blend(dst, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  const da = dst[idx + 3] / 255;
  const outA = a + da * inv;
  if (outA <= 0) return;
  dst[idx] = clamp((r * a + dst[idx] * da * inv) / outA);
  dst[idx + 1] = clamp((g * a + dst[idx + 1] * da * inv) / outA);
  dst[idx + 2] = clamp((b * a + dst[idx + 2] * da * inv) / outA);
  dst[idx + 3] = clamp(outA * 255);
}

// Render crisp anti-aliased QR Studio icon using 4x4 supersampling
// Charcoal rounded-square badge with cream/violet/mint stylized QR finder emblem
function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 32 ? 4 : 3;
  const invSS = 1 / ss;
  const invArea = 1 / (ss * ss);

  // Palette
  const CHARCOAL = [30, 27, 36]; // #1E1B24
  const VIOLET = [109, 74, 255]; // #6D4AFF
  const VIOLET_LIGHT = [155, 130, 255]; // #9B82FF
  const MINT = [34, 197, 158]; // #22C59E
  const CREAM = [250, 246, 240]; // #FAF6F0

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) * invSS) / size; // 0..1
          const v = (y + (sy + 0.5) * invSS) / size; // 0..1

          // Outer rounded squircle badge
          const dBadge = roundedRectSDF(u, v, 0.5, 0.5, 0.48, 0.48, 0.22);
          if (dBadge > 0) continue;

          // Base charcoal gradient subtly tinted with violet at top-right
          const t = Math.max(0, Math.min(1, (u * 0.6 + (1 - v) * 0.4)));
          let pr = CHARCOAL[0] + t * 18;
          let pg = CHARCOAL[1] + t * 8;
          let pb = CHARCOAL[2] + t * 28;

          // Subtle inner violet sheen
          const sheenDist = Math.hypot(u - 0.15, v - 0.12);
          if (sheenDist < 0.75) {
            const k = (1 - sheenDist / 0.75) * 0.22;
            pr = pr * (1 - k) + VIOLET[0] * k;
            pg = pg * (1 - k) + VIOLET[1] * k;
            pb = pb * (1 - k) + VIOLET[2] * k;
          }

          // Stylized 3x3 QR grid emblem inside (margin 0.19..0.81)
          // Top-left finder (cream outer, violet inner dot)
          const tlOuter = roundedRectSDF(u, v, 0.335, 0.335, 0.145, 0.145, 0.048);
          const tlHole = roundedRectSDF(u, v, 0.335, 0.335, 0.088, 0.088, 0.025);
          const tlDot = roundedRectSDF(u, v, 0.335, 0.335, 0.046, 0.046, 0.02);

          // Top-right finder (violet outer, cream inner dot)
          const trOuter = roundedRectSDF(u, v, 0.665, 0.335, 0.145, 0.145, 0.048);
          const trHole = roundedRectSDF(u, v, 0.665, 0.335, 0.088, 0.088, 0.025);
          const trDot = roundedRectSDF(u, v, 0.665, 0.335, 0.046, 0.046, 0.02);

          // Bottom-left finder (cream outer, charcoal hole, mint dot)
          const blOuter = roundedRectSDF(u, v, 0.335, 0.665, 0.145, 0.145, 0.048);
          const blHole = roundedRectSDF(u, v, 0.335, 0.665, 0.088, 0.088, 0.025);
          const blDot = roundedRectSDF(u, v, 0.335, 0.665, 0.046, 0.046, 0.02);

          // Bottom-right data modules (mint + violet + cream)
          const br1 = roundedRectSDF(u, v, 0.585, 0.585, 0.062, 0.062, 0.028);
          const br2 = roundedRectSDF(u, v, 0.745, 0.585, 0.056, 0.056, 0.028);
          const br3 = roundedRectSDF(u, v, 0.585, 0.745, 0.056, 0.056, 0.028);
          const br4 = roundedRectSDF(u, v, 0.745, 0.745, 0.062, 0.062, 0.032);

          if ((tlOuter <= 0 && tlHole > 0) || (blOuter <= 0 && blHole > 0)) {
            [pr, pg, pb] = CREAM;
          } else if (trOuter <= 0 && trHole > 0) {
            const g = Math.max(0, Math.min(1, (u - 0.52) / 0.29));
            pr = VIOLET[0] + (VIOLET_LIGHT[0] - VIOLET[0]) * g;
            pg = VIOLET[1] + (VIOLET_LIGHT[1] - VIOLET[1]) * g;
            pb = VIOLET[2] + (VIOLET_LIGHT[2] - VIOLET[2]) * g;
          } else if (tlDot <= 0) {
            [pr, pg, pb] = VIOLET_LIGHT;
          } else if (trDot <= 0) {
            [pr, pg, pb] = CREAM;
          } else if (blDot <= 0) {
            [pr, pg, pb] = MINT;
          } else if (br1 <= 0) {
            [pr, pg, pb] = MINT;
          } else if (br4 <= 0) {
            [pr, pg, pb] = VIOLET_LIGHT;
          } else if (br2 <= 0 || br3 <= 0) {
            [pr, pg, pb] = CREAM;
          }

          rAcc += pr;
          gAcc += pg;
          bAcc += pb;
          aAcc += 1;
        }
      }

      const idx = (y * size + x) * 4;
      const alpha = aAcc * invArea;
      if (alpha > 0) {
        blend(rgba, idx, rAcc / aAcc, gAcc / aAcc, bAcc / aAcc, alpha);
      }
    }
  }

  return encodePng(size, size, rgba);
}

const sizes = [16, 32, 48, 128];
for (const size of sizes) {
  const buf = renderIcon(size);
  const filePath = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(filePath, buf);
  console.log(`Generated ${filePath} (${buf.length} bytes)`);
}
