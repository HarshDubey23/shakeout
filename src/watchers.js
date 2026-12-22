// Who builds their code into other people's apps, how to recognise it (the names of its classes) and what it is for.
// Names checked against Exodus Privacy's public tracker list. Crash reporters, login and share buttons are left out: they are there for the app, not for watching you.
const ADS = 'puts ads in the app and picks them for you', SEES = 'counts what you do in the app', FILMS = 'can record the app’s screen while you use it', PLACE = 'collects where you are', PUSH = 'sorts you into groups and sends you notifications';
const W = {
  Google: ['#1f7a3d', [ADS, 'com/google/android/gms/ads/AdView', 'com/google/android/gms/ads/AdActivity', 'com/google/android/gms/ads/AdRequest', 'com/google/android/gms/ads/MobileAds', 'com/google/ads/'], [SEES, 'com/google/firebase/analytics/FirebaseAnalytics', 'com/google/android/gms/measurement/', 'com/google/android/gms/analytics/', 'com/google/android/gms/tagmanager/']],
  Meta: ['#1f5bff', [SEES, 'com/facebook/appevents/', 'com/facebook/marketing/'], [ADS, 'com/facebook/ads/', 'com/facebook/audiencenetwork/']],
  TikTok: ['#e0115f', [ADS, 'com/bytedance/sdk/', 'com/pgl/', 'com/pangle/global/'], [SEES, 'com/tiktok/appevents/', 'com/tiktok/TikTokBusinessSdk']],
  Microsoft: ['#0a7ea4', [FILMS, 'com/microsoft/clarity/'], [SEES, 'com/microsoft/appcenter/analytics/']],
  Amazon: ['#b45309', [ADS, 'com/amazon/device/ads/'], [SEES, 'com/amazonaws/mobileconnectors/pinpoint/analytics/', 'com/amplifyframework/analytics/']],
  Unity: ['#4b5563', [ADS, 'com/unity3d/ads/', 'com/unity3d/services/ads/', 'com/ironsource/']],
  AppLovin: ['#0f766e', [ADS, 'com/applovin/'], [SEES, 'com/adjust/sdk/']],
  AppsFlyer: ['#7c3aed', [SEES, 'com/appsflyer/']], Branch: ['#0891b2', [SEES, 'io/branch/']], Singular: ['#9333ea', [SEES, 'com/singular/sdk/']], Kochava: ['#be123c', [SEES, 'com/kochava/']],
  InMobi: ['#c2410c', [ADS, 'com/inmobi/']], Liftoff: ['#4338ca', [ADS, 'com/vungle/']], Chartboost: ['#15803d', [ADS, 'com/chartboost/sdk/']], Mintegral: ['#b91c1c', [ADS, 'com/mintegral/', 'com/mbridge/msdk/']], Fyber: ['#a21caf', [ADS, 'com/fyber/']], 'Digital Turbine': ['#a16207', [ADS, 'com/adcolony/', 'com/digitalturbine/']], Criteo: ['#ea580c', [ADS, 'com/criteo/']], PubMatic: ['#1d4ed8', [ADS, 'com/pubmatic/sdk/']], Smaato: ['#0e7490', [ADS, 'com/smaato/']], 'Start.io': ['#166534', [ADS, 'com/startapp/']], Tapjoy: ['#9a3412', [ADS, 'com/tapjoy/']], Taboola: ['#1e40af', [ADS, 'com/taboola/']], Outbrain: ['#c2410c', [ADS, 'com/outbrain/']], BidMachine: ['#6d28d9', [ADS, 'io/bidmachine/']], Ogury: ['#0f766e', [ADS, 'io/presage/']], Teads: ['#2563eb', [ADS, 'tv/teads/']], Yandex: ['#dc2626', [ADS, 'com/yandex/mobile/ads/'], [SEES, 'com/yandex/metrica/', 'io/appmetrica/']],
  CleverTap: ['#db2777', [PUSH, 'com/clevertap/']], MoEngage: ['#0369a1', [PUSH, 'com/moengage/']], WebEngage: ['#7e22ce', [PUSH, 'com/webengage/']], Netcore: ['#b45309', [PUSH, 'com/netcore/android/']], Insider: ['#be185d', [PUSH, 'com/useinsider/insider/']], Braze: ['#6b21a8', [PUSH, 'com/braze/', 'com/appboy/']], OneSignal: ['#dc2626', [PUSH, 'com/onesignal/']], Airship: ['#1e3a8a', [PUSH, 'com/urbanairship/']], Pushwoosh: ['#047857', [PUSH, 'com/pushwoosh/']],
  Mixpanel: ['#6d28d9', [SEES, 'com/mixpanel/']], Amplitude: ['#1d4ed8', [SEES, 'com/amplitude/']], Segment: ['#15803d', [SEES, 'com/segment/analytics/']], Flurry: ['#7c3aed', [SEES, 'com/flurry/']], Comscore: ['#b91c1c', [SEES, 'com/comscore/']], Nielsen: ['#0e7490', [SEES, 'com/nielsen/app/']],
  UXCam: ['#e11d48', [FILMS, 'com/uxcam/']], Smartlook: ['#c026d3', [FILMS, 'com/smartlook/']], FullStory: ['#4338ca', [FILMS, 'com/fullstory/']],
  Foursquare: ['#be185d', [PLACE, 'com/foursquare/pilgrim']], Huq: ['#0f766e', [PLACE, 'io/huq/sourcekit/']], Cuebiq: ['#c2410c', [PLACE, 'com/cuebiq/']], 'X-Mode': ['#111827', [PLACE, 'io/xmode/', 'io/mysdk/']],
};
export const COLOR = Object.fromEntries(Object.entries(W).map(([name, [color]]) => [name, color]));
const OWNER = new Map(Object.entries(W).flatMap(([name, [, ...parts]]) => parts.flatMap(([does, ...marks]) => marks.map(m => [m, { name, does }]))));
export const MARKS = [...OWNER.keys()];

// A company's code inside its own app is no surprise, so it isn't counted there.
const OWN = { Google: /^com\.(google|android)\./, Meta: /^com\.(facebook|instagram|whatsapp|oculus)\b/, TikTok: /^com\.(zhiliaoapp|ss\.android|bytedance|lemon|ttgame)/, Microsoft: /^com\.(microsoft|linkedin|skype)\b/, Amazon: /^(com|in)\.amazon\b/, Yandex: /^(com|ru)\.yandex\b/, Foursquare: /^com\.(foursquare|joelapenna)\b/ };
export function who(found, id = '') { // marks found in an app -> [{ name, does: [..] }], the busiest first
  const by = new Map(); for (const m of found) { const o = OWNER.get(m); if (!o || OWN[o.name]?.test(id)) continue; by.set(o.name, (by.get(o.name) || new Set()).add(o.does)); }
  return [...by].map(([name, does]) => ({ name, does: [...does] })).sort((a, b) => b.does.length - a.does.length);
}
