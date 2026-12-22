// The real page in a real browser. With PHONE=1 it also talks to a real Android (a virtual phone on port 5555) through a stand-in USB cable.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createServer } from 'node:http';
import { readFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import * as browsers from 'playwright-core';

const html = readFileSync(new URL('../index.html', import.meta.url)); let server, browser, url; const asked = [];
before(async () => {
  server = createServer((q, r) => { if (q.url === '/') r.setHeader('content-type', 'text/html').end(html); else { asked.push(q.url); r.statusCode = 404; r.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); url = `http://127.0.0.1:${server.address().port}/`;
  const kind = process.env.BROWSER || 'chromium'; browser = await browsers[kind].launch(kind === 'chromium' ? { args: ['--use-angle=' + (process.platform === 'win32' ? 'd3d11' : 'swiftshader'), '--enable-unsafe-swiftshader'] } : {});
});
after(async () => { await browser.close(); server.close(); }); afterEach(async () => { for (const c of browser.contexts()) await c.close(); }); // a page left open keeps drawing and slows the next one

async function open(size = { width: 1280, height: 800 }, prepare) {
  const page = await (await browser.newContext({ viewport: size })).newPage(); page.bad = [];
  page.on('pageerror', e => page.bad.push(e.message)); page.on('console', m => m.type() === 'error' && page.bad.push(m.text()));
  if (prepare) await prepare(page); await page.goto(url); await page.waitForFunction(() => +document.getElementById('count').textContent > 0); return page;
}
const words = (page, id) => page.textContent('#' + id), count = async page => +await words(page, 'count'), pile = page => page.evaluate(() => shakeout.scene.floor());
const until = (page, id, text, ms = 20000) => page.waitForFunction(([id, text]) => document.getElementById(id).textContent.includes(text), [id, text], { timeout: ms });

test('shake the made-up phone: everything falls, everything goes back', async () => {
  const page = await open(), n = await count(page); await page.click('#second'); await until(page, 'title', 'Look at that pile');
  assert.equal(await count(page), n); assert.equal((await pile(page)).length, n);
  await page.click('#second'); await until(page, 'title', 'Shake the junk'); assert.equal(await count(page), n); assert.deepEqual(page.bad, []); assert.deepEqual(asked, []);
});

test('shaking by hand works, and what is switched off in the list stays in', async () => {
  const page = await open(), n = await count(page); await page.locator('#l-falls label', { hasText: 'Glance' }).locator('input').uncheck(); assert.equal(await count(page), n - 1);
  await page.waitForTimeout(1500); await page.mouse.move(700, 300); await page.mouse.down();
  for (let i = 0; i < 120 && !(await words(page, 'title')).includes('pile'); i++) { await page.mouse.move(700 + (i % 2 ? 170 : -170), 300 + (i % 3) * 30, { steps: 2 }); await page.waitForTimeout(45); } await page.mouse.up();
  await until(page, 'title', 'Look at that pile'); assert.equal(await count(page), n - 1); assert.ok(!(await pile(page)).includes('com.glance.internet')); assert.deepEqual(page.bad, []);
});

test('a small screen has everything in reach', async () => {
  const page = await open({ width: 360, height: 640 });
  for (const id of ['title', 'main', 'second', 'more', 'sound']) { const b = await page.locator('#' + id).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= 360 && b.y >= 0 && b.y + b.height <= 640, id); }
  await page.click('#more'); await page.locator('#l-falls summary').scrollIntoViewIfNeeded(); await page.click('#more'); await page.click('#main'); assert.ok(await page.locator('#plug').isVisible()); assert.deepEqual(page.bad, []);
});

test('a browser without USB says so', async () => {
  const page = await open(undefined, p => p.addInitScript(() => Object.defineProperty(navigator, 'usb', { value: undefined })));
  await page.click('#main'); assert.match(await words(page, 'cannot'), /Chrome or Edge/); assert.ok(await page.locator('#find').isDisabled());
});

const eyes = page => page.evaluate(() => shakeout.scene.eyes());
test('eyes: they open where the X-ray finds somebody, one button shuts them all, and they open again', async () => {
  const page = await open(); await page.waitForFunction(() => document.getElementById('l-eyes')?.textContent.includes('I read the code of 14 apps')); await page.waitForFunction(() => shakeout.scene.eyes() > 25); assert.ok(await page.locator('#l-eyes .who').count() >= 8);
  await page.locator('.who', { hasText: 'Meta' }).hover(); await page.waitForFunction(() => { const n = shakeout.scene.eyes(); return n > 0 && n <= 9; }); await page.mouse.move(5, 500); await page.waitForFunction(() => shakeout.scene.eyes() > 25);
  await page.click('#second'); await until(page, 'title', 'Look at that pile'); assert.equal(await words(page, 'main'), 'Shut their eyes'); await page.click('#main'); await until(page, 'title', 'Not one eye open'); await page.waitForFunction(() => shakeout.scene.eyes() === 0);
  await page.click('#lids'); await until(page, 'title', 'Look at that pile'); await page.waitForFunction(() => shakeout.scene.eyes() > 25); assert.deepEqual(page.bad, []); assert.deepEqual(asked, []);
});
test('if shutting their eyes costs the phone its internet, the page says it put things back', async () => {
  const page = await open(); await page.evaluate(() => shakeout.show({ ...shakeout.demo(), real: true, shut: async () => ({ ok: false }) })); await page.waitForFunction(() => document.getElementById('lids')); await page.click('#lids'); await until(page, 'toast', 'put it back the way it was'); assert.equal(await words(page, 'title'), 'Found the junk'); assert.ok(await eyes(page) > 0);
});
test('a phone that refuses the setting is told which switch to turn on', async () => {
  const page = await open(); await page.evaluate(() => shakeout.show({ ...shakeout.demo(), real: true, shut: async () => ({ ok: false, refused: true }) })); await page.waitForFunction(() => document.getElementById('lids')); await page.click('#lids'); await until(page, 'toast', 'Security settings'); await page.waitForFunction(() => shakeout.scene.eyes() > 0); await page.waitForTimeout(6000); assert.ok(await page.locator('#toast').isVisible(), 'long words stay long enough to read');
});
test('an app file somebody sent is opened on the spot', async () => {
  const page = await open(), file = n => fileURLToPath(new URL('files/' + n, import.meta.url)); await page.setInputFiles('#apk', file('thief.apk')); await until(page, 'filet', 'Don’t trust'); assert.match(await words(page, 'found'), /madeup\.wedding\.invitation.*Telegram.*read your texts.*Meta is built in/s);
  await page.click('#file [data-close]'); await page.setInputFiles('#apk', file('notebook.apk')); await until(page, 'filet', 'No thief'); await page.click('#file [data-close]'); await page.setInputFiles('#apk', fileURLToPath(import.meta.url)); await until(page, 'filet', 'can’t read'); assert.match(await words(page, 'found'), /isn’t an Android app/); assert.deepEqual(page.bad, []); assert.deepEqual(asked, []);
});
test('a browser without 3D still does everything', async () => {
  const page = await open(undefined, p => p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); }; })), n = await count(page);
  await page.click('#second'); await until(page, 'title', 'Look at that pile'); assert.equal((await pile(page)).length, n); await page.click('#main'); await until(page, 'title', 'Not one eye open'); await page.click('#second'); await until(page, 'title', 'Shake the junk'); assert.equal(await count(page), n);
});
test('the picture to share has numbers in it and is saved here', async () => {
  const page = await open(); await odd(page, 'good'); await until(page, 'title', 'Found the junk'); await page.click('#main'); await until(page, 'title', 'Now shake it'); await page.click('#main'); await until(page, 'title', 'Look at that pile'); await page.click('#main'); await until(page, 'title', 'Not one eye open'); await page.waitForTimeout(1500);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#main')]); assert.equal(d.suggestedFilename(), 'shakeout.png'); const p = await d.path(), b = readFileSync(p); assert.equal(b.readUInt32BE(16), 1200); assert.ok(b.length > 40000); if (process.env.KEEP) copyFileSync(p, process.env.KEEP);
});

// Phones that misbehave, played by the made-up one.
const odd = (page, how) => page.evaluate(how => { const d = shakeout.demo(); window.did = []; return shakeout.show({ ...d, real: true, drop: async id => { did.push('drop ' + id); return how === 'locked' ? { ok: false, said: 'only root can' } : d.drop(id); }, back: async id => { did.push('back ' + id); return how === 'oneway' ? false : d.back(id); } }); }, how);
test('a real phone is only touched after the button, and proves the way back first', async () => {
  const page = await open(); await odd(page, 'good'); await until(page, 'title', 'Found the junk'); await page.waitForTimeout(1200); await page.mouse.move(700, 300); await page.mouse.down(); for (let i = 0; i < 20; i++) await page.mouse.move(700 + (i % 2 ? 170 : -170), 300, { steps: 2 }); await page.mouse.up(); assert.deepEqual(await page.evaluate(() => did), [], 'shaking before the button does nothing');
  await page.click('#main'); await until(page, 'title', 'Now shake it'); const did = await page.evaluate(() => window.did); assert.equal(did.length, 2); assert.match(did[0], /^drop com\.facebook\./); assert.equal(did[1], did[0].replace('drop', 'back')); assert.deepEqual(page.bad, []);
});
test('a phone that cannot take a piece back loses only that one', async () => {
  const page = await open(); await odd(page, 'oneway'); await until(page, 'title', 'Found the junk'); await page.click('#main'); await until(page, 'title', 'Hold on'); assert.match(await words(page, 'lead'), /did not come back/); assert.equal((await page.evaluate(() => did)).length, 2); assert.equal(await page.locator('#l-out .pill').count(), 1); assert.deepEqual(await pile(page), []);
});
test('a phone that lets nothing out says so in its own words', async () => { const page = await open(); await odd(page, 'locked'); await until(page, 'title', 'Found the junk'); await page.click('#main'); await until(page, 'title', 'Hold on'); assert.match(await words(page, 'lead'), /nothing was changed.*only root can/); assert.equal((await page.evaluate(() => did)).length, 3); });

// A cable made of software: the page sees an ordinary USB phone, and the bytes go to the virtual one.
async function cable(page) {
  const s = net.connect(+process.env.PORT || 5555, '127.0.0.1'), ready = [], waiting = []; let buf = Buffer.alloc(0), body = 0;
  const give = () => { while (ready.length && waiting.length) waiting.shift()(ready.shift()); };
  s.on('error', () => {}); s.on('data', d => { // USB delivers a message's 24-byte head and its body separately
    buf = Buffer.concat([buf, d]); for (let need; buf.length >= (need = body || 24);) { const part = buf.subarray(0, need); buf = buf.subarray(need); body = body ? 0 : part.readUInt32LE(12); ready.push(part.toString('base64')); } give();
  });
  await page.exposeFunction('cableIn', () => new Promise(r => { waiting.push(r); give(); })); await page.exposeFunction('cableOut', b => new Promise(r => s.write(Buffer.from(b, 'base64'), () => r())));
  await page.addInitScript(() => {
    const end = direction => ({ endpointNumber: 1, direction, type: 'bulk', packetSize: 512 }), alt = { alternateSetting: 0, interfaceClass: 0xff, interfaceSubclass: 0x42, interfaceProtocol: 1, endpoints: [end('in'), end('out')] };
    const face = { interfaceNumber: 0, alternate: alt, alternates: [alt], claimed: false }, conf = { configurationValue: 1, interfaces: [face] }, nothing = async () => {};
    const raw = { vendorId: 0x18d1, productId: 0x4ee7, serialNumber: 'virtual', productName: 'Virtual phone', manufacturerName: 'Test', configurations: [conf], configuration: conf, opened: false,
      async open() { this.opened = true; }, async close() { this.opened = false; }, async claimInterface() { face.claimed = true; }, selectConfiguration: nothing, releaseInterface: nothing, selectAlternateInterface: nothing, clearHalt: nothing,
      async transferIn() { const b = Uint8Array.from(atob(await cableIn()), c => c.charCodeAt(0)); return { status: 'ok', data: new DataView(b.buffer) }; },
      async transferOut(_, d) { const u = d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength); let t = ''; for (const c of u) t += String.fromCharCode(c); await cableOut(btoa(t)); return { status: 'ok', bytesWritten: u.length }; } };
    globalThis.USBConnectionEvent = class extends Event { constructor(type, { device }) { super(type); this.device = device; } }; const usb = new EventTarget(); usb.requestDevice = async () => raw; usb.getDevices = async () => [raw]; Object.defineProperty(navigator, 'usb', { value: usb });
  });
  return s;
}

test('a real Android: plug in, pick one app, shake it out, put it back', { skip: !process.env.PHONE && 'needs a virtual phone', timeout: 170000 }, async () => {
  let s; const page = await open(undefined, async p => { s = await cable(p); }), adb = process.env.ADB; await page.click('#main'); await page.click('#find');
  if (adb) setTimeout(() => execFile(adb, ['shell', 'for i in 1 2 3 4 5 6 7 8 9 10 11 12; do dumpsys window | grep mCurrentFocus | grep -q UsbDebugging && { sleep 1; input tap 68 497; sleep 1; input tap 393 576; exit; }; sleep 1; done']), 1500); // taps Allow, once
  await until(page, 'whose', 'Android', 50000); console.log(`# ${await words(page, 'whose')} | ${await words(page, 'title')} | ${await words(page, 'lead')}`); await page.waitForTimeout(1500); await page.screenshot({ path: '../real-1.png' });
  const row = page.locator('#l-ask label', { hasText: /calendar/i }).first(), name = await row.locator('strong').textContent(); await row.locator('input').check(); assert.equal(await count(page), 1);
  await page.click('#main'); await page.click('#main'); await until(page, 'title', 'Look at that pile'); await page.waitForTimeout(6000); await page.screenshot({ path: '../real-2.png' }); console.log('# out:', name);
  assert.ok(await page.locator('#toast').isHidden(), await words(page, 'toast')); await page.locator('#l-out .pill').first().click(); await until(page, 'toast', 'is back in');
  await until(page, 'l-eyes', 'Reading the code of your apps', 1000).catch(() => {}); console.log('# X-ray:', (await words(page, 'l-eyes')).slice(0, 90)); const r = await page.evaluate(() => shakeout.phone.shut()); console.log('# shut:', JSON.stringify(r)); assert.ok(r.ok && r.cut >= 5); assert.equal(await page.evaluate(() => shakeout.phone.unshut()), true); assert.deepEqual(page.bad, []); s.destroy();
});
