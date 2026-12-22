// The see-through phone, everything rattling inside it, and the pile on the floor.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector2, Vector3, Quaternion, Euler, Group, Mesh, Shape, Path, ExtrudeGeometry, PlaneGeometry, BoxGeometry, CylinderGeometry, SphereGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, ShadowMaterial, CanvasTexture, DirectionalLight, HemisphereLight, PMREMGenerator, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, Raycaster, Plane,
} from 'three';
import { createWorld } from './physics.js';

const W = 5.3, H = 10.6, D = .92, COLS = 5, ROWS = 9, SLOTS = COLS * ROWS, T = .82, PITCH = .93, FLOOR = -7.4;
const HOT = ['#ff3b1f', '#ff5fa2', '#1f5bff', '#00a86b', '#8a3ffc', '#ff8a00', '#00a5c8', '#e0115f'];
const MAX_FLOOR = 160; // shortcut: the pile shows at most 160 pieces, the counts beside it stay exact
const rand = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function rounded(w, h, r, hole) {
  const s = new (hole ? Path : Shape)(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
const slab = (shape, depth, bevel, curve = 10) => { const g = new ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: curve }); g.translate(0, 0, -depth / 2 + bevel); return g; };

const tile = slab(rounded(T - .12, T - .12, .17), .3, .06, 6);
{ // the picture covers the whole face, the right way round on both sides
  const p = tile.attributes.position, n = tile.attributes.normal, uv = tile.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / T * (n.getZ(i) < -.5 ? -1 : 1), .5 + p.getY(i) / T);
}

// Every eye is a company that built its code into that app. They look at whoever is looking. shortcut: a tile has room for four, the list beside it has them all
const ball = new SphereGeometry(1, 24, 16), iris = {}, NEST = { 1: [.27, [0, .07]], 2: [.195, [-.17, .08], [.17, .08]], 3: [.17, [-.17, .14], [.17, .14], [0, -.15]], 4: [.16, [-.165, .16], [.165, .16], [-.165, -.16], [.165, -.16]] };
function eyeball(color) {
  if (iris[color]) return iris[color]; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), dot = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 512, 256); dot(62, '#17120c'); dot(57, color); dot(33, '#0d0a07'); g.fillStyle = '#fff'; g.beginPath(); g.arc(110, 107, 11, 0, 7); g.fill();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return iris[color] = new MeshPhysicalMaterial({ map: t, roughness: .18, clearcoat: 1, clearcoatRoughness: .04 });
}

// Junk is coloured and has eyes. What stays is white and has none. A stranger is black, so in the dark only its eyes show.
function face(app, mood) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), seed = hash(app.id), junk = app.kind !== 'keep', many = !junk && Math.min(4, app.eyes?.length);
  g.fillStyle = app.color; g.fillRect(0, 0, 128, 128); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${junk ? 56 : many ? 44 : 74}px "Bagel Fat One", sans-serif`; g.fillStyle = app.kind === 'keep' ? '#1b1712' : app.kind === 'guest' ? '#2c2620' : '#fff'; g.globalAlpha = junk ? .95 : .82; if (!(many > 2)) g.fillText([...app.name.trim()][0]?.toUpperCase() || '?', 64, junk ? 92 : many ? 105 : 70); g.globalAlpha = 1;
  if (many) { const [r, ...at] = NEST[many], k = 128 / T; for (const [x, y] of at) { g.beginPath(); if (app.lids) { g.strokeStyle = '#1b1712'; g.lineWidth = 7; g.lineCap = 'round'; g.arc(64 + x * k, 60 - y * k, r * k * .72, .35, Math.PI - .35); g.stroke(); } else { g.fillStyle = '#e6d3ae'; g.strokeStyle = '#1b1712'; g.lineWidth = 5; g.arc(64 + x * k, 64 - y * k, r * k * 1.1, 0, 7); g.fill(); g.stroke(); } } } // open: the hole it looks out of. shut: a sleeping lid
  if (junk) for (const s of [-1, 1]) {
    const r = mood === 'scared' ? 20 : 15 + (seed % 3), x = 64 + s * 24, y = 36, look = mood === 'scared' ? [0, 0] : [((seed >> 3) % 9 - 4) * 1.4, ((seed >> 7) % 7 - 3) * 1.4];
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, r, mood === 'scared' ? r * 1.15 : r, 0, 0, 7); g.fill();
    g.fillStyle = '#17120c'; g.beginPath(); g.arc(x + look[0], y + look[1], mood === 'scared' ? 6 : 8.5, 0, 7); g.fill();
    if (mood !== 'scared' && seed % 2) { g.strokeStyle = app.color; g.lineWidth = 11; g.beginPath(); g.moveTo(x - 19, y - 15 + s * 5); g.lineTo(x + 19, y - 15 - s * 5); g.stroke(); } // some are in a bad mood
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function studio(renderer) { // two soft boxes and a strip, so the plastic has something to reflect
  const s = new Scene(), box = (x, y, z, w, h, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k, k, k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new Color(.5, .36, .13); box(-7, 6, 6, 6, 9, 5); box(8, 2, 5, 2.4, 11, 6); box(0, 11, 0, 9, 5, 3); box(0, -9, 4, 14, 6, .5);
  const p = new PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}

export function createScene(canvas, on) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 1, 90), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.environment = studio(renderer); scene.environmentIntensity = .5;
  scene.add(new HemisphereLight('#ffffff', '#e8b04a', 1));
  const sun = new DirectionalLight('#ffffff', 2.9); sun.position.set(-7, 15, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -14, near: 2, far: 48 }); scene.add(sun);
  const ground = new Mesh(new PlaneGeometry(120, 60), new ShadowMaterial({ color: '#5a2c00', opacity: .3 })); ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; ground.receiveShadow = true; scene.add(ground);

  // the phone
  const phone = new Group(), inner = new Group(); phone.add(inner); scene.add(phone);
  const clear = new MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .34, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.6, depthWrite: false });
  const add = (geo, mat, x = 0, y = 0, z = 0, cast) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = true; phone.add(m); return m; };
  const ring = (w, h, r, t) => { const s = rounded(w, h, r), hole = rounded(w - t * 2, h - t * 2, r - t, true); s.holes.push(hole); return s; };
  add(slab(rounded(W - .34, H - .34, .72), .1, .02, 16), new MeshStandardMaterial({ color: '#17120c', roughness: .55 }), 0, 0, -D / 2 + .1, true);
  const frame = add(slab(ring(W, H, .9, .2), D, .09, 18), clear, 0, 0, 0, true); frame.renderOrder = 3;
  const glass = add(new PlaneGeometry(W - .4, H - .4), new MeshPhysicalMaterial({ color: '#fff', transparent: true, opacity: .045, roughness: .02, envMapIntensity: 2.2, depthWrite: false }), 0, 0, D / 2 - .05); glass.renderOrder = 4; glass.receiveShadow = false;
  const metal = new MeshStandardMaterial({ color: '#ff3b1f', roughness: .3 });
  add(new BoxGeometry(.1, 1.1, .26), metal, W / 2 + .1, 1.7, 0, true); add(new BoxGeometry(.1, .7, .26), metal, W / 2 + .1, .3, 0, true);
  const screw = new CylinderGeometry(.1, .1, .06, 16); for (const x of [-1, 1]) for (const y of [-1, 1]) add(screw, metal, x * (W / 2 - .45), y * (H / 2 - .45), D / 2 - .06).rotation.x = Math.PI / 2;
  const chute = new Group(); chute.position.set(0, -H / 2 + .1, D / 2 - .02); phone.add(chute); // the hatch along the bottom edge
  const flap = new Mesh(slab(rounded(3.5, D - .1, .12), .12, .03, 6), new MeshPhysicalMaterial({ color: '#ff3b1f', roughness: .25, clearcoat: 1 })); flap.rotation.x = Math.PI / 2; flap.position.set(0, -.2, -D / 2 + .02); flap.castShadow = true; chute.add(flap);

  const light = new Mesh(new PlaneGeometry(W - .5, .07), new MeshBasicMaterial({ color: '#fff', transparent: true })), glow = new Mesh(new PlaneGeometry(W - .5, 1.5), new MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); light.position.z = glow.position.z = D / 2 - .08; light.renderOrder = glow.renderOrder = 2; phone.add(light, glow); // the X-ray, running up and down

  const sides = {}, side = c => sides[c] ||= new MeshPhysicalMaterial({ color: c, roughness: .32, clearcoat: .7, clearcoatRoughness: .2 });
  const bounds = [-5.4, 4.2], world = createWorld({ floor: FLOOR, wall: -2.6, front: 3.6, sides: bounds, gravity: -34 });
  let slots = [], queue = [], floor = [], flying = [], open = 0, wantOpen = false, armed = false, sent = 0;
  const pos = new Vector3(), vel = new Vector3(), was = new Vector3(), acc = new Vector3(), home = new Vector3(), aim = new Vector3(), tilt = new Vector2(), tiltV = new Vector2(), spin = new Vector2();
  const stare = new Vector3(0, 6, 34), gaze = new Vector3(), front = new Plane(new Vector3(0, 0, 1), -4); let seenAt = -9, sleptAt = 0, asleep = false, close = 1, wide = true, far = 36, only = '', scanning = false, beam = 0;
  let sharp = 2, held = null, auto = 0, rattle = 0, size = new Vector2(), gap = 0;

  const slotAt = (i, v = new Vector3()) => v.set((i % COLS - (COLS - 1) / 2) * PITCH, ((ROWS - 1) / 2 - Math.floor(i / COLS)) * PITCH * 1.1 + .06, -.08);
  function make(app) {
    app.color = app.kind === 'keep' ? '#fffaf0' : app.kind === 'guest' ? '#0d0a07' : HOT[hash(app.id) % HOT.length];
    const m = new Mesh(tile, [new MeshPhysicalMaterial({ map: face(app), roughness: .34, clearcoat: .8, clearcoatRoughness: .18 }), side(app.color)]); m.castShadow = m.receiveShadow = true; m.userData.app = app; m.userData.eyes = [];
    if (app.kind === 'keep' && app.eyes?.length) { const [r, ...at] = NEST[Math.min(4, app.eyes.length)]; at.forEach(([x, y], i) => { const { name, color } = app.eyes[i], e = new Mesh(ball, eyeball(color)); e.position.set(x, y, .13); e.scale.setScalar(.001); e.visible = !app.lids; e.userData = { name, r, open: 0, seed: rand(0, 6), pace: rand(5, 14) }; m.add(e); m.userData.eyes.push(e); }); }
    return m;
  }
  const mood = (m, how) => { m.material[0].map.dispose(); m.material[0].map = face(m.userData.app, how); };
  const forget = m => { m.removeFromParent(); m.material[0].map.dispose(); m.material[0].dispose(); };
  const seat = (i, app, delay = 0) => { const m = make(app); slotAt(i, m.position); m.scale.setScalar(.001); inner.add(m); slots[i] = { m, app, off: new Vector3(), v: new Vector3(), turn: 0, turnV: 0, grip: rand(.7, 1.5), in: -delay }; };

  function fill(apps, keepFloor) { // everything the phone holds; junk is spread between the rest
    for (const s of slots) if (s) forget(s.m); for (const f of flying) forget(f.m); if (!keepFloor) { for (const f of floor) forget(f.m); floor = []; world.clear(); }
    flying = []; slots = Array(SLOTS).fill(null); sent = 0;
    const loose = apps.filter(a => a.kind === 'junk'), rest = apps.filter(a => a.kind !== 'junk').sort((a, b) => (b.kind === 'guest') - (a.kind === 'guest')), n = Math.min(loose.length, SLOTS - Math.min(8, rest.length)), shown = [...loose.slice(0, n), ...rest.slice(0, SLOTS - n)];
    queue = loose.slice(n); shown.map(a => [hash(a.id + 'x'), a]).sort((a, b) => a[0] - b[0]).forEach(([, a], i) => seat(i, a, i * .018));
  }
  const remake = s => { const old = s.m; s.m = make(s.app); s.m.position.copy(old.position); s.m.scale.copy(old.scale); inner.add(s.m); forget(old); };
  function look(app) { // the X-ray found somebody in there
    let s = slots.find(s => s?.app.id === app.id); if (s && s.app.kind !== 'keep') return; if (!s) { const plain = slots.filter(s => s?.app.kind === 'keep' && !s.app.eyes?.length && s.in > 0); s = plain[Math.floor(Math.random() * plain.length)]; if (!s) return; } s.app = app; remake(s); s.v.y += 3;
  }
  function watch(m, i, dt) { // where each eye points, and how far open it is
    const eyes = m.userData.eyes, lids = asleep && eyes.length > 0 && eyes.every(e => e.userData.open < .1); if (!!m.userData.app.lids !== lids) { m.userData.app.lids = lids; for (const e of eyes) e.visible = !lids; mood(m); }
    for (const e of eyes) { const u = e.userData, x = stare.x - phone.position.x - m.position.x - e.position.x, y = stare.y - phone.position.y - m.position.y - e.position.y, z = Math.max(2, stare.z), blink = (time + u.seed * 3) % (3.5 + u.seed) < .13; u.open = damp(u.open, (asleep && time - sleptAt > u.seed * .16) || blink ? .06 : only && only !== u.name ? .16 : 1, blink ? 40 : u.pace, dt); const r = u.r * (only === u.name ? 1.25 : 1); e.scale.set(r, r * Math.max(.05, u.open), r * Math.max(.3, u.open)); e.rotation.set(clamp(-Math.atan2(y, z) - phone.rotation.x, -.55, .55), clamp(Math.atan2(x, z) - phone.rotation.y, -.6, .6), 0); }
  }
  function set(id, kind) { const s = slots.find(s => s?.app.id === id); if (s) { s.app.kind = kind; remake(s); s.grip = rand(.7, 1.5); } else { const q = queue.findIndex(a => a.id === id); if (q >= 0 && kind !== 'junk') queue.splice(q, 1); } }

  function letGo(i) { // off its place, down behind the glass, out through the hatch
    const s = slots[i]; slots[i] = null; mood(s.m, 'scared'); flying.push({ m: s.m, app: s.app, t: 0, from: s.m.position.clone(), way: 'out', x: clamp(s.m.position.x * .55 + rand(-.3, .3), -1.35, 1.35), spin: rand(-5, 5) }); sent++; on.fall(s.app);
    const next = queue.shift(); if (next) seat(i, next, .5);
  }
  function hatch(f) { // out in the open now: a body of its own, with the phone's own speed added
    const p = new Vector3(), q = new Quaternion(); scene.attach(f.m); f.m.getWorldPosition(p); f.m.getWorldQuaternion(q); f.m.scale.setScalar(1);
    const k = T * .36, at = (x, y) => new Vector3(x, y, 0).applyQuaternion(q).add(p), c = (x, y, r = .17) => { const w2 = (1 - y / k) / 2, d = x / k / 2; return [(1 - w2) / 2 - d, (1 - w2) / 2 + d, w2, r]; };
    const body = world.add([at(-k, k), at(k, k), at(0, -k)], new Vector3(clamp(vel.x * .12, -2, 2) + rand(-1.5, 1.5), -5 + clamp(vel.y * .1, -2, 2), rand(-1, 2.2)), new Vector3(rand(-7, 7), rand(-4, 4), rand(-7, 7)), [c(-.24, .24), c(.24, .24), c(-.24, -.24), c(.24, -.24), c(0, 0, .2)], f.m);
    floor.push({ m: f.m, app: f.app, body }); while (floor.length > MAX_FLOOR) { const old = floor.shift(); world.remove(old.body); forget(old.m); }
  }
  function back(id) { // from the pile, or from nowhere if it isn't there, up and into the phone again
    const i = floor.findIndex(f => f.app.id === id); if (i < 0) return false;
    const f = floor[i]; floor.splice(i, 1); world.remove(f.body); let free = slots.findIndex(s => !s); if (free < 0) free = slots.findIndex(s => s.app.kind === 'keep'); if (slots[free]) { forget(slots[free].m); slots[free] = null; }
    phone.attach(f.m); f.app.kind = 'keep'; flying.push({ m: f.m, app: f.app, t: 0, from: f.m.position.clone(), q: f.m.quaternion.clone(), way: 'in', slot: free }); slots[free] = null; return true;
  }

  // holding it
  const ray = new Raycaster(), sheet = new Plane(new Vector3(0, 0, 1), 0), at = new Vector2(), hit = new Vector3();
  const cast = e => { const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera); };
  canvas.addEventListener('pointerdown', e => {
    cast(e); const piece = ray.intersectObjects(floor.map(f => f.m), false)[0]; if (piece) { on.pick(piece.object.userData.app); return; }
    if (!ray.intersectObject(glass, false)[0] && !ray.intersectObject(frame, false)[0]) return;
    ray.ray.intersectPlane(sheet, hit); held = { id: e.pointerId, dx: phone.position.x - hit.x, dy: phone.position.y - hit.y, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { /* already let go */ } canvas.style.cursor = 'grabbing'; on.touch();
  });
  canvas.addEventListener('pointermove', e => {
    cast(e); if (ray.ray.intersectPlane(front, gaze)) seenAt = time; if (held?.id === e.pointerId) { if (ray.ray.intersectPlane(sheet, hit)) aim.set(clamp(hit.x + held.dx, home.x - 4.5, home.x + 4.5), clamp(hit.y + held.dy, home.y - 1.6, home.y + 3), 0); return; }
    if (e.pointerType === 'mouse') { const f = ray.intersectObjects(floor.map(f => f.m), false)[0]?.object.userData.app; canvas.style.cursor = f ? 'pointer' : ray.intersectObject(glass, false)[0] ? 'grab' : ''; on.hover(f || null, e); spin.set(at.x * .16, -at.y * .07); }
  });
  const drop = e => { if (held?.id === e.pointerId) { held = null; canvas.style.cursor = ''; } }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('pointerleave', () => on.hover(null));

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === size.x && h === size.y)) return; size.set(w, h); renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(w, h, false);
    wide = !matchMedia('(max-width:1000px),(max-aspect-ratio:1/1)').matches; [bounds[0], bounds[1]] = wide ? [-5.4, 4.2] : [-4.1, 4.1]; camera.aspect = w / h; camera.fov = 26; home.set(0, wide ? 1.5 : 1.7, 0); if (!held) aim.copy(home); if (!pos.lengthSq()) pos.copy(home);
    far = Math.max(wide ? 36 : 51, 5 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    wide ? camera.setViewOffset(w, h, -w * .06, 0, w, h) : camera.clearViewOffset(); camera.updateProjectionMatrix();
  }

  function place() { // close up while there are eyes to look into, further back when things start to fall
    const k = close * close * (3 - 2 * close), near = wide ? 25.5 : far * .86, d = far + (near - far) * k, up = .27 - .17 * k; camera.position.set(0, d * up + home.y * k, d * Math.sqrt(1 - up * up)); camera.lookAt(0, (wide ? -.6 : -1.1) * (1 - k) + (home.y - (wide ? .1 : .5)) * k, 0);
  }

  const q1 = new Quaternion(), e1 = new Euler(), v1 = new Vector3(), v2 = new Vector3(); let time = 0;
  function step(dt) {
    time += dt; if (auto > 0) { auto -= dt; const k = Math.min(1, auto * 2) * (still ? .35 : 1); aim.set(home.x + Math.sin(time * 21) * 1.5 * k, home.y + .5 + Math.sin(time * 33 + 1) * .7 * k, 0); if (auto <= 0) aim.copy(home); }
    else if (!held) aim.lerp(home, 1 - Math.exp(-6 * dt));
    was.copy(vel); const stiff = held || auto > 0 ? 420 : 90, slow = held || auto > 0 ? 26 : 11; vel.addScaledVector(v1.subVectors(aim, pos), stiff * dt).multiplyScalar(Math.exp(-slow * dt)); pos.addScaledVector(vel, dt);
    acc.subVectors(vel, was).divideScalar(dt || 1); const force = Math.min(260, acc.length()); rattle = damp(rattle, force / 120, 9, dt);
    tiltV.x += (-vel.x * .03 - tilt.x * 6) * dt * 14; tiltV.y += (vel.y * .018 - tilt.y * 6) * dt * 14; tiltV.multiplyScalar(Math.exp(-6 * dt)); tilt.addScaledVector(tiltV, dt);
    const idle = still ? 0 : Math.sin(time * .9) * .025; phone.position.copy(pos); phone.position.y += idle * 3; phone.rotation.set(-.2 + clamp(tilt.y, -.35, .35) + spin.y, -.26 + spin.x + idle, clamp(tilt.x, -.6, .6));
    open = damp(open, wantOpen ? 1 : 0, 7, dt); chute.rotation.x = open * 1.9 + (wantOpen ? rattle * .15 * Math.sin(time * 40) : 0);

    close = damp(close, armed || floor.length || flying.length ? 0 : 1, 2.4, dt); place(); stare.lerp(time - seenAt < 4 ? gaze : camera.position, 1 - Math.exp(-9 * dt)); beam = damp(beam, scanning ? 1 : 0, 5, dt); light.visible = glow.visible = beam > .02; light.position.y = glow.position.y = Math.sin(time * 1.7) * (H / 2 - .9); light.material.opacity = beam * .95; glow.material.opacity = beam * .13;
    gap -= dt; let first = -1;
    for (let i = 0; i < SLOTS; i++) {
      const s = slots[i]; if (!s) continue; s.in += dt; const grow = clamp(s.in * 3.2, 0, 1); s.m.scale.setScalar(Math.max(.001, grow < 1 ? 1 - Math.pow(1 - grow, 3) * (1 - grow * .4) : 1));
      s.v.x += (-acc.x * .055 - s.off.x * 260) * dt; s.v.y += (-acc.y * .055 - s.off.y * 260) * dt; s.v.multiplyScalar(Math.exp(-7 * dt)); s.off.addScaledVector(s.v, dt);
      const loose = s.app.kind === 'junk' && armed ? 1 - clamp(s.grip, 0, 1) : 0, most = .06 + loose * .1; for (const k of ['x', 'y']) if (Math.abs(s.off[k]) > most) { s.off[k] = Math.sign(s.off[k]) * most; s.v[k] *= -.5; if (force > 60) on.knock(.15 * Math.min(1, force / 160)); }
      s.turnV += (-s.off.x * 90 - s.turn * 120 + (i % 2 ? 1 : -1) * rattle * 26 * (.3 + loose)) * dt; s.turnV *= Math.exp(-6 * dt); s.turn += s.turnV * dt; slotAt(i, s.m.position).add(s.off); s.m.rotation.set(0, 0, s.turn + loose * .25 * (i % 2 ? 1 : -1)); watch(s.m, i, dt);
      if (s.app.kind === 'junk' && armed && s.in > .4) { s.grip -= Math.max(0, force - 35) * dt * .016; if (s.grip <= 0 && (first < 0 || s.grip < slots[first].grip)) first = i; }
    }
    if (first >= 0 && gap <= 0 && open > .7) { letGo(first); gap = Math.max(.05, .13 - sent * .002); if (!junkLeft()) on.empty(); }

    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt;
      if (f.way === 'out') { const a = Math.min(1, f.t / .16), fall = Math.max(0, f.t - .1); f.m.position.set(f.from.x + (f.x - f.from.x) * Math.min(1, f.t * 2.6), f.from.y - 17 * fall * fall - fall * 2, f.from.z + (D / 2 - .2 - f.from.z) * a); f.m.rotation.set(0, 0, f.spin * fall); if (f.m.position.y < -H / 2 - .25) { flying.splice(i, 1); hatch(f); on.knock(.5); } }
      else { const t = Math.min(1, f.t / .75), k = t * t * (3 - 2 * t); slotAt(f.slot, v2); f.m.position.lerpVectors(f.from, v2, k); f.m.position.z += Math.sin(t * Math.PI) * 3.2; f.m.position.y += Math.sin(t * Math.PI) * 1.4; f.m.quaternion.slerpQuaternions(f.q, q1.identity(), k); if (t >= 1) { flying.splice(i, 1); forget(f.m); seat(f.slot, f.app); slots[f.slot].in = .3; on.knock(.8); } }
    }
    world.step(Math.min(dt, 1 / 40)); for (const f of floor) { world.pose(f.body, -T * .36, f.m.position, f.m.quaternion); if (f.body.hit > 2.5) on.knock(Math.min(1, f.body.hit / 14)); }
  }
  const junkLeft = () => queue.length + slots.reduce((n, s) => n + (s?.app.kind === 'junk'), 0);

  let last = 0, live = true, pace = 16; const frameAt = t => { if (!live) return; requestAnimationFrame(frameAt); const gone = t - last || 16, dt = Math.min(.05, gone / 1000); last = t;
    if (gone < 250) pace += (gone - pace) * .03; if (pace > 34 && sharp > .75) { sharp = sharp > 1 && devicePixelRatio > 1 ? 1 : .75; if (sharp < 1) sun.castShadow = false; pace = 16; size.set(0, 0); } // too slow for this computer: fewer pixels first, then no shadows
    if (document.hidden) return; resize(); for (let left = dt; left > 0; left -= .0125) step(Math.min(left, .0125)); renderer.render(scene, camera); }; requestAnimationFrame(frameAt);
  return {
    fill, set, back, look, shut(yes) { if (yes && !asleep) sleptAt = time; asleep = yes; }, only(name) { only = name; }, scan(yes) { scanning = yes; }, eyes: () => slots.reduce((n, s) => n + (s?.m.userData.eyes.filter(e => e.userData.open > .5).length || 0), 0), left: junkLeft, has: id => slots.some(s => s?.app.id === id) || queue.some(a => a.id === id),
    arm(yes) { armed = yes; wantOpen = yes; }, shake(seconds = 2.6) { auto = seconds; },
    jolt(x, y) { if (held) return; vel.x += x; vel.y += y; }, // a real shake, from the sensor of the phone this page is open on
    floor: () => floor.map(f => f.app.id), step, draw: () => { resize(); renderer.render(scene, camera); }, stop: () => { live = false; },
  };
}
