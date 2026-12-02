// The record section's size labels ("launch 64 µm/s", "max 380 µm/s") sit in a column right
// of the plot, beside their rows, so they never cover a trace. Rows can be closer than a
// label is tall (CI.GATR and CI.LOC, 13 and 16 km), so the labels are spread apart and a
// short line joins each to its row. Pure functions, tested in
// tests/launch-explorer-row-labels.test.js; record-section-view.js draws them.

/**
 * A row's size text as lines: the scale note split at " · " ("launch 64 µm/s · max 380
 * µm/s, approx." -> ["launch 64 µm/s", "max 380 µm/s, approx."]).
 * @param {string} note
 * @returns {string[]}
 */
export function sizeLines(note) {
  return String(note || '').split(' · ').map((s) => s.trim()).filter(Boolean);
}

/**
 * Place labels in a column so that none overlap, each as near as it can be to where it
 * wants to be. Overlapping labels are stacked in their order and the stack is centered on
 * their wishes (least squares), then kept inside [top, bottom] when it fits.
 * @param {Array<{y:number, h:number}>} items y: the wanted center (the row); h: the height
 * @param {{top:number, bottom:number, gap?:number}} box
 * @returns {number[]} the centers, in the order of items
 */
export function spreadLabels(items, { top, bottom, gap = 2 }) {
  const order = items.map((it, i) => ({ y: it.y, h: it.h, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const place = (g) => {
    // Offsets of each label's center from the group's top; the top that best meets the wishes.
    let off = 0;
    let sum = 0;
    for (const it of g.items) { sum += it.y - (off + it.h / 2); off += it.h + gap; }
    g.h = off - gap;
    const t = sum / g.items.length;
    g.top = Math.max(top, Math.min(t, bottom - g.h));
  };
  const groups = order.map((it) => ({ items: [it] }));
  groups.forEach(place);
  for (let k = 0; k + 1 < groups.length;) {
    const a = groups[k];
    const b = groups[k + 1];
    if (a.top + a.h + gap > b.top + 1e-9) {
      const g = { items: [...a.items, ...b.items] };
      place(g);
      groups.splice(k, 2, g);
      k = Math.max(0, k - 1); // the bigger group may now reach the one before
    } else {
      k++;
    }
  }
  const out = new Array(items.length);
  for (const g of groups) {
    let y = g.top;
    for (const it of g.items) { out[it.i] = y + it.h / 2; y += it.h + gap; }
  }
  return out;
}
