import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(tag, data) {
  const tagBuf = Buffer.from(tag, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tagBuf, data])), 0);
  return Buffer.concat([lenBuf, tagBuf, data, crcBuf]);
}

function generateCineIconPng(size) {
  const raw = [];
  const radius = size * 0.22;
  const borderThick = Math.max(1.0, size * 0.05);

  const sign = (p1, p2, p3) =>
    (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);

  const t1 = [0.38, 0.3];
  const t2 = [0.38, 0.7];
  const t3 = [0.72, 0.5];

  for (let y = 0; y < size; y++) {
    raw.push(0); // Filter type 0 (None)
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;

      const bx = Math.min(Math.max(x, radius), size - 1 - radius);
      const by = Math.min(Math.max(y, radius), size - 1 - radius);
      const distBox = Math.hypot(x - bx, y - by);

      if (distBox > radius) {
        raw.push(0, 0, 0, 0);
        continue;
      }

      const isBorder =
        distBox >= radius - borderThick ||
        x <= borderThick ||
        x >= size - 1 - borderThick ||
        y <= borderThick ||
        y >= size - 1 - borderThick;

      const diag = (nx + ny) / 2.0;
      let grR, grG, grB;
      if (diag < 0.5) {
        const t = diag / 0.5;
        grR = Math.round(0 * (1 - t) + 59 * t);
        grG = Math.round(240 * (1 - t) + 130 * t);
        grB = Math.round(255 * (1 - t) + 246 * t);
      } else {
        const t = (diag - 0.5) / 0.5;
        grR = Math.round(59 * (1 - t) + 139 * t);
        grG = Math.round(130 * (1 - t) + 92 * t);
        grB = Math.round(246 * (1 - t) + 246 * t);
      }

      if (isBorder) {
        raw.push(grR, grG, grB, 255);
        continue;
      }

      const pt = [nx, ny];
      const d1 = sign(pt, t1, t2);
      const d2 = sign(pt, t2, t3);
      const d3 = sign(pt, t3, t1);
      const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
      const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
      const insideTriangle = !(hasNeg && hasPos);

      const inFilmStrip = ny >= 0.13 && ny <= 0.23 && nx >= 0.18 && nx <= 0.82;
      const perfHole =
        inFilmStrip && Math.floor(nx * 10) % 2 === 0 && ny >= 0.15 && ny <= 0.21;

      if (insideTriangle) {
        raw.push(0, 240, 255, 255);
      } else if (perfHole) {
        raw.push(0, 240, 255, 230);
      } else if (inFilmStrip) {
        raw.push(20, 26, 38, 255);
      } else {
        raw.push(11, 13, 19, 255);
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bit depth
  ihdr[9] = 6; // Color type: RGBA
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace

  const compressed = zlib.deflateSync(Buffer.from(raw), { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);
}

[
  { size: 16, file: 'icon16.png' },
  { size: 48, file: 'icon48.png' },
  { size: 128, file: 'icon128.png' }
].forEach(({ size, file }) => {
  const target = path.join(publicDir, file);
  const pngBuffer = generateCineIconPng(size);
  fs.writeFileSync(target, pngBuffer);
  console.log(`Generated ${target} (${size}x${size}, ${pngBuffer.length} bytes)`);
});
