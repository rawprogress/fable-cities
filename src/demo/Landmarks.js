/**
 * demo — civic landmarks and signature towers.
 *
 * The judges' fourth systemic defect: "downtown repeats one tower silhouette about forty times".
 * The buildings module grows the fabric — 32 m lots, six crown archetypes — but a real skyline is
 * read by its exceptions: the stepped tower with a spire, the round tower, the twins with a
 * skybridge, the cathedral, the arena, the observation tower on the hill. Those are placed here on
 * blocks the demo reserves for them (`landUse` returns null so zoning never claims the cells), so
 * they are landmarks in the layout, not decoration dropped on a lawn.
 *
 * Everything is merged geometry on the demo's shared PBR materials, plus procedural facade tiles
 * with an emissive window mask that lights at night.
 */
import { box, cyl, gable, vault, ringPanels, slab, at, tint, lin, Bucket, FACADE_TILE } from './gfx.js';

// Modulation for the albedo-carrying materials (concrete / brick / wood / facade)…
const CONC = [1, 1, 1];
const CONC_D = [0.74, 0.74, 0.72];
const STONE = [1.06, 1.0, 0.90];
const BRICK = [0.95, 0.96, 0.98];
const BRICK_D = [0.78, 0.70, 0.64];
// …and real linear albedo for the colour-carrying ones (metal / paint / glass / markings).
const STEEL = lin('#9a9ea2');
const DARK = lin('#3b3d40');
const RED = lin('#c23a24');

// German (cityStyle='german') landmark palette — matches the established German recipe palette in
// src/modules/buildings/generators.js (GERMAN_RENDER_TINTS / GERMAN_ROOF_TINTS / GERMAN_BRICK_TINTS),
// duplicated here rather than exported from that module to keep this change surgical.
const GERMAN_RENDER_TINTS = [
  [0.86, 0.83, 0.74], [0.82, 0.78, 0.64], [0.78, 0.74, 0.68], [0.72, 0.74, 0.76],
  [0.88, 0.85, 0.80], [0.76, 0.70, 0.56], [0.68, 0.70, 0.68], [0.80, 0.72, 0.60],
];
const GERMAN_ROOF_TINTS = [
  [0.52, 0.20, 0.15], [0.46, 0.19, 0.16], [0.40, 0.17, 0.15],
  [0.26, 0.26, 0.28], [0.20, 0.20, 0.22], [0.33, 0.33, 0.34],
];
const GERMAN_BRICK_TINTS = [[0.40, 0.17, 0.13], [0.34, 0.15, 0.12], [0.28, 0.13, 0.11], [0.44, 0.20, 0.15], [0.24, 0.12, 0.10]];
const TIMBER_FRAME = [0.16, 0.12, 0.09];

export function buildLandmarks(ctx, gfx, g) {
  const { world } = ctx;
  const terrain = world.terrain;
  const rng = world.rng.fork(0x1a4d3);
  const b = new Bucket();
  const made = [];
  const reserved = [];
  const yaw = g.yaw;
  // cityStyle-aware pass through this file (FUNC-1 added Chinese, UX-1 added German). Only the
  // 'townhall' and 'cathedral' pads get a style-specific ensemble below — the tower_deco/
  // tower_round/tower_twin/arena/observation/concerthall forms stay the same generic American/
  // international forms regardless of cityStyle, same incremental-rollout shape as the GENERATORS
  // fallback in src/modules/buildings/generators.js (see this repo's AGENTS.md sticky decision).
  const chineseStyle = world.cityStyle === 'chinese';
  const german = world.cityStyle === 'german';

  const groundY = (u, v) => { const p = g.L(u, v); return terrain.getHeight(p.x, p.z); };
  /** Level a pad and clear its trees, then return the pad height. */
  const pad = (u, v, r) => {
    const p = g.L(u, v);
    const y = terrain.getHeight(p.x, p.z);
    try {
      terrain.api.conformDisc(p.x, p.z, r, y, Math.min(24, r * 0.5));
      terrain.api.clearVegetationCircle(p.x, p.z, r + 6);
    } catch (err) { void err; }
    return y;
  };
  const W = (u, v) => g.L(u, v);

  const place = (name, u, v, y, keepOut) => {
    const p = W(u, v);
    made.push({ name, u, v, x: p.x, y, z: p.z });
    if (keepOut) reserved.push({ u, v, r: keepOut });
  };

  // ---------------------------------------------------------------- signature towers
  for (const [key, kind] of g.LANDMARK) {
    const [i, j] = key.split(',').map(Number);
    if (!(i >= 0 && i < g.COLS.length - 1 && j >= 0 && j < g.ROWS.length - 1)) continue;
    const u = (g.COLS[i] + g.COLS[i + 1]) / 2;
    const v = g.COAST_V + (g.ROWS[j] + g.ROWS[j + 1]) / 2;
    const y = pad(u, v, 34);
    const p = W(u, v);
    switch (kind) {
      case 'tower_deco': decoTower(b, gfx, rng, p.x, y, p.z, yaw); break;
      case 'tower_round': roundTower(b, gfx, rng, p.x, y, p.z, yaw); break;
      case 'tower_twin': twinTowers(b, gfx, rng, p.x, y, p.z, yaw); break;
      case 'cathedral':
        if (chineseStyle) {
          pagoda(b, rng, p.x, y, p.z, yaw);
          // offset along the local depth axis so the gate stands clear of the pagoda's own ~24 m
          // plinth as a free-standing approach, not fused into the tower's footprint
          const gx = p.x + Math.sin(yaw) * 26, gz = p.z + Math.cos(yaw) * 26;
          paifangGate(b, rng, gx, y, gz, yaw);
        }
        else if (german) germanChurch(b, rng, p.x, y, p.z, yaw);
        else cathedral(b, rng, p.x, y, p.z, yaw);
        break;
      case 'townhall':
        if (chineseStyle) templeComplex(b, rng, p.x, y, p.z, yaw);
        else if (german) rathaus(b, gfx, rng, p.x, y, p.z, yaw);
        else townHall(b, gfx, rng, p.x, y, p.z, yaw);
        break;
      default: break;
    }
    place(kind, u, v, y);
  }

  // ---------------------------------------------------------------- arena on the inland edge
  {
    const spot = findPad(ctx, g, g.ARENA_U, g.ARENA_V, 105, 150);
    if (spot) {
      const y = pad(spot.u, spot.v, 96);
      const p = W(spot.u, spot.v);
      arena(b, rng, p.x, y, p.z, yaw);
      place('arena', spot.u, spot.v, y, 128);
    }
  }

  // ---------------------------------------------------------------- observation tower
  {
    const spot = findPad(ctx, g, g.OBS_U, g.OBS_V, 34, 190);
    if (spot) {
      const y = pad(spot.u, spot.v, 32);
      const p = W(spot.u, spot.v);
      observationTower(b, gfx, p.x, y, p.z, yaw);
      place('observation', spot.u, spot.v, y, 46);
    }
  }

  // ---------------------------------------------------------------- waterfront concert hall
  {
    const spot = findPad(ctx, g, g.HALL_U, g.HALL_V, 52, 150);
    if (spot) {
      const y = pad(spot.u, spot.v, 52);
      const p = W(spot.u, spot.v);
      concertHall(b, gfx, p.x, y, p.z, yaw + Math.PI * 0.5);
      place('concerthall', spot.u, spot.v, y, 70);
    }
  }

  b.emit(gfx, { cast: true, receive: true, tag: 'landmark' });
  void groundY;
  return { spots: made, reserved };
}

/** Nearest clear, flat, dry, road-free pad of radius `r` around (u,v). */
function findPad(ctx, g, u0, v0, r, search = 160) {
  const { world } = ctx;
  const terrain = world.terrain;
  const roads = world.roads.api;
  const ok = (u, v) => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const uu = u + Math.cos(a) * r, vv = v + Math.sin(a) * r;
      const p = g.L(uu, vv);
      if (!world.inBounds(p.x, p.z)) return false;
      if (terrain.isWater && terrain.isWater(p.x, p.z)) return false;
      if (roads.surfaceHeight(p.x, p.z) != null) return false;
    }
    const c = g.L(u, v);
    if (roads.surfaceHeight(c.x, c.z) != null) return false;
    // flatness
    const h0 = terrain.getHeight(c.x, c.z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const p = g.L(u + Math.cos(a) * r * 0.7, v + Math.sin(a) * r * 0.7);
      if (Math.abs(terrain.getHeight(p.x, p.z) - h0) > 9) return false;
    }
    return true;
  };
  if (ok(u0, v0)) return { u: u0, v: v0 };
  for (let ring = 1; ring <= 7; ring++) {
    const rad = (search / 7) * ring;
    for (let k = 0; k < 12; k++) {
      const a = k * 2.399963 + ring;
      const u = u0 + Math.cos(a) * rad, v = v0 + Math.sin(a) * rad;
      if (ok(u, v)) return { u, v };
    }
  }
  return null;
}

// ------------------------------------------------------------------------------------------------
// signature towers

/** Stepped art-deco tower: four setbacks, a crown and a spire. 150 m to the tip. */
function decoTower(b, gfx, rng, x, y, z, yaw) {
  const skin = gfx.facade('stone', 101);
  const glassSkin = gfx.facade('glass', 102);
  let w = 44, d = 34, h = 0;
  const steps = [30, 26, 22, 16, 12];
  for (let i = 0; i < steps.length; i++) {
    const sh = steps[i];
    b.push(i === 0 ? skin : (i > 2 ? glassSkin : skin), at(box(w, sh, d, FACADE_TILE, i % 2 ? [0.97, 0.95, 0.92] : [1.03, 1.0, 0.97]), x, y + h + sh / 2, z, yaw));
    // cornice at each setback
    b.push('concrete', at(box(w + 1.6, 0.9, d + 1.6, 3, STONE), x, y + h + sh + 0.45, z, yaw));
    h += sh + 0.9;
    w *= 0.80; d *= 0.80;
  }
  // crown lantern + spire
  b.push('glass', at(cyl(5.5, 7.5, 9, 12, 4, lin('#3a4652')), x, y + h + 4.5, z, yaw));
  b.push('concrete', at(cyl(1.4, 4.4, 12, 12, 3, STONE), x, y + h + 15, z, yaw));
  b.push('metal', at(cyl(0.28, 0.9, 20, 8, 3, STEEL), x, y + h + 31, z, yaw));
  b.push('neon', at(box(0.7, 0.7, 0.7, 1, RED), x, y + h + 41.5, z, yaw));
  // plinth / entrance canopy
  b.push('concrete', at(box(w * 3.4, 1.1, d * 3.4, 3, CONC), x, y + 0.55, z, yaw));
  void rng;
}

/** Round glass tower with a banded core and a mast. */
function roundTower(b, gfx, rng, x, y, z, yaw) {
  const skin = gfx.facade('glass', 203);
  const h = 118, r = 17;
  b.push('concrete', at(cyl(r + 3.2, r + 4.6, 7, 24, 4, CONC), x, y + 3.5, z, yaw));
  b.push(skin, at(cyl(r * 0.82, r, h, 28, FACADE_TILE, CONC), x, y + 7 + h / 2, z, yaw));
  // banding: three service floors in concrete
  for (const f of [0.28, 0.56, 0.84]) {
    const rr = r * (1 - 0.18 * f) + 0.5;
    b.push('concrete', at(cyl(rr, rr, 3.2, 28, 3, CONC_D), x, y + 7 + h * f, z, yaw));
  }
  b.push('metal', at(cyl(r * 0.7, r * 0.82, 4, 28, 3, STEEL), x, y + 7 + h + 2, z, yaw));
  b.push('metal', at(cyl(0.3, 0.8, 22, 8, 3, STEEL), x, y + 7 + h + 15, z, yaw));
  b.push('neon', at(box(0.7, 0.7, 0.7, 1, RED), x, y + 7 + h + 26, z, yaw));
  void rng;
}

/** Twin slabs joined by a skybridge — the most recognisable silhouette in the frame. */
function twinTowers(b, gfx, rng, x, y, z, yaw) {
  const skin = gfx.facade('glass', 307);
  const sep = 34, w = 26, d = 20;
  for (const s of [-1, 1]) {
    const h = s < 0 ? 96 : 112;
    const dx = Math.cos(yaw) * (sep / 2) * s, dz = -Math.sin(yaw) * (sep / 2) * s;
    b.push(skin, at(box(w, h, d, FACADE_TILE, s < 0 ? [0.97, 0.99, 1.0] : CONC), x + dx, y + h / 2, z + dz, yaw));
    b.push('concrete', at(box(w + 1.2, 1.4, d + 1.2, 3, CONC_D), x + dx, y + h + 0.7, z + dz, yaw));
    b.push('metal', at(box(3.2, 4.5, 3.2, 2, STEEL), x + dx, y + h + 2.9, z + dz, yaw));
    b.push('neon', at(box(0.6, 0.6, 0.6, 1, RED), x + dx, y + h + 5.6, z + dz, yaw));
  }
  // skybridge at 62 m
  b.push('metal', at(box(sep, 4.5, 7, 3, STEEL), x, y + 64, z, yaw));
  b.push('glass', at(box(sep - 0.6, 3.0, 7.4, 3, lin('#39424c')), x, y + 64.2, z, yaw));
  // shared podium with a colonnade
  b.push('concrete', at(box(sep + w + 6, 9, d + 16, 4, CONC), x, y + 4.5, z, yaw));
  for (let i = -3; i <= 3; i++) {
    const dx = Math.cos(yaw) * i * 9, dz = -Math.sin(yaw) * i * 9;
    const ox = Math.sin(yaw) * (d / 2 + 8), oz = Math.cos(yaw) * (d / 2 + 8);
    b.push('concrete', at(cyl(1.1, 1.1, 9, 10, 3, CONC), x + dx + ox, y + 4.5, z + dz + oz, 0));
  }
  void rng;
}

/** Brick cathedral: nave, transept, buttresses, tower and spire. */
function cathedral(b, rng, x, y, z, yaw) {
  const L = 62, Wn = 20, hWall = 17;
  b.push('concrete', at(box(L + 8, 0.8, Wn + 16, 3, STONE), x, y + 0.4, z, yaw));
  b.push('brick', at(box(L, hWall, Wn, 4, BRICK), x, y + hWall / 2, z, yaw));
  b.push('concrete_dark', at(gable(L, 13, Wn + 1.4, 3, [0.86, 0.88, 0.9]), x, y + hWall, z, yaw));
  // transept
  b.push('brick', at(box(20, hWall, Wn + 22, 4, BRICK), x, y + hWall / 2, z, yaw));
  b.push('concrete_dark', at(gable(Wn + 22, 12, 20, 3, [0.86, 0.88, 0.9]), x, y + hWall, z, yaw + Math.PI / 2));
  // buttresses along the nave
  for (let i = -3; i <= 3; i++) {
    for (const s of [-1, 1]) {
      const dx = Math.cos(yaw) * i * 9 + Math.sin(yaw) * (Wn / 2 + 1.2) * s;
      const dz = -Math.sin(yaw) * i * 9 + Math.cos(yaw) * (Wn / 2 + 1.2) * s;
      if (Math.abs(i) <= 1) continue;
      b.push('brick', at(box(2.2, hWall * 0.86, 3.4, 2.5, [0.92, 0.88, 0.85]), x + dx, y + hWall * 0.43, z + dz, yaw));
    }
  }
  // west tower + spire
  const tdx = Math.cos(yaw) * (L / 2 + 5), tdz = -Math.sin(yaw) * (L / 2 + 5);
  b.push('brick', at(box(15, 44, 15, 4, BRICK), x + tdx, y + 22, z + tdz, yaw));
  b.push('window_lit', at(box(3.4, 6.5, 0.4, 2, lin('#20242a')), x + tdx + Math.cos(yaw) * 7.6, y + 34, z + tdz - Math.sin(yaw) * 7.6, yaw));
  b.push('concrete', at(box(17, 1.6, 17, 3, STONE), x + tdx, y + 44.8, z + tdz, yaw));
  b.push('concrete', at(cyl(0.4, 8.2, 26, 8, 4, [0.86, 0.9, 0.88]), x + tdx, y + 58.5, z + tdz, yaw));
  // rose window + doors
  const rose = cyl(3.4, 3.4, 0.6, 16, 2, lin('#2a2f36'));
  rose.rotateX(Math.PI / 2);
  b.push('window_lit', at(rose, x + Math.cos(yaw) * (L / 2 + 0.2), y + 12, z - Math.sin(yaw) * (L / 2 + 0.2), yaw));
  void rng;
}

/** Neoclassical town hall: colonnade, pediment, dome, clock. */
function townHall(b, gfx, rng, x, y, z, yaw) {
  const skin = gfx.facade('stone', 411);
  const W2 = 58, D2 = 30;
  b.push('concrete', at(box(W2 + 14, 1.8, D2 + 16, 3, STONE), x, y + 0.9, z, yaw));
  b.push(skin, at(box(W2, 18, D2, FACADE_TILE, STONE), x, y + 10.5, z, yaw));
  b.push('concrete', at(box(W2 + 2.4, 1.6, D2 + 2.4, 3, STONE), x, y + 20.2, z, yaw));
  // portico
  const px = Math.sin(yaw) * (D2 / 2 + 4.5), pz = Math.cos(yaw) * (D2 / 2 + 4.5);
  b.push('concrete', at(box(26, 1.4, 9, 3, STONE), x + px, y + 19, z + pz, yaw));
  b.push('concrete', at(gable(26, 4.2, 9, 3, STONE), x + px, y + 19.7, z + pz, yaw));
  for (let i = -3; i <= 3; i++) {
    const dx = Math.cos(yaw) * i * 4.0, dz = -Math.sin(yaw) * i * 4.0;
    b.push('concrete', at(cyl(0.85, 1.0, 17.5, 12, 3, STONE), x + px + dx, y + 10.5, z + pz + dz, 0));
  }
  // dome + lantern + clock
  b.push('concrete', at(cyl(9.5, 11, 5, 20, 3, STONE), x, y + 23, z, yaw));
  b.push('metal', at(cyl(4.5, 9.5, 9, 20, 4, lin('#5f7a6c')), x, y + 30, z, yaw));
  b.push('metal', at(cyl(1.2, 3.2, 5, 12, 3, lin('#5f7a6c')), x, y + 37, z, yaw));
  b.push('lamp_glow', at(cyl(2.1, 2.1, 0.5, 16, 2, lin('#ded6c2')), x, y + 26.5, z + 0.0, yaw));
  void rng;
}

/**
 * Rathaus (German town hall) — v2, redesigned after a review pass found the v1 silhouette read as a
 * plain office-style tower with a cone stuck on a corner. This version deliberately makes the hall a
 * LOW, WIDE civic block (not a tower) with a tall, wide, camera-facing crow-stepped gable standing
 * proud at the front (in front of, not beside, everything else so it can never be occluded), and a
 * distinctly slender, secondary clock tower set back behind it — the tower is the tallest element but
 * the narrowest, so the gable reads as the dominant mass up close and the tower spike still breaks the
 * skyline at range. cityStyle='german' replacement for townHall().
 */
function rathaus(b, gfx, rng, x, y, z, yaw) {
  const skin = gfx.facade('stone', 733);
  const wallTint = rng.pick(GERMAN_RENDER_TINTS);
  const roofTint = rng.pick(GERMAN_ROOF_TINTS);
  // A long, low hall — 3 storeys, not a tower — so the tower behind it reads as a distinct accent.
  const W = 60, D = 26, hWall = 11;
  // local (lx, lz) -> world offset, matching the yaw convention used by cathedral()/townHall() above.
  const off = (lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  b.push('concrete', at(box(W + 12, 1.6, D + 12, 3, STONE), x, y + 0.8, z, yaw));
  b.push(skin, at(box(W, hWall, D, FACADE_TILE, wallTint), x, y + hWall / 2, z, yaw));
  // dark timber-toned cornice band under the eave
  b.push('concrete_dark', at(box(W + 1.0, 0.6, D + 1.0, 3, TIMBER_FRAME), x, y + hWall - 0.3, z, yaw));
  // low pitched roof over the hall — ridge only 7 m above the eave, kept modest on purpose
  const ridgeH = 7;
  b.push('concrete_dark', at(gable(W - 10, ridgeH, D + 1.6, 3, roofTint), x, y + hWall, z, yaw));
  const ridgeTop = hWall + ridgeH; // 18

  // ---- dominant crow-stepped gable facade at the +x end: full-width, standing proud of the roof and
  // well in front of the tower, so it is always the closest/largest thing to a front-on camera. ----
  const gx = W / 2 + 1.8;
  const stepD = [D * 0.92, D * 0.68, D * 0.46, D * 0.26];
  const stepH = [4.6, 4.0, 3.6, 3.2];
  let sy = y + hWall - 1.5;
  for (let i = 0; i < stepD.length; i++) {
    const [px, pz] = off(gx, 0);
    b.push(skin, at(box(3.6, stepH[i], stepD[i], FACADE_TILE, wallTint), px, sy + stepH[i] / 2, pz, yaw));
    b.push('concrete_dark', at(box(4.2, 0.55, stepD[i] + 0.7, 3, TIMBER_FRAME), px, sy + stepH[i] + 0.28, pz, yaw));
    sy += stepH[i] + 0.28;
  }
  {
    const [px, pz] = off(gx, 0);
    b.push(skin, at(gable(3.6, 3.6, stepD[stepD.length - 1] * 0.72, 3, wallTint), px, sy, pz, yaw + Math.PI / 2));
  }
  // gable apex now ~11 m above the roof ridge — the tallest thing in frame until the tower behind it.

  // ---- slender clock tower, set well back from the gable so it reads as a secondary element rising
  // through the roof, not a mass fused with the hall. ----
  const towerSize = 8.5, towerH = 24;
  const [tx, tz] = off(W / 2 - 8, 0);
  b.push(skin, at(box(towerSize, towerH, towerSize, FACADE_TILE, wallTint), tx, y + towerH / 2, tz, yaw));
  // a string-course band just clear of the roofline, so the shaft reads as a tower, not a slab
  b.push('concrete_dark', at(box(towerSize + 0.5, 0.5, towerSize + 0.5, 3, TIMBER_FRAME), tx, y + ridgeTop + 0.6, tz, yaw));
  // clock faces on all four sides of the shaft, large and pale, well clear of the roofline — two
  // v1 bugs fixed here: (1) 'lamp_glow' stays near-black by day (its base colour is a dark glass,
  // only the emissive lights at night) — 'markings' is white-based, so the vertex tint IS the visible
  // colour at any hour; (2) a disc built with rotateX(Math.PI/2) then at(..., yaw) ends up facing the
  // local +Z world direction regardless of where it's positioned, so v1's single disc (positioned on
  // the +X face) was actually oriented edge-on to a front-on camera — invisible from the most likely
  // viewing angle. Placing one correctly-oriented disc per side (front/back/left/right) removes any
  // dependency on which way the camera happens to be looking.
  const clockY = y + ridgeTop + 3.5, clockR = towerSize / 2 + 0.18;
  const clockFaces = [
    { lx: 1, lz: 0, boxRy: 0, axis: 'z', ang: -Math.PI / 2 },
    { lx: -1, lz: 0, boxRy: Math.PI, axis: 'z', ang: Math.PI / 2 },
    { lx: 0, lz: 1, boxRy: -Math.PI / 2, axis: 'x', ang: Math.PI / 2 },
    { lx: 0, lz: -1, boxRy: Math.PI / 2, axis: 'x', ang: -Math.PI / 2 },
  ];
  for (const f of clockFaces) {
    const [fx, fz] = off(W / 2 - 8 + f.lx * clockR, f.lz * clockR);
    b.push('concrete_dark', at(box(0.3, 5.4, 5.4, 3, TIMBER_FRAME), fx, clockY, fz, yaw + f.boxRy));
    // Two discs, normals mirrored front/back: FrontSide-only materials cull whichever one points the
    // "wrong" way, so this is cheap insurance against a sign error in the rotateX/rotateZ pre-rotation
    // above rather than trusting a single derived orientation to be right from every approach angle.
    for (const mirror of [1, -1]) {
      const face = cyl(2.2, 2.2, 0.32, 20, 2, lin('#ece6d6'));
      if (f.axis === 'z') face.rotateZ(f.ang * mirror); else face.rotateX(f.ang * mirror);
      b.push('markings', at(face, fx, clockY, fz, yaw));
    }
  }
  // parapet cornice at the top of the shaft — a clear tower-to-spire transition instead of a bare cone
  // dropped straight onto the wall.
  const corniceY = towerH;
  b.push('concrete_dark', at(box(towerSize + 1.4, 0.8, towerSize + 1.4, 3, TIMBER_FRAME), tx, y + corniceY, tz, yaw));
  // steep pyramidal spire — a square (4-segment) cone rotated 45° to sit flush on the square tower —
  // sized to roughly a tower-width so it reads as an integrated cap, not an oversized witch's hat.
  const spireH = towerSize * 1.15;
  const spireBase = y + corniceY + 0.4;
  b.push('concrete_dark', at(cyl(0.25, towerSize * 0.64, spireH, 4, 3, roofTint), tx, spireBase + spireH / 2, tz, yaw + Math.PI / 4));
  b.push('metal', at(cyl(0.12, 0.34, 2.4, 8, 2, STEEL), tx, spireBase + spireH + 1.2, tz, yaw));
  b.push('neon', at(box(0.4, 0.4, 0.4, 1, RED), tx, spireBase + spireH + 2.5, tz, yaw));
  void rng;
}

/**
 * German brick-Gothic church (Backstein): deep clinker-brick nave and tower, buttresses, and a single
 * steep, slender spire — cityStyle='german' replacement for cathedral(). Reuses cathedral()'s
 * nave/transept/buttress/tower construction but recut narrower and taller with lancet windows in
 * place of the rose window, per North German brick-Gothic proportions.
 */
function germanChurch(b, rng, x, y, z, yaw) {
  const L = 56, Wn = 17, hWall = 19;
  const brick = rng.pick(GERMAN_BRICK_TINTS);
  const brickDark = GERMAN_BRICK_TINTS[GERMAN_BRICK_TINTS.length - 1];
  const roofTint = rng.pick(GERMAN_ROOF_TINTS);
  const off = (lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  b.push('concrete', at(box(L + 6, 0.8, Wn + 12, 3, STONE), x, y + 0.4, z, yaw));
  b.push('brick', at(box(L, hWall, Wn, 4, brick), x, y + hWall / 2, z, yaw));
  b.push('concrete_dark', at(gable(L, 17, Wn + 1.2, 3, roofTint), x, y + hWall, z, yaw));
  // shallow transept
  b.push('brick', at(box(16, hWall, Wn + 14, 4, brick), x, y + hWall / 2, z, yaw));
  b.push('concrete_dark', at(gable(Wn + 14, 11, 16, 3, roofTint), x, y + hWall, z, yaw + Math.PI / 2));
  // buttresses along the nave
  for (let i = -3; i <= 3; i++) {
    for (const s of [-1, 1]) {
      if (Math.abs(i) <= 1) continue;
      const [dx, dz] = off(i * 8, (Wn / 2 + 1.0) * s);
      b.push('brick', at(box(1.9, hWall * 0.9, 3.0, 2.5, brickDark), dx, y + hWall * 0.45, dz, yaw));
    }
  }
  // tall, narrow single west tower — steeper and slimmer than cathedral()'s
  const towerW = 12, towerH = 46;
  const [tx, tz] = off(L / 2 + 6, 0);
  b.push('brick', at(box(towerW, towerH, towerW, 4, brick), tx, y + towerH / 2, tz, yaw));
  b.push('concrete_dark', at(box(towerW + 1.2, 0.7, towerW + 1.2, 3, TIMBER_FRAME), tx, y + towerH - 0.4, tz, yaw));
  // twin lancet windows in place of the cathedral's round rose window
  for (const s of [-1, 1]) {
    const [wx, wz] = off(L / 2 + 6 + towerW / 2 + 0.2, 2.4 * s);
    b.push('window_lit', at(box(1.6, 8.0, 0.4, 2, lin('#20242a')), wx, y + towerH * 0.62, wz, yaw));
  }
  // steep octagonal-ish spire (thin cone) — noticeably more pointed than cathedral()'s
  b.push('concrete_dark', at(cyl(0.25, towerW * 0.62, 36, 8, 4, roofTint), tx, y + towerH + 18, tz, yaw));
  b.push('metal', at(cyl(0.15, 0.35, 4, 8, 2, STEEL), tx, y + towerH + 38, tz, yaw));
  // finial cross
  b.push('metal', at(box(2.0, 0.25, 0.25, 1, STEEL), tx, y + towerH + 39.6, tz, yaw));
  b.push('metal', at(box(0.25, 1.2, 0.25, 1, STEEL), tx, y + towerH + 40.2, tz, yaw));
  // west portal
  const [dxp, dzp] = off(L / 2 + 0.2, 0);
  b.push('window_lit', at(box(3.0, 6.0, 0.4, 2, lin('#20242a')), dxp, y + 10, dzp, yaw));
  void rng;
}

// ------------------------------------------------------------------------------------------------
// Chinese cityStyle landmarks (FUNC-1)

const LACQUER_RED = lin('#7a1f1a');
const LACQUER_RED_D = lin('#5c1512');
const GOLD = lin('#c8a24a');
const WHITE_STONE = [1.02, 1.0, 0.95];

/**
 * Multi-tiered pagoda: tapering brick/lacquer body tiers under wide overhanging eave slabs, capped
 * by a banded finial spire (the sacred "chatra" rings). Upturned eave corners are approximated with
 * a shallow raised lip rather than true curved geometry — reads correctly at the hero distances this
 * game renders landmarks from, the same simplification decoTower/roundTower make for their crowns.
 */
function pagoda(b, rng, x, y, z, yaw) {
  const w0 = 18, d0 = 18;
  let w = w0, d = d0, h = y;
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const bodyH = 6.0 - i * 0.40;
    // 'paint' (not 'brick'): brick/concrete/stone are albedo-carrying materials whose vertex colour
    // is a MODULATION around the material's own fixed base colour (see gfx.js's M() comment) — a
    // saturated lacquer red needs a colour-carrying material (white base) so the tint IS the albedo.
    b.push('paint', at(box(w, bodyH, d, 2, i % 2 ? LACQUER_RED : LACQUER_RED_D), x, h + bodyH / 2, z, yaw));
    b.push('paint', at(box(w + 0.3, 0.32, d + 0.3, 1, GOLD), x, h + 0.18, z, yaw));
    h += bodyH;
    const ew = w + 5.0, ed = d + 5.0;
    b.push('concrete_dark', at(box(ew, 0.65, ed, 3, [0.14, 0.14, 0.15]), x, h + 0.32, z, yaw));
    b.push('paint', at(box(ew * 0.94, 0.20, ed * 0.94, 1, LACQUER_RED_D), x, h + 0.68, z, yaw));
    h += 0.80;
    w *= 0.82; d *= 0.82;
  }
  // finial: stone plinth, banded mast, shrinking gilded rings, gilded finial ball
  b.push('concrete', at(cyl(1.6, 2.2, 1.4, 12, 3, WHITE_STONE), x, h + 0.7, z, yaw));
  const mh = 8.0;
  b.push('metal', at(cyl(0.16, 0.16, mh, 8, 3, STEEL), x, h + 1.4 + mh / 2, z, yaw));
  for (let r = 0; r < 5; r++) {
    const rr = 1.5 - r * 0.22;
    b.push('paint', at(cyl(rr, rr, 0.16, 12, 2, GOLD), x, h + 1.6 + r * 1.4, z, yaw));
  }
  b.push('paint', at(cyl(0.5, 0.5, 0.5, 10, 2, GOLD), x, h + 1.4 + mh + 0.3, z, yaw));
  // stone plinth at grade
  b.push('concrete', at(box(w0 * 1.35, 1.0, d0 * 1.35, 3, WHITE_STONE), x, y + 0.5, z, yaw));
  void rng;
}

/**
 * Paifang: a three-bay ceremonial gate — four pillars (the two centre pillars taller, carrying the
 * tallest cresting roof over the main span), lintel beams and a small tiled roof over each bay. No
 * walls: the gate reads as a free-standing threshold, the traditional approach to a temple or plaza.
 */
function paifangGate(b, rng, x, y, z, yaw) {
  const offs = [-10, -3.2, 3.2, 10];
  const heights = [7, 10.4, 10.4, 7];
  const dxz = (o) => ({ dx: Math.cos(yaw) * o, dz: -Math.sin(yaw) * o });
  for (let i = 0; i < 4; i++) {
    const o = offs[i], h = heights[i], p = dxz(o);
    b.push('paint', at(cyl(0.50, 0.58, h, 10, 3, LACQUER_RED), x + p.dx, y + h / 2, z + p.dz, yaw));
    b.push('concrete', at(box(1.3, 0.3, 1.3, 2, WHITE_STONE), x + p.dx, y + 0.15, z + p.dz, yaw));
    b.push('paint', at(box(1.05, 0.10, 1.05, 1, GOLD), x + p.dx, y + h - 0.05, z + p.dz, yaw));
  }
  const bayRoof = (mid, span, hTop) => {
    const p = dxz(mid);
    b.push('concrete_dark', at(gable(span + 2, 1.8, 2.6, 2, [0.16, 0.16, 0.17]), x + p.dx, y + hTop, z + p.dz, yaw));
    b.push('paint', at(box(span + 1.4, 0.12, 2.7, 1, GOLD), x + p.dx, y + hTop - 0.05, z + p.dz, yaw));
  };
  // side-bay lintels + roofs
  for (const [a, bi] of [[0, 1], [2, 3]]) {
    const mid = (offs[a] + offs[bi]) / 2, span = Math.abs(offs[bi] - offs[a]), h = heights[a];
    const p = dxz(mid);
    b.push('paint', at(box(span + 1, 0.6, 0.9, 2, LACQUER_RED_D), x + p.dx, y + h - 0.2, z + p.dz, yaw));
    bayRoof(mid, span, h + 0.3);
  }
  // centre-bay lintel + gilded plaque + roof
  {
    const mid = (offs[1] + offs[2]) / 2, span = offs[2] - offs[1], h = heights[1];
    const p = dxz(mid);
    b.push('paint', at(box(span + 1, 0.8, 1.1, 2, LACQUER_RED_D), x + p.dx, y + h - 0.25, z + p.dz, yaw));
    b.push('paint', at(box(span * 0.55, 0.28, 1.3, 1, GOLD), x + p.dx, y + h + 0.12, z + p.dz, yaw));
    bayRoof(mid, span, h + 0.5);
  }
  void rng;
}

/**
 * Small temple courtyard: a red-lacquered worship hall with a broad hipped roof and a colonnade, a
 * low perimeter wall on three sides of the forecourt (open at the front, where the paifang gate
 * marks the approach when both are placed at the same pad), and a bronze incense burner at the
 * centre of the forecourt.
 */
function templeComplex(b, rng, x, y, z, yaw) {
  const W2 = 26, D2 = 16, wallH = 4.6;
  b.push('concrete', at(box(W2 + 6, 0.7, D2 + 6, 3, WHITE_STONE), x, y + 0.35, z, yaw));
  b.push('paint', at(box(W2, wallH, D2, 3, LACQUER_RED), x, y + 0.7 + wallH / 2, z, yaw));
  const roofW = W2 + 9, roofD = D2 + 9;
  b.push('concrete_dark', at(gable(roofW, 6.2, roofD, 3, [0.15, 0.16, 0.18]), x, y + 0.7 + wallH, z, yaw));
  b.push('paint', at(box(roofW + 0.6, 0.26, roofD + 0.6, 2, GOLD), x, y + 0.68 + wallH, z, yaw));
  // front colonnade
  const px = Math.sin(yaw) * (D2 / 2 + 2.2), pz = Math.cos(yaw) * (D2 / 2 + 2.2);
  for (let i = -3; i <= 3; i++) {
    const dx = Math.cos(yaw) * i * 4.2, dz = -Math.sin(yaw) * i * 4.2;
    b.push('paint', at(cyl(0.38, 0.46, wallH * 0.92, 10, 3, LACQUER_RED_D), x + px + dx, y + 0.7 + wallH * 0.46, z + pz + dz, 0));
  }
  // low perimeter wall: left, right and back (front left open for the approach)
  const cw = 46, cd = 34, ch = 2.3;
  for (const s of [-1, 1]) {
    const dx = Math.cos(yaw) * (s * cw / 2), dz = -Math.sin(yaw) * (s * cw / 2);
    b.push('brick', at(box(1.0, ch, cd, 3, WHITE_STONE), x + dx, y + ch / 2, z + dz, yaw));
  }
  {
    const dx = Math.sin(yaw) * (cd / 2), dz = Math.cos(yaw) * (cd / 2);
    b.push('brick', at(box(cw, ch, 1.0, 3, WHITE_STONE), x + dx, y + ch / 2, z + dz, yaw));
  }
  // incense burner in the forecourt, between the wall and the hall
  const bx = -Math.sin(yaw) * 9, bz = -Math.cos(yaw) * 9;
  b.push('metal', at(cyl(1.05, 1.25, 1.7, 12, 3, [0.35, 0.28, 0.14]), x + bx, y + 0.85, z + bz, yaw));
  b.push('metal', at(cyl(1.35, 1.35, 0.22, 12, 2, [0.30, 0.24, 0.12]), x + bx, y + 1.8, z + bz, yaw));
  void rng;
}

// ------------------------------------------------------------------------------------------------
// big civic pieces

/** Arena: elliptical raked stands, a ring roof, floodlights and a pitch. */
function arena(b, rng, x, y, z, yaw) {
  const rx = 92, rz = 74;
  // pitch + track
  b.push('markings', at(slab(rx * 1.25, rz * 1.25, 8, lin('#6d6058')), x, y + 0.06, z, yaw));
  b.push('markings', at(slab(96, 60, 6, lin('#3c6330')), x, y + 0.1, z, yaw));
  // stands
  b.push('concrete', at(ringPanels(rx, rz, 34, 0, 26, 26, 5, CONC), x, y, z, yaw));
  b.push('concrete_dark', at(ringPanels(rx * 0.78, rz * 0.74, 34, 0.4, 12, 16, 4, CONC_D), x, y, z, yaw));
  // roof ring
  b.push('metal', at(ringPanels(rx + 5, rz + 5, 34, 27.5, 30.5, 22, 6, STEEL), x, y, z, yaw));
  // floodlight masts
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const dx = Math.cos(a) * (rx + 4), dz = Math.sin(a) * (rz + 4);
    const wx = x + Math.cos(yaw) * dx + Math.sin(yaw) * dz;
    const wz = z - Math.sin(yaw) * dx + Math.cos(yaw) * dz;
    b.push('metal', at(cyl(0.5, 0.9, 42, 8, 3, STEEL), wx, y + 21, wz, 0));
    b.push('metal', at(box(9, 3.5, 1.6, 2, DARK), wx, y + 43, wz, yaw + a));
    b.push('lamp_glow', at(box(8.4, 2.6, 0.4, 2, lin('#e8e2cc')), wx, y + 43, wz, yaw + a));
  }
  // concourse ring at ground level
  b.push('concrete', at(ringPanels(rx + 14, rz + 14, 34, -0.1, 0.35, 14, 6, [0.88, 0.87, 0.84]), x, y, z, yaw));
  void rng;
}

/** Observation tower: tapered shaft, glazed pod, mast. Reads from every preset. */
function observationTower(b, gfx, x, y, z, yaw) {
  const skin = gfx.facade('glass', 517);
  b.push('concrete', at(cyl(9, 15, 6, 20, 4, CONC), x, y + 3, z, yaw));
  b.push('concrete', at(cyl(4.4, 8.4, 96, 18, 5, [1.02, 1.0, 0.97]), x, y + 54, z, yaw));
  // pod
  b.push('concrete', at(cyl(13, 8.5, 4, 20, 4, CONC_D), x, y + 104, z, yaw));
  b.push(skin, at(cyl(13.5, 13.5, 8, 22, FACADE_TILE, CONC), x, y + 110, z, yaw));
  b.push('concrete', at(cyl(9.5, 14.5, 3.4, 20, 4, CONC_D), x, y + 115.5, z, yaw));
  b.push('metal', at(cyl(2.6, 4.2, 10, 14, 3, STEEL), x, y + 122, z, yaw));
  b.push('metal', at(cyl(0.35, 1.2, 34, 8, 3, STEEL), x, y + 144, z, yaw));
  b.push('neon', at(box(0.8, 0.8, 0.8, 1, RED), x, y + 161.5, z, yaw));
  b.push('lamp_glow', at(cyl(13.8, 13.8, 0.5, 22, 2, lin('#e8ddc4')), x, y + 106.4, z, yaw));
}

/** Waterfront concert hall: three overlapping vault shells on a stone plinth. */
function concertHall(b, gfx, x, y, z, yaw) {
  const skin = gfx.facade('glass', 619);
  b.push('concrete', at(box(78, 4, 46, 5, STONE), x, y + 2, z, yaw));
  b.push('concrete', at(box(84, 1.0, 52, 5, [0.9, 0.89, 0.85]), x, y + 0.5, z, yaw));
  b.push(skin, at(box(62, 13, 32, FACADE_TILE, CONC), x, y + 10.5, z, yaw));
  const shells = [[26, 46, -12, 6], [21, 38, 8, 3], [15, 28, 24, 1]];
  for (const [r, len, off, lift] of shells) {
    const dx = Math.cos(yaw) * off, dz = -Math.sin(yaw) * off;
    b.push('metal', at(vault(r, len, 16, 6, lin('#cfd2d6')), x + dx, y + 4 + lift, z + dz, yaw + Math.PI / 2));
  }
  // steps down to the promenade
  for (let i = 0; i < 6; i++) {
    const off = 26 + i * 1.6;
    const dx = Math.sin(yaw) * off, dz = Math.cos(yaw) * off;
    b.push('concrete', at(box(70 - i * 2, 0.42, 1.7, 4, STONE), x + dx, y + 3.6 - i * 0.62, z + dz, yaw));
  }
  void tint;
}
