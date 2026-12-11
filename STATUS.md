# Lose Your Faith. Status

Question-only tool. Separate from the book. No author, no book, no window or room.

## Build
`cd /home/claude/ask && python3 build.py && node sim.js && python3 build.py`
Must print ERRORS=0, clean exits=0, flat=0. LINT=1 is the believer's "I think so."
- content/*.txt    the tree (DSL). Edit with plib.py (`from plib import Tree`).
- ui/shell.html, page.css, core.js, app.js    the page. ui/assemble.py joins them into template.html.
- ui/site_pack.py  head tags, 404, manifest, README for the website folder. site.json holds the address.
- ui/make_icons.py icons and share picture (run once, or after a name change).
- pub/             what the artifact gets: index.html + tree.json.
- site/            the website folder, one self-contained index.html plus icons.
- out/             full tree.json, meta.json, audit.txt, sim.json.

## Checks
- sim.js      20,000 random walks, full coverage, fails on any unset variable.
- loops.py x  no circle a stubborn reader can ride. loops2.py lists re-ask screens.
- monkey.py N random click-throughs in Chrome against pub/.
- shot5.py    phone and desktop screenshots into shots/.
- sitecheck.py loads site/ under its own security policy and lists requests.
- pp.js "A|B|type:x|chips:a,b|obj:label"   play one path and print the answers where it stops.

## State on 2026-12-11
1853 screens, 4846 answers, 59 objections and escapes in the drawer, grade 4.3, cycles 0, monkey 150 clean, site check clean.
Committed-believer walks (sim7.js): every run ends, median 74 screens with three reasons, 55 with one.
Finish plan done: escapes built once (15_escapes.txt, G screens, ret= returns the reader to where the answer led); religion picker split (T_REL, T_XN, T_OTH) with a specific rival per faith; no-religion wording (nr, rbel, feeldet); every screen audited once (review/aud7_*); facts checked (review/facts7_*); endings judged (review/end7_*); final rounds of 7, then 5, then 2 opponents; new kinds of hole fell from dozens to a handful of narrow doctrines, each now answered (14_premise.txt, 16_final.txt, 17 to 19 files).
Real-believer test kit is a doc: https://claude.ai/artifact/LJuM4a75wHnjPuHBbUtSQL
Backups content_pre_aud7, content_pre_final, content_pre_i8, content_pre_i9.
Artifact slug 88b0dc5a-02a2-4988-910e-5362d5b4d0cc, version 1796972180-fdaa.

## Open
- Domain. Put it in site.json as {"url": "https://example.com"} and rebuild. That sets the share picture address, canonical link, CNAME and sitemap.

## Finish plan (agreed direction 2026-12-10, not started)
1. Freeze growth. No new lanes outside this plan.
2. Global escapes. One sealed lane per escape move, reachable from every screen like I object: mystery, beyond words, faith, I just know, all paths one God, levels, symbol, my book or church says, can't prove a negative, God is love, agreeing with everything. Fold per-screen copies into them (just know 19 places, beyond 16, same God or both 25, faith 34).
3. Finish line as a per-screen checklist, verdict saved per screen: every saved line (1,843) is a contradiction, absurd, or I don't know; the sharp believer's answer is on every screen; every fact sourced (25 marked now); book rules kept; one voice.
4. Ending audit. Simulate a few hundred finished runs and judge each full list.
5. Coverage table of believer kinds, each covered or ruled out of scope.
6. Stopping rule. One fresh adversary round, findings sorted into new kinds vs repeats. Done when no new kinds.
7. Real believers, 5 to 10, watch where they quit.
Also: typed answers echoed back can be abused for screenshots; pacing and pattern fatigue (avg run 63 screens, max 424).

## 2026-12-11 gap pass
- Engine: "My answer isn't here" link on every non-start question screen -> OWN1 lane (typed answer, wrong-able test, parity), returns to the screen.
- content/20_gaps.txt: OWN, TDEF, OTN (rigged/author/computer), OWM, OAS, OQZ, OHB, OSV, OSRC, OMK, OTM, OPV, OGF, PRS, ILT, IS, SHR, SLM, FTQ, SIM, SKP. Drawer now 83 entries.
- New answers: T0 "It depends what you mean by God", H0 "God is beyond words", HS0 Israel 1948, B1/BG3 preservation, BG3 Prophet could not read, F0 Shroud, D6B laws need a maker.
- Site: GitHub dukewilder/loseyourfaith (/docs), loseyourfaith.com, GSC + Bing verified, cert pending.

## 2026-12-11 afternoon batches
- Engine: LDONE check. A cross-link into a reason lane already walled asks "go through it again, or back?" (AGAIN target). Hub alt text rotates (" || " variants). Phone back gesture steps back a question or closes the sheet (not in iframes). Copied answers end with challenge + site.
- XB2 repeat: "The same reason I gave before" / "A different reason" once gr=1.
- 21_convert.txt: VC1-VC7 (came to faith as an adult: parity, memory, read the case against). H0 + drawer entries.
- 22_book.txt: DRM (dreams, phantom buzz, Drouin 2012), FRE (free choice under hell; love-or-burn; separation view), MEM (memory, Neisser and Harsch 1992; first gospel about 70).
- 20_gaps.txt: GEN (genetic fallacy), leading questions -> OWM1. Footer privacy line.
- Tools: /home/claude/tools/persona.js + personas/*.json for scripted playthroughs.
