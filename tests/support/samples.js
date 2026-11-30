// Read the offline samples in Node the way the browser does: SampleSource with a fetch that
// reads files. The seisplotjs bundle registers a web component when it loads, so Node needs
// stand-ins for HTMLElement and customElements before it is imported.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

globalThis.HTMLElement ||= class {};
globalThis.customElements ||= { define() {}, get() {} };

export const SAMPLES = new URL('../../docs/app/data/samples/', import.meta.url);

export async function fetchFile(url) {
  try {
    return new Response(fs.readFileSync(fileURLToPath(url)));
  } catch {
    return new Response(null, { status: 404 });
  }
}

const { SampleSource } = await import('../../docs/app/js/data/sample-source.js');

/** A SampleSource for one sample, reading files. */
export function sampleSource(slug) {
  return new SampleSource(slug, { base: SAMPLES, fetch: fetchFile });
}

/** The index's samples. */
export function listSamples() {
  return SampleSource.list({ base: SAMPLES, fetch: fetchFile });
}

/**
 * Everything in one sample: launch, channels, missing, and the traces cut to the sample's
 * window (T0 - 6 min to T0 + 21 or 26 min).
 */
export async function loadSample(slug) {
  const src = sampleSource(slug);
  const launch = await src.getLaunch();
  const t0Ms = Date.parse(launch.t0);
  const { channels, missing } = await src.getChannels();
  const post = launch.site === 'cape' ? 26 : 21;
  const { traces, missing: notLoaded } = await src.getWaveforms(channels, t0Ms - 6 * 60000, t0Ms + post * 60000);
  const id = (c) => `${c.net}.${c.sta}.${c.loc}.${c.cha}`;
  const byId = new Map(traces.map((t) => [id(t), t]));
  return { launch, t0Ms, channels, missing, traces, notLoaded, id, byId,
    channel: (key) => channels.find((c) => id(c) === key) };
}
