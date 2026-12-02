import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, sum]);
};

const png = (size) => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc(size * (1 + size * 3));
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.42;
  const dot = size * 0.12;
  for (let y = 0; y < size; y += 1) {
    const off = y * (1 + size * 3);
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const inside = dx * dx + dy * dy <= radius * radius;
      const yellow = dx * dx + (dy + radius * 0.15) * (dy + radius * 0.15) <= dot * dot;
      const i = off + 1 + x * 3;
      if (!inside) {
        raw[i] = 248;
        raw[i + 1] = 250;
        raw[i + 2] = 252;
      } else if (yellow) {
        raw[i] = 251;
        raw[i + 1] = 191;
        raw[i + 2] = 36;
      } else {
        raw[i] = 79;
        raw[i + 1] = 70;
        raw[i + 2] = 229;
      }
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

writeFileSync(new URL('../public/icon-192.png', import.meta.url), png(192));
writeFileSync(new URL('../public/icon-512.png', import.meta.url), png(512));
