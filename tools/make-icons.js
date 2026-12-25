// Draws the app icon (a weight plate) as PNGs: node tools/make-icons.js
const zlib = require('zlib'), fs = require('fs'), path = require('path');
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const rings = [[.40, [238, 237, 254]], [.335, [175, 169, 236]], [.30, [238, 237, 254]], [.155, [216, 90, 48]], [.06, [83, 74, 183]]];
function icon(size, file) {
  const raw = Buffer.alloc(size * (size * 3 + 1)), S = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const d = Math.hypot((x + (i + .5) / S) / size - .5, (y + (j + .5) / S) / size - .5);
      let c = [83, 74, 183]; for (const [r, col] of rings) if (d < r) c = col;
      c.forEach((v, k) => sum[k] += v);
    }
    sum.forEach((v, k) => raw[y * (size * 3 + 1) + 1 + x * 3 + k] = v / (S * S));
  }
  const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h[8] = 8; h[9] = 2;
  fs.writeFileSync(path.join(__dirname, '..', 'app', file), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
icon(192, 'icon-192.png'); icon(512, 'icon-512.png');
