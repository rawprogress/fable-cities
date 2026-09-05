import { describe, it, expect } from 'vitest';
import {
  ServicesModel, SERVICE_TYPES, SERVICE_IDS,
  HISTORIC_SERVICE_OVERRIDES, PRE_INDUSTRIAL_STYLES,
} from '../../src/modules/simulation/services.js';

/**
 * services.js needs a `world` with terrain/roads/buildings for place()'s overlap checks, but
 * effectiveDef()/isPreIndustrial()/weeklyUpkeep() (the pure-logic surface FUNC-2's historic-service
 * reinterpretation touches) only ever read world.size/half/cityStyle/cityEra — a minimal fake world
 * is enough, mirroring generators.test.js's own minimal-fixture style for this codebase's pure-logic
 * dispatch tables.
 */
function makeWorld(cityStyle, cityEra) {
  const half = 512;
  return {
    size: half * 2,
    half,
    cityStyle,
    cityEra,
    inBounds: () => true,
    terrain: { getHeight: () => 0, isWater: () => false, api: null },
    roads: null,
    buildings: null,
    time: { totalDays: 0 },
    services: {},
  };
}

function makeEvents() {
  return { emit() {}, on() { return () => {}; } };
}

function makeServices(cityStyle, cityEra) {
  return new ServicesModel(makeWorld(cityStyle, cityEra), makeEvents(), { money: 1e9 });
}

describe('isPreIndustrial() — narrow scoping to genuinely pre-industrial (style, era) pairs', () => {
  it('is true only for german-historic and american-historic', () => {
    expect(makeServices('german', 'historic').isPreIndustrial()).toBe(true);
    expect(makeServices('american', 'historic').isPreIndustrial()).toBe(true);
  });
  it('is false for chinese-historic (a plausible ~1900s treaty port, per ARCHITECTURE.md §5b)', () => {
    expect(makeServices('chinese', 'historic').isPreIndustrial()).toBe(false);
  });
  it('is false for the modern era of every style', () => {
    for (const style of ['american', 'german', 'chinese']) {
      expect(makeServices(style, 'modern').isPreIndustrial()).toBe(false);
    }
  });
});

describe('effectiveDef() — historic service reinterpretation', () => {
  it('returns the exact base definition object for a modern city (no reinterpretation)', () => {
    const svc = makeServices('american', 'modern');
    for (const id of SERVICE_IDS) expect(svc.effectiveDef(id)).toBe(SERVICE_TYPES[id]);
  });
  it('returns the exact base definition object for chinese-historic', () => {
    const svc = makeServices('chinese', 'historic');
    for (const id of SERVICE_IDS) expect(svc.effectiveDef(id)).toBe(SERVICE_TYPES[id]);
  });
  it('unknown service id resolves to null, same as SERVICE_TYPES lookup', () => {
    expect(makeServices('german', 'historic').effectiveDef('not-a-service')).toBeNull();
  });
  it('overrides every id with a cheaper, renamed, period-appropriate variant for german/american-historic', () => {
    for (const style of ['german', 'american']) {
      const svc = makeServices(style, 'historic');
      for (const id of SERVICE_IDS) {
        const base = SERVICE_TYPES[id];
        const eff = svc.effectiveDef(id);
        const ov = HISTORIC_SERVICE_OVERRIDES[id];
        expect(eff.name).toBe(ov.name);
        expect(eff.name).not.toBe(base.name);
        expect(eff.upkeep).toBeLessThan(base.upkeep);
        expect(eff.cost).toBeLessThan(base.cost);
        expect(eff.capacity).toBeLessThan(base.capacity);
        expect(eff.radius).toBeLessThan(base.radius);
        // same underlying simulation: id/icon/colour/group untouched, only economic scale changes
        expect(eff.id).toBe(base.id);
        expect(eff.icon).toBe(base.icon);
        expect(eff.color).toBe(base.color);
        expect(eff.group).toBe(base.group);
      }
    }
  });
});

describe('place() honours effectiveDef() at build time', () => {
  it('a german-historic power plant is recorded at Communal Mill scale, not modern cost/upkeep', () => {
    const svc = makeServices('german', 'historic');
    const rec = svc.place('power', 0, 0, { free: true, ignoreRoads: true, ignoreBuildings: true });
    expect(rec).toBeTruthy();
    expect(rec.name).toBe(HISTORIC_SERVICE_OVERRIDES.power.name);
    expect(rec.upkeep).toBe(HISTORIC_SERVICE_OVERRIDES.power.upkeep);
    expect(rec.upkeep).toBeLessThan(SERVICE_TYPES.power.upkeep);
    expect(rec.capacity).toBe(HISTORIC_SERVICE_OVERRIDES.power.capacity);
  });
  it('a modern-era power plant is unaffected (byte-identical to the base definition)', () => {
    const svc = makeServices('american', 'modern');
    const rec = svc.place('power', 0, 0, { free: true, ignoreRoads: true, ignoreBuildings: true });
    expect(rec.name).toBe(SERVICE_TYPES.power.name);
    expect(rec.upkeep).toBe(SERVICE_TYPES.power.upkeep);
  });
});

describe('stats() reports each building\'s own recorded upkeep, not a fresh SERVICE_TYPES relookup', () => {
  it('a historic city\'s stats() upkeep matches the reduced per-building value', () => {
    const svc = makeServices('german', 'historic');
    svc.place('police', 0, 0, { free: true, ignoreRoads: true, ignoreBuildings: true });
    const st = svc.stats();
    expect(st.police.upkeep).toBe(HISTORIC_SERVICE_OVERRIDES.police.upkeep);
    expect(st.police.upkeep).toBeLessThan(SERVICE_TYPES.police.upkeep);
  });
});

describe('the reinterpretation meaningfully shrinks a fixed civic-block service layout\'s upkeep', () => {
  // Mirrors DemoCity.js's fixed civic-block layout (src/demo/DemoCity.js's CIVIC/UTIL tables), which
  // this module doesn't control and places the SAME service ids/count regardless of era — so the
  // fix has to come from what those ids resolve to, not from placing fewer buildings. Bypasses the
  // geometry/overlap machinery in place() (irrelevant to this purely economic question) by summing
  // effectiveDef() upkeep directly, the same value place() would have recorded per building.
  const CIVIC_LAYOUT = [
    'police', 'police', 'police', 'police', 'fire', 'fire', 'fire',
    'health', 'health', 'health', 'education', 'education', 'education', 'education',
    'water', 'water', 'water', 'power', 'power', 'sewage', 'sewage', 'garbage',
  ];

  function weeklyUpkeepFor(style, era) {
    const svc = makeServices(style, era);
    let sum = 0;
    for (const id of CIVIC_LAYOUT) sum += svc.effectiveDef(id).upkeep;
    return sum;
  }

  it('cuts american-historic\'s demo-style layout upkeep by at least 80% vs. the modern baseline', () => {
    const modern = weeklyUpkeepFor('american', 'modern');
    const historic = weeklyUpkeepFor('american', 'historic');
    expect(historic).toBeLessThan(modern * 0.2);
  });

  it('cuts german-historic\'s demo-style layout upkeep by at least 80% vs. the modern baseline', () => {
    const modern = weeklyUpkeepFor('german', 'modern');
    const historic = weeklyUpkeepFor('german', 'historic');
    expect(historic).toBeLessThan(modern * 0.2);
  });

  it('leaves chinese-historic\'s layout upkeep completely unchanged (not a genuinely pre-industrial pair)', () => {
    const modern = weeklyUpkeepFor('chinese', 'modern');
    const historic = weeklyUpkeepFor('chinese', 'historic');
    expect(historic).toBe(modern);
  });
});

describe('PRE_INDUSTRIAL_STYLES / HISTORIC_SERVICE_OVERRIDES shape', () => {
  it('scopes to exactly german and american, not chinese', () => {
    expect(PRE_INDUSTRIAL_STYLES).toEqual(expect.arrayContaining(['german', 'american']));
    expect(PRE_INDUSTRIAL_STYLES).not.toContain('chinese');
  });
  it('covers every service id with a lower cost and upkeep than the base definition', () => {
    for (const id of SERVICE_IDS) {
      expect(HISTORIC_SERVICE_OVERRIDES[id]).toBeTruthy();
      expect(HISTORIC_SERVICE_OVERRIDES[id].upkeep).toBeLessThan(SERVICE_TYPES[id].upkeep);
      expect(HISTORIC_SERVICE_OVERRIDES[id].cost).toBeLessThan(SERVICE_TYPES[id].cost);
    }
  });
});
