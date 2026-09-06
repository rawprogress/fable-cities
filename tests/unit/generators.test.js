import { describe, it, expect } from 'vitest';
import { generate } from '../../src/modules/buildings/generators.js';
import { makeRng } from '../../src/shared/random.js';

const ZONE_TYPES = ['res-low', 'res-high', 'com-low', 'com-high', 'office', 'ind'];
const b = { level: 3 };
const lot = { w: 20, d: 24 };

function build(style, type, seed = 1) {
  return generate({ ...b, type }, lot, makeRng(seed), undefined, style);
}

function isValidRecipe(recipe) {
  expect(Array.isArray(recipe.mass)).toBe(true);
  expect(recipe.mass.length).toBeGreaterThan(0);
  expect(Array.isArray(recipe.detail)).toBe(true);
  expect(typeof recipe.height).toBe('number');
  expect(recipe.height).toBeGreaterThan(0);
  expect(typeof recipe.floors).toBe('number');
  expect(typeof recipe.residents).toBe('number');
  expect(typeof recipe.jobs).toBe('number');
  expect(recipe.main).toBeTruthy();
}

describe('generate() — every real (style, zoneType) combination', () => {
  for (const style of ['american', 'german', 'chinese']) {
    for (const type of ZONE_TYPES) {
      it(`renders a valid recipe for style=${style}, type=${type}`, () => {
        isValidRecipe(build(style, type));
      });
    }
  }
});

describe('generate() — GENERATORS dispatch fallback (sticky decision in AGENTS.md)', () => {
  it('an unrecognized style string falls back to the American recipe for every zone type', () => {
    for (const type of ZONE_TYPES) {
      const american = build('american', type, 42);
      const bogus = build('a-style-that-does-not-exist', type, 42);
      // Same seed + same underlying generator function should produce byte-identical output —
      // this is the strongest possible check that the fallback resolves to the exact same code
      // path, not just a visually similar one.
      expect(bogus).toEqual(american);
    }
  });

  it("chinese office/ind (no dedicated recipe yet) fall back to the American recipe, not an error", () => {
    for (const type of ['office', 'ind']) {
      const american = build('american', type, 7);
      const chinese = build('chinese', type, 7);
      expect(chinese).toEqual(american);
    }
  });

  it('chinese res-low/res-high/com-low/com-high do NOT fall back — they differ from American', () => {
    for (const type of ['res-low', 'res-high', 'com-low', 'com-high']) {
      const american = build('american', type, 3);
      const chinese = build('chinese', type, 3);
      expect(chinese).not.toEqual(american);
    }
  });
});

describe('generate() — cityEra flat "<style>-historic" dispatch key (FUNC-2)', () => {
  it('chinese-historic res-low/res-high/com-low/com-high all use dedicated historic recipes, not modern chinese', () => {
    for (const type of ['res-low', 'res-high', 'com-low', 'com-high']) {
      const modern = build('chinese', type, 9);
      const historic = build('chinese-historic', type, 9);
      expect(historic).not.toEqual(modern);
    }
  });

  it('chinese-historic office/ind (no dedicated historic or modern-chinese recipe) fall back all the way to American', () => {
    for (const type of ['office', 'ind']) {
      const american = build('american', type, 11);
      const historic = build('chinese-historic', type, 11);
      expect(historic).toEqual(american);
    }
  });

  it('an unrecognized "<style>-historic" key (style has no historic table at all) falls back to that style\'s modern table', () => {
    const modernAmerican = build('american', 'res-low', 13);
    // 'atlantis' has no modern table either, so this also exercises the second fallback rung
    // (historicTable undefined -> baseTable undefined -> GENERATORS.american) in one assertion.
    const historic = build('atlantis-historic', 'res-low', 13);
    expect(historic).toEqual(modernAmerican);
  });

  it('german-historic/american-historic res-low/res-high use dedicated historic recipes, not the modern table', () => {
    for (const style of ['german', 'american']) {
      for (const type of ['res-low', 'res-high']) {
        const modern = build(style, type, 9);
        const historic = build(`${style}-historic`, type, 9);
        expect(historic).not.toEqual(modern);
      }
    }
  });

  it('german-historic/american-historic com-low/com-high use dedicated historic recipes, not the modern table', () => {
    for (const style of ['german', 'american']) {
      for (const type of ['com-low', 'com-high']) {
        const modern = build(style, type, 13);
        const historic = build(`${style}-historic`, type, 13);
        expect(historic).not.toEqual(modern);
      }
    }
  });

  it('german-historic/american-historic office/ind (no dedicated historic recipe for these zone types yet) fall back to that style\'s modern table', () => {
    for (const style of ['german', 'american']) {
      for (const type of ['office', 'ind']) {
        const modern = build(style, type, 13);
        const historic = build(`${style}-historic`, type, 13);
        expect(historic).toEqual(modern);
      }
    }
  });
});

describe('generate() — determinism', () => {
  it('the same seed always produces the same recipe', () => {
    const a = build('german', 'res-high', 555);
    const b2 = build('german', 'res-high', 555);
    expect(a).toEqual(b2);
  });

  it('different seeds usually produce different recipes', () => {
    const a = build('german', 'res-high', 1);
    const b2 = build('german', 'res-high', 2);
    expect(a).not.toEqual(b2);
  });
});
