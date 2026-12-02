// What the Explorer says when a data center failed (R5-03):
// docs/app/js/launch-explorer/failures.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centerFailures, noRecordsMessage, missingWhy, joinReasons } from '../docs/app/js/launch-explorer/failures.js';

const net = { failure: 'network', reason: 'SCEDC could not be reached (network blocked or offline?)' };
const http = { failure: 'http', status: 500, reason: 'SCEDC answered with an error (HTTP 500)' };
const slow = { failure: 'timeout', reason: 'NCEDC did not answer within 90 s' };
const bad = { failure: 'unreadable', reason: 'EarthScope sent data that could not be read (truncated record)' };
const none = { reason: 'no data' };

test('centerFailures: only entries with a failure, one per reason', () => {
  assert.deepEqual(centerFailures([none, http, http, { ...http }, none]), [http]);
  assert.deepEqual(centerFailures([net, slow]).map((f) => f.failure), ['network', 'timeout']);
  assert.deepEqual(centerFailures([none, { reason: 'SCEDC could not be reached (it answered 500)' }]), [],
    'the words alone (no failure field) are a plain answer: no regex on reasons');
  assert.deepEqual(centerFailures(undefined), []);
});

test('centerFailures: a failure without a reason gets one', () => {
  assert.equal(centerFailures([{ failure: 'http', status: 503 }])[0].reason, 'a data center answered with an error (HTTP 503)');
  assert.match(centerFailures([{ failure: 'network' }])[0].reason, /could not be reached \(network blocked or offline\?\)/);
  assert.match(centerFailures([{ failure: 'timeout' }])[0].reason, /did not answer in time/);
  assert.match(centerFailures([{ failure: 'unreadable' }])[0].reason, /could not be read/);
});

test('noRecordsMessage: names what happened; nothing when no center failed', () => {
  assert.equal(noRecordsMessage([http, http]),
    'No records could be loaded: SCEDC answered with an error (HTTP 500). Try again later, or open an offline sample from the Launch List.');
  assert.equal(noRecordsMessage([net]),
    'No records could be loaded: SCEDC could not be reached (network blocked or offline?). Check the connection, then try again, or open an offline sample from the Launch List.');
  assert.match(noRecordsMessage([slow, none]), /^No records could be loaded: NCEDC did not answer within 90 s\. Try again later/);
  assert.match(noRecordsMessage([http, slow]), /SCEDC answered with an error \(HTTP 500\); NCEDC did not answer within 90 s\./);
  assert.doesNotMatch(noRecordsMessage([http]), /network blocked/, 'an HTTP error is not a network problem');
  assert.equal(noRecordsMessage([none, none]), '');
  assert.equal(noRecordsMessage([]), '');
});

test('missingWhy: the reasons of failed centers, else the usual words', () => {
  assert.match(missingWhy([none]), /^Stations go quiet for many reasons/);
  assert.equal(missingWhy([http, http]), 'SCEDC answered with an error (HTTP 500): try again later.');
  assert.match(missingWhy([bad, none]), /^EarthScope sent data that could not be read \(truncated record\): try again later\. The others have no record/);
  assert.match(missingWhy([{ failure: 'timeout' }]), /^A data center did not answer in time: try again later\.$/);
  assert.equal(missingWhy([net]), 'SCEDC could not be reached (network blocked or offline?): check the connection, then try again.');
});

test('joinReasons: centers that failed the same way are named together', () => {
  const at = (center, what, failure = 'http') => ({ failure, reason: `${center} ${what}` });
  const e500 = 'answered with an error (HTTP 500)';
  assert.equal(joinReasons(centerFailures([at('SCEDC', e500), at('EarthScope', e500), at('NCEDC', e500)])),
    `SCEDC, EarthScope and NCEDC ${e500}`);
  assert.equal(joinReasons(centerFailures([at('SCEDC', e500), at('NCEDC', 'did not answer within 90 s', 'timeout'), at('EarthScope', e500)])),
    `SCEDC and EarthScope ${e500}; NCEDC did not answer within 90 s`);
  assert.equal(joinReasons(centerFailures([at('SCEDC', e500), at('NCEDC', 'answered with an error (HTTP 503)')])),
    'SCEDC answered with an error (HTTP 500); NCEDC answered with an error (HTTP 503)', 'different codes stay apart');
  assert.equal(noRecordsMessage([at('SCEDC', e500), at('NCEDC', e500)]),
    `No records could be loaded: SCEDC and NCEDC ${e500}. Try again later, or open an offline sample from the Launch List.`);
});
