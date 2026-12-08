import { describe, expect, it } from 'vitest';
import { ALL_TRAITS, type TraitScores, fitToTotal, isValidTraitValue, pointsFromObservation, totalPoints, colorScores, predominantColors, aboveAverageColors } from '../../src/profile/services/domain/disc';
import { blendPoints } from '../../src/profile/services/domain/blend';

let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const traits = (f: () => number) => Object.fromEntries(ALL_TRAITS.map((t) => [t, f()])) as TraitScores;
const valid = (p: TraitScores) => ALL_TRAITS.every((t) => isValidTraitValue(p[t])) && totalPoints(p) === 200;

/** Property tests with a fixed seed: whatever goes in, the profile stays valid points adding up to the total. */
describe('points properties', () => {
  it('fitToTotal always yields valid points for any finite input', () => {
    for (let i = 0; i < 20000; i += 1) {
      const scale = [1, 10, 100, 1000][i % 4]!;
      const p = fitToTotal(traits(() => (rnd() - 0.3) * scale));
      expect(valid(p), JSON.stringify(p)).toBe(true);
    }
  });
  it('fitToTotal with ties and extremes', () => {
    for (const v of [0, 33, 1, -5, 1e6, -400, 1000, 16.666, 16.6667, 17, 33.0001]) {
      expect(valid(fitToTotal(traits(() => v)))).toBe(true);
    }
    const all33Some0 = traits(() => 0);
    all33Some0.direct = 1e9;
    all33Some0.patient = 1e9;
    expect(valid(fitToTotal(all33Some0))).toBe(true);
    expect(valid(fitToTotal(traits((() => { let i = 0; return () => (i++ % 2 ? 1e9 : 0); })())))).toBe(true);
  });

  it('fitToTotal does not break on values that are not numbers or not finite', () => {
    for (const v of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(valid(fitToTotal(traits(() => v)))).toBe(true);
    }
    const some = traits(() => 10);
    some.direct = Number.NaN;
    expect(valid(fitToTotal(some))).toBe(true);
  });
  it('pointsFromObservation for every 0-10 observation', () => {
    for (let i = 0; i < 20000; i += 1) {
      const p = pointsFromObservation(traits(() => Math.floor(rnd() * 11)));
      expect(valid(p), JSON.stringify(p)).toBe(true);
    }
  });
  it('blendPoints stays valid with random weights', () => {
    for (let i = 0; i < 20000; i += 1) {
      const a = pointsFromObservation(traits(() => Math.floor(rnd() * 11)));
      const b = pointsFromObservation(traits(() => Math.floor(rnd() * 11)));
      const p = blendPoints(a, rnd() * 20, b, 0.25 + rnd() * 10);
      expect(valid(p), JSON.stringify(p)).toBe(true);
    }
  });
  it('predominant and above average never overlap, and are consistent', () => {
    for (let i = 0; i < 20000; i += 1) {
      const p = fitToTotal(traits(() => rnd() * 33));
      const s = colorScores(p);
      const pre = predominantColors(s);
      const above = aboveAverageColors(s);
      expect(pre.filter((c) => above.includes(c))).toEqual([]);
      for (const c of [...pre, ...above]) expect(s[c]).toBeGreaterThan(50);
      if (pre.length > 0) expect(Math.max(...Object.values(s))).toBe(s[pre[0]!]);
    }
  });
});
