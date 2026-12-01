// FDSN helpers: routing to data centers (decision D2), station text, dataselect bodies,
// matching requests and choosing among locations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_CENTERS, dataCenterFor, fdsnTime, parseStationText, dataselectPostBody, channelKey,
  matchesRequest, compareLocations, chooseTraces,
} from '../docs/app/js/lib/fdsn.js';

const HEADER = '#Network | Station | Location | Channel | Latitude | Longitude | Elevation | Depth | Azimuth | Dip | SensorDescription | Scale | ScaleFreq | ScaleUnits | SampleRate | StartTime | EndTime';

test('routing: CI to SCEDC; BK, NC, PG, CE to NCEDC; everything else to EarthScope', () => {
  assert.equal(dataCenterFor('CI').id, 'SCEDC');
  for (const net of ['BK', 'NC', 'PG', 'CE']) assert.equal(dataCenterFor(net).id, 'NCEDC', net);
  for (const net of ['IU', 'N4', 'SB', '1R', 'PB', 'NP', '2U']) assert.equal(dataCenterFor(net).id, 'EarthScope', net);
  assert.equal(dataCenterFor('ci'), DATA_CENTERS.SCEDC, 'lower case works too');
  assert.equal(DATA_CENTERS.SCEDC.base, 'https://service.scedc.caltech.edu/fdsnws');
  assert.equal(DATA_CENTERS.NCEDC.base, 'https://service.ncedc.org/fdsnws');
  assert.equal(DATA_CENTERS.EarthScope.base, 'https://service.earthscope.org/fdsnws');
});

test('routing: network AM is refused (decision D5)', () => {
  assert.throws(() => dataCenterFor('AM'), /D5/);
  assert.throws(() => dataCenterFor('am'), /D5/);
});

test('fdsnTime drops the Z', () => {
  assert.equal(fdsnTime(Date.UTC(2026, 9, 10, 7, 39, 44, 580)), '2026-10-10T07:39:44.580');
});

test('station text: grouped by station, with units, sensor and depth', () => {
  const txt = [HEADER,
    'SB|CPSLO|00|HDF|35.3021|-120.6672|100.0|0.0|0|0|Hyperion IFS3111|12121.7|0.4|PA|100.0|2020-01-24T00:00:00|',
    'SB|CPSLO|01|HHZ|35.3021|-120.6672|100.0|2.5|0|-90|Velocity Transducer|3.15E8|1.0|M/S|100.0|2017-09-01T00:00:00|',
    'CI|LOC||HHZ|34.690735|-120.446901|300.0|2.4|0|-90|MBB-2,Velocity Sensor|314585000|0.03|m/s|100|2014-06-19T00:00:00|',
    ''].join('\r\n');
  const st = parseStationText(txt);
  assert.equal(st.length, 2);
  const cp = st.find((s) => s.sta === 'CPSLO');
  assert.equal(cp.lat, 35.3021);
  assert.equal(cp.channels.length, 2);
  assert.deepEqual(cp.channels[0], {
    loc: '00', cha: 'HDF', sampleRate: 100, depthM: 0, azimuth: 0, dip: 0, sensor: 'Hyperion IFS3111',
    sensitivity: 12121.7, sensitivityFreq: 0.4, units: 'PA',
  });
  assert.equal(cp.channels[1].depthM, 2.5);
  const loc = st.find((s) => s.sta === 'LOC').channels[0];
  assert.equal(loc.loc, '');
  assert.equal(loc.units, 'M/S');
  assert.equal(loc.sensor, 'MBB-2,Velocity Sensor');
});

test('dataselect POST body: one line per channel, -- for empty location, * passes through', () => {
  const body = dataselectPostBody([{ net: 'SB', sta: 'CPSLO', loc: '00', cha: 'HDF' },
    { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, { net: 'BK', sta: 'PABC', loc: '*', cha: 'HHZ' }],
  Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 0, 1, 30));
  assert.equal(body, 'SB CPSLO 00 HDF 2026-01-01T00:00:00.000 2026-01-01T00:01:30.000\n' +
    'CI LOC -- HHZ 2026-01-01T00:00:00.000 2026-01-01T00:01:30.000\n' +
    'BK PABC * HHZ 2026-01-01T00:00:00.000 2026-01-01T00:01:30.000\n');
});

test('matching requests: exact location, empty location as "" or "--", and *', () => {
  const ch = { net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' };
  assert.equal(channelKey(ch), 'CI.LOC..HHZ');
  assert.ok(matchesRequest({ net: 'CI', sta: 'LOC', loc: '', cha: 'HHZ' }, ch));
  assert.ok(matchesRequest({ net: 'CI', sta: 'LOC', loc: '--', cha: 'HHZ' }, ch));
  assert.ok(matchesRequest({ net: 'CI', sta: 'LOC', loc: '*', cha: 'HHZ' }, ch));
  assert.ok(!matchesRequest({ net: 'CI', sta: 'LOC', loc: '00', cha: 'HHZ' }, ch));
  assert.ok(!matchesRequest({ net: 'CI', sta: 'LOC', loc: '', cha: 'HHN' }, ch));
});

test('location order for ties: 00, then empty, then the rest', () => {
  assert.deepEqual(['10', '', '01', '00'].sort(compareLocations), ['00', '', '01', '10']);
});

test('chooseTraces: one trace per request; * keeps the most samples; all-NaN counts as no data', () => {
  const tr = (loc, data) => ({ net: 'N4', sta: '060A', loc, cha: 'BDF', sampleRate: 1, startMs: 0, data: Float32Array.from(data) });
  const traces = [tr('EP', [1, 2, NaN, NaN]), tr('32', [1, 2, 3, NaN]), tr('00', [NaN, NaN, NaN, NaN])];
  const [star, ep, zero, none] = chooseTraces([
    { net: 'N4', sta: '060A', loc: '*', cha: 'BDF' },
    { net: 'N4', sta: '060A', loc: 'EP', cha: 'BDF' },
    { net: 'N4', sta: '060A', loc: '00', cha: 'BDF' },
    { net: 'N4', sta: '060A', loc: '', cha: 'BDF' },
  ], traces);
  assert.equal(star.loc, '32');
  assert.equal(star.gapFraction, 0.25);
  assert.equal(ep.loc, 'EP');
  assert.equal(ep.gapFraction, 0.5);
  assert.equal(zero, null);
  assert.equal(none, null);
  // A tie prefers 00, then the empty location.
  const tie = chooseTraces([{ net: 'X', sta: 'A', loc: '*', cha: 'HHZ' }], [
    { net: 'X', sta: 'A', loc: '10', cha: 'HHZ', data: Float32Array.from([1, 2]) },
    { net: 'X', sta: 'A', loc: '', cha: 'HHZ', data: Float32Array.from([1, 2]) },
    { net: 'X', sta: 'A', loc: '00', cha: 'HHZ', data: Float32Array.from([1, 2]) },
  ]);
  assert.equal(tie[0].loc, '00');
});
