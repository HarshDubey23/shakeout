// The X-ray and the shut eyes on a real Android (a virtual phone on port 5555). Changes one setting and puts it back.
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { connect } from './tcp.mjs'; import { xray, readXray, shutEyes, shut, unshut, LOOK, read, SHUT } from '../src/core.js'; import { MARKS, who } from '../src/watchers.js';
const adb = await connect(), run = async c => (await adb.subprocess.shellProtocol.spawnWaitText(c)).stdout.trim(); after(async () => { await run('settings delete global private_dns_mode; settings delete global private_dns_specifier'); await adb.close(); }); const now = () => run('echo "$(settings get global private_dns_mode)/$(settings get global private_dns_specifier)"');

test('finds the ads inside YouTube, and nobody inside the settings app', async () => { const yt = readXray(await run(xray('com.google.android.youtube', MARKS))); assert.deepEqual(who(yt, 'com.google.android.youtube'), []); assert.equal(who(yt, 'x.y')[0].name, 'Google'); assert.deepEqual(readXray(await run(xray('com.android.settings', MARKS))), []); });
test('shuts trackers out, the web still works, and the setting goes back to what it was', async () => {
  const was = await now(), r = await shutEyes(run); console.log('#', JSON.stringify(r)); assert.ok(r.ok && r.cut >= 5, JSON.stringify(r)); assert.equal(await now(), 'hostname/' + SHUT); assert.equal(read(await run(LOOK)).blind, true);
  await run(shut); assert.equal(await run(unshut), was, 'shutting twice does not forget what was there first'); assert.equal(await now(), was);
});
test('an owner’s own choice of private DNS comes back exactly', async () => { await run('settings put global private_dns_mode off; settings put global private_dns_specifier dns.google'); await run(shut); assert.equal(await run(unshut), 'off/dns.google'); });
test('undoing without having shut anything changes nothing', async () => { await run('settings put global private_dns_mode off; settings put global private_dns_specifier dns.google'); assert.equal(await run(unshut), 'off/dns.google'); });
test('like a Redmi without the extra switch: refused, said so, nothing changed', async () => {
  const was = await now(), no = 'settings() { case "$1" in put|delete) echo "java.lang.SecurityException: Permission denial: writing to settings requires:android.permission.WRITE_SECURE_SETTINGS" >&2; return 255;; *) command settings "$@";; esac; }; ';
  assert.deepEqual(await shutEyes(c => run(no + c)), { ok: false, refused: true }); assert.equal(await now(), was);
});
