# RocketRumble

Browser apps and guides for new students in our research group: what rocket launches, and
the sonic booms of returning boosters, look like on seismometers and infrasound (pressure)
sensors near **Vandenberg Space Force Base** and **Cape Canaveral / Kennedy Space Center**.

**Status:** Stage 0 (skeleton and data checks). See `planning/roadmap.md`.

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

Stage 0 data checks (Python with ObsPy):

```bash
conda create -n rocketrumble -c conda-forge python=3.12 obspy matplotlib requests -y
conda activate rocketrumble
python tools/stage0/inventory.py
```

## Where to look

- Site: https://gus-p-williams.github.io/rocketrumble/
- `CLAUDE.md`: project context, constraints, status (read first)
- `planning/roadmap.md`: staged plan
- `planning/decisions.md`: decision log
- `planning/sensors.md`: the stations near each launch site

## Data credits

Waveforms and station metadata come from open FDSN data centers: the Southern California
Seismic Network (CI) via SCEDC; the Berkeley Digital Seismic Network (BK) via NCEDC; and the
Global Seismographic Network (IU), the Central and Eastern US Network (N4) and others via
EarthScope. Launch times and pads come from The Space Devs' Launch Library 2.

Code is partly adapted from the Shake project (github.com/gus-p-williams/utahshake).

## License

MIT (see `LICENSE`).
