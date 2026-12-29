import pako from 'pako';
import { ProfileAssetType } from '../types/profileTypes';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < BASE64_CHARS.length; i += 1) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let pad = 0;
  if (len >= 2 && clean[len - 1] === '=') pad += 1;
  if (len >= 2 && clean[len - 2] === '=') pad += 1;
  const outLen = (len * 3) / 4 - pad;
  const out = new Uint8Array(outLen);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_LOOKUP[clean.charCodeAt(i)];
    const c2 = BASE64_LOOKUP[clean.charCodeAt(i + 1)];
    const c3 = BASE64_LOOKUP[clean.charCodeAt(i + 2)];
    const c4 = BASE64_LOOKUP[clean.charCodeAt(i + 3)];
    const n = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (p < outLen) out[p++] = (n >> 16) & 0xff;
    if (p < outLen) out[p++] = (n >> 8) & 0xff;
    if (p < outLen) out[p++] = n & 0xff;
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < len ? bytes[i + 1] : 0;
    const b3 = i + 2 < len ? bytes[i + 2] : 0;
    const n = (b1 << 16) | (b2 << 8) | b3;
    parts.push(BASE64_CHARS[(n >> 18) & 0x3f]);
    parts.push(BASE64_CHARS[(n >> 12) & 0x3f]);
    parts.push(i + 1 < len ? BASE64_CHARS[(n >> 6) & 0x3f] : '=');
    parts.push(i + 2 < len ? BASE64_CHARS[n & 0x3f] : '=');
  }
  return parts.join('');
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  );
}

function writeUint32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

interface DecodedPng {
  width: number;
  height: number;
  rgba: Uint8Array;
}

function decodePng(pngBytes: Uint8Array): DecodedPng | null {
  if (
    pngBytes.length < 33 ||
    pngBytes[0] !== 137 ||
    pngBytes[1] !== 80 ||
    pngBytes[2] !== 78 ||
    pngBytes[3] !== 71
  ) {
    return null;
  }

  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  const idatChunks: Uint8Array[] = [];
  let offset = 8;

  while (offset + 8 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > pngBytes.length) break;

    if (type === 'IHDR' && length >= 13) {
      width = readUint32BE(pngBytes, dataStart);
      height = readUint32BE(pngBytes, dataStart + 4);
      bitDepth = pngBytes[dataStart + 8];
      colorType = pngBytes[dataStart + 9];
    } else if (type === 'IDAT') {
      idatChunks.push(pngBytes.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || bitDepth !== 8 || idatChunks.length === 0) {
    return null;
  }

  let bpp = 0;
  if (colorType === 6) bpp = 4;
  else if (colorType === 2) bpp = 3;
  else if (colorType === 4) bpp = 2;
  else if (colorType === 0) bpp = 1;
  else return null;

  const totalIdatLen = idatChunks.reduce((sum, c) => sum + c.length, 0);
  const compressed = new Uint8Array(totalIdatLen);
  let pos = 0;
  for (const c of idatChunks) {
    compressed.set(c, pos);
    pos += c.length;
  }

  const raw = pako.inflate(compressed);
  const stride = width * bpp;
  if (raw.length < height * (stride + 1)) {
    return null;
  }

  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filterType = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    const prevRowOut = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const val = raw[rowIn + x];
      const a = x >= bpp ? recon[rowOut + x - bpp] : 0;
      const b = y > 0 ? recon[prevRowOut + x] : 0;
      const c = y > 0 && x >= bpp ? recon[prevRowOut + x - bpp] : 0;

      let outVal = val;
      if (filterType === 1) outVal = (val + a) & 0xff;
      else if (filterType === 2) outVal = (val + b) & 0xff;
      else if (filterType === 3) outVal = (val + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) outVal = (val + paethPredictor(a, b, c)) & 0xff;

      recon[rowOut + x] = outVal;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  if (colorType === 6) {
    rgba.set(recon);
  } else if (colorType === 2) {
    for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
      rgba[j] = recon[i];
      rgba[j + 1] = recon[i + 1];
      rgba[j + 2] = recon[i + 2];
      rgba[j + 3] = 255;
    }
  } else if (colorType === 4) {
    for (let i = 0, j = 0; i < recon.length; i += 2, j += 4) {
      const v = recon[i];
      rgba[j] = v;
      rgba[j + 1] = v;
      rgba[j + 2] = v;
      rgba[j + 3] = recon[i + 1];
    }
  } else {
    for (let i = 0, j = 0; i < recon.length; i += 1, j += 4) {
      const v = recon[i];
      rgba[j] = v;
      rgba[j + 1] = v;
      rgba[j + 2] = v;
      rgba[j + 3] = 255;
    }
  }

  return { width, height, rgba };
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeUint32BE(chunk, 0, data.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.length));
  writeUint32BE(chunk, 8 + data.length, crc);
  return chunk;
}

function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const stride = width * 4;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0; // None filter
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowOut + 1);
  }

  const compressed = pako.deflate(raw);

  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, width);
  writeUint32BE(ihdr, 4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let p = 0;
  out.set(sig, p);
  p += sig.length;
  out.set(ihdrChunk, p);
  p += ihdrChunk.length;
  out.set(idatChunk, p);
  p += idatChunk.length;
  out.set(iendChunk, p);
  return out;
}

function estimateBorderBackground(
  width: number,
  height: number,
  rgba: Uint8Array
): { r: number; g: number; b: number; alreadyTransparent: boolean } {
  let transparentBorder = 0;
  let totalBorder = 0;
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  const samplePixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    totalBorder += 1;
    if (rgba[idx + 3] < 32) {
      transparentBorder += 1;
      return;
    }
    rs.push(rgba[idx]);
    gs.push(rgba[idx + 1]);
    bs.push(rgba[idx + 2]);
  };

  for (let x = 0; x < width; x += 2) {
    samplePixel(x, 0);
    samplePixel(x, height - 1);
  }
  for (let y = 0; y < height; y += 2) {
    samplePixel(0, y);
    samplePixel(width - 1, y);
  }

  if (totalBorder > 0 && transparentBorder / totalBorder > 0.35) {
    return { r: 255, g: 255, b: 255, alreadyTransparent: true };
  }

  if (rs.length === 0) {
    return { r: 255, g: 255, b: 255, alreadyTransparent: false };
  }

  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = Math.floor(rs.length * 0.6);
  return { r: rs[mid], g: gs[mid], b: bs[mid], alreadyTransparent: false };
}

function removeOuterLogoBackground(
  width: number,
  height: number,
  rgba: Uint8Array,
  bgR: number,
  bgG: number,
  bgB: number
): void {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx4: number): boolean => {
    const a = rgba[idx4 + 3];
    if (a < 24) return true;
    const r = rgba[idx4];
    const g = rgba[idx4 + 1];
    const b = rgba[idx4 + 2];
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return dist < 68 && sat < 48 && lum > 110;
  };

  const tryPush = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p] !== 0) return;
    if (!isBgPixel(p * 4)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < width; x += 1) {
    tryPush(x, 0);
    tryPush(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) tryPush(x - 1, y);
    if (x + 1 < width) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y + 1 < height) tryPush(x, y + 1);
  }

  for (let p = 0; p < total; p += 1) {
    if (visited[p] !== 0) {
      rgba[p * 4 + 3] = 0;
    }
  }
}

function removePaperBackground(
  width: number,
  height: number,
  rgba: Uint8Array,
  assetType: ProfileAssetType,
  bgR: number,
  bgG: number,
  bgB: number
): void {
  const total = width * height;
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

  for (let p = 0; p < total; p += 1) {
    const idx = p * 4;
    const a = rgba[idx + 3];
    if (a === 0) continue;

    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    const isNeutralPaper = sat < 26 && lum > Math.min(185, bgLum - 35);
    if (isNeutralPaper && dist < 34) {
      rgba[idx + 3] = 0;
    } else if (isNeutralPaper && dist < 64) {
      const t = (dist - 34) / 30;
      rgba[idx + 3] = Math.round(a * t);
    } else if (assetType === 'signature' && sat < 28 && lum < 150) {
      // Crisp dark ink for signatures photographed on paper
      rgba[idx] = Math.max(0, Math.round(r * 0.72));
      rgba[idx + 1] = Math.max(0, Math.round(g * 0.72));
      rgba[idx + 2] = Math.max(0, Math.round(b * 0.72));
    }
  }
}

function trimTransparentBounds(
  width: number,
  height: number,
  rgba: Uint8Array,
  padding: number
): DecodedPng {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY || maxX - minX < 6 || maxY - minY < 6) {
    return { width, height, rgba };
  }

  const x1 = Math.max(0, minX - padding);
  const y1 = Math.max(0, minY - padding);
  const x2 = Math.min(width - 1, maxX + padding);
  const y2 = Math.min(height - 1, maxY + padding);
  const cropW = x2 - x1 + 1;
  const cropH = y2 - y1 + 1;
  const cropped = new Uint8Array(cropW * cropH * 4);

  for (let y = 0; y < cropH; y += 1) {
    const srcStart = ((y1 + y) * width + x1) * 4;
    const dstStart = y * cropW * 4;
    cropped.set(rgba.subarray(srcStart, srcStart + cropW * 4), dstStart);
  }

  return { width: cropW, height: cropH, rgba: cropped };
}

export function cleanAndCropProfilePng(
  pngBase64: string,
  assetType: ProfileAssetType,
  removeBackground: boolean
): string {
  try {
    const rawBytes = base64ToBytes(pngBase64);
    const decoded = decodePng(rawBytes);
    if (!decoded) {
      return `data:image/png;base64,${pngBase64}`;
    }

    const { width, height, rgba } = decoded;
    if (removeBackground) {
      const bg = estimateBorderBackground(width, height, rgba);
      if (!bg.alreadyTransparent) {
        if (assetType === 'logo') {
          removeOuterLogoBackground(width, height, rgba, bg.r, bg.g, bg.b);
        } else {
          removePaperBackground(width, height, rgba, assetType, bg.r, bg.g, bg.b);
        }
      }
    }

    const trimmed = trimTransparentBounds(width, height, rgba, 4);
    const encoded = encodePng(trimmed.width, trimmed.height, trimmed.rgba);
    return `data:image/png;base64,${bytesToBase64(encoded)}`;
  } catch {
    return `data:image/png;base64,${pngBase64}`;
  }
}
