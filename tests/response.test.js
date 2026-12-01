// Instrument response from StationXML poles and zeros (lib/response.js), on a made-up
// 1 Hz geophone: flat above 1 Hz, falling 100x per decade below it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseResponse, responseAmplitude } from '../docs/app/js/lib/response.js';

// Two zeros at 0 and two poles at -4.443 +- 4.443i rad/s (1 Hz, damping 0.707).
const XML = `<FDSNStationXML><Network code="NC"><Station code="X"><Channel code="EHZ" locationCode="">
<Response>
 <InstrumentSensitivity><Value>1.0E8</Value><Frequency>10.0</Frequency>
  <InputUnits><Name>M/S</Name><Description>Velocity</Description></InputUnits></InstrumentSensitivity>
 <Stage number="1"><PolesZeros><InputUnits><Name>M/S</Name></InputUnits>
  <PzTransferFunctionType>LAPLACE (RADIANS/SECOND)</PzTransferFunctionType>
  <NormalizationFactor>1.0</NormalizationFactor><NormalizationFrequency>10.0</NormalizationFrequency>
  <Zero number="0"><Real>0</Real><Imaginary>0</Imaginary></Zero>
  <Zero number="1"><Real>0</Real><Imaginary>0</Imaginary></Zero>
  <Pole number="0"><Real>-4.443</Real><Imaginary>4.443</Imaginary></Pole>
  <Pole number="1"><Real>-4.443</Real><Imaginary>-4.443</Imaginary></Pole>
 </PolesZeros></Stage>
</Response></Channel></Station></Network></FDSNStationXML>`;

test('parseResponse reads the sensitivity, units and poles and zeros', () => {
  const r = parseResponse(XML);
  assert.equal(r.sensitivity, 1e8);
  assert.equal(r.sensitivityFreq, 10);
  assert.equal(r.inputUnits, 'M/S');
  assert.equal(r.stages.length, 1);
  assert.equal(r.stages[0].hertz, false);
  assert.deepEqual(r.stages[0].zeros, [[0, 0], [0, 0]]);
  assert.deepEqual(r.stages[0].poles[0], [-4.443, 4.443]);
});

test('responseAmplitude: the sensitivity at its frequency, flat above 1 Hz, 100x per decade below', () => {
  const r = parseResponse(XML);
  assert.ok(Math.abs(responseAmplitude(r, 10) - 1e8) < 1);
  assert.ok(Math.abs(responseAmplitude(r, 20) / 1e8 - 1) < 0.01);
  const ratio = responseAmplitude(r, 0.1) / responseAmplitude(r, 0.01);
  assert.ok(Math.abs(ratio - 100) < 1, `ratio ${ratio}`);
});

test('parseResponse wants exactly one channel', () => {
  assert.throws(() => parseResponse('<FDSNStationXML></FDSNStationXML>'), /one channel/);
});
