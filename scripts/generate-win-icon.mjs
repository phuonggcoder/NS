import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const WIDTH = 256;
const HEIGHT = 256;

function makeCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrcTable();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildPng256() {
  const raw = Buffer.alloc((WIDTH * 4 + 1) * HEIGHT);
  const cornerR = 52;

  for (let y = 0; y < HEIGHT; y++) {
    const rowStart = y * (WIDTH * 4 + 1);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < WIDTH; x++) {
      const idx = rowStart + 1 + x * 4;
      // Rounded square mask
      let alpha = 255;
      const cx = x < cornerR ? cornerR - x : x >= WIDTH - cornerR ? x - (WIDTH - cornerR - 1) : 0;
      const cy = y < cornerR ? cornerR - y : y >= HEIGHT - cornerR ? y - (HEIGHT - cornerR - 1) : 0;
      if (cx > 0 && cy > 0) {
        const dist = Math.hypot(cx, cy);
        if (dist > cornerR) alpha = 0;
        else if (dist > cornerR - 1.5) alpha = Math.round((cornerR - dist) * 170);
      }

      // Gradient from #007AFF to #5856D6
      const t = (x + y) / (WIDTH + HEIGHT);
      let r = Math.round(0 + t * 88);
      let g = Math.round(122 + t * (86 - 122));
      let b = Math.round(255 + t * (214 - 255));

      // Draw crisp white stylized 'S' emblem in center
      const nx = (x - WIDTH / 2) / 62;
      const ny = (y - HEIGHT / 2) / 76;
      const inTopBar = ny >= -0.82 && ny <= -0.48 && nx >= -0.62 && nx <= 0.65;
      const inMidBar = ny >= -0.17 && ny <= 0.17 && nx >= -0.62 && nx <= 0.62;
      const inBotBar = ny >= 0.48 && ny <= 0.82 && nx >= -0.65 && nx <= 0.62;
      const inLeftStem = ny >= -0.82 && ny <= 0.17 && nx >= -0.62 && nx <= -0.26;
      const inRightStem = ny >= -0.17 && ny <= 0.82 && nx >= 0.26 && nx <= 0.62;

      if (alpha > 0 && (inTopBar || inMidBar || inBotBar || inLeftStem || inRightStem)) {
        r = 255;
        g = 255;
        b = 255;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = alpha;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function wrapPngAsIco(pngBuf) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(1, 4); // 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px
  entry[1] = 0; // 256px
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset = 6 + 16

  return Buffer.concat([header, entry, pngBuf]);
}

const outDir = path.resolve(process.cwd(), 'build');
fs.mkdirSync(outDir, { recursive: true });
const png = buildPng256();
const ico = wrapPngAsIco(png);
fs.writeFileSync(path.join(outDir, 'icon.png'), png);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);
console.log(`Generated build/icon.png (${png.length}B) and build/icon.ico (${ico.length}B)`);
