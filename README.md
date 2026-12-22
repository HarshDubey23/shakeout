# Shakeout

![A see-through phone on a web page. Eyes open inside the apps, the junk falls out, the eyes go to sleep.](demo.gif)

Plug an Android phone into a computer and open one web page. It reads the code of every app on the phone, shows you which companies built theirs in to watch you, and shuts their eyes with one button. Then you shake the phone on the screen and the junk it came with falls out, for real. Everything can be undone.

No program to install, no root, no account. The page talks to the phone over USB, and its own security policy forbids it to send anything anywhere.

**[Open it](https://harshdubey23.github.io/shakeout/)**. There is a made-up phone on the page to play with, so you don't need a cable to try it.

## Who is watching

Every app is a zip with its program inside. The phone searches each program for the class names of 50 known ad and tracking companies: Google's and Meta's analytics, ad networks, and tools that can record an app's screen. Each eye you see is one company in one app. A company inside its own app is not counted.

This tells you whose code is built in. It can't tell you what that code sends, or whether the app ever runs it.

"Shut their eyes" sets Android's own Private DNS to [AdGuard's free server](https://adguard-dns.io/en/public-dns.html), which doesn't answer for known ad and tracking addresses. The page then asks the phone which of nine such servers it can still find, and tells you the count. On the test phone seven were gone. Meta's stayed, because the same address also logs people in. AdGuard sees which servers your phone looks up, as your internet provider does today. If the phone loses its internet, the page puts the old setting back by itself. Redmi, POCO and Xiaomi phones may refuse until "USB debugging (Security settings)" is on too; the page says so.

## Somebody sent you an app?

Drop the `.apk` on the page, or pick it with "Check an app file". This works on a phone too. It is opened in the page, never run and never uploaded. You see what it can do (read your texts, see your screen, install more apps), whether a Telegram bot's address is built in, and who else is inside. Fake traffic fines and wedding invitations that empty bank accounts in India work this way: they [read the texts](https://www.cyfirma.com/research/rto-challan-fraud-a-technical-report-on-apk-based-financial-and-identity-theft) with the bank's codes and [pass them to a Telegram bot](https://cyble.com/blog/regional-transport-office-phishing-scam-targets-android-users-in-india/). A clean result is a good sign and not a promise.

## The junk

- **Falls out:** known ads, tracking and app installers, picked by hand.
- **Your call:** other apps that came with the phone and that an open list calls safe to switch off. They stay unless you pick them.
- **Strangers:** apps that did not come from an app store, and what they can do. The page opens them on the phone; you decide there.

An app is switched off, not deleted. Some phones refuse that, so there are three ways out, the gentlest first:

1. `pm disable-user`
2. removed for your user only, with the phone keeping its own copy (Xiaomi refuses the first way)
3. put to sleep with `pm suspend` (Android 17 refuses the second)

Before anything else leaves, one harmless piece goes out and back in. If it can't come back, the page stops. What you shook out is noted in `Download/shakeout.txt` on the phone, so any computer can put it back.

It never offers location, touch, network or other low-level parts, even when the list calls them safe: one of them [locks some Xiaomi phones in a boot loop](https://github.com/Universal-Debloater-Alliance/universal-android-debloater-next-generation/issues/1400). It also never offers an app you installed yourself, or the home screen, keyboard, phone, text, browser or accessibility app you are using.

## What it needs

Chrome or Edge on a computer, a cable that carries data, and USB debugging switched on. Turn it off again afterwards. Firefox and Safari don't let pages use USB; there you can still play with the made-up phone and check app files. iPhones don't let anyone in.

## Tested on

A virtual phone with Android 16, also with Xiaomi's and Android 17's refusals imitated. **No real phone from any maker yet.** If you try yours, please open an issue with the model and what happened.

## Build and test

```
npm install
npm run build    # writes index.html
npm test         # the rules, and reading app files
npm run e2e      # the page; BROWSER=firefox or webkit for the others
npm run phone    # against a virtual Android on port 5555
```

The list of apps comes from [Universal Android Debloater Next Generation](https://github.com/Universal-Debloater-Alliance/universal-android-debloater-next-generation) (GPL-3.0). The tracker names were checked against [Exodus Privacy](https://exodus-privacy.eu.org/), who have done this work for years. USB access uses [ya-webadb](https://github.com/yume-chan/ya-webadb) (MIT). Most of the code was written with AI and tested as described above. Licence: GPL-3.0.
