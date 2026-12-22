// The same connection the page makes, over TCP to a virtual phone instead of USB.
import net from 'node:net';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Adb, AdbDaemonTransport, AdbPacket, AdbPacketSerializeStream } from '@yume-chan/adb';
import { MaybeConsumable, ReadableStream, StructDeserializeStream, WritableStream, pipeFrom } from '@yume-chan/stream-extra';
import { webcrypto as crypto } from 'node:crypto';

export function tcp(port, host = '127.0.0.1') {
  return new Promise((done, fail) => {
    const s = net.connect(port, host); s.once('error', fail); s.once('connect', () => {
      s.setNoDelay(true); s.off('error', fail); s.on('error', () => {});
      const readable = new ReadableStream({ start(c) { s.on('data', d => c.enqueue(new Uint8Array(d))); s.on('close', () => { try { c.close(); } catch {} }); }, cancel() { s.destroy(); } });
      const writable = new WritableStream({ write: d => new Promise(r => s.write(d, r)), close() { s.end(); } });
      done({ readable: readable.pipeThrough(new StructDeserializeStream(AdbPacket)), writable: pipeFrom(new MaybeConsumable.WrapWritableStream(writable), new AdbPacketSerializeStream()) });
    });
  });
}
const FILE = tmpdir() + '/shakeout-test-key'; // kept, so the virtual phone asks only once
export class Keys {
  keys = existsSync(FILE) ? [{ buffer: new Uint8Array(readFileSync(FILE)), name: 'shakeout-test' }] : [];
  async generateKey() { const { privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-1' }, true, ['sign', 'verify']); const buffer = new Uint8Array(await crypto.subtle.exportKey('pkcs8', privateKey)); writeFileSync(FILE, buffer); this.keys.push({ buffer, name: 'shakeout-test' }); return this.keys.at(-1); }
  async *iterateKeys() { yield* this.keys; }
}
export async function connect(port = 5555) {
  const transport = await AdbDaemonTransport.authenticate({ serial: 'test', connection: await tcp(port), credentialStore: new Keys() });
  return new Adb(transport);
}
