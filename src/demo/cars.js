/**
 * demo — parked vehicles.
 *
 * The traffic module owns everything that moves; this is the static population that fills off-street
 * car parks, loading bays and the port apron, so a downtown block reads as used rather than empty.
 * Three silhouettes (hatch, estate, van) with a per-instance paint tint, all merged into the demo's
 * shared paint/glass/metal meshes, so a hundred cars cost no extra draw calls.
 *
 * cityStyle awareness: `addParkedCar` takes an optional trailing `cityStyle` argument, threaded
 * through from `world.cityStyle` by both callers (DistrictGround.js, Infrastructure.js). FUNC-1
 * (Chinese) added a style-keyed paint palette plus a style-keyed two-wheeler share — a Chinese
 * street's "parked car" slot is a scooter/e-bike more often than not; UX-2 (German) added a
 * style-keyed hatchback/van silhouette split. Add a new style to the same tables/branches rather
 * than inventing a parallel mechanism.
 *
 * cityEra awareness (FUNC-2): `addParkedCar` also takes a trailing `cityEra` argument. Without it,
 * this file's static "parking lot filler" would be the one visibly anachronistic leftover in an
 * otherwise motor-vehicle-free german-historic/american-historic street — TrafficSim/VehicleModels
 * cover the *moving* fleet for that axis, but this module (parked decoration, not simulated
 * traffic) is a separate code path those changes don't touch on their own. `'historic'` for the
 * german/american styles swaps the whole car/scooter slot for a parked wagon (addParkedWagon
 * below) — built from this file's own box/cyl primitives rather than reusing
 * traffic/VehicleModels.js's shell builders, which target a different geometry pipeline
 * (BufferGeometry for the instanced traffic renderer, not this file's merged-mesh `props` bucket).
 */
import { box, cyl, at, lin } from './gfx.js';

const PAINT = [
  '#b9bcc0', '#8d9096', '#2f3338', '#6d2e2a', '#26405c', '#4a5a45',
  '#a89a86', '#d8d5cf', '#3c3f46', '#7a6a58', '#1f4a58', '#8a2f2f',
].map(lin);
/** Chinese fleet skews harder neutral (white/silver/black) than the American default, with a
 *  couple of taxi-coded accents (teal/green) instead of the American set's warm browns/reds. */
const PAINT_CHINESE = [
  '#e7e8e6', '#c7c9c8', '#9a9c9d', '#2a2c2e', '#1c1d1f', '#3d4a55',
  '#c8ccce', '#5a5f63', '#0f7a6c', '#2e6b3a', '#1f4a58', '#8a2f2f',
].map(lin);
const PAINT_BY_STYLE = { american: PAINT, german: PAINT, chinese: PAINT_CHINESE };
/** Scooter/e-bike paint — bright, cheap enamel colours rather than the car fleet's automotive palette. */
const SCOOTER_PAINT = ['#c23a2e', '#1f66c2', '#242424', '#e0ac00', '#2f7d3f', '#8a8f93'].map(lin);
/** Two-wheeler share of the "parked car" slot, by cityStyle. A Chinese street reads as dominated by
 *  scooters/e-bikes (FUNC-1); American/German stay near the small baseline every fleet carries. */
const SCOOTER_SHARE = { american: 0.03, german: 0.04, chinese: 0.55 };
const GLASS = lin('#171c22');
const TYRE = lin('#141416');
const TRIM = lin('#2a2c30');

/** local (along, across) offset → world delta for a body rotated by `yaw` (long axis = local +X). */
const off = (yaw, a, c) => ({ dx: Math.cos(yaw) * a + Math.sin(yaw) * c, dz: -Math.sin(yaw) * a + Math.cos(yaw) * c });

function wheel(b, x, y, z, yaw, a, c, r, w) {
  const g = cyl(r, r, w, 5, 1.2, TYRE);
  g.rotateX(Math.PI / 2);            // axle along local Z (across the body)
  const o = off(yaw, a, c);
  b.push('metal', at(g, x + o.dx, y + r, z + o.dz, yaw));
}

/** A parked scooter / e-bike: footboard, front leg-shield with a headlamp, handlebar + mirrors,
 *  a seat over the rear wheel, mudguards and — on about half of them — a delivery box on the rack,
 *  the fleet a Chinese street mixes in far more heavily than the American/German recipes do. */
function addParkedScooter(b, rng, x, y, z, yaw) {
  const paint = SCOOTER_PAINT[(rng() * SCOOTER_PAINT.length) | 0];
  const L = 1.85, wheelR = 0.26;
  b.push('paint', at(box(L * 0.55, 0.12, 0.32, 1.0, paint), x, y + wheelR * 0.85, z, yaw));   // footboard
  const seatO = off(yaw, -L * 0.30, 0);
  b.push('paint', at(box(0.60, 0.16, 0.36, 1.0, [0.12, 0.12, 0.13]), x + seatO.dx, y + wheelR * 1.55, z + seatO.dz, yaw)); // seat
  const frontO = off(yaw, L * 0.36, 0);
  b.push('paint', at(box(0.10, 0.55, 0.42, 1.0, paint), x + frontO.dx, y + wheelR + 0.30, z + frontO.dz, yaw));           // leg-shield
  b.push('glass', at(box(0.05, 0.10, 0.10, 1, GLASS), x + frontO.dx + Math.cos(yaw) * 0.06, y + wheelR + 0.50, z + frontO.dz - Math.sin(yaw) * 0.06, yaw)); // headlamp
  b.push('metal', at(box(0.06, 0.06, 0.62, 1, TRIM), x + frontO.dx, y + wheelR + 0.62, z + frontO.dz, yaw));              // handlebar
  if (rng() < 0.5) {   // rear delivery box — the ubiquitous Chinese e-bike accessory
    const rearO = off(yaw, -L * 0.46, 0);
    b.push('paint', at(box(0.40, 0.40, 0.40, 1, [0.16, 0.32, 0.55]), x + rearO.dx, y + wheelR * 1.65 + 0.20, z + rearO.dz, yaw));
  }
  wheel(b, x, y, z, yaw, L * 0.36, 0, wheelR, 0.09);
  wheel(b, x, y, z, yaw, -L * 0.36, 0, wheelR, 0.09);
}

/** A parked wagon with a resting horse — the historic-era stand-in for the whole car/scooter slot
 *  (FUNC-2, german-historic / american-historic). Kept deliberately simple: a plank bed, low side
 *  rails, two wheels and a boxy resting horse, using only this file's own box/wheel primitives. */
function addParkedWagon(b, rng, x, y, z, yaw) {
  const WOOD = lin('#5c4128'), WOOD_DK = lin('#3c2c1c'), HORSE = lin('#4a3323');
  const L = 2.8 + rng() * 1.2, W = 1.5, wheelR = 0.40;
  const bedY = y + wheelR * 1.05;
  b.push('paint', at(box(L, 0.10, W, 1.0, WOOD), x, bedY, z, yaw));                                   // bed floor
  for (const sc of [-1, 1]) {
    const so = off(yaw, 0, W * 0.48 * sc);
    b.push('metal', at(box(L, 0.32, 0.05, 1.0, WOOD_DK), x + so.dx, bedY + 0.20, z + so.dz, yaw));    // side rails
  }
  for (const sa of [-1, 1]) wheel(b, x, y, z, yaw, L * 0.26 * sa, W * 0.5 + 0.06, wheelR, 0.10);
  const ho = off(yaw, L * 0.5 + 1.05, 0);
  b.push('paint', at(box(1.5, 0.62, 0.42, 1.0, HORSE), x + ho.dx, y + 0.62, z + ho.dz, yaw));         // horse body, resting
}

/**
 * @param {*} b     geometry bucket
 * @param {*} rng   seeded rng
 * @param {number} x,y,z ground contact point
 * @param {number} yaw   heading (long axis = local +X)
 * @param {string} [cityStyle] world.cityStyle — 'chinese' swaps a share of the slot for a parked
 *   scooter/e-bike and skews the paint palette (FUNC-1); 'german' shifts the car silhouette split
 *   toward more small hatchbacks and fewer vans, matching the live traffic sim's fleet-mix override
 *   (UX-2). Defaults to 'american'.
 * @param {string} [cityEra] world.cityEra — 'historic' for 'german'/'american' replaces the whole
 *   car/scooter slot with a parked wagon (FUNC-2); every other style/era combination is unaffected.
 *   Defaults to 'modern'.
 */
export function addParkedCar(b, rng, x, y, z, yaw, cityStyle = 'american', cityEra = 'modern') {
  if (cityEra === 'historic' && (cityStyle === 'german' || cityStyle === 'american')) { addParkedWagon(b, rng, x, y, z, yaw); return; }
  if (rng() < (SCOOTER_SHARE[cityStyle] ?? SCOOTER_SHARE.american)) { addParkedScooter(b, rng, x, y, z, yaw); return; }
  const paint = (PAINT_BY_STYLE[cityStyle] || PAINT)[(rng() * (PAINT_BY_STYLE[cityStyle] || PAINT).length) | 0];
  const kind = rng();
  const hatchCut = cityStyle === 'german' ? 0.55 : 0.4;   // more hatch, less van in German cities
  const vanCut = cityStyle === 'german' ? 0.90 : 0.75;
  const L = kind < hatchCut ? 3.9 : kind < vanCut ? 4.55 : 5.1;   // hatch / estate / van
  const W = kind < vanCut ? 1.8 : 2.0;
  const bodyH = kind < vanCut ? 0.72 : 0.95;
  const wheelR = 0.33;
  const sill = wheelR + 0.14;

  b.push('paint', at(box(L, bodyH, W, 2.2, paint), x, y + sill + bodyH / 2, z, yaw));
  const cabL = kind < hatchCut ? L * 0.46 : kind < vanCut ? L * 0.52 : L * 0.72;
  const cabH = kind < vanCut ? 0.62 : 0.98;
  const cabA = kind < vanCut ? -L * 0.06 : L * 0.04;
  const o = off(yaw, cabA, 0);
  b.push('glass', at(box(cabL, cabH, W * 0.9, 2, GLASS), x + o.dx, y + sill + bodyH + cabH / 2, z + o.dz, yaw));
  b.push('paint', at(box(cabL * 0.94, 0.1, W * 0.88, 2, paint), x + o.dx, y + sill + bodyH + cabH, z + o.dz, yaw));
  for (const sa of [-1, 1]) for (const sc of [-1, 1]) wheel(b, x, y, z, yaw, L * 0.31 * sa, W * 0.46 * sc, wheelR, 0.22);
}

/** A box truck / lorry for the industrial estate and the port. */
export function addTruck(b, rng, x, y, z, yaw) {
  const paint = PAINT[(rng() * PAINT.length) | 0];
  const boxL = 7.5 + rng() * 3;
  const cab = off(yaw, 0, 0), win = off(yaw, 1.3, 0), body = off(yaw, -(boxL / 2 + 1.4), 0);
  b.push('paint', at(box(2.6, 1.9, 2.35, 2, paint), x + cab.dx, y + 1.35, z + cab.dz, yaw));
  b.push('glass', at(box(0.14, 0.85, 2.1, 2, GLASS), x + win.dx, y + 1.92, z + win.dz, yaw));
  b.push('paint', at(box(boxL, 2.7, 2.5, 2.4, lin('#c8c5bc')), x + body.dx, y + 1.95, z + body.dz, yaw));
  const chassis = off(yaw, -boxL * 0.45, 0);
  b.push('metal', at(box(boxL + 3.0, 0.34, 2.3, 2, TRIM), x + chassis.dx, y + 0.62, z + chassis.dz, yaw));
  for (const a of [1.15, -1.9, -boxL * 0.72]) for (const sc of [-1, 1]) wheel(b, x, y, z, yaw, a, 1.05 * sc, 0.5, 0.3);
}
