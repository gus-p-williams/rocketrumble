// Tiny miniSEED 2 writer for tests (not a test file itself: `npm test` runs only
// tests/**/*.test.js). 512-byte records, 32-bit integers (encoding 3), big-endian, with
// blockette 1000: enough for the vendored seisplotjs parser to read them back.

const REC = 512;
const DATA_START = 64;
const PER_REC = (REC - DATA_START) / 4; // 112 samples per record

const pad = (s, n) => String(s ?? '').padEnd(n, ' ').slice(0, n);

/**
 * miniSEED bytes for one channel.
 * @param {{net:string, sta:string, loc?:string, cha:string, sampleRate:number, startMs:number,
 *   data: ArrayLike<number>}} tr whole numbers
 * @returns {Uint8Array}
 */
export function miniseedRecords(tr) {
  const n = tr.data.length;
  const nRec = Math.max(1, Math.ceil(n / PER_REC));
  const out = new Uint8Array(nRec * REC);
  const view = new DataView(out.buffer);
  const ascii = (off, s) => { for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i); };
  for (let r = 0; r < nRec; r++) {
    const o = r * REC;
    const i0 = r * PER_REC;
    const count = Math.min(PER_REC, n - i0);
    const t = new Date(tr.startMs + (i0 * 1000) / tr.sampleRate);
    const doy = Math.floor((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000) + 1;
    ascii(o, String(r + 1).padStart(6, '0'));
    ascii(o + 6, 'D ');
    ascii(o + 8, pad(tr.sta, 5) + pad(tr.loc, 2) + pad(tr.cha, 3) + pad(tr.net, 2));
    view.setUint16(o + 20, t.getUTCFullYear());
    view.setUint16(o + 22, doy);
    view.setUint8(o + 24, t.getUTCHours());
    view.setUint8(o + 25, t.getUTCMinutes());
    view.setUint8(o + 26, t.getUTCSeconds());
    view.setUint16(o + 28, t.getUTCMilliseconds() * 10);
    view.setUint16(o + 30, count);
    view.setInt16(o + 32, tr.sampleRate);
    view.setInt16(o + 34, 1);
    view.setUint8(o + 39, 1); // one blockette follows
    view.setUint16(o + 44, DATA_START);
    view.setUint16(o + 46, 48);
    view.setUint16(o + 48, 1000); // blockette 1000
    view.setUint16(o + 50, 0);
    view.setUint8(o + 52, 3); // 32-bit integers
    view.setUint8(o + 53, 1); // big-endian
    view.setUint8(o + 54, 9); // 2^9 = 512 bytes
    for (let i = 0; i < count; i++) view.setInt32(o + DATA_START + 4 * i, Math.round(tr.data[i0 + i]));
  }
  return out;
}

/** miniSEED bytes for several channels, one after the other, as an ArrayBuffer. */
export function miniseedBuffer(traces) {
  const parts = traces.map(miniseedRecords);
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out.buffer;
}

/** A Response-like object for fake fetches. */
export function fakeResponse(body, { status = 200, statusText = '' } = {}) {
  return {
    status,
    statusText,
    ok: status >= 200 && status < 300,
    async text() { return typeof body === 'string' ? body : new TextDecoder().decode(body); },
    async json() { return JSON.parse(typeof body === 'string' ? body : new TextDecoder().decode(body)); },
    async arrayBuffer() {
      if (body instanceof ArrayBuffer) return body;
      if (typeof body === 'string') return new TextEncoder().encode(body).buffer;
      return body ? body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) : new ArrayBuffer(0);
    },
  };
}
