// Against a real Android (a virtual phone on port 5555): npm run phone. Turns real apps off and puts them back.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { connect } from './tcp.mjs'; import { LOOK, read, sort, drop, back, state } from '../src/core.js';
const junk = JSON.parse(readFileSync(new URL('../data/junk.json', import.meta.url), 'utf8'));
const adb = await connect(+process.env.PORT || 5555), run = async c => (await adb.subprocess.shellProtocol.spawnWaitText(c)).stdout.trim();
const phone = read(await run(LOOK)), piles = sort(phone, junk);
test('reads the phone', () => { console.log(`# ${phone.name}, Android ${phone.android}: ${phone.on.length} on, ${phone.came.size} came with it, ${piles.falls.length} fall, ${piles.ask.length} to ask about: ${piles.ask.map(a => a.id).slice(0, 6).join(' ')}`); console.log('# in use:', [...phone.busy].join(' ')); assert.ok(phone.on.length > 50 && phone.came.size > 50 && phone.busy.size >= 3); });
test('never offers what is in use', () => { for (const a of [...piles.falls, ...piles.ask]) assert.ok(!phone.busy.has(a.id) && phone.came.has(a.id), a.id); });
test('off, really off, and back again', async () => { const id = (piles.falls[0] || piles.ask[0]).id; assert.equal(await run(drop(id)), 'off'); assert.equal(await run(state(id)), 'off'); const after = sort(read(await run(LOOK)), junk); assert.ok(after.out.some(a => a.id === id), 'remembered on the phone'); assert.equal(await run(back(id)), 'back'); assert.equal(await run(state(id)), 'on'); });
test('an app removed for this user comes back too', async () => { const id = (piles.ask[1] || piles.ask[0]).id; assert.match(await run(`pm uninstall -k --user 0 ${id}`), /Success/); assert.ok(read(await run(LOOK)).gone.includes(id)); assert.equal(await run(back(id)), 'back'); });
// Xiaomi's HyperOS refuses to switch system apps off, and Android 17 refuses to remove them. This phone does neither, so its pm is told to say no in their words.
const NO_SLEEP = 'java.lang.SecurityException: not allowed to suspend',
  NO_OFF = 'java.lang.SecurityException: Cannot disable system packages.', NO_REMOVE = 'Failure [only root can delete system app for a particular user]';
const strict = (off, remove, sleep) => `pm(){ case "$1" in disable-user) ${off ? `echo "${NO_OFF}"` : 'command pm "$@"'};; uninstall) ${remove ? `echo "${NO_REMOVE}"` : 'command pm "$@"'};; suspend) ${sleep ? `echo "${NO_SLEEP}"` : 'command pm "$@"'};; *) command pm "$@";; esac; }; `;
test('like a Redmi: switching off is refused, so it is removed for this user, and comes back', async () => { const id = piles.ask[2].id; assert.equal(await run(strict(true, false) + drop(id)), 'gone'); assert.equal(await run(state(id)), 'off'); assert.ok(sort(read(await run(LOOK)), junk).out.some(a => a.id === id)); assert.equal(await run(back(id)), 'back'); assert.equal(await run(state(id)), 'on'); });
test('like a Redmi with Android 17: both refused, so it is put to sleep, and wakes up again', async () => {
  const id = piles.ask.find(a => a.id === 'com.google.android.tag').id; assert.equal(await run(strict(true, true) + drop(id)), 'asleep'); assert.equal(await run(state(id)), 'asleep');
  const now = read(await run(LOOK)), s = sort(now, junk); assert.ok(now.asleep.has(id)); assert.ok(s.out.some(a => a.id === id) && !s.ask.some(a => a.id === id)); assert.match(await run(`cmd appops get ${id} RUN_ANY_IN_BACKGROUND`), /ignore/);
  assert.equal(await run(back(id)), 'back'); assert.equal(await run(state(id)), 'on'); assert.doesNotMatch(await run(`cmd appops get ${id} RUN_ANY_IN_BACKGROUND`), /ignore/);
});
test('everything refused: nothing changes and the phone is quoted', async () => { const id = piles.ask[2].id; assert.equal(await run(strict(true, true, true) + drop(id)), 'stuck ' + NO_REMOVE); assert.equal(await run(state(id)), 'on'); });
test('a made-up package is reported stuck', async () => { assert.match(await run(drop('com.nobody.here')), /^stuck/); assert.equal(await run(back('com.nobody.here')), 'stuck'); });
test.after(async () => { await run('rm -f /sdcard/Download/shakeout.txt'); await adb.close(); setTimeout(() => process.exit(), 50); });
