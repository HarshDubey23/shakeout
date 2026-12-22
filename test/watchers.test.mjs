// Reading app files and app code, without a phone. thief.apk and notebook.apk were made with Android's own tools for this test and do nothing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { openAsBlob, readFileSync } from 'node:fs';
import { openApk, inDex } from '../src/apk.js'; import { who, MARKS, COLOR } from '../src/watchers.js'; import { xray, readXray, shut, unshut, reach, shutEyes } from '../src/core.js';
const file = n => new URL('files/' + n, import.meta.url), open = async n => openApk(await openAsBlob(file(n)));

test('an app file with a thief’s tools: who it is, what it can do, who is inside', async () => { const r = await open('thief.apk'); assert.equal(r.id, 'madeup.wedding.invitation'); assert.deepEqual(r.can, ['sms', 'screen', 'install', 'bot']); assert.equal(r.bad, true); assert.deepEqual(r.watchers.map(w => w.name).sort(), ['CleverTap', 'Meta']); });
test('an app file that asks for nothing', async () => assert.deepEqual(await open('notebook.apk'), { id: 'madeup.notebook', can: [], bad: false, watchers: [] }));
test('a file whose only trick is bringing in another app is not called clean', async () => { const r = await open('carrier.apk'); assert.deepEqual(r.can, ['install']); assert.equal(r.bad, true); });
test('a file in a box (.xapk) is opened too', async () => { const box = zip({ 'manifest.json': Buffer.from('{}'), 'madeup.wedding.invitation.apk': readFileSync(file('thief.apk')) }); assert.equal((await openApk(new Blob([box]))).id, 'madeup.wedding.invitation'); });
test('anything else is turned away in plain words, a cut-off app file never passes as fine', async () => {
  for (const b of ['', 'hello', '%PDF-1.7'.repeat(9000)]) await assert.rejects(openApk(new Blob([b])), { plain: true }); await assert.rejects(openApk(new Blob([zip({ 'a.txt': Buffer.from('a') })])), { plain: true });
  const whole = readFileSync(file('thief.apk')); for (const n of [100, 900, whole.length - 30]) await assert.rejects(openApk(new Blob([whole.subarray(0, n)]))); const bent = Buffer.from(whole); bent.fill(7, 40, 400); await assert.rejects(openApk(new Blob([bent])));
});
test('a company’s name in a text is not its code', () => assert.equal(inDex(new TextEncoder().encode('Lcom/facebook/appevents/')).size, 0));
test('a company inside its own app is not counted', () => { const m = ['com/google/android/gms/measurement/', 'com/facebook/appevents/']; assert.deepEqual(who(m, 'com.google.android.youtube').map(w => w.name), ['Meta']); assert.deepEqual(who(m, 'com.instagram.android').map(w => w.name), ['Google']); assert.deepEqual(who(m, 'org.some.app').length, 2); assert.deepEqual(who(['nonsense/']), []); });
test('every mark belongs to one company with a colour, and none hides inside another', () => { assert.equal(new Set(MARKS).size, MARKS.length); for (const w of who(MARKS)) assert.match(COLOR[w.name], /^#[0-9a-f]{6}$/); for (const a of MARKS) for (const b of MARKS) assert.ok(a === b || !b.startsWith(a), `${a} ${b}`); });
test('the X-ray only reads, and takes nothing but package and class names', () => { assert.doesNotMatch(xray('com.a.b', MARKS), /settings|pm (?!path)|>(?! ?\/dev\/null)/); assert.throws(() => xray('a.b; reboot', MARKS)); assert.throws(() => xray('com.a.b', ['x; reboot'])); assert.deepEqual(readXray('Lcom/uxcam/\r\nLio/branch/\r\n'), ['com/uxcam/', 'io/branch/']); });

const world = answers => { const ran = []; return { ran, run: async c => { ran.push(c); return c === reach ? answers.shift().join('\n') : c === shut ? (answers.no || 'hostname/dns.adguard-dns.com') : ''; } }; }, W = 'www.wikipedia.org', A = 'ads.mopub.com', B = 'api2.branch.io';
test('shutting eyes: counts what the phone can no longer find', async () => { const w = world([[W, A, B], [], [W, A]]); assert.deepEqual(await shutEyes(w.run, 0), { ok: true, cut: 1, of: 2 }); assert.ok(!w.ran.includes(unshut)); });
test('shutting eyes: a phone without internet is left alone', async () => { const w = world([[A]]); assert.deepEqual(await shutEyes(w.run, 0), { ok: false, offline: true }); assert.deepEqual(w.ran, [reach]); });
test('shutting eyes: if the internet goes with them, or nothing changes, it is put back', async () => { for (const after of [[], [W, A, B]]) { const w = world([[W, A, B], ...Array(6).fill(after)]); assert.deepEqual(await shutEyes(w.run, 0), { ok: false }); assert.equal(w.ran.filter(c => c === shut).length, 1); assert.equal(w.ran.at(-1), unshut); } });

test('shutting eyes: a phone that refuses is told apart from one that lost its internet', async () => { const w = world(Object.assign([[W, A, B]], { no: 'null/null' })); assert.deepEqual(await shutEyes(w.run, 0), { ok: false, refused: true }); assert.deepEqual(w.ran, [reach, shut, unshut]); });

function zip(files) { // the smallest zip there is, nothing packed
  const parts = [], list = []; let at = 0; for (const [name, data] of Object.entries(files)) { const n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); parts.push(h, n, data); list.push(c, n); at += 30 + n.length + data.length; }
  const l = Buffer.concat(list), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt32LE(l.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, l, e]);
}
