import { describe, it, expect } from 'vitest';
import { Config, QUALITY } from '../../src/core/Config.js';

describe('Config defaults (empty query string)', () => {
  const c = new Config('');

  it('defaults cityStyle to american and cityEra to modern', () => {
    expect(c.cityStyle).toBe('american');
    expect(c.cityEra).toBe('modern');
  });

  it('defaults demo on, quality to high, weather to clear', () => {
    expect(c.demo).toBe(true);
    expect(c.quality).toBe('high');
    expect(c.weather).toBe('clear');
  });

  it('defaults seed/time/map/timeScale to their documented fallbacks', () => {
    expect(c.seed).toBe(1337);
    expect(c.time).toBe(14.0);
    expect(c.mapSize).toBe(2048);
    expect(c.timeScale).toBe(1);
  });

  it('shows the start menu by default (no demo/showcase/headless pin)', () => {
    expect(c.menu).toBe(true);
  });
});

describe('Config cityStyle — accepts any string (sticky decision)', () => {
  it('passes through a recognized style unchanged', () => {
    expect(new Config('?style=german').cityStyle).toBe('german');
    expect(new Config('?style=chinese').cityStyle).toBe('chinese');
  });

  it('passes through an unrecognized style unchanged — fallback happens in GENERATORS, not here', () => {
    expect(new Config('?style=french').cityStyle).toBe('french');
  });

  it('falls back to american only when the param is entirely absent', () => {
    expect(new Config('?seed=5').cityStyle).toBe('american');
  });
});

describe('Config cityEra — small closed enum, unlike cityStyle', () => {
  it('accepts the literal string "historic"', () => {
    expect(new Config('?era=historic').cityEra).toBe('historic');
  });

  it('falls back to modern for any value other than the literal "historic"', () => {
    expect(new Config('?era=Historic').cityEra).toBe('modern');
    expect(new Config('?era=medieval').cityEra).toBe('modern');
    expect(new Config('?era=').cityEra).toBe('modern');
  });
});

describe('Config.mapSize — clamp to [1024, 8192] and snap to a 1024 m step', () => {
  it('leaves an already-aligned in-range value unchanged', () => {
    expect(new Config('?map=4096').mapSize).toBe(4096);
  });

  it('clamps below the floor up to 1024', () => {
    expect(new Config('?map=256').mapSize).toBe(1024);
    expect(new Config('?map=0').mapSize).toBe(1024);
    expect(new Config('?map=-500').mapSize).toBe(1024);
  });

  it('clamps above the ceiling down to 8192', () => {
    expect(new Config('?map=100000').mapSize).toBe(8192);
  });

  it('snaps an in-range but unaligned value to the nearest 1024 m step', () => {
    expect(new Config('?map=1600').mapSize).toBe(2048); // rounds up (1600/1024 = 1.5625 -> 2)
    expect(new Config('?map=1400').mapSize).toBe(1024); // rounds down (1400/1024 = 1.37 -> 1)
  });

  it('falls back to the 2048 default for a non-numeric value', () => {
    expect(new Config('?map=huge').mapSize).toBe(2048);
  });
});

describe('Config.quality — falls back to high for anything not a known preset', () => {
  it('accepts every documented preset', () => {
    for (const key of Object.keys(QUALITY)) {
      expect(new Config(`?quality=${key}`).quality).toBe(key);
    }
  });

  it('falls back to high for an unrecognized value', () => {
    expect(new Config('?quality=potato').quality).toBe('high');
  });
});

describe('Config.menu — start screen visibility', () => {
  it('is skipped when ?demo= is present (any value)', () => {
    expect(new Config('?demo=1').menu).toBe(false);
    expect(new Config('?demo=0').menu).toBe(false);
  });

  it('is skipped when ?showcase= is present', () => {
    expect(new Config('?showcase=roads').menu).toBe(false);
  });

  it('is skipped when ?headless=1', () => {
    expect(new Config('?headless=1').menu).toBe(false);
  });

  it('?menu=1 forces it on even with ?demo= present', () => {
    expect(new Config('?demo=1&menu=1').menu).toBe(true);
  });

  it('?menu=0 forces it off even with nothing else pinning the world', () => {
    expect(new Config('?menu=0').menu).toBe(false);
  });
});

describe('Config.demo — on by default except when a showcase is requested', () => {
  it('defaults on with no params', () => {
    expect(new Config('').demo).toBe(true);
  });

  it('defaults off when ?showcase= is present and ?demo= is not', () => {
    expect(new Config('?showcase=roads').demo).toBe(false);
  });

  it('?demo= explicitly overrides the showcase default', () => {
    expect(new Config('?showcase=roads&demo=1').demo).toBe(true);
  });

  it('?demo=0 turns it off regardless of showcase', () => {
    expect(new Config('?demo=0').demo).toBe(false);
  });
});

describe('Config numeric parsing — falls back on invalid input rather than NaN', () => {
  it('seed falls back to 1337 for a non-numeric value', () => {
    expect(new Config('?seed=abc').seed).toBe(1337);
  });

  it('time falls back to 14.0 for a non-numeric value', () => {
    expect(new Config('?time=noon').time).toBe(14.0);
  });

  it('accepts a valid float for time', () => {
    expect(new Config('?time=6.5').time).toBe(6.5);
  });
});
