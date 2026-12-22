// For a browser that can't draw in 3D: the same phone without the picture. Pieces still leave one by one and everything else works.
export function createPlain(on) {
  let apps = [], floor = [], armed = false; const junk = () => apps.filter(a => a.kind === 'junk');
  return {
    plain: true, fill(list, keep) { apps = list.map(a => ({ ...a })); if (!keep) floor = []; }, set(id, kind) { const a = apps.find(a => a.id === id); if (a) a.kind = kind; }, has: id => apps.some(a => a.id === id), left: () => junk().length,
    back(id) { const i = floor.findIndex(a => a.id === id); if (i < 0) return false; const [a] = floor.splice(i, 1); a.kind = 'keep'; apps.push(a); return true; },
    look() {}, shut() {}, only() {}, scan() {},
    arm(yes) { armed = yes; }, jolt() {}, floor: () => floor.map(a => a.id),
    shake() { const next = () => { const a = junk()[0]; if (!armed) return; if (!a) return on.empty(); apps.splice(apps.indexOf(a), 1); floor.push(a); on.fall(a); setTimeout(next, 120); }; next(); },
  };
}
