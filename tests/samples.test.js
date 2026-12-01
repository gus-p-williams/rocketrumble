// The seven offline samples (decision D13), read as the app reads them: the expected
// channels load, missing ones are named, sizes stay small, credits are complete, the launch
// records parse, and SDA T1TL-A's booster boom arrives inside its predicted window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SAMPLES, listSamples, loadSample } from './support/samples.js';
import { normalizeLaunch } from '../docs/app/js/lib/launch.js';
import { NETWORKS, EXPLORER } from '../docs/app/js/config.js';
import { processTrace } from '../docs/app/js/launch-explorer/process.js';
import {
  landLandings, geometry, boomTimes, phaseWindows, loudestIn, rmsIn,
} from '../docs/app/js/lib/arrivals.js';

const expected = JSON.parse(fs.readFileSync(new URL('./fixtures/samples-expected.json', import.meta.url), 'utf8'));
const SLUGS = ['sda-t1tl-a', 'nrol-179', 'starlink-17-45', 'crew-12', 'fh-stp-2', 'fh-roman', 'artemis-ii'];
const dir = (slug) => fileURLToPath(new URL(`${slug}/`, SAMPLES));

test('the index lists the seven samples, in order, under 25 MB in all', async () => {
  const list = await listSamples();
  assert.deepEqual(list.map((s) => s.slug), SLUGS);
  let total = 0;
  for (const s of list) {
    for (const f of ['launch.json', 'stations.json', 'waveforms.mseed', 'ABOUT.txt']) {
      assert.ok(fs.existsSync(dir(s.slug) + f), `${s.slug}/${f}`);
    }
    const bytes = fs.statSync(`${dir(s.slug)}waveforms.mseed`).size;
    assert.ok(bytes < 4e6, `${s.slug}: ${bytes} bytes of waveforms`);
    total += bytes;
    assert.ok(s.title && s.blurb && s.t0, `${s.slug}: title, blurb, t0`);
  }
  assert.ok(total < 25e6, `${total} bytes in all`);
});

for (const slug of SLUGS) {
  test(`${slug}: loads its expected channels and names the missing ones`, async () => {
    const s = await loadSample(slug);
    const want = expected[slug];
    assert.deepEqual(s.channels.map(s.id).sort(), [...want.channels].sort(), 'channels');
    assert.deepEqual(s.missing.map(s.id).sort(), [...want.missing].sort(), 'missing');
    for (const m of s.missing) assert.ok(m.reason, `${s.id(m)} has a reason`);
    assert.deepEqual(s.notLoaded, [], 'every listed channel has a record');
    for (const c of s.channels) {
      assert.notEqual(c.net, 'AM');
      assert.ok(['pressure', 'seismic'].includes(c.kind), `${s.id(c)} kind`);
      assert.ok(Number.isFinite(c.lat) && Number.isFinite(c.lon) && c.sensitivity > 0, `${s.id(c)} metadata`);
      const tr = s.byId.get(s.id(c));
      // The record covers the plotted window (T0 - 5 min to T0 + 20/25 min), mostly without gaps.
      const post = s.launch.site === 'cape' ? 1500 : 1200;
      let nan = 0;
      const i0 = Math.round(((s.t0Ms - 300000) - tr.startMs) / 1000 * tr.sampleRate);
      const i1 = Math.round(((s.t0Ms + post * 1000) - tr.startMs) / 1000 * tr.sampleRate);
      for (let i = i0; i < i1; i++) if (Number.isNaN(tr.data[i])) nan++;
      assert.ok(nan / (i1 - i0) < 0.05, `${s.id(c)}: ${(100 * nan / (i1 - i0)).toFixed(1)}% missing`);
      assert.ok(processTrace(tr, c, { lo: 1, hi: 10 }), `${s.id(c)}: converts to Pa or m/s`);
    }
  });

  test(`${slug}: the launch record is valid and its credits are complete`, async () => {
    const s = await loadSample(slug);
    const L = normalizeLaunch(s.launch);
    assert.ok(['vandenberg', 'cape'].includes(L.site));
    assert.ok(Number.isFinite(L.pad.lat) && Number.isFinite(L.pad.lon));
    assert.ok(Math.abs(Date.parse(L.t0) - s.t0Ms) < 1, 't0 unchanged');
    assert.equal(s.launch.sample, slug);
    const about = fs.readFileSync(`${dir(slug)}ABOUT.txt`, 'utf8');
    for (const net of new Set(s.channels.map((c) => c.net))) {
      assert.ok(NETWORKS[net], `${net} is in config.js NETWORKS`);
      if (NETWORKS[net].doi) assert.ok(about.includes(NETWORKS[net].doi), `${slug} ABOUT.txt cites ${net} ${NETWORKS[net].doi}`);
    }
    if ((s.launch.credits || []).includes('gcat')) assert.match(about, /GCAT/);
  });
}

test('FH STP-2: T0 from the pad seismometers, landing times unknown (assumed T0 + 7.5 min)', async () => {
  const s = await loadSample('fh-stp-2');
  assert.equal(s.launch.t0, '2019-06-25T06:29:55.6Z');
  assert.match(s.launch.t0Note, /1R pad seismometers/);
  const lands = landLandings(s.launch, EXPLORER);
  assert.deepEqual(lands.map((l) => l.zone), ['LZ-1', 'LZ-2']);
  assert.ok(lands.every((l) => l.assumed && l.tSec === 450));
});

test('Starlink 17-45: droneship landing, so no boom is predicted', async () => {
  const s = await loadSample('starlink-17-45');
  assert.equal(landLandings(s.launch).length, 0);
  assert.ok(s.launch.landings.some((l) => l.type === 'ASDS'));
});

test("SDA T1TL-A: the booster's boom arrives inside its predicted window at every station", async () => {
  const s = await loadSample('sda-t1tl-a');
  const lands = landLandings(s.launch, EXPLORER);
  assert.equal(lands.length, 1);
  assert.equal(lands[0].tSec, 439);
  for (const c of s.channels) {
    const what = `${s.id(c)}`;
    const tr = processTrace(s.byId.get(s.id(c)), c, { lo: 1, hi: 10 });
    const { dPad, dLz } = geometry(s.launch, c, lands);
    const [marker] = boomTimes(lands, dLz, EXPLORER);
    const win = phaseWindows(dPad, lands, dLz);
    const [boom] = win.booms;
    // The loudest second inside the boom window comes a little after the marker (the marker
    // is the boom's earliest likely arrival; Stage 0 onsets fell on it).
    const loud = loudestIn(tr, s.t0Ms, boom.from, boom.to, 1);
    assert.ok(loud.tSec >= marker.tSec - 15 && loud.tSec <= marker.tSec + 45,
      `${what}: loudest at ${loud.tSec.toFixed(1)} s, marker ${marker.tSec.toFixed(1)} s`);
    // It stands well above the noise of the 3 minutes before liftoff.
    const noise = rmsIn(tr, s.t0Ms, -180, 0);
    assert.ok(loud.rms / noise > 4, `${what}: boom ${loud.rms} vs noise ${noise}`);
    // At the seismometers near the base the boom is the loudest thing after the launch
    // window: search from the end of the launch window to T0 + 20 min.
    if (c.kind === 'seismic' && dPad < 45) {
      const after = loudestIn(tr, s.t0Ms, win.launch[1], 1200, 1);
      assert.ok(after.tSec >= boom.from && after.tSec <= boom.to,
        `${what}: loudest after the launch window at ${after.tSec.toFixed(1)} s, boom window ${boom.from.toFixed(0)}-${boom.to.toFixed(0)} s`);
    }
  }
});
