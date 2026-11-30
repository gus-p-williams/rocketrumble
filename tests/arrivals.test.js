// Arrival times, distances and windows (docs/app/js/lib/arrivals.js): sound from the pad,
// booster boom markers (landing - 40 s + d / 0.34 km/s), assumed landing times, windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  landLandings, geometry, soundTime, boomTimes, phaseWindows, peakIn, rmsIn, loudestIn,
  distanceAxis, indexRange,
} from '../docs/app/js/lib/arrivals.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);

// SDA T1TL-A (Stage 0): SLC-4E, booster to LZ-4 439 s after liftoff.
const SDA = {
  t0: '2026-10-10T07:39:44Z',
  pad: { name: 'SLC-4E', lat: 34.632, lon: -120.611 },
  landings: [
    { type: 'RTLS', zone: 'LZ-4', lat: 34.632994, lon: -120.615193, time: '2026-10-10T07:47:03Z' },
  ],
};
const LOC = { lat: 34.690735, lon: -120.446901 }; // CI.LOC
const GATR = { lat: 34.55266, lon: -120.50235 }; // CI.GATR
const CPSLO = { lat: 35.3021, lon: -120.6672 }; // SB.CPSLO

test('land landings: time after T0, droneships and unknown places left out, unknown times assumed', () => {
  assert.deepEqual(landLandings(SDA), [{ zone: 'LZ-4', lat: 34.632994, lon: -120.615193, tSec: 439, assumed: false }]);
  const mixed = {
    t0: '2019-06-25T06:29:55.6Z',
    landings: [
      { type: 'RTLS', zone: 'LZ-1', lat: 28.485712, lon: -80.542963, time: null },
      { type: 'RTLS', zone: 'LZ-2', lat: 28.48775, lon: -80.544964 },
      { type: 'ASDS', zone: 'OCISLY', lat: null, lon: null, time: null },
      { type: 'RTLS', zone: 'LZ-9', lat: null, lon: null, time: null },
      { type: 'EXP', zone: null, lat: null, lon: null, time: null },
    ],
  };
  const got = landLandings(mixed);
  assert.equal(got.length, 2);
  assert.ok(got.every((l) => l.assumed && l.tSec === 450), 'T0 + 7.5 min when the time is unknown');
  assert.equal(landLandings({ ...mixed, landings: [] }).length, 0);
  assert.equal(landLandings(mixed, { assumedLandingSec: 500 })[0].tSec, 500);
});

test('distances to the pad and landing zone match the Stage 0 report', () => {
  const g = geometry(SDA, LOC);
  near(g.dPad, 16.4, 0.3, 'CI.LOC to SLC-4E');
  near(g.dLz['LZ-4'], 16.7, 0.5, 'CI.LOC to LZ-4');
  near(geometry(SDA, GATR).dPad, 13.0, 0.5, 'CI.GATR to SLC-4E');
  near(geometry(SDA, CPSLO).dPad, 74.5, 1, 'SB.CPSLO to SLC-4E');
});

test('sound from the pad: d / v', () => {
  near(soundTime(34, 0.34), 100, 1e-9, '34 km at 0.34 km/s');
  near(soundTime(13, 0.34), 38.2, 0.1, 'CI.GATR, as in the report (39 s)');
  near(soundTime(98, 0.34), 288.2, 0.1, 'IU.DWPF');
});

test('boom marker: landing - 40 s + distance to the landing zone / 0.34 km/s', () => {
  const lands = landLandings(SDA);
  const { dLz } = geometry(SDA, LOC);
  const [b] = boomTimes(lands, dLz);
  near(b.tSec, 439 - 40 + dLz['LZ-4'] / 0.34, 1e-9, 'formula');
  near(b.tSec, 448, 2, 'CI.LOC (observed boom onset 447 s in Stage 0)');
  assert.equal(b.zone, 'LZ-4');
  assert.equal(b.assumed, false);
  // Options change speed and lead.
  near(boomTimes(lands, { 'LZ-4': 34 }, { boomSpeed: 0.34, boomLeadSec: 0 })[0].tSec, 539, 1e-9, 'no lead');
  // Assumed landing: T0 + 450 s - 40 s + d / 0.34.
  const assumed = landLandings({ ...SDA, landings: [{ ...SDA.landings[0], time: null }] });
  const [ba] = boomTimes(assumed, { 'LZ-4': 17 });
  near(ba.tSec, 450 - 40 + 50, 1e-9, 'assumed');
  assert.equal(ba.assumed, true);
});

test('windows: launch window ends where the boom window starts; assumed landings widen it', () => {
  const lands = landLandings(SDA);
  const w = phaseWindows(16, lands, { 'LZ-4': 17 });
  near(w.launch[0], 16 / 0.35 - 10, 1e-9, 'launch from');
  const boomFrom = 439 + 17 / 0.35 - 45;
  near(w.booms[0].from, boomFrom, 1e-9, 'boom from');
  near(w.booms[0].to, 439 + 17 / 0.28 + 30, 1e-9, 'boom to');
  near(w.launch[1], Math.min(16 / 0.18 + 60, boomFrom), 1e-9, 'launch to');
  const wa = phaseWindows(16, [{ ...lands[0], assumed: true }], { 'LZ-4': 17 });
  near(wa.booms[0].to - w.booms[0].to, 90, 1e-9, '+120 s instead of +30 s');
  // No landing on land: the launch window runs to d / 0.18 + 60 s.
  const none = phaseWindows(98, [], {});
  assert.deepEqual(none.booms, []);
  near(none.launch[1], 98 / 0.18 + 60, 1e-9, 'far station, no boom');
  // Two boosters landing together on neighboring zones share one window.
  const two = [
    { zone: 'LZ-1', lat: 0, lon: 0, tSec: 450, assumed: true },
    { zone: 'LZ-2', lat: 0, lon: 0, tSec: 450, assumed: true },
  ];
  const w2 = phaseWindows(7, two, { 'LZ-1': 10.0, 'LZ-2': 10.2 });
  assert.equal(w2.booms.length, 1);
  assert.equal(w2.booms[0].zone, 'LZ-1 + LZ-2');
});

test('peak, RMS and loudest moment inside a window, skipping gaps', () => {
  const t0Ms = Date.parse('2026-10-10T07:39:44Z');
  const sr = 10;
  const data = new Float32Array(600).fill(0); // 60 s from T0 - 10 s
  const tr = { startMs: t0Ms - 10000, sampleRate: sr, data };
  data[300] = -5; // T0 + 20 s
  data[301] = NaN;
  for (let i = 400; i < 410; i++) data[i] = 2; // T0 + 30 s to 31 s
  assert.deepEqual(indexRange(tr, t0Ms, 0, 10), [100, 200]);
  const p = peakIn(tr, t0Ms, 0, 40);
  assert.equal(p.peak, 5);
  near(p.tSec, 20, 1e-9, 'peak time');
  assert.equal(peakIn(tr, t0Ms, 21, 25).peak, 0);
  assert.ok(Number.isNaN(peakIn(tr, t0Ms, 21, 25).tSec));
  near(rmsIn(tr, t0Ms, 30, 31), 2, 1e-9, 'rms');
  assert.ok(Number.isNaN(rmsIn({ ...tr, data: new Float32Array(600).fill(NaN) }, t0Ms, 0, 10)));
  const l = loudestIn(tr, t0Ms, 25, 40, 1);
  near(l.tSec, 30.45, 0.06, 'loudest 1 s');
  near(l.rms, 2, 1e-9, 'its rms');
});

test('distance axis: linear for one site, logarithmic for pad stations with far ones', () => {
  const lin = distanceAxis([13, 16, 24, 32, 41, 58, 75]);
  assert.equal(lin.log, false);
  assert.ok(lin.lo <= 13 && lin.hi >= 75);
  assert.equal(lin.pos(20), 20);
  assert.ok(lin.ticks.length >= 3);
  const log = distanceAxis([7, 11, 98, 176]);
  assert.equal(log.log, true);
  near(log.pos(100), 2, 1e-12, 'log10');
  assert.ok(log.ticks.includes(10) && log.ticks.includes(100));
  assert.equal(distanceAxis([]).ticks.length, 0);
});
