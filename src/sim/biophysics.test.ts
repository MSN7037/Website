import test from 'node:test';
import assert from 'node:assert/strict';
import {
  antibioticDamageRate,
  cellMassFromRadius,
  computeDiversityIndices,
  diffuseFieldStep,
  haldaneLightFactor,
  monodUptake,
  oxygenFactor,
  radiusFromMass,
  ratkowskyGrowthFactor,
  rossoPhFactor,
  shouldDivideAdder,
  stokesEinsteinDiffusion,
  waterViscosityMPaS,
} from './biophysics';
import { CytolabEngine } from './engine';
import { PRESET_SPECIES } from './speciesPresets';

test('water viscosity decreases monotonically with temperature (Andrade fit)', () => {
  const v10 = waterViscosityMPaS(10);
  const v20 = waterViscosityMPaS(20);
  const v37 = waterViscosityMPaS(37);
  assert.ok(v10 > v20 && v20 > v37);
  assert.ok(Math.abs(v20 - 1.002) < 0.05);
  assert.ok(Math.abs(v37 - 0.691) < 0.05);
});

test('Stokes-Einstein diffusion increases with temperature and decreases with radius', () => {
  const dCold = stokesEinsteinDiffusion(15, 2.0);
  const dWarm = stokesEinsteinDiffusion(37, 2.0);
  const dLarge = stokesEinsteinDiffusion(37, 6.0);
  assert.ok(dWarm > dCold);
  assert.ok(dWarm > dLarge * 2.5);
});

test('mass and radius conversions are inverse functions', () => {
  const r = 3.4;
  const m = cellMassFromRadius(r);
  assert.ok(Math.abs(radiusFromMass(m) - r) < 1e-6);
});

test('Ratkowsky temperature model peaks at optimum and stresses past Tmax', () => {
  const opt = ratkowskyGrowthFactor(37, 8, 37, 48);
  const cool = ratkowskyGrowthFactor(20, 8, 37, 48);
  const hot = ratkowskyGrowthFactor(55, 8, 37, 48);
  assert.ok(opt.growth > 0.98 && opt.heatStress === 0);
  assert.ok(cool.growth > 0 && cool.growth < opt.growth);
  assert.equal(hot.growth, 0);
  assert.ok(hot.heatStress > 0.25);
});

test('Rosso cardinal pH model peaks at phOpt and drops to zero outside bounds', () => {
  const opt = rossoPhFactor(7.0, 4.5, 7.0, 9.0);
  const mid = rossoPhFactor(5.5, 4.5, 7.0, 9.0);
  const acid = rossoPhFactor(3.8, 4.5, 7.0, 9.0);
  assert.ok(Math.abs(opt.factor - 1) < 1e-6);
  assert.ok(mid.factor > 0.2 && mid.factor < 0.9);
  assert.equal(acid.factor, 0);
  assert.ok(acid.stress > 0.2);
});

test('Monod kinetics obeys half-saturation at S = Ks', () => {
  const half = monodUptake(1.5, 2.0, 1.5);
  assert.ok(Math.abs(half - 1.0) < 1e-6);
  assert.equal(monodUptake(0, 2.0, 1.5), 0);
});

test('Oxygen and Haldane light curves reflect biological constraints', () => {
  assert.ok(oxygenFactor(80, 'aerobe').factor > oxygenFactor(4, 'aerobe').factor);
  assert.ok(oxygenFactor(80, 'anaerobe').stress > 0.5);
  assert.equal(haldaneLightFactor(0, 68), 0);
  assert.ok(haldaneLightFactor(68, 68) > haldaneLightFactor(100, 68));
});

test('Antibiotic Hill curve rises sharply above effective MIC and scales with evolved resistance', () => {
  const low = antibioticDamageRate(4, 20, 1.0);
  const high = antibioticDamageRate(40, 20, 1.0);
  const resistant = antibioticDamageRate(40, 20, 3.0);
  assert.ok(high > low * 5);
  assert.ok(resistant < high * 0.25);
});

test('Adder fission rule triggers only once addedMass and energy pass threshold', () => {
  assert.equal(shouldDivideAdder(4, 10, 0.85, 0.9), false);
  assert.equal(shouldDivideAdder(9, 10, 0.85, 0.2), false);
  assert.equal(shouldDivideAdder(9, 10, 0.85, 0.9), true);
});

test('Fick diffusion conserves mass with zero decay and reflective walls', () => {
  const cols = 10;
  const rows = 10;
  const field = new Array<number>(cols * rows).fill(0);
  field[45] = 100;
  const next = diffuseFieldStep(field, cols, rows, 0.2, 0.5, 0, false);
  const sum = next.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 100) < 1e-6);
  assert.ok(next[45] < 100);
  assert.ok(next[44] > 0 && next[46] > 0);
});

test('Shannon and Simpson diversity indices match exact values', () => {
  const uniform = computeDiversityIndices({ a: 25, b: 25, c: 25, d: 25 });
  assert.ok(Math.abs(uniform.shannonH - Math.log(4)) < 0.005);
  assert.ok(Math.abs(uniform.simpsonD - 0.75) < 0.005);
  assert.equal(uniform.evenness, 1);

  const single = computeDiversityIndices({ a: 50, b: 0 });
  assert.equal(single.shannonH, 0);
  assert.equal(single.simpsonD, 0);
});

test('CytolabEngine runs stably, feeds, reproduces, and round-trips snapshots', () => {
  const engine = new CytolabEngine(42);
  const initialCount = engine.cells.length;
  assert.ok(initialCount > 40);

  engine.feedPulse(10);
  for (let i = 0; i < 60; i++) {
    engine.step(0.05);
  }
  assert.ok(engine.simTime >= 2.9);
  assert.ok(engine.telemetry.length >= 2);
  assert.ok(engine.cells.length > 0);

  // Add custom species & verify spawn + snapshot restore
  const custom = { ...PRESET_SPECIES[0], id: 'test_sp', name: 'Testus cellus', isCustom: true };
  engine.upsertSpecies(custom);
  engine.spawnSpeciesBatch('test_sp', 5);
  assert.equal(engine.getSpeciesCounts()['test_sp'], 5);

  const snap = engine.toSnapshot('snap-1', 'Unit Test Run', 'Testing persistence');
  const restored = new CytolabEngine(99);
  restored.loadSnapshot(snap);
  assert.equal(restored.cells.length, engine.cells.length);
  assert.equal(restored.getSpeciesCounts()['test_sp'], 5);
  assert.ok(Math.abs(restored.simTime - engine.simTime) < 1e-6);
});
