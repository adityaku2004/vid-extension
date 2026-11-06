import fs from 'fs';
import path from 'path';

// Clean or create release folder
const distFirefox = 'dist-firefox';
const releaseDir = 'release';

if (!fs.existsSync(distFirefox)) {
  console.error(`❌ Error: "${distFirefox}" folder does not exist. Run "npm run build:firefox" first.`);
  process.exit(1);
}

if (!fs.existsSync(releaseDir)) {
  fs.mkdirSync(releaseDir, { recursive: true });
}

// Read version from manifest
const manifestPath = path.join(distFirefox, 'manifest.json');
let version = '1.0.0';
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.version) version = manifest.version;
  } catch (err) {
    console.warn('⚠️ Could not parse manifest.json version, using fallback 1.0.0');
  }
}

const xpiFilename = `cine-media-player-v${version}.xpi`;
const xpiPath = path.join(releaseDir, xpiFilename);

console.log(`\n🦊 Packaging Firefox Add-on XPI: ${xpiPath}...`);

// Use Node's built-in zlib / archiver pattern or Python/zip to produce zip format (.xpi)
// Using pure Node.js zip generator with standard zip format (no external npm dependencies required)
// An XPI is simply a standard PKZip archive of all files inside dist-firefox/

import zlib from 'zlib';

function createZipArchive(sourceDir, targetZip) {
  const files = [];

  function walk(currentDir, relativePath = '') {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, relPath);
      } else if (entry.isFile()) {
        files.push({ fullPath, relPath: relPath.replace(/\\/g, '/') });
      }
    }
  }

  walk(sourceDir);

  const localFileHeaders = [];
  const centralDirectoryHeaders = [];
  let currentOffset = 0;

  // CRC-32 table calculation
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c;
  }

  function crc32(buf) {
    let crc = -1;
    for (let i = 0; i < buf.length; i++) {
      crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xFF];
    }
    return (crc ^ (-1)) >>> 0;
  }

  const outFd = fs.openSync(targetZip, 'w');

  for (const file of files) {
    const fileData = fs.readFileSync(file.fullPath);
    const uncompressedSize = fileData.length;
    const fileCrc = crc32(fileData);

    // Deflate compression
    const compressedData = zlib.deflateRawSync(fileData, { level: 9 });
    const useCompression = compressedData.length < uncompressedSize;
    const finalData = useCompression ? compressedData : fileData;
    const compressionMethod = useCompression ? 8 : 0;
    const compressedSize = finalData.length;

    const nameBuf = Buffer.from(file.relPath, 'utf8');

    // Local file header: 30 bytes + nameBuf.length
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0); // Local header signature
    lfh.writeUInt16LE(20, 4);         // Version needed (2.0)
    lfh.writeUInt16LE(0x0800, 6);     // General purpose bit flag (UTF-8)
    lfh.writeUInt16LE(compressionMethod, 8); // Compression method
    lfh.writeUInt16LE(0, 10);        // Last mod time
    lfh.writeUInt16LE(0, 12);        // Last mod date
    lfh.writeUInt32LE(fileCrc, 14);  // CRC-32
    lfh.writeUInt32LE(compressedSize, 18);   // Compressed size
    lfh.writeUInt32LE(uncompressedSize, 22); // Uncompressed size
    lfh.writeUInt16LE(nameBuf.length, 26);   // File name length
    lfh.writeUInt16LE(0, 28);        // Extra field length

    fs.writeSync(outFd, lfh);
    fs.writeSync(outFd, nameBuf);
    fs.writeSync(outFd, finalData);

    // Record central directory entry info
    centralDirectoryHeaders.push({
      relPath: file.relPath,
      nameBuf,
      compressionMethod,
      fileCrc,
      compressedSize,
      uncompressedSize,
      offset: currentOffset
    });

    currentOffset += lfh.length + nameBuf.length + finalData.length;
  }

  const centralDirStartOffset = currentOffset;
  let centralDirSize = 0;

  for (const c of centralDirectoryHeaders) {
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0); // Central directory signature
    cdh.writeUInt16LE(20, 4);         // Version made by
    cdh.writeUInt16LE(20, 6);         // Version needed
    cdh.writeUInt16LE(0x0800, 8);     // UTF-8 flag
    cdh.writeUInt16LE(c.compressionMethod, 10);
    cdh.writeUInt16LE(0, 12);        // Mod time
    cdh.writeUInt16LE(0, 14);        // Mod date
    cdh.writeUInt32LE(c.fileCrc, 16);
    cdh.writeUInt32LE(c.compressedSize, 20);
    cdh.writeUInt32LE(c.uncompressedSize, 24);
    cdh.writeUInt16LE(c.nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30); // Extra field length
    cdh.writeUInt16LE(0, 32); // File comment length
    cdh.writeUInt16LE(0, 34); // Disk number start
    cdh.writeUInt16LE(0, 36); // Internal file attributes
    cdh.writeUInt32LE(0, 38); // External file attributes
    cdh.writeUInt32LE(c.offset, 42); // Relative offset of local header

    fs.writeSync(outFd, cdh);
    fs.writeSync(outFd, c.nameBuf);
    centralDirSize += cdh.length + c.nameBuf.length;
  }

  // End of central directory record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4);          // Disk number
  eocd.writeUInt16LE(0, 6);          // Disk with central dir
  eocd.writeUInt16LE(files.length, 8); // Central directory entries on this disk
  eocd.writeUInt16LE(files.length, 10); // Total entries
  eocd.writeUInt32LE(centralDirSize, 12); // Central dir size
  eocd.writeUInt32LE(centralDirStartOffset, 16); // Offset of central dir
  eocd.writeUInt16LE(0, 20);         // Comment length

  fs.writeSync(outFd, eocd);
  fs.closeSync(outFd);

  const stats = fs.statSync(targetZip);
  const sizeKb = (stats.size / 1024).toFixed(1);
  console.log(`✅ Package created successfully: ${targetZip} (${sizeKb} KB, ${files.length} files included)`);
}

createZipArchive(distFirefox, xpiPath);
