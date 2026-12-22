// Turns the Universal Android Debloater list into the short one the page carries: node tools/list.mjs path/to/uad_lists.json
// Only packages that list calls "Recommended" to remove come in. Of those, 2 falls by itself (picked by hand below), 1 is asked about and looks like ads or tracking, 0 is only asked about.
import { readFileSync, writeFileSync } from 'node:fs';
const all = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const ADS = /\b(ads?|adverts?|advertis\w*|analytics?|analyzation|telemetry|track(s|ing|er|ers)|spy(ware)?|data collect\w*|collects? (\w+ ){0,3}data|user behaviou?rs?|usage (data|stat\w*)|diagnostics? (data|collector)|promot\w*|sponsored|bloatware|marketing|recommend(s|ed|ation|ations)? (app|content)s?|statistics)\b/i;
const NOT = /\b(no|not|without|block\w*|free of) (\w+ ){0,2}(ads?|track\w*|analytics|telemetry)\b|backup|keyboard|fingerprint|biometric|gallery|camera|dialer|contacts|emergency|call(s|er|ing)?\b|sms|messag|watch|wearable|gear|clock|alarm|calculator|calendar|file manager|payment|wallet|brightness|accessib|vpn|mail\b|notes?\b|weather|fitness|pedometer|activity tracker|health|caption|dependenc|needed for|required for|transfer|secure ?ui|video|music|player|\bshare\b/i;
// Never offered, whatever the list says: parts other things lean on. com.xiaomi.location.fused plus automatic dark mode locks a Xiaomi in a boot loop that only a wipe ends
// (Universal-Debloater-Alliance/universal-android-debloater-next-generation#1400), and com.miui.misightservice was suspected in the same report.
const NEVER = /^com\.(qualcomm|qti|mediatek|trustonic|unisoc|sprd|android\.overlay)\b|location|fused|nlp$|gnss|gps|overlay|\.rro\.|touch|wifi|network|modem|telephony|carrier|provision|biometric|fingerprint|face(unlock|id)|keystore|keybox|secureui|attest|\.(aon|wmsvc|daemon|misightservice|hwinfo|cit|core|webkit.*|xmsf\w*)$|^com\.android\.(internal|server|providers|inputsettings)/i;
// Made by ad companies to push apps and ads, under many names.
const PUSHERS = /^com\.(aura\.oobe|ironsource|dti|digitalturbine|taboola)\./;
const SMALL = new Set(['com', 'org', 'net', 'android', 'app', 'apps', 'in', 'global', 'google', 'service', 'services', 'system', 'mobile', 'miui', 'xiaomi', 'samsung', 'sec', 'oppo', 'vivo', 'bbk', 'coloros', 'heytap', 'oplus', 'realme', 'huawei', 'lge', 'motorola', 'sony', 'asus', 'oneplus', 'thirdpartyclient']);
// The ones people meet most, in plain words.
const KNOWN = {
  'com.miui.msa.global': ['Xiaomi Ads', 'Puts the ads inside Xiaomi’s own apps and watches what you do to pick them.'], 'com.miui.analytics': ['Xiaomi Analytics', 'Reports how you use the phone to Xiaomi.'], 'com.miui.systemAdSolution': ['Xiaomi Ad Solution', 'Studies what you do to aim ads at you.'], 'com.miui.hybrid': ['Quick Apps', 'Runs mini apps that show ads and track you.'],
  'com.xiaomi.mipicks': ['GetApps', 'Xiaomi’s app store. Pushes apps and notifications at you.'], 'com.xiaomi.glgm': ['Xiaomi Games', 'Xiaomi’s game shop.'], 'com.miui.cleaner': ['Mi Cleaner', 'A “cleaner” that shows ads.'], 'com.mi.globalminusscreen': ['App Vault', 'The feed to the left of the home screen.'],
  'com.facebook.appmanager': ['Facebook App Manager', 'Updates Facebook’s apps in the background, even if you never use them.'], 'com.facebook.services': ['Facebook Services', 'Runs Facebook’s helpers in the background.'], 'com.facebook.system': ['Facebook Installer', 'An empty shell that is there to install Facebook.'],
  'com.glance.internet': ['Glance', 'Stories and ads on your lock screen.'], 'com.taboola.mip': ['Taboola', 'Pushes a feed of sponsored stories.'], 'com.netflix.partner.activation': ['Netflix Activation', 'Tells Netflix which phone maker brought you.'], 'com.opos.ads': ['Oppo Ads', 'Tracks which ads you tap.'], 'com.dti.tim': ['Mobile Services Manager', 'Made by an ad company. Installs apps on its own.'], 'com.aura.oobe.solutions': ['AppCloud', 'Made by an ad company. Offers you games to install.'],
  'com.amazon.appmanager': ['Amazon App Manager', 'Tells Amazon about your phone, even if you never installed Amazon.'],
  'com.samsung.android.app.omcagent': ['Samsung App Installer', 'Installs “recommended” apps after you set the phone up.'], 'com.samsung.android.mapsagent': ['Samsung App Pusher', 'Installs “recommended” apps from Samsung and its partners.'], 'com.samsung.android.rubin.app': ['Samsung Customization', 'Learns from what you do on the phone to personalise ads.'],
};
// People may be using these, so they are asked about although their words are ours.
const ASKED = ['com.xiaomi.mipicks', 'com.miui.cleaner', 'com.mi.globalminusscreen'];
const FALLS = new Set(Object.keys(KNOWN).filter(id => !ASKED.includes(id)));
export const pretty = id => { const p = id.split('.').filter(w => !SMALL.has(w.toLowerCase())), w = (p.at(-1)?.length > 3 ? p.at(-1) : p.slice(-2).join(' ')) || id.split('.').at(-1); return w.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase()); };
const clean = s => s.replace(/\(?https?:\/\/\S+\)?/g, '').replace(/\s+/g, ' ').trim();
const out = {};
for (const [id, a] of Object.entries(all)) {
  if (a.removal !== 'Recommended' || !/^[A-Za-z][\w]*(\.\w+)+$/.test(id)) continue;
  const lines = (a.description || '').split('\n').map(clean).filter(Boolean), head = (lines[0] || '').replace(/\s*[(:.].*$/, '').trim();
  const name = head && head.length <= 26 && !/^(this|needed|used|related|seems|most|probably|not|unused|removing|provides?|allows?|required|it|a|an|some\w*|no|safe)\b/i.test(head) && !/^\w+(\.\w+){2,}$/.test(head) ? head : pretty(id);
  let why = lines.slice(name === head ? 1 : 0).join(' ') || lines[0] || ''; why = why === name ? '' : why.length > 150 ? why.slice(0, 147).replace(/\s\S*$/, '') + '…' : why;
  const text = `${id} ${a.description}`; if (NEVER.test(id)) continue;
  out[id] = [...(KNOWN[id] || [name, why]), FALLS.has(id) || PUSHERS.test(id) ? 2 : !/^com\.(google|android)\./.test(id) && ADS.test(a.description || '') && !NOT.test(text) ? 1 : 0];
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a < b ? -1 : 1));
writeFileSync(new URL('../data/junk.json', import.meta.url), '{\n' + Object.entries(sorted).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n');
const falls = Object.entries(sorted).filter(([, v]) => v[2] === 2); console.log(Object.keys(sorted).length, 'packages,', falls.length, 'fall by themselves');
if (process.argv[3]) for (const [k, v] of falls.filter((_, i) => i % Math.ceil(falls.length / +process.argv[3]) === 0)) console.log(' ', k, '|', v[0], '|', v[1].slice(0, 110));
