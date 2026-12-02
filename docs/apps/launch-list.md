# Launch List

[Open the Launch List](../app/launch-list/index.html){ .md-button .md-button--primary }

The Launch List is where you choose a launch to study. It gathers rocket launches from
**Vandenberg Space Force Base** (California) and **Cape Canaveral and Kennedy Space Center**
(Florida) from three sources: the last year's launches from Launch Library 2, the offline
samples, and lists you upload. You can filter them, bookmark a filtered list, and download
what is shown as CSV or JSON. Then open the launch you picked in either viewer:

- the [Launch Explorer](launch-explorer.md), which shows the launch on the pressure sensors
  and seismometers around its pad;
- the [Station Day Viewer](station-day-viewer.md), which shows the launch's whole UTC day at
  one station chosen for its site, with the launch flagged (the **Station day** column).

## What the list holds

- **Every launch from both sites in the last 12 months**, from
  [Launch Library 2](https://thespacedevs.com/llapi) (The Space Devs). The list is fetched
  when this website is built and stored with it, so the page never asks Launch Library 2
  itself. The line just above the table gives the date it was fetched and how long ago
  that was; the newest launches can be a few days behind. A **warning** above the table
  says when the list may be missing launches: when it is more than three days old (the
  site's daily update has been failing), when Launch Library 2 answered only in part (it
  names the dates), or when it came from Launch Library 2's development server, which runs
  days behind.
- **The offline samples**, marked **Sample**. Their recordings are stored with the site, so
  they always open, even when a data center is down. They are listed even when they are
  older than a year (Falcon Heavy STP-2 is from 2019).
- **Lists you add yourself** (see [below](#adding-your-own-list)), marked **Uploaded**.

For each launch the table gives:

| Column | What it means |
| --- | --- |
| Date and time (UTC) | Liftoff (T0) in Coordinated Universal Time. A `~` means the time is known only roughly, for example to the minute; hover over it for why. |
| Name | The rocket and the mission. Click it to open the launch. |
| Vehicle | The rocket, for example Falcon 9 Block 5. |
| Site and pad | Vandenberg or the Cape, and the launch pad, for example SLC-4E. |
| Booster landing | Where the first stage came down: "LZ-4, land" (back to a landing zone near the pad), "droneship" (far out at sea), "expended" (not recovered), or "none" (a rocket that does not land its boosters). |
| Source | LL2 (Launch Library 2), Sample, or Uploaded. |
| Station day | The whole UTC day of the launch at one station, in the [Station Day Viewer](station-day-viewer.md): CI.LOC (a seismometer 16 km from Vandenberg's pad) or IU.DWPF's pressure sensor (98 km from the Cape's pads). When that day is one of the sample days stored with the site, the link opens the stored copy at liftoff, with nothing to download; other days load live from the data center, which takes a minute or so. |

A booster that flies back **to land** makes a **sonic boom** near the pad, which nearby
stations record a few minutes after the launch itself. Those launches are shown in color in
the Booster landing column.

## Filters

Narrow the list by **site**, **vehicle**, **date range** (From and To, in UTC), **source**,
and **Booster lands on land**, which keeps only the launches with a sonic boom near the pad.
**Show all** clears the filters.

The filters are kept in the page's address, so you can **bookmark a filtered list or send
it to someone**, and the browser's Back button undoes a change. A vehicle that is only in
your own list (see below) shows as "(0)" for someone without that list.

## Opening a launch

Click a launch's name. Samples open from the copy stored with the site; other launches load
live data from the seismic data centers in the Explorer, which can take up to a minute.

## Adding your own list { #adding-your-own-list }

Under the table, **Add your own list** reads a file of launches, or a list you paste. The
link **Add your own list ↓** at the top of the list jumps there; with the keyboard it is the
first stop after the top bar, so you need not tab through the table's links. The
file is read **in your browser and never sent anywhere**: not to this site, not to anyone.
It is kept only while this browser tab is open; **Remove uploaded rows** clears it.

Three kinds of list work:

1. **Our CSV format**, the columns of the
   [template](../app/data/launches/template.csv) (one example row): `time_utc` (ISO time in
   UTC, such as `2026-11-22T12:23:56Z`) and `site` (`vandenberg` or `cape`) are needed; the
   pad, its coordinates, the vehicle, the name and the booster landings are optional. Several
   landings are separated by `;`, as in `EXP;RTLS;RTLS` with `ATL;LZ-40;LZ-2`. A list you
   download from this page is in this format.
2. **JSON** in the same layout as the list's own data: a list of launches, or
   `{"launches": [...]}`. Also what the page downloads.
3. **A spreadsheet** with the columns Date & time, Mission, Provider, Result, Launch site and
   Rocket, saved as CSV or copied and pasted (tab-separated). Times are local, like
   `29 Nov, 8:47am MST`:
    - The **time zone abbreviation** sets the offset from UTC (PST = UTC−8, PDT = UTC−7,
      MST = UTC−7, MDT = UTC−6, CST = UTC−6, CDT = UTC−5, EST = UTC−5, EDT = UTC−4; also
      AKST, AKDT, HST, UTC and GMT), so a time in Mountain time still works for a Florida
      launch. PT, MT, CT and ET without "S" or "D" follow the US daylight-time dates.
    - The dates have **no year**, so the page asks for the year of the newest launch,
      starting with the current year. A row that would fall after today goes in the year
      before, so a list that runs across New Year works. Change the year if your list is
      older.
    - Launch sites are names: Vandenberg SFB, Cape Canaveral Space Force Station or Kennedy
      Space Center. **Rows from other sites are skipped**, and the page lists them.

**Matching.** Each row is compared with the launches already in the list. When the times
are **within 2 minutes** at the same site, the row is that launch: it takes the launch's pad
and booster landings when your list does not give them, and clicking it opens that launch.

**When nothing matches**, the row keeps what your list says. If your list names no pad, the
page **assumes the site's main pad**: SLC-4E at Vandenberg, SLC-40 at Cape Canaveral, LC-39A
at Kennedy. The table says "(assumed)" and the booster landing is "unknown". Such a launch
still opens in the Explorer, with the stations around that pad.

**Rows that cannot be read** (a date the page cannot read, no time zone, no site) are listed
by their row number in the file, so you can fix them and add the list again.

## Downloading the list

**Download CSV** and **Download JSON** save the launches shown, after the filters, as a file
on your computer. Both can be added back later.

The credits travel with the data. In the CSV, the column `credit` says where each launch's
record comes from, and `t0_note` says why a liftoff time is rough or was corrected. The
JSON file has a list of `credits`: Launch Library 2, and for launches from GCAT (the STP-2
sample) its full citation, its license (CC BY 4.0) and a note that its times are given only
to the minute. Keep them with anything you make from the file. If you share data from the
list, cite Launch Library 2 (The Space Devs), and GCAT (J. McDowell,
planet4589.org/space/gcat) for the STP-2 sample; [Stations and data](../stations/index.md)
has the details.
