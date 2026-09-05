import { describe, it, expect } from 'vitest';
import { makeRng, hash2, hashString } from '../../src/shared/random.js';

describe('makeRng', () => {
  it('is deterministic for a given seed', () => {
    const a = makeRng(1337);
    const b = makeRng(1337);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = makeRng(1);
    const b = makeRng(2);
    expect(a()).not.toBe(b());
  });

  it('base call stays within [0, 1)', () => {
    const rng = makeRng(42);
    for (let i = 0; i < 500; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('range() respects its bounds', () => {
    const rng = makeRng(7);
    for (let i = 0; i < 500; i++) {
      const v = rng.range(5, 10);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThan(10);
    }
  });

  it('int() is inclusive of both bounds and always an integer', () => {
    const rng = makeRng(99);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
      const v = rng.int(1, 3);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(3);
      seen.add(v);
    }
    // Over 500 draws from a 3-value range, all three should have come up.
    expect(seen).toEqual(new Set([1, 2, 3]));
  });

  it('pick() only ever returns elements of the given array', () => {
    const rng = makeRng(5);
    const arr = ['a', 'b', 'c'];
    for (let i = 0; i < 100; i++) {
      expect(arr).toContain(rng.pick(arr));
    }
  });

  it('chance() returns a boolean and respects the extremes', () => {
    const rng = makeRng(11);
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });

  it('gaussian() is finite and roughly centred on 0 over a large sample', () => {
    const rng = makeRng(3);
    const samples = Array.from({ length: 2000 }, () => rng.gaussian());
    for (const s of samples) expect(Number.isFinite(s)).toBe(true);
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    expect(Math.abs(mean)).toBeLessThan(0.15);
  });

  it('fork() is deterministic per salt and differs from the parent stream', () => {
    const seed = 2024;
    const forkA1 = makeRng(seed).fork(1);
    const forkA2 = makeRng(seed).fork(1);
    const forkB = makeRng(seed).fork(2);
    expect(forkA1()).toBe(forkA2());
    expect(forkA1()).not.toBe(forkB());
  });

  it('normalizes a seed of 0 rather than producing a degenerate generator', () => {
    const rng = makeRng(0);
    // Internally `(seed >>> 0) || 1` — seed 0 must not silently produce an all-zero stream.
    const values = Array.from({ length: 5 }, () => rng());
    expect(values.some((v) => v !== 0)).toBe(true);
  });
});

describe('hash2', () => {
  it('is deterministic', () => {
    expect(hash2(10, 20)).toBe(hash2(10, 20));
  });

  it('is order-sensitive — hash2(a, b) differs from hash2(b, a) for most pairs', () => {
    // `a` gets an extra imul pass before `b` is folded in, so the two arguments play different
    // roles and swapping them changes the result. This used to not hold: both inputs were XORed
    // together before the only asymmetric step, so the result depended only on (a ^ b) and order
    // never mattered — a footgun for a caller that assumes swapping the arguments seeds two
    // different streams (nothing in src/ did this: every call site always passes a fixed order).
    // Symmetric collisions (a === b, or accidental ties elsewhere) are fine; check the ratio.
    let same = 0;
    let total = 0;
    for (let a = 0; a < 20; a++) {
      for (let b = 0; b < 20; b++) {
        if (a === b) continue;
        total++;
        if (hash2(a, b) === hash2(b, a)) same++;
      }
    }
    expect(same / total).toBeLessThan(0.05);
  });

  it('always returns a non-negative 32-bit integer', () => {
    for (const [a, b] of [[0, 0], [-5, 5], [1e9, -1e9], [123, 456]]) {
      const h = hash2(a, b);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffffffff);
    }
  });
});

describe('hashString', () => {
  it('is deterministic', () => {
    expect(hashString('chinese-historic')).toBe(hashString('chinese-historic'));
  });

  it('distinguishes different strings', () => {
    expect(hashString('german')).not.toBe(hashString('chinese'));
  });

  it('handles the empty string without throwing', () => {
    expect(Number.isInteger(hashString(''))).toBe(true);
  });
});
