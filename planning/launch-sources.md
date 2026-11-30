# Source log: launch lists

Sources behind the launch history (`tools/stage0/launches.py` →
`tools/stage0/data/launches.json` and `launches.csv`). All accessed 2026-11-30 (UTC) from a
script with the User-Agent `rocketrumble-stage0/0.1`. Raw pages are cached in
`tools/stage0/.cache/` (git-ignored).

## 1. Launch Library 2 (LL2), The Space Devs

**What it is.** A free REST API of launches and spaceflight events, run by The Space Devs (a
nonprofit registered in France). API version 2.3.0. Per its web page: "We track all orbital
launches and a number of popular suborbital launches." It is the launch list the apps cite (D2,
D8).

**URLs.**
- About: https://thespacedevs.com/llapi
- API docs (OpenAPI): https://ll.thespacedevs.com/docs/ and https://ll.thespacedevs.com/2.3.0/schema/
  (read on the dev server, https://lldev.thespacedevs.com/2.3.0/schema/)
- FAQs: https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_LL2.md and
  https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_TSD.md
- Requests used (2026-11-30):
  - dev: `https://lldev.thespacedevs.com/2.3.0/launches/previous/?location__ids=11,12,27&net__gte=2016-01-01&ordering=net&limit=100&mode=detailed`
    (2 pages), `/launches/?ordering=net&limit=1&mode=list` (window probe),
    `/pads/?location__id={11,12,27}&ordering=id&limit=100`
  - production, 21:57:47Z and 21:57:49Z: `https://ll.thespacedevs.com/2.3.0/landings/?landing_location__ids=4,5&ordering=id&limit=100&mode=normal`
    and the same with `landing_location__ids=7,62`
  - production, about 21:55Z, **failed (HTTP 504)**: `https://ll.thespacedevs.com/2.3.0/launches/previous/?location__ids=11,12,27&net__gte=2026-10-01&ordering=net&limit=100&mode=detailed`

**Terms of use** (TSD FAQ, https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_TSD.md#terms-of-use):

> By using any service provided by The Space Devs, you agree to the following terms. These
> apply, but are not limited, to the data provided through the Launch Library 2 API and the
> Spaceflight News API.
>
> You are free to use the data in any way, shape, or form, and share what you create with it.
> Please refrain from forwarding it without adding value.
> Due to the large amount of manual labor involved, we cannot however guarantee a 100% accuracy
> of all the information provided.
>
> Attribution is not mandatory, but is encouraged and appreciated. It helps us avoid circular
> data sourcing and makes it easier to reach us in case changes are required.

The OpenAPI schema's `info.license` reads "Apache License 2.0"; that appears to cover the API
definition, not the data. We attribute LL2 anyway (D2).

**Rate limits.**
- LL2 FAQ (https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_LL2.md#is-ll2-free-to-use):
  "All the data in Launch Library 2 is free to access with up to 15 API calls per hour (per
  IP). An API key is needed for higher access rates (per key)."
- Same FAQ, on lldev: "It is the same API , but with no rate limits and a limited, stale data
  set. This should be used during development and testing, but never in production."
- API docs: "The development endpoint has stale and limited data but is not subject to any
  rate limits." `limit` is capped at 100 records per request.
- The FAQ says `/api-throttle` "do[es] not count towards your API calls limit"; not used here.

**What we use it for.** Full launch records (UTC liftoff, pad, vehicle, provider, each booster
and its landing) inside the dev server's window; booster landings on land (LZ-1, LZ-2, LZ-4,
LZ-40) for all years from production; pad names and coordinates.

**Quirks found.**
1. **The dev server holds only a rolling window, not history.** On 2026-11-30 its oldest launch
   was 2025-11-30T12:20Z and its newest 2027-11-30 (upcoming). For our three locations it had
   152 "previous" launches, from 2025-12-01. So it cannot supply 2016–2025: the launch list
   before 2025-11-30 comes from GCAT (section 2), with LL2 only for land landings.
2. The dev server was about one day behind: NG-25 (2026-11-29) was already "Success", but
   USSF-380 (2026-11-30 04:22:05Z) was still "Go" and so is dropped from the LL2 set (GCAT has
   it).
3. Production returned **HTTP 504 (Cloudflare gateway time-out)** for the 60-day
   `launches/previous` query in `mode=detailed`. It counted as one of our three production
   requests and was not repeated; the recent update is still to do (re-running the script makes
   that one request). The landings queries in `mode=normal` (lighter, about 4.7 kB per record)
   worked.
4. **Landing records carry no launch id.** The flight's liftoff time is the booster's
   `previous_flight_date` + `turn_around_time` (ISO 8601 duration), or the booster's
   `first_launch_date` on its first flight (`mode=normal` or `detailed`; `mode=list` lacks
   `first_launch_date`). Inside the dev window this reproduced all 23 LL2 liftoff times
   exactly; before it, all 98 land landings since 2016 matched a GCAT launch, and GCAT's
   Flight_ID named the same booster serial in all 98.
5. The landings endpoint also lists placeholder landings for future flights (serial "Unknown
   F9", no dates).
6. Unknown query parameters are ignored silently (for example `location__ids` on `/pads/`
   returns all 253 pads), and `/pads/` paging without `ordering` repeats and skips records
   (pad 87, LC-39A, went missing). Use `location__id=` with `ordering=id`, and check `count`.
7. `net_precision` of the 151 kept launches: SEC 141, MIN 10 (MIN times end in :00: one each
   Atlas V, Firefly Alpha, Minotaur IV, New Glenn and Falcon Heavy, five Falcon 9 customer
   missions).
8. LL2 does not list missile tests: in its window GCAT has 3 Minuteman III, 1 Minotaur I Lite
   (Vandenberg) and 1 Dark Eagle hypersonic test (SLC-46) that LL2 lacks.
9. Landing details: a Falcon Heavy center core that is expended has `landing.type.abbrev`
   "EXP", location "Atlantic Ocean", `attempt` false. ASDS landing locations (OCISLY, ASOG,
   JRTI) have no coordinates. LZ-40 (at SLC-40) appears in 2026; LZ-1 was used again on
   2026-10-02 (NROL-97 side booster).
10. LL2 puts New Glenn on "Launch Complex 36A" (pad 121); GCAT calls the pad LC36.
11. Seven LL2 liftoff times differ from GCAT by more than 5 s (section 3), including USSF-259
    (2026-09-17), where LL2 has 01:07:56Z and GCAT 01:29:18Z.

## 2. GCAT launch list (Jonathan McDowell)

**What it is.** The General Catalog of Artificial Space Objects, by Jonathan C. McDowell
(Jonathan's Space Report). Its launch list covers
every orbital launch and attempt, and suborbital launches above 80 km on a best-effort basis
(including ICBM and missile-defense tests). Release 1.8.9 (2026 Nov 6); data file header
"Updated 2026 Nov 30 1740:35".

**URLs.**
- Home and citation: https://planet4589.org/space/gcat/
- Launch list (TSV, 13.8 MB): https://planet4589.org/space/gcat/tsv/launch/launch.tsv
- Launch points (pad coordinates): https://planet4589.org/space/gcat/tsv/tables/lp.tsv
- Organizations (provider names): https://planet4589.org/space/gcat/tsv/tables/orgs.tsv
- Column descriptions: https://planet4589.org/space/gcat/web/launch/lcols.html
- Vague date format: https://planet4589.org/space/gcat/web/intro/vague.html

**License and citation** (https://planet4589.org/space/gcat/, section "Citing GCAT"):

> GCAT is released under the Creative Commons CC-BY licence.
> You are free to use the data in GCAT as long as you include a citation to it. A suitable
> short citation is 'data from GCAT (J. McDowell, planet4589.org/space/gcat)'. A full citation
> is
>
>     McDowell, Jonathan C., 2020. General Catalog of Artificial Space Objects,
>       Release 1.8.9 , https://planet4589.org/space/gcat

Page footer, same URL:

> COPYRIGHT NOTICE
> (c) 2020-2026 Jonathan McDowell
> Licence: CC-BY-4.0 Creative Commons/Attribution
> This data may be freely reproduced as long as you cite it.
> A minimal citation is "Data from J. McDowell, planet4589.org".
> A more complete citation is "McDowell, J, 2020: General Catalog of Artificial Space Objects,
> https://planet4589.org/space/gcat"

So any page or file that carries GCAT-derived rows must cite it.

**Rate limits.** None stated; static files. No CORS header (Stage 0 report, section 1), so
scripts only (D8).

**What we use it for.** The launch list before LL2's dev window (2016-01-01 to 2025-11-30),
plus GCAT-only launches inside the window (missile tests, and USSF-380 while LL2 dev still said
"Go"); a cross-check of LL2 liftoff times; pad coordinates where LL2 has no pad (missile silos,
runways); provider names.

**Quirks found.**
1. Times are first motion: "defined as first motion, so may differ by a few seconds from some
   sources which use rocket ignition" (lcols.html).
2. Vague dates: `hhmm:ss` is to the second; `hhmm` means "inside that minute" (the interval
   hh:mm:00 to hh:mm+1:00); a trailing `?` widens it. Of the 695 GCAT records we keep: 471 to
   the second, 220 to the minute, 3 seconds-uncertain, 1 day only. A GCAT minute time is not
   rounded: the LL2 second always fell inside it (9 of 9 in the window, 43 of 43 land-landing
   flights).
3. Site codes: `CC` (Cape Canaveral, used for all years in launch.tsv), `KSC`, `SPFLA`
   (Space Florida, SLC-46), `V` and `VS` (Vandenberg north and south, to 2021-05-14), then
   `VSFB` and `VSFBS`. Air launches list the runway as the pad (`RW13` Cape Skid Strip,
   `RW30/12` Vandenberg) and the drop point under Ascent_Site.
4. `Launch_Tag` is the international designator for orbital launches, equal to LL2's
   `launch_designator`; 149 of 151 LL2 launches matched on it (2 by time).
5. Falcon `Flight_ID` holds the core serial and flight number (for example
   `xxx/B1067.36 F663`); Falcon Heavy side boosters are in FlightCode (`B1072.3,B1104.1`).
6. LaunchCode: first letter O orbital, D deep space, M missile, T test; second letter S
   success, F failure, E pad explosion (AMOS-6, 2016-09-01, is excluded as not a launch);
   digits (OS75, OF40) are partial success, mapped here to "Partial Failure".
7. Flight and Mission columns are used inconsistently (GCAT says so); our GCAT names are
   "<vehicle> | <Flight> / <Mission>".

## 3. Cross-check, LL2 against GCAT (2026-11-30)

Match: same site, same international designator, else nearest GCAT launch within ±10 min.

| Set | Matched | GCAT to the second: difference | GCAT to the minute |
| --- | --- | --- | --- |
| LL2 dev window, 151 launches | 151 (100%) | 0 s: 132, 1 s: 2, 2–5 s: 1, 6–60 s: 5, >60 s: 2 | 9, all inside the minute |
| Land-landing flights 2016–2025 (LL2 time from the landing record), 98 | 98 (100%) | 0 s: 49, 1 s: 4, 2–5 s: 1, 6–60 s: 1 | 43, all inside the minute |

Differences over 5 s (LL2 minus GCAT): Starlink 10-42 2026-07-09 (+6 s), Starlink 17-48
2026-07-11 (+68 s), Starlink 17-51 2026-07-25 (+34 s), BlueBird 11-13 2026-08-05 (−40 s; LL2
time only to the minute), Falcon Heavy Roman 2026-08-30 (+15 s; GCAT = LL2's window open),
USSF-259 2026-09-17 (−1282 s), Starlink 15-16 2026-10-27 (+28 s), Sentinel-6B 2025-11-17
(+10 s). Use a third source (webcast or launch provider) before timing a record section on any
of these.
