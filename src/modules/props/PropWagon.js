/**
 * props — parked wagon with a resting horse (german-historic / american-historic).
 *
 * A box-based static prop, the same shape family as PropDressing.js's simple furniture rather than
 * PropCar.js's lofted car shell — a flatbed cart has no compound curves worth a loft pipeline.
 * Mirrors `src/demo/cars.js`'s `addParkedWagon()` (that file's own static equivalent of this one):
 * a plank bed, low side rails, two wheels, and a boxy resting horse standing beside the shafts — one
 * simple kind, not the live traffic sim's two-kind `wagon`/`cart` split (VehicleModels.js), since a
 * parked/decorative prop doesn't need the spawn-mix variety a moving fleet does. Reuses the existing
 * `wood_slat`/`post_metal` materials PropAssets.js already registers for fences/sheds — no new
 * material needed.
 *
 * Local frame: origin on the ground between the wheels, +Z = forward, +Y up, +X right (same
 * convention as PropCar.js). Returns { matKey: BufferGeometry } like every other builder in
 * PropGeometry.js/PropCar.js.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function at(g, x, y, z, ry = 0) {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

/** Build one parked wagon with a resting horse. */
export function makeWagon() {
  const L = 3.2, W = 1.5, wheelR = 0.40, bedY = wheelR * 1.05;
  const parts = [];

  parts.push(['wood_slat', at(box(L, 0.10, W), 0, bedY, 0)]);                                   // bed floor
  for (const sc of [-1, 1]) {
    parts.push(['wood_slat', at(box(L, 0.32, 0.05), 0, bedY + 0.20, sc * W * 0.48)]);           // side rail
  }

  const axF = L * 0.26, axR = -L * 0.26;
  for (const sx of [-1, 1]) {
    for (const az of [axF, axR]) {
      const r = wheelR;
      const tyre = new THREE.CylinderGeometry(r, r, 0.10, 12, 1);
      tyre.rotateZ(Math.PI / 2);
      parts.push(['post_metal', at(tyre, sx * (W * 0.5 + 0.03), r, az)]);                        // iron-shod rim
      const hub = new THREE.CylinderGeometry(r * 0.18, r * 0.18, 0.13, 8, 1);
      hub.rotateZ(Math.PI / 2);
      parts.push(['fence_metal', at(hub, sx * (W * 0.5 + 0.03), r, az)]);                         // hub
    }
  }

  // resting horse, standing ahead of the bed beside the (unmodelled) shafts
  const hz = L * 0.5 + 1.05;
  parts.push(['wood_slat', at(box(1.5, 0.62, 0.42), 0, 0.62, hz)]);                              // body

  const byMat = new Map();
  for (const [m, g] of parts) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    for (const key of Object.keys(geo.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'uv') geo.deleteAttribute(key);
    if (!byMat.has(m)) byMat.set(m, []);
    byMat.get(m).push(geo);
  }
  const out = {};
  for (const [m, list] of byMat) {
    const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
    g.computeBoundingSphere();
    out[m] = g;
  }
  return out;
}
