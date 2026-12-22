// Opens an Android app file right here: a zip, with the program in classes.dex and a manifest that says what it asks for. Nothing in it is ever run.
import { MARKS, who } from './watchers.js';
const text = new TextDecoder(), wide = new TextDecoder('utf-16le'), latin = new TextDecoder('latin1');
const big = why => Object.assign(new Error(why), { plain: true });

async function entries(file) { // the zip's own list, read from its end
  const tail = new DataView(await file.slice(-65557).arrayBuffer()); let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw big('This isn’t an Android app file.');
  const size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true), v = new DataView(await file.slice(at, at + size).arrayBuffer()), out = new Map();
  for (let p = 0; p + 46 <= v.byteLength && v.getUint32(p, true) === 0x02014b50;) { const n = v.getUint16(p + 28, true); out.set(text.decode(new Uint8Array(v.buffer, p + 46, n)), { how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), full: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true) }); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return out;
}
async function unpack(file, z) {
  if (z.full > 3e8) throw big('A part of this file is too big to open here.');
  const h = new DataView(await file.slice(z.at, z.at + 30).arrayBuffer()), from = z.at + 30 + h.getUint16(26, true) + h.getUint16(28, true), packed = z.how === 8, raw = file.slice(from, from + (packed ? z.size : z.full)); // Android reads every other method as not packed, and thieves use that to confuse tools
  return new Uint8Array(await (packed ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : raw).arrayBuffer());
}
const length = (b, p) => { let n = 0, s = 0, c; do { c = b[p++]; n |= (c & 127) << s; s += 7; } while (c & 128); return [n, p]; };

const MARK = new RegExp('^L(' + MARKS.map(m => m.replace(/[.]/g, '\\.')).join('|') + ')');
export function inDex(b, found = new Set()) { // the names of every class this program mentions
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (text.decode(b.subarray(0, 3)) !== 'dex') return found;
  const strings = v.getUint32(60, true), types = v.getUint32(68, true), n = v.getUint32(64, true);
  for (let i = 0; i < n; i++) { const [len, p] = length(b, v.getUint32(strings + 4 * v.getUint32(types + 4 * i, true), true)); if (len < 8 || b[p] !== 76) continue; const m = MARK.exec(String.fromCharCode(...b.subarray(p, p + Math.min(len, 64)))); if (m) found.add(m[1]); }
  return found;
}
export function inManifest(b) { // Android's packed XML: a table of strings, then the tags
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), utf8 = v.getUint32(24, true) & 256, count = v.getUint32(16, true), base = 8 + v.getUint32(28, true), s = [];
  for (let i = 0; i < count; i++) { let p = base + v.getUint32(36 + 4 * i, true); if (utf8) { const skip = q => q + (b[q] & 128 ? 2 : 1), at = skip(p), n = b[at] & 128 ? (b[at] & 127) << 8 | b[at + 1] : b[at]; s.push(text.decode(b.subarray(skip(at), skip(at) + n))); } else { let n = v.getUint16(p, true); p += 2; if (n & 32768) { n = (n & 32767) << 16 | v.getUint16(p, true); p += 2; } s.push(wide.decode(b.subarray(p, p + n * 2))); } }
  const out = { id: '', asks: new Set(), guards: new Set() };
  for (let p = 8 + v.getUint32(12, true); p + 8 <= v.byteLength;) {
    const kind = v.getUint16(p, true), size = v.getUint32(p + 4, true); if (!size) break;
    if (kind === 0x102) { const tag = s[v.getUint32(p + 20, true)], n = v.getUint16(p + 28, true); for (let i = 0; i < n; i++) { const a = p + 36 + i * 20, name = s[v.getUint32(a + 4, true)], value = s[v.getInt32(a + 8, true)]; if (tag === 'manifest' && name === 'package') out.id = value; else if (tag?.startsWith('uses-permission') && value) out.asks.add(value.split('.').pop()); else if (name === 'permission' && value) out.guards.add(value.split('.').pop()); } }
    p += size;
  }
  return out;
}

export async function openApk(file) {
  let list = await entries(file), inner = file; const base = !list.has('AndroidManifest.xml') && [...list.keys()].find(n => /(^|\/)base\.apk$|^[\w.]+\.apk$/.test(n)); // .xapk and .apks files are a box of app files
  if (base) { inner = new Blob([await unpack(file, list.get(base))]); list = await entries(inner); } if (!list.has('AndroidManifest.xml')) throw big('This isn’t an Android app file.');
  const m = inManifest(await unpack(inner, list.get('AndroidManifest.xml'))), found = new Set(); let bot = false;
  for (const [name, z] of list) if (/^classes\d*\.dex$/.test(name)) { const b = await unpack(inner, z); inDex(b, found); bot ||= latin.decode(b).includes('api.telegram.org/bot'); }
  const can = [(m.asks.has('READ_SMS') || m.asks.has('RECEIVE_SMS')) && 'sms', m.guards.has('BIND_ACCESSIBILITY_SERVICE') && 'screen', m.guards.has('BIND_NOTIFICATION_LISTENER_SERVICE') && 'notes', m.guards.has('BIND_DEVICE_ADMIN') && 'admin', m.asks.has('REQUEST_INSTALL_PACKAGES') && 'install', m.asks.has('SYSTEM_ALERT_WINDOW') && 'over', m.asks.has('READ_CONTACTS') && 'people', bot && 'bot'].filter(Boolean);
  // Each of these can be honest: a keyboard, a texting app, a browser. In a file somebody sent, any one is reason to stop. "install" counts too: newer thieves send a harmless-looking file that brings the real one in later.
  const bad = ['sms', 'screen', 'notes', 'admin', 'install', 'bot'].some(c => can.includes(c));
  return { id: m.id, can, bad, watchers: who(found, m.id) };
}
