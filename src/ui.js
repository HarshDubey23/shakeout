import { createScene } from './scene.js';
import { createPlain } from './plain.js';
import { sort } from './core.js';
import { canPlug, plug } from './usb.js';
import { demo } from './demo.js';
import { openApk } from './apk.js';
import { who, COLOR } from './watchers.js';
import junk from '../data/junk.json';

const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const CAN = { sms: 'read your texts, one-time codes too', screen: 'see your screen and tap for you', notes: 'read your notifications', admin: 'stop you from removing it', install: 'install more apps', over: 'draw over other apps, a fake login screen for example', people: 'read your contacts' };
const MAKERS = {
  'Redmi, POCO, Xiaomi': 'Settings, About phone, tap “OS version” (or “MIUI version”) seven times. Then Settings, Additional settings, Developer options, turn on USB debugging.',
  'Samsung': 'Settings, About phone, Software information, tap “Build number” seven times. Then Settings, Developer options, turn on USB debugging.',
  'Vivo, iQOO': 'Settings, About phone, tap “Software version” or “Build number” seven times. Then Settings, System, Developer options, turn on USB debugging.',
  'Oppo, Realme, OnePlus': 'Settings, About device, Version, tap “Build number” seven times. Then Settings, System or Additional settings, Developer options, turn on USB debugging.',
  'Any other': 'Settings, About phone, tap “Build number” seven times. Then Settings, System, Developer options, turn on USB debugging.',
};

let phone, seen, piles, chosen = new Set(), out = new Map(), stage = 'play', inside = new Map(), looked = [0, 0], proof = null, line = Promise.resolve(), sound = true;

// ---- sound: every knock is a short burst of filtered noise
let ears, noise, lastKnock = 0;
function hear() { if (ears || !sound || !globalThis.AudioContext) return; ears = new AudioContext(); noise = ears.createBuffer(1, 4410, 44100); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6); }
function knock(k) { if (!ears || !sound || ears.currentTime - lastKnock < .018) return; lastKnock = ears.currentTime; const s = ears.createBufferSource(), f = ears.createBiquadFilter(), g = ears.createGain(); s.buffer = noise; s.playbackRate.value = .7 + Math.random() * .7; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1900; f.Q.value = 2.4; g.gain.value = Math.min(1, k) * .55; s.connect(f).connect(g).connect(ears.destination); s.start(); }

let toastEnd; const toast = text => { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastEnd); toastEnd = setTimeout(() => $('toast').hidden = true, Math.max(5200, text.length * 65)); };

const events = {
  knock,
  touch() { hear(); if (stage === 'play') arm(); },
  fall(app) { out.set(app.id, app); chosen.delete(app.id); tell(); navigator.vibrate?.(12); const p = phone; line = line.then(async () => { // one at a time, in the order they fell
    if (p !== phone) return; let ok = false; try { ({ ok, how: app.how } = await p.drop(app.id)); } catch { return; /* the cable came out, and that is told elsewhere */ } if (p === phone && !ok && out.has(app.id)) { putIn(app); toast(`${app.name} won’t let go. The maker of this phone has locked it, so it stays.`); } }); },
  empty() { setTimeout(done, 900); },
  pick(app) { putBack(app); }, hover(app, e) { const t = $('tag'); t.hidden = !app; if (app) { t.replaceChildren(app.name, el('small', { textContent: 'Click to put it back' })); t.style.transform = `translate(${Math.min(innerWidth - 220, e.clientX + 14)}px,${e.clientY - 60}px)`; } },
};

let scene; try { scene = createScene($('stage'), events); } catch { scene = createPlain(events); $('stage').hidden = true; }

function putIn(app) { out.delete(app.id); if (!scene.back(app.id)) scene.set(app.id, 'keep'); tell(); }
function putBack(app, quiet) { if (!out.has(app.id)) return; putIn(app); line = line.then(async () => { let ok = false; try { ok = await phone.back(app.id); } catch { /* told below */ } if (!ok || !quiet) toast(ok ? `${app.name} is back in and switched on.` : `${app.name} didn’t come back. Plug the phone in again and press “Put back” once more.`); if (!ok) { out.set(app.id, app); tell(); } }); }

// ---- what the page says
const LINES = {
  play: ['Shake the junk out of your phone', 'Plug it in. This page reads the code of every app on it, shows you who is watching from inside and shuts their eyes. The junk it came with falls out for real, and every piece can go back in.', 'Plug in my phone', 'Shake this one first'],
  ready: ['Found the junk', 'The coloured ones come out, the white ones are yours. Each eye in a white one is a company that built its code into that app.', '', 'Unplug'],
  open: ['Now shake it', 'Grab the phone on the screen and shake. Click a piece on the floor to put it back.', 'Shake it for me', ''],
  done: ['Look at that pile', '', '', ''],
  shut: ['Not one eye open', '', '', ''],
};
const companies = () => { const by = new Map(); for (const [id, list] of inside) if (!out.has(id)) for (const { name, does } of list) { const c = by.get(name) || { name, apps: [], does: new Set() }; c.apps.push(id); does.forEach(d => c.does.add(d)); by.set(name, c); } return [...by.values()].sort((a, b) => b.apps.length - a.apps.length); };
const canShut = () => !seen.blind && !seen.dns && companies().length > 0, watched = () => [...inside].filter(([id, l]) => l.length && !out.has(id)).length;
function tell() {
  const n = scene.left(), real = phone.real, clean = stage === 'ready' && !n && !piles.falls.length, [h, p, a, b] = clean ? ['This one is clean', piles.ask.length ? `No known ads or trackers came with it. Under “Your call” there are ${piles.ask.length} more you can switch off if you don’t use them.` : 'No known ads or trackers came with it.', '', 'Unplug'] : LINES[stage], after = stage === 'done' || stage === 'shut'; $('count').textContent = after ? out.size : n;
  $('what').textContent = after ? `${out.size === 1 ? 'piece' : 'pieces'} out` : `${n === 1 ? 'piece' : 'pieces'} of junk inside`; $('whose').textContent = real ? `${seen.name}${seen.android ? `, Android ${seen.android}` : ''}` : 'This is a made-up phone, for playing. Yours will look different.';
  $('title').textContent = trouble ? 'Hold on' : h; $('lead').textContent = trouble && stage === 'ready' ? trouble : stage === 'shut' ? (proof?.cut ? `I asked your phone for ${proof.of} ad and tracking servers. It can’t find ${proof.cut} of them any more. Your apps still work. Turn USB debugging off again when you’re done.` : 'On your own phone this really cuts them off from their servers, and the page asks the phone to make sure.') : stage === 'done' ? (canShut() ? `The junk is out. But ${some(companies().length, 'company', 'companies')} still ${companies().length === 1 ? 'looks' : 'look'} out of ${some(watched(), 'app')} you use.` : real ? 'Out of your way until you put them back. Restart the phone once to see that all is well, then turn USB debugging off again.' : 'That was a pretend phone. Yours is probably carrying a pile like this right now.') : p;
  if (scene.plain && stage === 'open') $('lead').textContent = 'This browser can’t draw the phone, but the button works all the same.'; $('main').textContent = stage === 'ready' && n ? `Open the hatch: ${some(n, 'app')}` : (stage === 'ready' || stage === 'done') && canShut() ? 'Shut their eyes' : after ? (real ? 'Save the picture' : 'Now do mine') : a; $('main').hidden = !$('main').textContent;
  $('second').textContent = after ? (out.size || seen.blind ? 'Put everything back' : '') : stage === 'ready' && !real ? '' : b; $('second').hidden = !$('second').textContent; lists();
}
function lists() {
  const was = Object.fromEntries([...$('lists').children].map(d => [d.id, d.open])), scroll = $('lists').scrollTop, row = (app, on) => { const box = el('input', { type: 'checkbox', checked: on, onchange: () => { box.checked ? chosen.add(app.id) : chosen.delete(app.id); choose(app, box.checked); } }); return el('li', {}, el('label', { className: 'row' }, el('strong', { textContent: app.name }), box, el('small', { textContent: app.why || app.id }))); };
  const block = (id, name, note, items, open) => items.length ? el('details', { id, open: was[id] ?? open }, el('summary', {}, name, el('b', { textContent: items.length })), ...(note ? [el('small', { textContent: note })] : []), el('ul', {}, ...items)) : '';
  const still = a => !out.has(a.id);
  $('lists').replaceChildren(eyes(was['l-eyes']),
    block('l-out', 'Out', 'Not deleted. Everything here can go back in.', [...out.values()].reverse().map(a => el('li', {}, el('div', { className: 'row' }, el('strong', { textContent: a.name }), el('button', { className: 'pill', textContent: 'Put back', ariaLabel: `Put ${a.name} back`, onclick: () => putBack(a) }), el('small', { textContent: a.how === 'asleep' || seen.asleep.has(a.id) ? 'Asleep: your phone won’t let it out, so it can’t open or notify you.' : a.why || a.id })))), stage === 'done'),
    block('l-guest', 'Strangers', 'These didn’t come from an app store. If you don’t remember installing one, open it on the phone and remove it.', seen.guests.map(g => el('li', {}, el('div', { className: 'row' }, el('strong', { textContent: g.id }), el('button', { className: 'pill', textContent: 'Open', ariaLabel: `Open ${g.id} on the phone`, onclick: () => { line = line.then(() => phone.details(g.id)).catch(() => {}); toast(phone.real ? 'Look at your phone: its page is open there.' : 'On a real phone, this app’s page would open on its screen now.'); } }), el('small', { textContent: g.can.length ? `It can ${g.can.map(c => CAN[c]).join(', and ')}.` : 'It has no special powers.' })))), seen.guests.some(g => g.can.length)),
    block('l-falls', 'Falls out', 'Known ads, tracking and app installers.', piles.falls.filter(still).map(a => row(a, chosen.has(a.id))), true), block('l-ask', 'Your call', 'An open list calls these safe to switch off, but phones differ and you may be using them. Take a few at a time. The ones that look like ads or tracking come first.', piles.ask.filter(still).map(a => row(a, chosen.has(a.id))), clean())); $('lists').scrollTop = scroll;
}

// Who looks out of your apps. Point at a company and only its eyes stay open.
function eyes(open = true) {
  const all = companies(), busy = looked[0] < looked[1], list = el('ul', {}, ...all.map(c => { const names = c.apps.map(nameOf), b = el('button', { className: 'who', onpointerenter: () => scene.only(c.name), onpointerleave: () => scene.only(''), onfocus: () => scene.only(c.name), onblur: () => scene.only('') }, el('i'), el('strong', { textContent: c.name }), el('b', { textContent: some(c.apps.length, 'app') }), el('small', { textContent: `${[...c.does].join(', ').replace(/^./, l => l.toUpperCase())}. In ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.` })); b.firstChild.style.background = COLOR[c.name]; return el('li', {}, b); }));
  const switchable = seen.blind || canShut(), note = seen.blind ? 'Their eyes are shut: this phone no longer finds the ad and tracking servers AdGuard knows.' : seen.dns ? `Your phone already uses ${seen.dns} as its private DNS, so I left that alone.` : 'Shutting their eyes turns on Android’s own Private DNS setting with AdGuard’s free server, so known ad and tracking servers can’t be found. AdGuard then sees which servers your phone looks up, as your internet provider does today.';
  return el('details', { id: 'l-eyes', open }, el('summary', {}, 'Watching from inside', el('b', { textContent: all.length })), el('small', { textContent: busy ? `Reading the code of your apps: ${looked[0]} of ${looked[1]}.` : all.length ? `I read the code of ${some(looked[1], 'app')} and found these companies built into ${watched()}. What they send I can’t see.` : 'None of the known ad and tracking companies turned up in your apps.' }), list, ...(all.length || seen.blind ? [el('small', { textContent: note })] : []), ...(switchable ? [el('button', { className: 'pill wide', id: 'lids', textContent: seen.blind ? 'Open them again' : 'Shut their eyes', onclick: () => seen.blind ? unshut() : shut() })] : []));
}
const freshEyes = () => { const old = $('l-eyes'); if (old && !old.contains(document.activeElement) && !old.matches(':hover')) old.replaceWith(eyes(old.open)); };
async function xray(p) { // app by app, two at a time, while everything else goes on
  const came = new Set(seen.came), todo = seen.icons.filter(id => seen.on.includes(id)).sort((a, b) => came.has(a) - came.has(b)); looked = [0, todo.length]; scene.scan(todo.length > 0);
  const work = async () => { for (let id; p === phone && (id = todo.shift());) { await line; let list = []; // whatever a button asked for goes first
     try { list = who(await p.xray(id), id); } catch { return; } if (p !== phone) return; looked[0]++; inside.set(id, list); if (list.length && !out.has(id)) scene.look(kind(id)); freshEyes(); } };
  freshEyes(); await Promise.all([work(), work()]); if (p === phone) { scene.scan(false); tell(); }
}
async function shut() { const p = phone, b = [$('main'), $('lids')]; for (const x of b) if (x) { x.disabled = true; x.textContent = 'Shutting them…'; } let r = {}; await (line = line.then(async () => { try { r = await p.shut(); } catch { /* the cable came out */ } })); $('main').disabled = false; if (p !== phone) return;
  if (!r.ok) { tell(); return toast(r.offline ? 'Your phone is offline right now. Connect it to the internet, then try again.' : r.refused ? 'Your phone didn’t let me change that, so nothing changed. On a Redmi, POCO or Xiaomi, turn on “USB debugging (Security settings)” in Developer options and press the button again. Turn it off when you’re done.' : 'Your phone lost the internet with that on, so I put it back the way it was.'); } proof = r; seen.blind = true; scene.shut(true); if (stage !== 'open') { stage = 'shut'; scene.arm(false); } tell(); }
async function unshut() { let ok = false; try { ok = await phone.unshut(); } catch { /* told below */ } if (ok) { seen.blind = false; scene.shut(false); if (stage === 'shut') stage = 'done'; } else toast('That didn’t work. On the phone, search Settings for “Private DNS” and set it to Automatic.'); tell(); }

// ---- moving along
const nameOf = id => { const n = [...piles.falls, ...piles.ask].find(a => a.id === id)?.name || junk[id]?.[0] || id.split('.').filter(w => !/^(com|org|net|in|co|io|me|madeup|android|google|apps?|mobile|global|client|main)$/.test(w)).slice(0, id.startsWith('madeup.') ? 2 : 1).join(' ') || id; return n[0].toUpperCase() + n.slice(1); };
const kind = id => ({ id, name: nameOf(id), why: junk[id]?.[1] || '', kind: chosen.has(id) ? 'junk' : seen.guests.some(g => g.id === id && g.can.length) ? 'guest' : 'keep', eyes: (inside.get(id) || []).map(({ name }) => ({ name, color: COLOR[name] })) });
const kinds = () => { const icons = new Set(seen.icons), rank = a => a.eyes.length * 2 + icons.has(a.id); return seen.on.map(kind).sort((a, b) => rank(b) - rank(a)); };
const clean = () => stage === 'ready' && !piles.falls.length;
function choose(app, yes) { if (yes && stage === 'done') { stage = 'ready'; } scene.set(app.id, yes ? 'junk' : 'keep'); if (yes && !scene.has(app.id)) scene.fill(kinds(), true); tell(); }
async function show(p, again) { phone = p; trouble = ''; seen = await p.look(); piles = sort(seen, junk); chosen = new Set(piles.falls.map(a => a.id)); out = new Map(piles.out.map(a => [a.id, a])); scene.arm(false); if (!again) { inside = new Map(); proof = null; } scene.shut(seen.blind); scene.fill(kinds()); $('lists').replaceChildren(); stage = p.real ? 'ready' : 'play'; tell(); if (!again) xray(p); }
function arm() { if (stage !== 'ready' && stage !== 'play') return; stage = 'open'; scene.arm(true); tell(); }
// Before anything leaves a real phone for good, one harmless piece goes out and back in. If this phone can't take it back, nothing else goes.
let proven = null, trouble = '';
function wayBack() { let ok; return (line = line.then(async () => { ok = await tryOne(); })).then(() => ok); }
async function tryOne() {
  if (!phone.real || proven === phone) return true; const p = phone, easy = id => /^com\.facebook\.(system|appmanager|services)$/.test(id), stop = why => { trouble = why; tell(); return false; }; let said = '';
  $('main').disabled = true; $('main').textContent = 'Checking the way back…';
  try {
    for (const id of [...chosen].sort((a, b) => easy(b) - easy(a)).slice(0, 3)) {
      const r = await p.drop(id); if (p !== phone) return false; if (!r.ok) { said ||= r.said; continue; } if (await p.back(id)) { proven = p; trouble = ''; return true; }
      const app = [...piles.falls, ...piles.ask].find(a => a.id === id); chosen.delete(id); scene.set(id, 'keep'); out.set(id, app); $('l-out')?.remove(); return stop(`I tried one piece first, ${app.name}. It went out but did not come back in, so I stopped. Nothing else was touched.`);
    }
    return stop(`This phone won’t let anything out, so nothing was changed. It said: “${said || 'no'}”`);
  } catch { return p === phone && stop('The phone stopped answering. Check the cable and plug it in again.'); } finally { $('main').disabled = false; }
}
function done() { if (stage !== 'open' || scene.left()) return; stage = 'done'; scene.arm(false); $('l-out')?.remove(); tell(); $('live').textContent = `${some(out.size, 'piece')} out.`; }

// The phone as it looks now, with the numbers. Company names and counts only, never which apps.
function picture() {
  const c = el('canvas', { width: 1200, height: 630 }), g = c.getContext('2d'), s = $('stage'), all = companies(), k = 690 / s.height, w = s.width * k, put = (t, x, y, size, font = '"Bagel Fat One"') => { g.font = `${size}px ${font}, sans-serif`; g.fillText(t, x, y); };
  g.fillStyle = '#ffb600'; g.fillRect(0, 0, 1200, 630); if (!scene.plain) { scene.draw(); g.drawImage(s, 885 - w * .56, -14, w, 690); } g.fillStyle = '#1b1207'; put(String(out.size), 64, 190, 150); put('pieces of junk out', 68, 240, 38); put(String(all.length), 64, 400, 150); put(`${all.length === 1 ? 'company' : 'companies'} inside my apps`, 68, 450, 38); put(all.slice(0, 4).map(c => c.name).join(', '), 68, 492, 24, 'Onest'); put('Shakeout', 68, 580, 34);
  c.toBlob(async blob => { const file = new File([blob], 'shakeout.png', { type: 'image/png' }); try { if (onPhone && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch { return; } const a = el('a', { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Saved as shakeout.png. It shows numbers and company names, not your apps.'); });
}

// ---- an app file somebody sent: opened here, never run, never sent anywhere
async function inspect(file) {
  if (!file) return; const box = $('found'), li = t => el('li', { textContent: t }); $('filet').textContent = 'Opening it…'; box.replaceChildren(); $('file').showModal();
  try {
    const r = await openApk(file), can = r.can.filter(c => CAN[c]).map(c => `It can ${CAN[c]}.`), bot = r.can.includes('bot') ? ['A Telegram bot’s address is built into it. Thieves often have what they steal sent to one.'] : [];
    $('filet').textContent = r.bad ? 'Don’t trust this one yet' : 'No thief’s tools in here'; $('file').classList.toggle('alarm', r.bad);
    box.replaceChildren(el('small', { textContent: `${file.name}, inside it calls itself ${r.id || 'nothing at all'}` }), el('ul', {}, ...[...bot, ...can].map(li), ...r.watchers.map(w => li(`${w.name} is built in: ${w.does.join(', ')}.`)), ...(can.length + bot.length + r.watchers.length ? [] : [li('It asks for nothing special and no known tracking company is built in.')])),
      el('p', { textContent: r.bad ? 'Some honest apps need this, a messenger, a browser or a password manager for example. A wedding invitation, a traffic fine, a delivery notice or a bank form never does. If someone sent you this file, don’t install it.' : 'That is a good sign and not a promise. Get apps from the store whenever you can.' }));
  } catch (e) { $('filet').textContent = 'I can’t read this file'; $('file').classList.add('alarm'); box.replaceChildren(el('p', { textContent: e.plain ? `${e.message} Android app files end in .apk.` : 'It is damaged, or made so that nobody can look inside. Thieves do that on purpose, so don’t install it.' })); }
}
$('apk').onchange = e => { inspect(e.target.files[0]); e.target.value = ''; }; addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); inspect(e.dataTransfer.files[0]); });

const onPhone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
const ask = () => { $('cannot').hidden = canPlug() && !onPhone; $('cannot').textContent = onPhone ? 'A phone can’t open itself up from a web page. Open this page in Chrome or Edge on a computer and plug the phone in there. Android phones only: iPhones don’t let anyone in.' : 'This browser can’t talk to a phone over USB. Open this page in Chrome or Edge on a computer.'; $('send').hidden = !onPhone || !navigator.share; $('find').disabled = !canPlug(); $('plug').showModal(); };
$('main').onclick = async () => { hear();
  if ((stage === 'done' || (stage === 'ready' && !scene.left())) && canShut()) return shut(); if (stage === 'ready') { if (await wayBack()) arm(); return; } if (stage === 'open') return scene.shake(); if (stage === 'play' || !phone.real) return ask();
  picture(); };
$('second').onclick = async () => { hear();
  if (stage === 'play') { feel(); arm(); scene.shake(); } else if (stage === 'ready') { await phone.close(); show(demo()); } else if (stage === 'done' || stage === 'shut') { for (const a of [...out.values()]) putBack(a, true); line = line.then(async () => { if (seen.blind) await unshut(); if (!out.size && !seen.blind) toast('Everything is back in.'); await show(phone, true); }); } };
$('find').onclick = async () => { const b = $('find'); b.disabled = true; b.textContent = 'Pick it in the browser’s list'; $('cannot').hidden = true;
  try { const p = await plug({ onAsk: () => b.textContent = 'Now tap Allow on your phone', onGone: () => { if (phone.real) { toast('The phone was unplugged. Everything already switched off stays off.'); show(demo()); } } }); if (p) { await show(p); $('plug').close(); } }
  catch (e) { $('cannot').hidden = false; $('cannot').textContent = e.code === 'busy' ? 'Another program is holding the phone. Close Android Studio or any phone tool on this computer, pull the cable out, plug it back in and try again.' : `That didn’t work: ${e.message}`; }
  b.disabled = false; b.textContent = 'Find my phone'; };
function maker(name) { $('how').textContent = `${MAKERS[name]} Names differ a little between models, the search box in Settings finds both.`; for (const b of $('makers').children) b.setAttribute('aria-pressed', b.textContent === name); }
$('makers').append(...Object.keys(MAKERS).map(m => el('button', { type: 'button', textContent: m, onclick: () => maker(m) }))); maker(Object.keys(MAKERS)[0]);
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('sound').onclick = () => { sound = !sound; $('sound').textContent = sound ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', sound); if (sound) hear(); };
$('more').onclick = () => { const up = $('side').classList.toggle('up'); $('more').textContent = up ? 'Close' : 'See all'; $('more').setAttribute('aria-expanded', up); };

// Open on a phone? Then shake that phone.
let feeling = false; async function feel() { if (feeling || !globalThis.DeviceMotionEvent || !matchMedia('(pointer: coarse)').matches) return; feeling = true; try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') return; } catch { return; } addEventListener('devicemotion', e => { const a = e.acceleration; if (a && Math.hypot(a.x, a.y) > 6 && !phone.real) { if (stage === 'play') arm(); scene.jolt(-a.x * .9, -a.y * .9); } }); }

document.fonts.load('40px "Bagel Fat One"').finally(() => show(demo())); if (matchMedia('(pointer: coarse)').matches && !globalThis.DeviceMotionEvent?.requestPermission) feel();
$('send').onclick = () => navigator.share({ title: 'Shakeout', url: location.href }).catch(() => {});
globalThis.shakeout = { scene, show, demo, inspect, get phone() { return phone; } }; // for the tests
