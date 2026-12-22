// just enough PNG to cut a phone screen out of a window picture and to lay screens side by side
import zlib from 'zlib';
const crcT = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function decode(buf) {
  let p = 8, w, h, ch, id = []; while (p < buf.length) { const n = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; if (d[8] !== 8 || (d[9] !== 6 && d[9] !== 2)) throw new Error('png kind'); } if (t === 'IDAT') id.push(d); p += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(id)), row = w * ch, out = Buffer.alloc(w * h * 3), cur = Buffer.alloc(row), prev = Buffer.alloc(row);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)], s = y * (row + 1) + 1; for (let i = 0; i < row; i++) { const a = i >= ch ? cur[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0; let v = raw[s + i]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } cur[i] = v & 255; } for (let x = 0; x < w; x++) { out[(y * w + x) * 3] = cur[x * ch]; out[(y * w + x) * 3 + 1] = cur[x * ch + 1]; out[(y * w + x) * 3 + 2] = cur[x * ch + 2]; } cur.copy(prev); }
  return { w, h, d: out };
}
export function encode({ w, h, d }) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) d.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const part = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; }, ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', ih), part('IDAT', zlib.deflateSync(raw, { level: 4 })), part('IEND', Buffer.alloc(0))]);
}
export function crop(im, w, h) { w = Math.min(w, im.w); h = Math.min(h, im.h); const d = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) im.d.copy(d, y * w * 3, y * im.w * 3, y * im.w * 3 + w * 3); return { w, h, d }; }
export function sheet(ims, cols = 6, gap = 12) { // phone screens side by side on red, so an edge is easy to see
  const w = Math.max(...ims.map(i => i.w)), h = Math.max(...ims.map(i => i.h)), rows = Math.ceil(ims.length / cols), W = cols * (w + gap), H = rows * (h + gap), d = Buffer.alloc(W * H * 3); for (let i = 0; i < d.length; i += 3) d[i] = 200;
  ims.forEach((im, k) => { const x0 = (k % cols) * (w + gap), y0 = Math.floor(k / cols) * (h + gap); for (let y = 0; y < im.h; y++) im.d.copy(d, ((y0 + y) * W + x0) * 3, y * im.w * 3, (y + 1) * im.w * 3); }); return { w: W, h: H, d };
}
