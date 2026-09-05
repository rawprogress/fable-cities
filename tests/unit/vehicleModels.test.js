import { describe, it, expect } from 'vitest';
import { VEHICLE_SPECS, VEHICLE_IDS, STYLE_VEHICLE_WEIGHTS, axlesOf } from '../../src/modules/traffic/VehicleModels.js';

describe('VEHICLE_SPECS / VEHICLE_IDS', () => {
  it('VEHICLE_IDS is exactly the keys of VEHICLE_SPECS', () => {
    expect(VEHICLE_IDS).toEqual(Object.keys(VEHICLE_SPECS));
  });

  it('every spec carries a matching id field and a non-negative flat weight', () => {
    for (const id of VEHICLE_IDS) {
      const spec = VEHICLE_SPECS[id];
      expect(spec.id).toBe(id);
      expect(typeof spec.weight).toBe('number');
      expect(spec.weight).toBeGreaterThanOrEqual(0);
    }
  });

  it('every spec declares a positive length and width', () => {
    for (const id of VEHICLE_IDS) {
      const spec = VEHICLE_SPECS[id];
      expect(spec.len).toBeGreaterThan(0);
      expect(spec.wid).toBeGreaterThan(0);
    }
  });
});

describe('STYLE_VEHICLE_WEIGHTS — cityStyle/cityEra traffic-mix overrides', () => {
  it('every id referenced by a style override is a real VEHICLE_SPECS id', () => {
    for (const [style, table] of Object.entries(STYLE_VEHICLE_WEIGHTS)) {
      for (const id of Object.keys(table)) {
        if (!VEHICLE_IDS.includes(id)) throw new Error(`${style} references unknown vehicle id "${id}"`);
      }
    }
  });

  it('every override weight is a finite number >= 0', () => {
    for (const table of Object.values(STYLE_VEHICLE_WEIGHTS)) {
      for (const weight of Object.values(table)) {
        expect(Number.isFinite(weight)).toBe(true);
        expect(weight).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("'chinese' pushes scooter to a dominant share, not just a livery swap", () => {
    expect(STYLE_VEHICLE_WEIGHTS.chinese.scooter).toBeGreaterThan(STYLE_VEHICLE_WEIGHTS.chinese.sedan);
  });

  it("'chinese-historic' zeroes every anachronistic id (motor era hadn't caught up yet)", () => {
    const table = STYLE_VEHICLE_WEIGHTS['chinese-historic'];
    for (const id of ['hatchback', 'suv', 'van', 'truck', 'bus', 'scooter']) {
      expect(table[id]).toBe(0);
    }
    // rickshaw and sedan are the era's actual share, and must be non-zero or nothing would ever spawn.
    expect(table.rickshaw).toBeGreaterThan(0);
    expect(table.sedan).toBeGreaterThan(0);
  });

  it("'german' deliberately omits scooter, keeping the flat baseline two-wheeler share", () => {
    expect(STYLE_VEHICLE_WEIGHTS.german.scooter).toBeUndefined();
  });

  it("rickshaw's flat baseline weight is 0 — it must never appear outside an explicit style/era override", () => {
    expect(VEHICLE_SPECS.rickshaw.weight).toBe(0);
  });
});

describe('axlesOf()', () => {
  it('returns a front (steerable) and a rear axle, front ahead of rear', () => {
    const [front, rear] = axlesOf(VEHICLE_SPECS.sedan);
    expect(front.steer).toBe(true);
    expect(rear.steer).toBe(false);
    expect(front.z).toBeGreaterThan(rear.z);
  });

  it('marks the rear axle dual only when the spec says dualRear', () => {
    expect(axlesOf(VEHICLE_SPECS.sedan)[1].dual).toBe(false);
    expect(axlesOf(VEHICLE_SPECS.truck)[1].dual).toBe(true);
    expect(axlesOf(VEHICLE_SPECS.bus)[1].dual).toBe(true);
  });

  it('axle span grows with vehicle length (front/rear overhang subtracted from len/2)', () => {
    const sedanSpan = axlesOf(VEHICLE_SPECS.sedan)[0].z - axlesOf(VEHICLE_SPECS.sedan)[1].z;
    const busSpan = axlesOf(VEHICLE_SPECS.bus)[0].z - axlesOf(VEHICLE_SPECS.bus)[1].z;
    expect(busSpan).toBeGreaterThan(sedanSpan);
  });
});
