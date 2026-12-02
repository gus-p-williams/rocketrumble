// The shared pieces added for the app fixes (D16, session D7-app-fixes): the spectrogram's
// color bar and whole-day color range (R4 P-04), how far to trust live amplitudes (P-03),
// the credits exports carry (P-12), the built list's age and coverage (P-11) and the
// fallback citation for a network with no DOI (P-13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { colorBarTicks, dayDbRange, dbRange, psdUnitLabel, stft } from '../docs/app/js/lib/spectral.js';
import { sensorCornerHz, geophoneGain, amplitudeTrust, SINGLE_GAIN_NOTE } from '../docs/app/js/lib/units.js';
import {
  normalizeLaunch, toCsv, toJson, parseUpload, exportCredits, listFreshness, GCAT_CREDIT, STALE_AFTER_DAYS,
} from '../docs/app/js/lib/launch.js';
import { creditItems, stationsAt } from '../docs/app/js/config.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 - 0.5; };
}

// --- color bar and whole-day range (P-04) ----------------------------------------------------

test('colorBarTicks: round numbers inside the range, about five of them', () => {
  assert.deepEqual(colorBarTicks(-143.2, -83.2), [-140, -130, -120, -110, -100, -90]);
  assert.deepEqual(colorBarTicks(-20, 40), [-20, -10, 0, 10, 20, 30, 40]);
  assert.deepEqual(colorBarTicks(0.3, 2.9), [0.5, 1, 1.5, 2, 2.5], 'steps below 1 dB');
  assert.deepEqual(colorBarTicks(5, 5), []);
  assert.deepEqual(colorBarTicks(NaN, 3), []);
  for (const t of colorBarTicks(-61, -1)) assert.ok(!Object.is(t, -0));
});

test('psdUnitLabel: power per hertz in dB for each unit', () => {
  assert.equal(psdUnitLabel('Pa'), 'dB re 1 Pa²/Hz');
  assert.equal(psdUnitLabel('m/s'), 'dB re 1 (m/s)²/Hz');
  assert.equal(psdUnitLabel(null), 'dB re 1 count²/Hz');
});

test('dayDbRange: one range for the whole record; the loud hour sets the top for every hour', () => {
  const sr = 20;
  const n = sr * 6 * 3600; // six hours
  const r = rng(7);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = r();
  // a loud 10-minute tone in hour 3
  for (let i = 3 * 3600 * sr; i < (3 * 3600 + 600) * sr; i++) d[i] += 20 * Math.sin(2 * Math.PI * 4 * (i / sr));
  const day = dayDbRange(d, sr, { nfft: 128, fMin: 0, fMax: sr / 2 });
  assert.equal(day.windows, Math.floor(n / 128));
  // a quiet hour scaled on its own has a much lower top than the day
  const quiet = stft(d.subarray(0, 3600 * sr), sr, { nfft: 128, overlap: 0.75, fMin: 0, fMax: sr / 2 });
  const own = dbRange(quiet.power, { lowPercentile: 20, maxRangeDb: 60 });
  assert.ok(day.hi > own.hi + 20, `day top ${day.hi} vs quiet hour ${own.hi}`);
  // the bottom is the quiet background in both (within a couple of dB)
  assert.ok(Math.abs(day.lo - own.lo) < 2 || day.lo === day.hi - 60, `${day.lo} vs ${own.lo}`);
  assert.ok(day.hi - day.lo <= 60 + 1e-9);
});

test('dayDbRange: one spike does not set the top; gaps are skipped; nothing usable gives NaN', () => {
  const sr = 25;
  const n = sr * 3 * 3600;
  const r = rng(3);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = r();
  const plain = dayDbRange(d, sr, { nfft: 128 });
  d[12345] = 1e6; // one huge sample
  const spiked = dayDbRange(d, sr, { nfft: 128 });
  assert.ok(Math.abs(spiked.hi - plain.hi) < 3, `${spiked.hi} vs ${plain.hi}`);
  d.fill(NaN, 0, sr * 3600); // the first hour missing
  const gappy = dayDbRange(d, sr, { nfft: 128 });
  assert.ok(gappy.windows < plain.windows && gappy.windows > 0);
  assert.deepEqual(dayDbRange(new Float32Array(10), sr, { nfft: 128 }), { lo: NaN, hi: NaN, windows: 0 });
  assert.deepEqual(dayDbRange(Array.from({ length: 300 }, () => NaN), sr, { nfft: 128 }).windows, 0, 'plain arrays too');
});

// --- amplitudes: approximate unless checked (P-03) ------------------------------------------

test('sensorCornerHz: geophones from descriptions and notes; broadband and pressure sensors null', () => {
  assert.equal(sensorCornerHz('1 Hz geophone (L-4C): weak below 1 Hz'), 1);
  assert.equal(sensorCornerHz('not named in the metadata; its poles are those of a 2.0 Hz geophone'), 2);
  assert.equal(sensorCornerHz('2 Hz geophone: weak below 2 Hz'), 2);
  assert.equal(sensorCornerHz('Mark Products L-22D'), 2);
  assert.equal(sensorCornerHz('Geotech S-13/Quanterra 330'), 1);
  assert.equal(sensorCornerHz('L4C/Q330'), 1);
  assert.equal(sensorCornerHz('Geospace GS-11D'), 4.5);
  for (const s of ['STRECKEISEN STS-2 (velocity sensor)', 'Nanometrics Trillium Compact PH/Nanometrics Cascad',
    'Hyperion 3113 infrasound sensor', 'CMG-3T,Velocity Sensor,GURALP', '', null, undefined]) {
    assert.equal(sensorCornerHz(s), null, String(s));
  }
});

test('geophoneGain: 1 well above the corner, 0.71 at it, about f² below it', () => {
  assert.ok(Math.abs(geophoneGain(20, 2) - 1) < 0.01);
  assert.ok(Math.abs(geophoneGain(2, 2) - 1 / 1.4) < 1e-9);
  assert.ok(Math.abs(geophoneGain(1, 2) - 0.24) < 0.01, 'the 1R pad geophones at 1 Hz (tests/response-check.test.js)');
  assert.ok(Math.abs(geophoneGain(0.5, 2) - 0.06) < 0.01);
});

test('amplitudeTrust: live channels approximate; a geophone below its corner named; a checked response not', () => {
  const live = { units: 'M/S', sensitivity: 6e8, sensitivityFreq: 1, sensor: 'STRECKEISEN STS-2' };
  const a = amplitudeTrust(live, { lo: 1, hi: 10 });
  assert.equal(a.approx, true);
  assert.equal(a.tag, 'approx.');
  assert.deepEqual(a.notes, [SINGLE_GAIN_NOTE]);

  const geo = amplitudeTrust({ units: 'M/S', sensitivity: 1e8, sensor: '' }, { lo: 1, hi: 10 }, { note: '2 Hz geophone: weak below 2 Hz' });
  assert.equal(geo.cornerHz, 2);
  assert.equal(geo.notes.length, 2);
  assert.match(geo.notes[1], /2 Hz geophone: at 1 Hz it gives about 24% .* 1–10 Hz band are too small/);
  assert.equal(amplitudeTrust({ units: 'M/S', sensitivity: 1e8 }, { lo: 3, hi: 10 }, { note: '2 Hz geophone' }).notes.length, 1,
    'a band above the corner: no corner note');

  // a sample channel with its full response: a flat STS-2-like response is checked
  const flat = { units: 'M/S', sensitivity: 6e8,
    response: { sensitivity: 6e8, sensitivityFreq: 1, stages: [{ hertz: false, normFactor: 1, zeros: [], poles: [] }] } };
  const resp = amplitudeTrust(flat, { lo: 1, hi: 10 });
  assert.equal(resp.checked, true);
  assert.equal(resp.approx, false);
  assert.equal(resp.tag, '');
  assert.equal(amplitudeTrust(flat, null).approx, true, 'the raw record is never "checked"');

  const disp = amplitudeTrust({ units: 'M', sensitivity: 1e9, sensitivityFreq: 1, response: flat.response }, { lo: 1, hi: 10 });
  assert.equal(disp.approx, true, 'a displacement sensitivity turned into velocity');
});

test('amplitudeTrust: a sample response far from flat in the band says how far and which way', () => {
  // two zeros at 0 and two poles at 2 Hz with damping 0.7 (a 2 Hz geophone), stated at 10 Hz
  const w0 = 2 * Math.PI * 2;
  const pole = [-0.7 * w0, w0 * Math.sqrt(1 - 0.49)];
  const stage = { hertz: false, normFactor: 1, zeros: [[0, 0], [0, 0]], poles: [pole, [pole[0], -pole[1]]] };
  const meta = { units: 'M/S', sensitivity: 1e8, response: { sensitivity: 1e8, sensitivityFreq: 10, stages: [stage] } };
  const t = amplitudeTrust(meta, { lo: 0.5, hi: 5 });
  assert.equal(t.checked, false);
  assert.equal(t.approx, true);
  assert.match(t.notes[0], /^At 0.5 Hz this sensor gives 6% of its stated sensitivity, so amplitudes there look too small.$/);
  assert.equal(amplitudeTrust(meta, { lo: 4, hi: 10 }).checked, true, 'above the corner it is flat enough');
});

// --- exports carry their credits (P-12) -------------------------------------------------------

const stp2 = normalizeLaunch(read('../docs/app/data/samples/fh-stp-2/launch.json'));
const recent = read('../docs/app/data/launches/recent.json');
const ll2 = normalizeLaunch(recent.launches[0]);

test('exportCredits: LL2 always for its launches; GCAT with citation, license, precision and changes', () => {
  assert.deepEqual(exportCredits([ll2]).length, 1);
  assert.match(exportCredits([ll2])[0], /Launch Library 2/);
  const both = exportCredits([ll2, stp2]);
  assert.equal(both.length, 2);
  assert.ok(both[1].includes(GCAT_CREDIT.citation));
  assert.match(both[1], /CC BY 4\.0 \(https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/\)/);
  assert.match(both[1], /only the minute/);
  assert.match(both[1], /Release 1\.8\.9/);
  assert.deepEqual(exportCredits([]), []);
});

test('CSV export: a credit cell on every row (GCAT precision named) and the T0 note; read back the same', () => {
  const csv = toCsv([ll2, stp2]);
  const [head, rowLl2, rowStp2] = csv.trim().split('\n');
  assert.match(head, /,source,t0_note,credit$/);
  assert.match(rowLl2, /,Launch Library 2 \(The Space Devs\)$/);
  assert.match(rowStp2, /GCAT release 1\.8\.9 \(J\. McDowell, planet4589\.org\/space\/gcat\), CC BY 4\.0, given to the minute \(see t0_note\)/);
  assert.match(rowStp2, /T0 is taken from the 1R pad seismometers/);
  const back = parseUpload(csv, {}).launches;
  assert.equal(back.length, 2);
  assert.equal(back[1].t0, stp2.t0);
  assert.equal(back[1].t0Precision, 'MIN');
  assert.equal(back[1].t0Note, stp2.t0Note, 'the T0 note survives a round trip');
});

test('JSON export: credits from the launches, after any given, without repeats', () => {
  const j = JSON.parse(toJson([ll2, stp2], { credits: ['Made with RocketRumble.'], exported: 'x' }));
  assert.equal(j.credits[0], 'Made with RocketRumble.');
  assert.ok(j.credits.some((c) => c.includes(GCAT_CREDIT.citation)));
  const again = JSON.parse(toJson([ll2], { credits: exportCredits([ll2]) }));
  assert.equal(again.credits.length, 1, 'no repeats');
  assert.equal(parseUpload(toJson([ll2, stp2]), {}).launches.length, 2, 'still read back');
});

// --- the built list's age and coverage (P-11) ----------------------------------------------

const NOW = Date.parse('2026-12-02T12:00:00Z');

test('listFreshness: a fresh, complete list from the main server has no problems', () => {
  const f = listFreshness({ fetched: '2026-12-02T09:20:00Z', server: 'prod', count: 152, complete: true,
    first: '2025-12-03T00:00:00Z', last: '2026-12-01T00:00:00Z' }, NOW);
  assert.deepEqual(f.problems, []);
  assert.equal(f.stale, false);
  assert.equal(f.partial, false);
  assert.equal(f.ageDays, 0.1);
  assert.equal(f.summary, '152 launches, 2025-12-03 to 2026-12-01, fetched 2026-12-02 09:20:00 UTC (0.1 days old), from prod, complete');
});

test('listFreshness: stale, partial, development server and no date each named', () => {
  const stale = listFreshness({ fetched: '2026-11-25T09:00:00Z', server: 'prod', count: 150, complete: true }, NOW);
  assert.equal(stale.stale, true);
  assert.match(stale.problems[0], /7 days old \(fetched 2026-11-25\)/);
  assert.match(stale.summary, /STALE$/);
  assert.equal(listFreshness({ fetched: new Date(NOW - STALE_AFTER_DAYS * 86400000).toISOString(), server: 'prod' }, NOW).stale,
    false, 'exactly the limit is not stale yet');

  const gaps = listFreshness({ fetched: '2026-12-02T09:00:00Z', server: 'prod', complete: false,
    gaps: [{ from: '2026-01-01T00:00:00Z', to: '2026-02-01T00:00:00Z' }] }, NOW);
  assert.equal(gaps.partial, true);
  assert.match(gaps.problems[0], /from 2026-01-01 to 2026-02-01 may be missing/);
  assert.match(gaps.summary, /PARTIAL \(may be missing: 2026-01-01 to 2026-02-01\)/);
  assert.equal(listFreshness({ fetched: '2026-12-02T09:00:00Z', truncated: true }, NOW).partial, true);

  const dev = listFreshness(recent.provenance, NOW);
  assert.equal(dev.dev, true);
  assert.match(dev.problems.at(-1), /development server/);

  const none = listFreshness(null, NOW);
  assert.equal(none.stale, true);
  assert.equal(none.ageDays, null);
  assert.match(none.problems[0], /no fetch date/);
});

// --- citations: a network with no DOI (P-13) ------------------------------------------------

test('creditItems: a network without a DOI is cited by name, registry entry and data center DOI', () => {
  const items = creditItems(['PG', 'CI']);
  const pg = items.find((i) => i.text.startsWith('PG:'));
  assert.equal(pg.doi, '10.7932/NCEDC');
  assert.equal(pg.url, 'https://www.fdsn.org/networks/detail/PG/');
  assert.match(pg.text, /no DOI/);
  assert.equal(items.find((i) => i.text.startsWith('CI:')).doi, '10.7914/SN/CI');
  assert.match(items.at(-1).text, /tile\.openstreetmap\.org/, 'the map tiles named as an outside source');
});

test('config: the 1R pad seismometers carry their 2 Hz geophone note (live corner warning)', () => {
  const pads = stationsAt('cape', Date.parse('2019-06-25T06:30:00Z')).filter((s) => s.net === '1R');
  assert.ok(pads.length >= 4);
  for (const s of pads) assert.equal(sensorCornerHz(s.note), 2, s.sta);
});
