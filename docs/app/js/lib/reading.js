// "What you're seeing": a few plain bullets on how to read the record section, chosen for
// the launch shown (its site, whether a booster comes back to land, whether there are
// seismometers near the pads). Pure: no DOM; tested in tests/reading.test.js.
//
// The numbers come from the Stage 0 launches (planning/stage0-report.md sections 5, 7 and 8),
// not from every launch. docs/apps/launch-explorer.md, "Reading the record section", has the
// fuller version; keep the two in step.
import { landLandings } from './arrivals.js';

/** Seismometers this close to a Cape pad are pad stations (network 1R, 2018 to 2021). */
export const PAD_STATION_KM = 20;

/**
 * The bullets for one launch.
 * @param {{site:string, landings?:Array<{type?:string, zone?:string|null, lat?:number|null,
 *   lon?:number|null, time?:string|null}>}} launch
 * @param {Array<{net:string, sta:string, kind:string, dPad:number}>} stations the sensors
 *   that have data for this launch (any that are shown or can be shown)
 * @returns {Array<{id:string, html:string}>} html: plain text with <strong> only
 */
export function readingNotes(launch, stations = []) {
  const land = landLandings(launch);
  const zones = [...new Set(land.map((l) => l.zone))];
  const droneship = (launch.landings || []).some((l) => l.type === 'ASDS');
  const zoneList = zones.length > 1 ? `${zones.slice(0, -1).join(', ')} and ${zones.at(-1)}` : zones[0];
  const has = (code) => stations.some((s) => `${s.net}.${s.sta}` === code);
  const notes = [];
  const add = (id, html) => notes.push({ id, html });
  const noBoom = droneship
    ? 'the booster landed on a droneship far out at sea, so there is the launch rumble but no boom near the pad.'
    : 'no booster came back to land, so no boom is expected near the pad.';

  if (launch.site === 'vandenberg') {
    add('v-onset', '<strong>The launch rumble</strong> starts on the gray sound lines from the pad (about 40 s after liftoff at 13 km). It is sound in the air shaking the ground.');
    add('v-peak', 'It is <strong>loudest 1.5 to 2 min after liftoff</strong> at the nearest stations, CI.GATR and CI.LOC (in the samples their largest swing comes 96 to 115 s after liftoff; farther out the peak comes later or spreads): the loudest sound comes from the rocket a few kilometers up, not from the pad.');
    add('v-fade', 'It then <strong>fades steadily</strong>, about 3.5 to 7 dB per minute. The flat-looking top is the plot\'s scaling: each trace is scaled to its launch peak.');
    add('v-end', 'It <strong>ends fairly abruptly 6 to 7 min after liftoff</strong>: probably the last engine sound, sent at main-engine cutoff from far up and downrange (see The Science: The rocket as a sound source).');
    if (land.length) {
      add('v-boom', `<strong>The sharp spike 7 to 11 min after liftoff is the returning booster's sonic boom</strong> (red ticks). It reaches the stations in order of distance from ${zoneList}, is the strongest signal of all, and the ground rings for 30 to 60 s after it.`);
    } else {
      add('v-noboom', `<strong>No boom:</strong> ${noBoom}`);
    }
    if (has('SB.CPSLO')) {
      add('v-cpslo', land.length
        ? '<strong>SB.CPSLO (75 km)</strong> has a pressure sensor and a seismometer together. Its pressure trace shows the boom clearly; its seismometer shows it only at some launches and bands (the coupling panel says when).'
        : '<strong>SB.CPSLO (75 km)</strong> has a pressure sensor and a seismometer together: compare the two in the coupling panel.');
    }
    return notes;
  }

  // The Cape: far pressure sensors, and in 2018 to 2021 seismometers at the pads.
  if (stations.some((s) => s.kind === 'seismic' && s.dPad < PAD_STATION_KM)) {
    const booms = land.length > 1 ? 'both side boosters\' booms' : land.length ? 'the booster\'s boom' : 'no boom';
    add('p-pad', `<strong>The pad seismometers</strong> (network 1R, 5 to 11 km away): a clean liftoff, then ${booms}${land.length ? ' (about 9 min after liftoff at STP-2, where the landing time is assumed, so the red ticks come early)' : ''}.`);
  }
  add('c-pressure', '<strong>When a Cape launch is seen, the far pressure sensors show it best</strong> (about 100 to 210 km away). The loudest sound comes late, at apparent speeds of 0.16 to 0.29 km/s (distance from the pad ÷ time since liftoff, not the speed along its path): it was probably made high up and downrange, and came down either directly or back from the stratosphere; the arrival times alone cannot tell which (see The Science: Sound in the atmosphere).');
  add('c-missed', '<strong>Not every launch is seen:</strong> wind noise, season and the path of the sound matter. Before calling a wiggle an arrival, compare it with the same trace before liftoff and with the other stations.');
  if (land.length) {
    add('c-boom', `<strong>Booster booms</strong> from ${zoneList} arrive as sharp spikes on the pressure sensors (red ticks).`);
  } else {
    add('c-noboom', `<strong>No boom:</strong> ${noBoom}`);
  }
  add('c-seismic', '<strong>The far seismometers</strong> show only the loudest arrivals; IU.DWPF\'s sits in a borehole 162 m deep and barely moves.');
  return notes;
}

/**
 * The record section's legend: only the marks drawn for this launch. The dashes match
 * record-section-view.js (canvas dash patterns in px).
 * @param {number[]} speeds km/s, in the order drawn (solid, dashed, dotted)
 * @param {Array<{assumed:boolean}>} landings land landings (lib/arrivals.js landLandings)
 * @returns {Array<{mark:'liftoff'|'sound'|'boom'|'landing', dash:number[], label:string}>}
 */
export function legendItems(speeds, landings) {
  const dashes = [[], [6, 4], [2, 3]];
  const items = [{ mark: 'liftoff', dash: [], label: 'liftoff (T0)' }];
  speeds.forEach((v, i) => items.push({ mark: 'sound', dash: dashes[i % 3], label: `sound from the pad at ${v.toFixed(2)} km/s` }));
  if (landings.length) {
    const assumed = landings.some((l) => l.assumed);
    items.push({ mark: 'boom', dash: assumed ? [3, 2] : [], label: `predicted booster boom${assumed ? ' (landing time assumed)' : ''}` });
    items.push({ mark: 'landing', dash: [2, 4], label: assumed ? 'booster landing (assumed)' : 'booster landing' });
  }
  return items;
}
