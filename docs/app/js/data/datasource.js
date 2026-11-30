// The DataSource interface: the only way the apps get waveform data.
//
// Two sources today: FdsnSource (live, from the FDSN data centers SCEDC, NCEDC and
// EarthScope) and SampleSource (one launch bundled with the site). Any object with these
// members works:
//
//   name: string                 shown to the user ("Live data" / "Offline sample")
//   live: boolean
//   getChannels(requests, atMs)  -> Promise<{channels: Channel[], missing: Missing[]}>
//   getWaveforms(requests, startMs, endMs) -> Promise<{traces: Trace[], missing: Missing[]}>
//       requests: [{net, sta, loc, cha}]; loc '' (empty) or '*' (any: the one with most data)
//       Missing: {net, sta, loc, cha, reason}: every requested channel is either answered
//       or listed in missing, with a reason in plain words.
//   SampleSource also has getLaunch() (the sample's launch) and SampleSource.list().
//
// Types: Channel in fdsn-source.js, Trace in lib/signal.js (counts, NaN in gaps, plus
// gapFraction). The launch list itself is not a DataSource: the site build writes it.
import { FdsnSource } from './fdsn-source.js';
import { SampleSource } from './sample-source.js';

export { FdsnSource, SampleSource };

/**
 * "?sample=<slug>" in the page address uses that offline sample; otherwise live data.
 * Slugs are letters, digits, "-" and "_"; anything else is ignored.
 */
export function sourceFromUrl(search = globalThis.location?.search ?? '') {
  const slug = new URLSearchParams(search).get('sample');
  return slug && /^[\w-]+$/.test(slug) ? new SampleSource(slug) : new FdsnSource();
}
