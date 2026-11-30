# Collaborations and outside data

What collaborators have told us or sent, summarized under D12: groups, not people; no contact
details. The original files stay outside the repo (`Incoming/`, git-ignored). Newest first.

## 2026-11-30: BYU acoustics group (PASCAL) and BYU Civil and Construction Engineering

An email thread between Gus, a BYU Civil and Construction Engineering colleague and the BYU
acoustics group (Physics and Astronomy). It led to decision D11.

**What the acoustics group has**
- Its PASCAL microphone stations measured "virtually all Falcon 9 launches from Vandenberg"
  in fall 2026, at several stations spread from Santa Maria down to Oxnard.
- A student in the group has been asked for the list of launch dates and times PASCAL
  measured (Vandenberg first; Starbase and the Cape if convenient).

**What the acoustics group cautions**
- Seismic networks are good at *detecting* booms and launches. But how strongly the air
  wave couples into the ground varies a lot with the ground surface and its present state
  (recent rain, for example), so it is hard to measure the sound's level from a seismic
  record. Seismic data are probably more useful for detection than for acoustic amplitude.
- The group has wanted to look at this itself, but it is not near the top of its list.

**What was suggested**
- With so many launches measured by PASCAL, look into the ground-surface problem and see
  what can be solved (the colleague in Civil and Construction Engineering).
- The seismic network might help with "QUIETBASE filters". We have not found what QUIETBASE
  is: ask.

**Pointers to the literature (to confirm; see `literature.md` once written)**
- A recent JASA paper, with Riegel and Sparrow among the authors, on how far sonic booms
  reach (the footprint), using seismic networks in California. The exact citation is not yet
  known; a web search found Riegel and Sparrow (JASA, 2022) on secondary sonic booms along US
  coastlines, which is a modeling study, and a listing of a Riegel paper on booms near
  Edwards Air Force Base on 2022-10-14 seen by Southern California seismic networks.
- Earlier work used seismic networks to study Space Shuttle re-entry and landing booms.
- A web search also found **ECOBOOM**: since June 2024 Vandenberg has run sonic-boom
  monitoring with BYU and CSU Bakersfield, with eight acoustic stations. Probably the same
  microphones; to confirm.

**The spreadsheet sent with it** ("2026 Launches to Date", kept in `Incoming/`)
- 145 launches in 2026 from US sites (Vandenberg, the Cape and KSC, Starbase, Wallops, Corn
  Ranch): date and local Mountain time to the minute (MST/MDT, no year), mission, provider,
  result, site, rocket, orbit. No pads, no landings.
- Checked against `tools/stage0/data/launches.json`: all 137 Vandenberg and Cape launches
  match ours within one minute. Ours has six more: five missile tests and USSF-380 (after
  the sheet was made). So our list is complete for 2026, and the sheet is not imported.
- Its format is a good test for the Launch List's upload: local time with a zone, no year,
  site names instead of pads.

**Asks for the acoustics group (Gus)**
1. The launches PASCAL measured: dates and times.
2. Microphone locations (coordinates), and how long each station has run.
3. Whether peak pressures, or the recordings, can be shared, and on what terms (citation,
   public or not); each microphone channel's frequency response.
4. What QUIETBASE is. Still open: no published or public source mentions it (P1).
5. ~~The exact citation of the JASA paper.~~ Answered (P1): Rathnayaka, Riegel, Nyblade and
   Sparrow, JASA 160(4):3148–3160 (2026), doi:10.1121/10.0046888 (`literature.md` entry 8).
6. Whether PASCAL is the network behind ECOBOOM. Probably the same effort, but no source
   says so (P1). On BYU's physics site, "PASCAL" is the acoustics group's student-team name
   (Physics and Aerospace Student-Centered Acoustics Laboratory), not a network name.

The proposal to the acoustics group (session P1-coupling-proposal) is a private Claude Doc,
outside the repo (D12).
