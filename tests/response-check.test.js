// Is one number (the sensor's overall sensitivity) enough to turn counts into Pa or m/s at
// 0.5-10 Hz? tools/samples/make_sample.py removed each sample channel's FULL instrument
// response with ObsPy and saved the RMS and peak in tests/fixtures/response-check.json. Here
// the app's own processing (docs/app/js/launch-explorer/process.js: single gain, causal
// band-pass) must give the same RMS within 12% on every channel and band.
//
// What the fixture shows (and why the limit is 12%, not 1%):
// - Broadband sensors whose sensitivity is stated at 0.02 Hz (STS-2, STS-6A, Trillium) read
//   3 to 10% higher at 1-10 Hz with the full response.
// - The 1R pad seismometers (2019) are 2 Hz geophones: below 2 Hz their output falls
//   (0.24 x at 1 Hz, 0.06 x at 0.5 Hz). Their records are dominated by the launch and booms
//   above 2 Hz, so the RMS still agrees, but peaks can be off by up to about 20%.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadSample } from './support/samples.js';
import { processTrace } from '../docs/app/js/launch-explorer/process.js';
import { rmsIn, peakIn } from '../docs/app/js/lib/arrivals.js';
import { bandResponse } from '../docs/app/js/lib/response.js';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/response-check.json', import.meta.url), 'utf8'));
const bySample = new Map();
for (const e of fixture.entries) {
  if (!bySample.has(e.sample)) bySample.set(e.sample, []);
  bySample.get(e.sample).push(e);
}

test('the fixture covers every channel of every sample in both bands', async () => {
  assert.equal(bySample.size, 7);
  for (const [slug, entries] of bySample) {
    const s = await loadSample(slug);
    for (const c of s.channels) {
      for (const band of [[0.5, 10], [1, 10]]) {
        assert.ok(entries.some((e) => e.id === s.id(c) && e.band[0] === band[0] && e.band[1] === band[1]),
          `${slug} ${s.id(c)} ${band}`);
      }
    }
  }
});

for (const [slug, entries] of bySample) {
  test(`single gain matches full response removal: ${slug}`, async () => {
    const s = await loadSample(slug);
    for (const e of entries) {
      const tr = s.byId.get(e.id);
      assert.ok(tr, `${e.id} loaded`);
      const out = processTrace(tr, s.channel(e.id), { lo: e.band[0], hi: e.band[1] });
      assert.ok(out, `${e.id}: units`);
      const a = (Date.parse(e.windowStart) - s.t0Ms) / 1000;
      const b = (Date.parse(e.windowEnd) - s.t0Ms) / 1000;
      const rms = rmsIn(out, s.t0Ms, a, b);
      const peak = peakIn(out, s.t0Ms, a, b).peak;
      const what = `${slug} ${e.id} ${e.band.join('-')} Hz`;
      // The browser's pipeline reproduces ObsPy's single-gain numbers...
      assert.ok(Math.abs(rms / e.rmsGain - 1) < 0.05, `${what}: RMS ${rms} vs ObsPy single gain ${e.rmsGain}`);
      // ...and those are within 12% of the full response (RMS), 25% (peak).
      assert.ok(Math.abs(rms / e.rmsFull - 1) < 0.12, `${what}: RMS ${rms} vs full response ${e.rmsFull}`);
      assert.ok(Math.abs(peak / e.peakFull - 1) < 0.25, `${what}: peak ${peak} vs full response ${e.peakFull}`);
    }
  });
}

test('bandResponse flags the 2 Hz geophones below 2 Hz and passes the broadband sensors', async () => {
  const stp2 = await loadSample('fh-stp-2');
  const firep = bandResponse(stp2.channel('1R.FIREP.00.EHZ').response, 0.5, 10);
  assert.equal(firep.worstHz, 0.5);
  assert.ok(firep.worst < 0.1, `FIREP at 0.5 Hz: ${firep.worst}`);
  assert.ok(bandResponse(stp2.channel('1R.FIREP.00.EHZ').response, 1, 10).worst < 0.4, 'FIREP at 1 Hz');
  const sda = await loadSample('sda-t1tl-a');
  for (const id of ['CI.LOC..HHZ', 'CI.GATR..HHZ', 'SB.CPSLO.00.HDF', 'SB.CPSLO.01.HHZ']) {
    const b = bandResponse(sda.channel(id).response, 0.5, 10);
    assert.ok(b.worst > 0.85 && b.worst < 1.2, `${id}: ${b.worst} at ${b.worstHz} Hz`);
  }
});
