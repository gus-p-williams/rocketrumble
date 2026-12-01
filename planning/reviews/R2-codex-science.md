# R2-codex-science review

- **Session:** R2-codex-science
- **Date:** 2026-12-01
- **Commits:** `b37fb18` through `79ee150` on branch `science`; compared with `main`.
- **Ran:** `page_numbers.py` with the specified `rocketrumble` conda Python (exit 0, `all OK`); strict MkDocs build from the science worktree to `%TEMP%\codex-review\site` (passed); headless Chrome on all eight pages at 1366 and 1093 px, light and dark (32 captures). Read the relevant planning reports, app formulas/guides, figures/scripts, and source log. Did not rerun figure scripts.
- **Could not check:** MathJax rendering. Chrome denied jsDelivr requests (`net::ERR_NETWORK_ACCESS_DENIED`); 0 `mjx-container` elements appeared, and equations stayed raw TeX. This environment therefore did not verify equation layout with MathJax. The first build was accidentally run from `main`; I rebuilt with the worktree as cwd, and that strict build included all eight pages.
- **Final status:** the science worktree is clean. Main has this report and a concurrently created untracked `planning/reviews/R3-codex-apps.md`; I did not inspect or change that file.
- **Source spot-check:** ten entries/related data-source records in `science-sources.md`: directly checked claims for ISO 9613-1 scope, Garcés et al. microbaroms, the US Standard Atmosphere profile, INFRA-EAR sensor mechanism, FDSN channel codes, and IGRA fields. For Eldred and Carlson I verified record/abstract only; Tanimoto's DOI resolved but full text did not load; Evers's PDF was blocked. Those limits do not establish the associated numeric claims.

## Summary

Three items need follow-up. `page_numbers.py` checks hard-coded expected values, not the page text, despite its description. The Launch Explorer guide still gives the old Cape speed range and says the explanation is planned, while the new atmosphere page corrects both. The atmosphere abstract states the 200 km shadow-zone distance without limiting it to ground sources, while the ascent page describes a high source returning at 157–164 km. Max-Q is also defined after its first use, and one air-to-ground introduction repeats itself. The equations and figures could not be fully rendered in this environment because the MathJax CDN request was denied. The strict branch build and all offline arithmetic checks passed.

## Findings

### Must fix

None.

### Should fix

**S-01 — `tools/figures/page_numbers.py:896, 1382–1408`** — It does not check page text. `PAGES` stores the “page” values, and the calculation compares results to those constants; the run printed `all OK` (365 values) without reading `docs/science/*.md`. A changed or mistyped page number can pass. Either parse/validate page claims or describe this as a hard-coded arithmetic regression check and add a separate page-to-check coverage mechanism. **Confidence: high.**

**S-02 — `docs/apps/launch-explorer.md:102–104, 160–165`** — The guide still gives late Cape arrivals as `0.16 to 0.24 km/s` and says the explanation is “planned for later.” The science overview and atmosphere page say `0.16 to 0.29 km/s`; the new atmosphere and rocket-source pages explain the high, downrange source. Update the range and link those pages from both guide passages. **Confidence: high.**

**S-03 — `docs/science/atmosphere.md:7–8`** — The abstract says returns land beyond a shadow zone of about 200 km without specifying a ground source. Later, the ascent page describes NROL-136’s return at 157–164 km and says elevated sources can return closer. Qualify the abstract’s distance as typical for ground sources and note that elevated sources can return closer. **Confidence: medium.**

### Minor

**S-04 — `docs/science/rocket-source.md:70, 82`** — The Max-Q table row uses the term before the page defines it (“Max-Q is the greatest aerodynamic pressure”). Move that definition to the first use or define it in the row. **Confidence: high.**

**S-05 — `docs/science/air-to-ground.md:9–11`** — The intro repeats its premise as a question: “most of what the seismometers record … is sound in the air shaking the ground” followed by “How much does it shake, and why does that change from site to site?” Halve it to: “Most Vandenberg launch signals are air waves coupled into the ground [1]. How does coupling vary by site?” **Confidence: medium.**

## What holds up

- The strict MkDocs build from the worktree passed, including navigation and anchor validation.
- The eight-page order follows the source-to-record path. Each page has a clear purpose; the overview is short and provides a reading order.
- `page_numbers.py` reported 0 differences for all its calculations. I independently reviewed dimensional forms and key worked values; its output does not verify that page text matches its constants (S-01).
- The pages consistently use 0.34 km/s for sound from the pad and `landing − 40 s + d / 0.34 km/s` for the boom marker, matching `day-flags.js`. Units and reported values agree across the new pages and app guides, except the stale guide passage in S-02.
- The ascent results are repeatedly labeled exploratory. I found no claim about unpublished microphone records; the 2024 measurements cited on the ascent page are published work.
- The 25 figure embeds have matching assets, substantive alt text, captions, and data/model credits. At both requested widths the page columns and figures fit; figure labels are small but readable in the inspected captures. Dark mode keeps figures on white cards and they remain legible. The four cache-dependent ascent figures are documented; I did not rerun scripts.
- Stage3-notes “For M1” corrections: **#1–5, #7, and #9 hold**; #6 likely holds (Crossref/PDF year conflict not independently checked); #8 is plausible arithmetic but still needs launch-specific trajectory/end-time confirmation. #4 concerns the research report’s MBB-2 classification, outside the science-page edit set.
- No Raspberry Shake content appeared in the reviewed science pages. No incoming/outgoing files or data were read.




