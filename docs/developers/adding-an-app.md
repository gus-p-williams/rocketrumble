# Adding an app

The steps for a new app, using the Launch Explorer as the example. An app is one page in
`docs/app/<slug>/`, its controller in `docs/app/js/<slug>/`, a guide in `docs/apps/<slug>.md`
and a card on the All apps page.

## 1. App files

- `docs/app/<slug>/index.html`: the page (top bar, `main`, credits footer). Load
  `../css/app.css`, then the app's own CSS, then `<script type="module" src="../js/<slug>/app.js">`.
- `docs/app/js/<slug>/app.js`: the page controller. Put anything that can be tested without
  a browser in `docs/app/js/lib/` (pure functions) and test it in `tests/`.
- Get data only through a DataSource ([Data sources](data-sources.md#the-datasource-interface)).

## 2. The top bar { #top-bar }

Copy it from `docs/app/launch-explorer/index.html`:

```html
<header class="topbar">
  <div class="brand">
    <a href="../../apps/" class="home">RocketRumble · All apps</a>
    <h1>App name <span class="sub">subtitle</span></h1>
  </div>
  <nav class="topbar-right" aria-label="Guide and data">
    <!-- app-specific controls first -->
    <a href="../../apps/<slug>/" target="_blank" rel="noopener">Guide ↗<span class="visually-hidden"> (opens in a new tab)</span></a>
    <a href="../../stations/" target="_blank" rel="noopener">About the data ↗<span class="visually-hidden"> (opens in a new tab)</span></a>
  </nav>
</header>
```

Keep the links as plain `href` attributes: `tests/doc-links.test.js` reads the HTML and checks
that each reaches a page of the built site, which `mkdocs build --strict` does not do.

## 3. Shared page helpers

`docs/app/js/ui/page.js`:

| Export | What it does |
| --- | --- |
| `esc(s)` | HTML-escapes a value before it goes into `innerHTML` |
| `showCredits(el, items)` | Fills the credits footer: `[{text, doi?, url?}]`, then "About the data ↗" |
| `showSourceBadge(el, source)` | Labels a DataSource "Live data" or "Offline sample" |
| `csvRow(values)`, `downloadCsv(filename, lines)`, `downloadText(filename, text, mime)` | Files saved on the reader's computer; nothing is sent anywhere |
| `setupEmbed()`, `followDocsTheme(onChange)` | For an app shown inside a docs page in an iframe |

## 4. Credits

End the page with `<footer id="credits" class="credits"></footer>` and fill it with
`showCredits(el, creditItems(networks, launchCredits))` from `config.js`: every network shown,
with its DOI, the launch-data source and the map.

## 5. The guide and the All apps page { #app-list }

- Write `docs/apps/<slug>.md`: what the app shows, how to use it, what to watch out for. The
  readers are new students who know college physics, not seismology: plain and short.
- Add the guide to `nav` in `mkdocs.yml` under Apps.
- Add a card to `docs/apps/index.md` with a link to `../app/<slug>/index.html`.
  `tests/app-list.test.js` fails if an app folder is missing from that page.

## 6. Checks

```bash
npm test                      # logic, samples, links from the apps into the docs, the app list
mkdocs build --strict         # the site, with links and #anchors between pages
node tools/site-check.mjs site   # after a build into site/: every page in headless Chrome
node tools/smoke-check.mjs site  # the apps used as a reader would (CI runs it on pull requests)
```

Call `setAppState('ready')` from `ui/page.js` once the app's main view is drawn, and
`setAppState('error', why)` when it shows an error: the smoke check waits for it. To check a
new app there, add a group to `flows()` in `tools/smoke-check.mjs` (see
[Checking the built site](architecture.md#checking-the-built-site)).

## Copying code from Shake

Shake ([github.com/gus-p-williams/utahshake](https://github.com/gus-p-williams/utahshake))
has more apps whose parts may help (a day-long helicorder, noise spectra). Copy the file,
strip what is about Utah, schools or quakes, and add a row to `planning/upstream.md` with the
Shake commit (decision D7). Don't link to Shake's code: it changes on its own schedule.
