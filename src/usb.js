// The phone on the cable. The browser talks to it directly: no program to install and no server in between.
import { Adb, AdbDaemonTransport } from '@yume-chan/adb';
import { AdbDaemonWebUsbDeviceManager } from '@yume-chan/adb-daemon-webusb';
import AdbWebCredentialStore from '@yume-chan/adb-credential-web';
import { LOOK, read, drop, back, state, xray, readXray, shutEyes, unshut, SHUT } from './core.js';
import { MARKS } from './watchers.js';

export const canPlug = () => !!globalThis.navigator?.usb;
const say = (code, message) => Object.assign(new Error(message), { code });

export async function plug({ onAsk, onGone }) {
  const device = await AdbDaemonWebUsbDeviceManager.BROWSER.requestDevice();
  if (!device) return null; // closed the browser's own list without picking
  let connection; try { connection = await device.connect(); } catch (e) { throw say('busy', e.message); }
  onAsk(); // from here the phone itself asks its owner to allow this computer
  const transport = await AdbDaemonTransport.authenticate({ serial: device.serial, connection, credentialStore: new AdbWebCredentialStore('Shakeout') });
  const adb = new Adb(transport); transport.disconnected.then(onGone, onGone);
  const run = async c => { const sh = adb.subprocess; return (sh.shellProtocol?.isSupported ? (await sh.shellProtocol.spawnWaitText(c)).stdout : await sh.noneProtocol.spawnWaitText(c)).trim(); };
  return {
    real: true, look: async () => read(await run(LOOK)),
    drop: async id => { const said = await run(drop(id)); return { ok: !said.startsWith('stuck') && await run(state(id)) !== 'on', how: said, said: said.replace(/^stuck ?/, '').slice(0, 160) }; }, // believe the phone, not the command
    back: async id => await run(back(id)) === 'back',
    xray: async id => readXray(await run(xray(id, MARKS))), shut: () => shutEyes(run), unshut: async () => !(await run(unshut)).includes(SHUT),
    details: id => run(`am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:${id}`), // opens that app's page on the phone, its owner decides there
    close: () => adb.close(),
  };
}
