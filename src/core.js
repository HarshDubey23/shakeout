// What to look at on the phone, what counts as junk, and the only commands that ever change anything. No page and no USB in here.

export const ID = /^[A-Za-z]\w*(\.\w+)+$/; // nothing else is ever put into a command

// One trip to the phone: every question at once, each answer under its own heading. All of these only read.
const ASK = {
  model: 'getprop ro.product.marketname; getprop ro.product.manufacturer; getprop ro.product.model; getprop ro.build.version.release',
  on: 'pm list packages -e --user 0',
  off: 'pm list packages -d --user 0',
  came: 'pm list packages -s -u --user 0', // came with the phone, so it can always be put back
  all: 'pm list packages -u --user 0',
  icons: 'cmd package query-activities --brief --user 0 -a android.intent.action.MAIN -c android.intent.category.LAUNCHER | grep / | cut -d/ -f1 | sort -u',
  dns: 'settings get global private_dns_mode; settings get global private_dns_specifier',
  guests: 'pm list packages -3 -i --user 0',
  home: 'cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME',
  roles: 'for r in DIALER SMS BROWSER HOME ASSISTANT; do echo "$r $(cmd role get-role-holders --user 0 android.app.role.$r)"; done',
  keys: 'settings get secure default_input_method; settings get secure enabled_input_methods',
  access: 'settings get secure enabled_accessibility_services',
  notes: 'settings get secure enabled_notification_listeners',
  admins: 'dumpsys device_policy | grep -o "ComponentInfo{[^}]*}"',
  sms: 'cmd appops query-op --user 0 READ_SMS allow',
  log: 'cat /sdcard/Download/shakeout.txt',
  asleep: 'for p in $(sort -u /sdcard/Download/shakeout.txt); do dumpsys package "$p" | grep -q "suspended=true" && echo "$p"; done',
};
export const LOOK = Object.entries(ASK).map(([k, c]) => `echo "@@${k}"; ${c} 2>/dev/null`).join('; ');

export const SHUT = 'dns.adguard-dns.com'; // AdGuard's public address book for phones: it leaves out ad and tracking servers

const ids = text => [...new Set((text.match(/[A-Za-z]\w*(?:\.\w+)+(?=\/|\b)/g) || []))];
const list = text => text.split('\n').map(l => l.replace(/^package:/, '').trim().split(/\s/)[0]).filter(p => ID.test(p));
const STORES = /^(com\.android\.vending|com\.google\.android\.feedback|com\.amazon\.venezia|com\.sec\.android\.app\.samsungapps|com\.xiaomi\.(mipicks|market)|com\.heytap\.market|com\.oppo\.market|com\.vivo\.appstore|com\.huawei\.appmarket|com\.aurora\.store|org\.fdroid\.fdroid)$/;

export function read(text) {
  const part = Object.fromEntries(text.replace(/\r/g, '').split(/^@@/m).slice(1).map(s => { const i = s.indexOf('\n'); return [s.slice(0, i).trim(), s.slice(i + 1)]; }));
  for (const k in ASK) part[k] ??= '';
  const [market, maker, model, android] = part.model.split('\n').map(s => s.trim()), on = list(part.on), off = list(part.off), here = new Set([...on, ...off]);
  if (on.length < 5) throw new Error('The phone answered, but not with a list of its apps. Unlock it and try again.');
  const roles = Object.fromEntries(part.roles.split('\n').map(l => l.trim().split(/\s+/)).filter(r => r[1]).map(([r, ...p]) => [r, p.join(';').split(';')]));
  // In use right now: the home screen, the keyboards, and the default phone, text, browser and assistant apps. These stay whatever the list says.
  const busy = new Set([...ids(part.home), ...ids(part.keys), ...Object.values(roles).flat(), ...ids(part.access)]);
  const reads = new Set(list(part.sms)), hears = new Set(ids(part.notes)), sees = new Set(ids(part.access)), rules = new Set(ids(part.admins));
  const guests = part.guests.split('\n').map(l => l.match(/^package:(\S+)\s+installer=(\S+)/)).filter(m => m && !STORES.test(m[2])).map(([, id]) => ({ id, can: [reads.has(id) && 'sms', sees.has(id) && 'screen', hears.has(id) && 'notes', rules.has(id) && 'admin'].filter(Boolean) }));
  const [mode, server] = part.dns.split('\n').map(s => s.trim());
  return { icons: list(part.icons), blind: mode === 'hostname' && server === SHUT, dns: mode === 'hostname' ? server : '', name: market || [maker, model].filter(Boolean).join(' ') || 'Your phone', android, on, off, gone: list(part.all).filter(p => !here.has(p)), came: new Set(list(part.came)), busy, guests, log: list(part.log), asleep: new Set(list(part.asleep)) };
}

// falls: known ads, tracking and app installers, picked by hand. ask: safe to turn off, but someone may be using it. The rest is never offered.
export function sort(phone, junk) {
  const falls = [], ask = [];
  for (const id of phone.on) { const j = junk[id]; if (!j || !phone.came.has(id) || phone.busy.has(id) || phone.asleep.has(id)) continue; (j[2] === 2 ? falls : ask).push({ id, name: j[0], why: j[1], ads: j[2] === 1 }); }
  ask.sort((a, b) => b.ads - a.ads);
  const mine = new Set(phone.log), out = [...phone.off, ...phone.gone, ...phone.asleep].filter(id => mine.has(id)).map(id => ({ id, name: junk[id]?.[0] || id, why: junk[id]?.[1] || '' }));
  return { falls, ask, out };
}

const check = id => { if (!ID.test(id)) throw new Error('Not a package name: ' + id); return id; };
const LOG = '/sdcard/Download/shakeout.txt';
// Three ways out, the gentlest first, and always one way back.
// off: switched off. Xiaomi refuses this ("Cannot disable system packages").
// gone: removed for this user only, the original stays in the phone's system part. Android 17 refuses this.
// asleep: it stays where it is, but can't be opened or notify, and its background work is held back.
// When all three are refused, the phone's own words come back after "stuck".
export const drop = id => `p=${check(id)}; echo $p >> ${LOG}; a=$(pm disable-user --user 0 $p 2>&1); case "$a" in *"new state: disabled"*) echo off;; *) b=$(pm uninstall -k --user 0 $p 2>&1); case "$b" in *Success*) echo gone;; *) c=$(pm suspend --user 0 $p 2>&1); case "$c" in *"suspended state: true"*) cmd appops set --user 0 $p RUN_ANY_IN_BACKGROUND ignore >/dev/null 2>&1; am force-stop --user 0 $p >/dev/null 2>&1; echo asleep;; *) echo stuck $b;; esac;; esac;; esac`;
export const back = id => `p=${check(id)}; cmd package install-existing --user 0 $p >/dev/null 2>&1; pm enable --user 0 $p >/dev/null 2>&1; dumpsys package $p | grep -q "suspended=true" && { pm unsuspend --user 0 $p; cmd appops set --user 0 $p RUN_ANY_IN_BACKGROUND default; } >/dev/null 2>&1; ${state(id)} | grep -qx on && echo back || echo stuck`;
export const state = id => `{ pm list packages -e --user 0 ${check(id)} | grep -qx "package:${id}" && { dumpsys package ${id} | grep -q "suspended=true" && echo asleep || echo on; } || echo off; }`;

// The X-ray: the phone looks through an app's own program for the names in marks. Nothing is copied off the phone, and everything else the phone does goes first. Fixed words, because Android's grep takes 40 times as long with patterns.
export const xray = (id, marks) => { if (!marks.every(m => /^[\w/]+$/.test(m))) throw new Error('Not a class name'); return `renice -n 19 $$ >/dev/null 2>/dev/null; pm path --user 0 ${check(id)} | sed 's/^package://' | while read -r f; do unzip -p "$f" 'classes*.dex' 2>/dev/null; done | grep -aoF ${marks.map(m => '-e L' + m).join(' ')} | sort -u`; };
export const readXray = text => text.split('\n').map(l => l.trim().slice(1)).filter(Boolean);

// Shutting their eyes: Android's own "Private DNS" setting. What was there before is kept on the phone first; if that can't be written, nothing is changed.
const WAS = '/sdcard/Download/shakeout-dns.txt', NOW = 'm=$(settings get global private_dns_mode); s=$(settings get global private_dns_specifier)'; // into words first: Android won't let settings write to that file itself
export const shut = `${NOW}; { [ "$m/$s" = "hostname/${SHUT}" ] || printf '%s\\n%s\\n' "$m" "$s" > ${WAS}; } && settings put global private_dns_specifier ${SHUT} && settings put global private_dns_mode hostname; ${NOW}; echo "$m/$s"`;
export const unshut = `${NOW}; if [ "$s" = "${SHUT}" ]; then m=; s=; { read -r m; read -r s; } < ${WAS}; case "$m" in hostname|off|opportunistic) settings put global private_dns_mode "$m";; *) settings delete global private_dns_mode;; esac; case "$s" in ''|null|*[!A-Za-z0-9.-]*) settings delete global private_dns_specifier;; *) settings put global private_dns_specifier "$s";; esac; rm -f ${WAS}; fi >/dev/null 2>&1; ${NOW}; echo "$m/$s"`;

const PLAIN = 'www.wikipedia.org'; // no ads there: if this one is gone too, the phone has lost the internet and not just its trackers
export const TRY = ['googleads.g.doubleclick.net', 'app-measurement.com', 'ads.mopub.com', 'api2.branch.io', 'inapps.appsflyersdk.com', 'app.adjust.com', 'ads.inmobi.com', 'ms.applovin.com', 'graph.facebook.com', PLAIN];
export const reach = `for h in ${TRY.join(' ')}; do { ping -c 1 -W 2 $h 2>&1 | head -1 | grep -E '^PING' | grep -qvE '[(](127[.]|0[.]0[.]0[.]0)' && echo $h; } & done; wait`;
export async function shutEyes(run, wait = 1500) { // the phone itself is asked which servers it can still find, before and after
  const found = async () => new Set((await run(reach)).split('\n').map(l => l.trim())), before = await found(); if (!before.has(PLAIN)) return { ok: false, offline: true };
  if (!(await run(shut)).endsWith('hostname/' + SHUT)) { await run(unshut); return { ok: false, refused: true }; } // Xiaomi says no until one more switch is on
  let after; for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, wait)); after = await found(); if (after.has(PLAIN) && after.size < before.size) return { ok: true, cut: before.size - after.size, of: before.size - 1 }; }
  await run(unshut); return { ok: false };
}
