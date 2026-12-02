# All apps

The apps run in any web browser, with nothing to install. They show real records from open
seismic and pressure stations near **Vandenberg Space Force Base** (California) and **Cape
Canaveral / Kennedy Space Center** (Florida).

<div class="grid cards" markdown>

- **Launch List**

    Recent launches from both sites (from Launch Library 2, refreshed when the site is
    built), the offline samples, or a list of your own. Filter by site, rocket, date and
    "booster lands on land", download what is shown, and open any launch in the Launch
    Explorer or its whole day in the Station Day Viewer.

    [Open the Launch List](../app/launch-list/index.html){ .md-button .md-button--primary }

    [Launch List guide](launch-list.md)

- **Launch Explorer**

    One launch on the sensors around its pad: a map, a record section with pressure and
    ground motion side by side, the predicted sound arrivals and booster sonic boom, a
    spectrogram, the record played as sound, and air and ground compared at the same site.

    [Open the Launch Explorer](../app/launch-explorer/index.html){ .md-button .md-button--primary }

    [Launch Explorer guide](launch-explorer.md)

- **Station Day Viewer**

    One sensor for a whole day, with every launch flagged: a 24-hour helicorder, the
    predicted sound and boom at that station, a zoom panel with spectrogram and sound, the
    hourly noise from day to night, and your own marks, saved as CSV or JSON.

    [Open the Station Day Viewer](../app/day-viewer/index.html){ .md-button .md-button--primary }

    [Station Day Viewer guide](station-day-viewer.md)

</div>

## Offline samples

Seven launches are stored with the site, so the Launch Explorer works even when the data
centers can't be reached. Each was chosen in Stage 0 for what it shows.

| Sample | Site | What it shows |
| --- | --- | --- |
| [SDA T1TL-A](../app/launch-explorer/index.html?sample=sda-t1tl-a) (2026-10-10) | Vandenberg | The clearest booster boom; the launch on six seismic stations; the boom on the pressure sensor 75 km away. |
| [NROL-179](../app/launch-explorer/index.html?sample=nrol-179) (2026-06-19) | Vandenberg | The booster's boom on both the pressure sensor and the seismometer at SB.CPSLO, 75 km away: air shaking the ground. |
| [Starlink 17-45](../app/launch-explorer/index.html?sample=starlink-17-45) (2026-06-25) | Vandenberg | The contrast: the booster landed on a droneship at sea, so there is a launch but no boom. |
| [Crew-12](../app/launch-explorer/index.html?sample=crew-12) (2026-02-13) | Cape | The launch at IU.DWPF (98 km) on the 0.31 km/s line, and the booster's boom at 98 and 211 km. |
| [Falcon Heavy STP-2](../app/launch-explorer/index.html?sample=fh-stp-2) (2019-06-25) | Cape | Seismometers 7 and 11 km from the pad, and the strongest far arrivals; two side boosters landing. |
| [Falcon Heavy Nancy Grace Roman](../app/launch-explorer/index.html?sample=fh-roman) (2026-08-30) | Cape | Late, slow arrivals out to 206 km: sound probably made high up and downrange, which came straight down or was turned back by the stratosphere (the arrival times alone cannot tell which). |
| [Artemis II](../app/launch-explorer/index.html?sample=artemis-ii) (2026-04-01) | Cape | A very big launch the far stations did not clearly record: wind noise at the sensors and the spring winds high up are likely reasons. |

Two whole days are stored for the Station Day Viewer, one at each site:

| Sample day | Station | What it shows |
| --- | --- | --- |
| [SDA T1TL-A](../app/day-viewer/index.html?sample=sda-t1tl-a) (2026-10-10) | CI.LOC HHZ, 16 km from the pad | The launch and the booster's boom in a whole day near Lompoc. |
| [Falcon Heavy Nancy Grace Roman](../app/day-viewer/index.html?sample=fh-roman) (2026-08-30) | IU.DWPF BDF (pressure), 98 km away | A Cape launch whose loudest sound reaches a pressure sensor minutes late. |
