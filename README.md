# RocketRumble

Browser apps and guides for new students in our research group: what rocket launches, and
the sonic booms of returning boosters, look like on seismometers and infrasound (pressure)
sensors near **Vandenberg Space Force Base** and **Cape Canaveral / Kennedy Space Center**.

Three apps (Launch List, Launch Explorer, Station Day Viewer) and the science pages are on
the site. Current status and next steps: `planning/roadmap.md`.

## Quick start

Guides and apps (Python with MkDocs Material):

```bash
pip install -r requirements-docs.txt
mkdocs serve          # http://127.0.0.1:8000
```

Apps only, and tests (Node 22+, no npm install needed):

```bash
node tools/serve.mjs  # http://127.0.0.1:8001/app/
npm test
```

Data checks, figures and maps (Python with ObsPy; figures in `tools/figures/`):

```bash
conda env create -f environment.yml
conda activate rocketrumble
python tools/stage0/inventory.py
```

Students on the Start here path need only the week-2 notebook's packages: the lighter
`environment-start.yml` (env `rocketrumble-start`, about 170 MB to download; decision D19).

## Where to look

- Site: https://gus-p-williams.github.io/rocketrumble/
- `CLAUDE.md`: project context, constraints, status (read first)
- `planning/roadmap.md`: staged plan
- `planning/decisions.md`: decision log
- `planning/sensors.md`: the stations near each launch site
- `planning/reviews/`: outside reviews of the science pages, the apps and the project

## Data credits

Waveforms and station metadata come from open FDSN data centers: the Southern California
Seismic Network (CI) via SCEDC; the Berkeley Digital Seismic Network (BK) via NCEDC; and the
Global Seismographic Network (IU), the Central and Eastern US Network (N4) and others via
EarthScope. Launch times and pads come from The Space Devs' Launch Library 2, and older launches from
GCAT (J. McDowell, planet4589.org/space/gcat, CC BY 4.0).

Code is partly adapted from the Shake project (github.com/gus-p-williams/utahshake).

## License

MIT (see `LICENSE`).
