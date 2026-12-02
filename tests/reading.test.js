// "What you're seeing" (docs/app/js/lib/reading.js): the bullets fit the launch shown (site,
// land landing or not, pad seismometers or not), stay short, and the record section's legend
// lists only the marks drawn. Checked on the offline samples.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadSample } from './support/samples.js';
import { readingNotes, legendItems } from '../docs/app/js/lib/reading.js';
import { geometry, landLandings } from '../docs/app/js/lib/arrivals.js';
import { EXPLORER } from '../docs/app/js/config.js';

/** The bullets for a sample, from its channels as the Explorer passes them. */
async function notesFor(slug) {
  const s = await loadSample(slug);
  const stations = s.channels.map((c) => ({ net: c.net, sta: c.sta, kind: c.kind, dPad: geometry(s.launch, c).dPad }));
  const notes = readingNotes(s.launch, stations);
  return { s, notes, ids: notes.map((n) => n.id), text: notes.map((n) => n.html).join(' ') };
}

test('Vandenberg with a land landing (SDA T1TL-A): rumble, peak, fade, end, the boom, SB.CPSLO', async () => {
  const { ids, text } = await notesFor('sda-t1tl-a');
  assert.deepEqual(ids, ['v-onset', 'v-peak', 'v-fade', 'v-end', 'v-boom', 'v-cpslo']);
  assert.match(text, /about 40 s after liftoff at 13 km/);
  assert.match(text, /3\.5 to 7 dB per minute/);
  assert.match(text, /7 to 11 min after liftoff is the returning booster's sonic boom/);
  assert.match(text, /order of distance from LZ-4/);
  assert.match(text, /coupling panel/);
});

test('Vandenberg with a droneship (Starlink 17-45): the rumble but no boom near the pad', async () => {
  const { ids, text } = await notesFor('starlink-17-45');
  assert.deepEqual(ids, ['v-onset', 'v-peak', 'v-fade', 'v-end', 'v-noboom', 'v-cpslo']);
  assert.match(text, /droneship/);
  assert.doesNotMatch(text, /sonic boom|red ticks/);
});

test('Cape (Crew-12, Artemis II): far pressure sensors, not every launch seen, booms only with a land landing', async () => {
  const crew = await notesFor('crew-12');
  assert.deepEqual(crew.ids, ['c-pressure', 'c-missed', 'c-boom', 'c-seismic']);
  assert.match(crew.text, /0\.16 to 0\.29 km\/s/);
  assert.match(crew.text, /Booster booms<\/strong> from LZ-40/);
  const artemis = await notesFor('artemis-ii');
  assert.deepEqual(artemis.ids, ['c-pressure', 'c-missed', 'c-noboom', 'c-seismic']);
  assert.match(artemis.text, /no booster came back to land/);
  // R6-03: two paths, not one; apparent speed is not the path's speed. R5-09: the box does
  // not answer the Start here questions about Artemis II for the student.
  assert.match(crew.text, /directly or back from the stratosphere/);
  assert.match(crew.text, /not the speed along its path/);
  assert.doesNotMatch(crew.text, /bends on its way/);
  assert.doesNotMatch(artemis.text, /Artemis/);
});

test('STP-2 (2019): the pad seismometers come first, with both side boosters\' booms', async () => {
  const { ids, text } = await notesFor('fh-stp-2');
  assert.deepEqual(ids, ['p-pad', 'c-pressure', 'c-missed', 'c-boom', 'c-seismic']);
  assert.match(text, /both side boosters' booms/);
  assert.match(text, /about 9 min after liftoff/);
  assert.match(text, /from LZ-1 and LZ-2/);
});

test('the box stays short (at most 6 bullets) and uses only <strong> markup', async () => {
  for (const slug of ['sda-t1tl-a', 'nrol-179', 'starlink-17-45', 'crew-12', 'fh-stp-2', 'fh-roman', 'artemis-ii']) {
    const { notes } = await notesFor(slug);
    assert.ok(notes.length >= 4 && notes.length <= 6, `${slug}: ${notes.length} bullets`);
    for (const n of notes) assert.doesNotMatch(n.html.replace(/<\/?strong>/g, ''), /[<>]/, `${slug} ${n.id}`);
  }
});

test('the guide has the section the box links to, with every bullet group', () => {
  const html = fs.readFileSync(new URL('../docs/app/launch-explorer/index.html', import.meta.url), 'utf8');
  assert.match(html, /href="\.\.\/\.\.\/apps\/launch-explorer\/#reading-the-record-section"/);
  const guide = fs.readFileSync(new URL('../docs/apps/launch-explorer.md', import.meta.url), 'utf8');
  assert.match(guide, /^## Reading the record section \{ #reading-the-record-section \}$/m);
  for (const h of ['### Vandenberg', '### The Cape', '### Falcon Heavy STP-2']) assert.ok(guide.includes(h), h);
});

test('legend: only the marks drawn for the launch shown', async () => {
  const marks = (items) => items.map((i) => i.mark);
  const sda = await loadSample('sda-t1tl-a');
  const withBoom = legendItems(EXPLORER.speeds, landLandings(sda.launch, EXPLORER));
  assert.deepEqual(marks(withBoom), ['liftoff', 'sound', 'sound', 'sound', 'boom', 'landing']);
  assert.deepEqual(withBoom.filter((i) => i.mark === 'sound').map((i) => i.label),
    ['sound from the pad at 0.34 km/s', 'sound from the pad at 0.31 km/s', 'sound from the pad at 0.28 km/s']);
  assert.deepEqual(withBoom.filter((i) => i.mark === 'sound').map((i) => i.dash), [[], [6, 4], [2, 3]]);
  assert.equal(withBoom.at(-2).label, 'predicted booster boom');
  assert.equal(withBoom.at(-1).label, 'booster landing');
  const stp2 = await loadSample('fh-stp-2');
  const assumed = legendItems(EXPLORER.speeds, landLandings(stp2.launch, EXPLORER));
  assert.equal(assumed.at(-1).label, 'booster landing (assumed)');
  assert.match(assumed.at(-2).label, /assumed/);
  for (const slug of ['starlink-17-45', 'artemis-ii']) {
    const s = await loadSample(slug);
    assert.deepEqual(marks(legendItems(EXPLORER.speeds, landLandings(s.launch, EXPLORER))), ['liftoff', 'sound', 'sound', 'sound'], slug);
  }
});
