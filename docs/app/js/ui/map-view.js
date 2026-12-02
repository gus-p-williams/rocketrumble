// Map of a launch: the pad (a star), booster landing zones (a target) and the stations
// around them (Leaflet, OpenStreetMap tiles). Station symbols by kind: pressure sensor =
// circle, seismometer = triangle, both at one station = triangle with a circle inside.
// By state: shown = filled, hidden (not on the plots) = hollow, missing (no data) = gray with
// a dashed outline. The symbol functions are exported so a page can draw a matching legend.
// Marker colors are fixed (the map tiles look the same in light and dark), set in app.css.
//
// The tiles come from tile.openstreetmap.org, outside this site (R4 P-01): when they cannot
// load, onTileError tells the page once, and the markers (which need no tiles) still work by
// mouse and keyboard (Tab to a marker; Enter or Space clicks it).
import * as L from '../../vendor/leaflet.js';
import { esc } from './page.js';

const KINDS = new Set(['pressure', 'seismic', 'both']);
const STATES = new Set(['shown', 'hidden', 'missing']);

/**
 * SVG for a station symbol (20 x 20 px).
 * @param {'pressure'|'seismic'|'both'} kind
 * @param {'shown'|'hidden'|'missing'} [state]
 */
export function stationSymbol(kind, state = 'shown') {
  const k = KINDS.has(kind) ? kind : 'seismic';
  const s = STATES.has(state) ? state : 'shown';
  const circle = (r) => `<circle class="sym-pressure" cx="10" cy="${k === 'both' ? 12.2 : 10}" r="${r}"/>`;
  const tri = '<polygon class="sym-seismic" points="10,1.5 18.5,17.5 1.5,17.5"/>';
  const body = k === 'pressure' ? circle(7.5) : k === 'seismic' ? tri : tri + circle(3.6);
  return `<svg class="map-sym ${k} is-${s}" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">${body}</svg>`;
}

/** SVG for the launch pad: a star (26 x 26 px). */
export function padSymbol() {
  return `<svg class="map-sym pad" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="12,1.5 14.9,8.6 22.5,9.3 16.7,14.1 18.5,21.8 12,17.7 5.5,21.8 7.3,14.1 1.5,9.3 9.1,8.6"/></svg>`;
}

/** SVG for a booster landing zone: a target, circle with a cross (22 x 22 px). */
export function landingSymbol() {
  return `<svg class="map-sym landing" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <circle cx="11" cy="11" r="8.5"/><path d="M11 1v20M1 11h20"/></svg>`;
}

const icon = (html, size, cls) => L.divIcon({ className: `map-icon ${cls}`, html, iconSize: [size, size],
  iconAnchor: [size / 2, size / 2], tooltipAnchor: [size / 2, 0] });

/** Give a marker's element an accessible name once it is on the map. */
function named(marker, label) {
  marker.on('add', () => marker.getElement()?.setAttribute('aria-label', label));
  return marker;
}

export class MapView {
  /**
   * @param {HTMLElement} el
   * @param {{onStationClick?: (key:string) => void, onTileError?: () => void}} [opt]
   *   onTileError: called once, the first time a map tile fails to load
   */
  constructor(el, { onStationClick, onTileError } = {}) {
    // No initial view: the first fitTo() sets it, so no tiles are fetched and then
    // thrown away (kinder to the OpenStreetMap tile servers).
    this.map = L.map(el, { zoomSnap: 0.5, scrollWheelZoom: true });
    this.tileFailed = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 15,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => {
      if (this.tileFailed) return;
      this.tileFailed = true;
      onTileError?.();
    }).addTo(this.map);
    this.stations = L.layerGroup().addTo(this.map);
    this.landings = L.layerGroup().addTo(this.map);
    this.pad = L.layerGroup().addTo(this.map);
    this.onStationClick = onStationClick || (() => {});
  }

  /** Call after the map's box changes size (shown, resized). */
  invalidate() { this.map.invalidateSize(); }

  /** The launch pad (a star). Null removes it. @param {{name:string, lat:number, lon:number}|null} pad */
  showPad(pad) {
    this.pad.clearLayers();
    if (!pad) return;
    const label = `Launch pad: ${pad.name}`;
    named(L.marker([pad.lat, pad.lon], { icon: icon(padSymbol(), 26, 'pad'), zIndexOffset: 1000, keyboard: false }), label)
      .bindTooltip(esc(label))
      .addTo(this.pad);
  }

  /**
   * Booster landing zones (a target each).
   * @param {Array<{zone:string, lat:number, lon:number, label?:string}>} zones
   */
  showLandingZones(zones = []) {
    this.landings.clearLayers();
    for (const z of zones) {
      const label = z.label || `Landing zone ${z.zone}`;
      named(L.marker([z.lat, z.lon], { icon: icon(landingSymbol(), 22, 'landing'), zIndexOffset: 900, keyboard: false }), label)
        .bindTooltip(esc(label))
        .addTo(this.landings);
    }
  }

  /**
   * Stations, one symbol each; a click (or Enter on a focused symbol) calls onStationClick(key),
   * for every state (the page shows a hidden station, or says why a missing one has no data).
   * The tooltip and the accessible name are the label and the note, e.g.
   * "CI.LOC (hidden: click to show it)"; without a note, "(hidden)" or "(no data)".
   * @param {Array<{key:string, label:string, lat:number, lon:number,
   *   kind:'pressure'|'seismic'|'both', state:'shown'|'hidden'|'missing', note?:string}>} stations
   */
  showStations(stations = []) {
    this.stations.clearLayers();
    for (const s of stations) {
      const text = s.note || (s.state === 'missing' ? 'no data' : s.state === 'hidden' ? 'hidden' : '');
      const note = text ? ` (${text})` : '';
      named(L.marker([s.lat, s.lon], { icon: icon(stationSymbol(s.kind, s.state), 20, 'station'), keyboard: true,
        zIndexOffset: s.state === 'missing' ? 0 : 100 }), `${s.label}${note}`)
        .bindTooltip(`${esc(s.label)}${esc(note)}`)
        .on('click', () => this.onStationClick(s.key))
        // Leaflet makes the symbol focusable but turns no key into a click: Enter (or Space) does.
        .on('keydown', (e) => {
          const k = e.originalEvent?.key;
          if (k !== 'Enter' && k !== ' ') return;
          e.originalEvent.preventDefault();
          this.onStationClick(s.key);
        })
        .addTo(this.stations);
    }
  }

  /**
   * Zoom to show all the points.
   * @param {Array<{lat:number, lon:number}>} points
   * @param {number} [padPx] room around them, px
   */
  fitTo(points, padPx = 24) {
    const ok = points.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon));
    if (!ok.length) return;
    if (ok.length === 1) { this.map.setView([ok[0].lat, ok[0].lon], 10); return; }
    this.map.fitBounds(L.latLngBounds(ok.map((p) => [p.lat, p.lon])), { maxZoom: 12, padding: [padPx, padPx] });
  }
}
