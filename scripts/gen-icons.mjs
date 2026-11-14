/**
 * LifePatch zero-dependency PNG icon generator.
 * Uses only Node.js built-ins (node:fs, node:path, node:url, node:zlib)
 * to write valid RGBA PNG files at 16x16, 48x48, and 128x128.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ICONS_DIR = path.join(ROOT_DIR, 'icons');

const SIZES = [16, 48, 128];

/** Precomputed IEEE 802.3 CRC32 lookup table. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBytes = Buffer.allocUnsafe(4);
  lenBytes.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBytes = Buffer.allocUnsafe(4);
  crcBytes.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBytes, typeBytes, data, crcBytes]);
}

/**
 * Encode an RGBA Uint8Array (width * height * 4) into a PNG Buffer.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgba
 * @returns {Buffer}
 */
export function encodeRgbaPng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth: 8
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression: deflate
  ihdr[11] = 0; // filter method: adaptive
  ihdr[12] = 0; // interlace: none

  const stride = width * 4;
  const raw = Buffer.allocUnsafe(height * (1 + stride));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + stride);
    raw[rowStart] = 0; // filter type 0 (None)
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t) {
  return [mix(c1[0], c2[0], t), mix(c1[1], c2[1], t), mix(c1[2], c2[2], t)];
}

/** Signed distance to a rounded square centered at (0.5, 0.5). */
function roundedBoxSdf(u, v, halfSize, radius) {
  const dx = Math.abs(u - 0.5) - (halfSize - radius);
  const dy = Math.abs(v - 0.5) - (halfSize - radius);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}

/** Distance from point (u, v) to line segment (x1, y1)-(x2, y2). */
function segmentDist(u, v, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = u - x1;
  const wy = v - y1;
  const lenSq = vx * vx + vy * vy;
  const t = clamp01((wx * vx + wy * vy) / lenSq);
  const px = x1 + vx * t;
  const py = y1 + vy * t;
  return Math.hypot(u - px, v - py);
}

/**
 * Signed distance approximation to an organic asymmetric leaf shape
 * anchored at (x0, y0) pointing toward (x1, y1).
 */
function leafSdf(u, v, x0, y0, x1, y1, maxHalfWidthRatio, skewPower = 0.72) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const tx = dx / len;
  const ty = dy / len;
  const nx = -ty;
  const ny = tx;

  const rx = u - x0;
  const ry = v - y0;
  const t = (rx * tx + ry * ty) / len;
  const w = (rx * nx + ry * ny) / len;

  if (t < 0) {
    return Math.hypot(rx, ry);
  }
  if (t > 1) {
    return Math.hypot(u - x1, v - y1);
  }
  const halfW = maxHalfWidthRatio * Math.sin(Math.PI * Math.pow(t, skewPower));
  return (Math.abs(w) - halfW) * len;
}

// Muted LifePatch palette (matches TECH_ARCH.md tokens)
const SAGE_TOP = [77, 124, 102]; // #4D7C66
const SAGE_BOTTOM = [56, 94, 76]; // #385E4C
const SAGE_LIGHT = [118, 168, 143]; // #76A88F
const SAGE_BUD = [148, 196, 172]; // soft sage secondary leaf (#76A88F highlight)
const WARM_PAPER = [250, 250, 248]; // #FAFAF8

/**
 * Render the minimalist LifePatch rounded-sage sprout icon at `size x size`.
 * Uses supersampling for crisp edges at both 16px and 128px.
 * @param {number} size
 * @returns {Uint8Array}
 */
export function renderIconRgba(size) {
  const rgba = new Uint8Array(size * size * 4);
  const samples = size <= 16 ? 8 : 6;
  const invSamplesSq = 1 / (samples * samples);
  const aaWidth = 1.0 / size;

  const halfSize = size <= 16 ? 0.44 : 0.455;
  const cornerRadius = size <= 16 ? 0.18 : 0.20;
  const stemRadius = size <= 16 ? 0.044 : 0.032;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < samples; sy++) {
        const v = (py + (sy + 0.5) / samples) / size;
        for (let sx = 0; sx < samples; sx++) {
          const u = (px + (sx + 0.5) / samples) / size;

          const boxDist = roundedBoxSdf(u, v, halfSize, cornerRadius);
          const boxAlpha = clamp01(0.5 - boxDist / aaWidth);
          if (boxAlpha <= 0) continue;

          // Subtle vertical sage gradient with soft inner rim highlight
          const gradT = clamp01((v * 0.8 + u * 0.2 - 0.08) / 0.84);
          let rgb = mixRgb(SAGE_TOP, SAGE_BOTTOM, gradT);

          if (size >= 32) {
            const rimMask = clamp01(1 - Math.abs(boxDist + 1.1 / size) / (1.4 / size));
            const topLight = clamp01(1.15 - v);
            rgb = mixRgb(rgb, SAGE_LIGHT, rimMask * topLight * 0.38);
          }

          // Secondary left sprout leaf (muted sage #76A88F -> #94C4AC)
          const leftLeafDist = leafSdf(u, v, 0.48, 0.56, 0.23, 0.37, 0.28, 0.74);
          const leftLeafAlpha = clamp01(0.5 - leftLeafDist / aaWidth);
          if (leftLeafAlpha > 0) {
            const leafColor = mixRgb(SAGE_LIGHT, SAGE_BUD, clamp01(0.8 - v));
            rgb = mixRgb(rgb, leafColor, leftLeafAlpha);
          }

          // Primary stem + tilted right leaf (#FAFAF8)
          const stemDist = segmentDist(u, v, 0.48, 0.74, 0.48, 0.47) - stemRadius;
          const rightLeafDist = leafSdf(u, v, 0.46, 0.50, 0.77, 0.25, 0.27, 0.75);
          const mainMarkDist = Math.min(stemDist, rightLeafDist);
          const mainMarkAlpha = clamp01(0.5 - mainMarkDist / aaWidth);
          if (mainMarkAlpha > 0) {
            rgb = mixRgb(rgb, WARM_PAPER, mainMarkAlpha);
          }

          accR += rgb[0] * boxAlpha;
          accG += rgb[1] * boxAlpha;
          accB += rgb[2] * boxAlpha;
          accA += boxAlpha;
        }
      }

      const alpha = accA * invSamplesSq;
      const idx = (py * size + px) * 4;
      if (alpha > 0.0001) {
        rgba[idx] = Math.round(clamp01(accR / accA / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01(accG / accA / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01(accB / accA / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(alpha) * 255);
      }
    }
  }

  return rgba;
}

export function generateAllIcons(outDir = ICONS_DIR) {
  fs.mkdirSync(outDir, { recursive: true });
  const generated = [];
  for (const size of SIZES) {
    const rgba = renderIconRgba(size);
    const png = encodeRgbaPng(size, size, rgba);
    const filePath = path.join(outDir, `icon-${size}.png`);
    fs.writeFileSync(filePath, png);
    generated.push({ size, filePath, bytes: png.length });
  }
  return generated;
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const results = generateAllIcons();
  for (const { size, filePath, bytes } of results) {
    console.log(`Generated ${size}x${size} PNG -> ${path.relative(ROOT_DIR, filePath)} (${bytes} bytes)`);
  }
}
