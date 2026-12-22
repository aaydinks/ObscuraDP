# Website refresh (December 2026)

Five pull requests. Four are merged. The fifth is a draft and can be dropped without losing the
others.

## 1 to 4: merged

- **Fixes.** Header order, icon buttons, status marks on the roadmap, the Global Goals Week card.
- **First redesign.** Tabs, a five-step walk-through, card rows, a moving band.
- **Chart text on phones.** Each chart has a narrower drawing for small screens.
- **Second redesign.** Rows that hold still while their cards travel sideways, a framework that
  holds still while scrolling walks its steps, 43 detail boxes, one monospaced typeface. It
  shipped black with an orange accent and numbered sections.

## 5: third pass (draft)

| Asked | Changed |
|---|---|
| Remove the counting numbers and the progress bar on the left | Section, figure, card and row numbers are gone on every page, and so is the reading on the left edge. Counters remain as hidden text for screen readers. Measured numbers, dates, and goal, phase and experiment numbers stay. |
| Make the gray map show which countries have minimal privacy law | The map in "The problem" shows each country's status: law in force, no law, draft only, no data. A key filters it, the countries are listed by name, and small islands are dots. It works by keyboard, without scripts and in print. |
| More white, the white, blue and green palette, one long black and red section | White page, blue accent, green beside it, with a pale blue and a pale green band. Mission, framework and research form the one black stretch with the red-orange accent, a quarter of the page. |

## 6: fourth pass, type and color (draft)

The first of six steps that take the site away from the one-typeface, all-capitals look. This
step changes type and color only. The words and the layout are the same.

- **Type.** Headings in Newsreader, text in Public Sans, IBM Plex Mono for code only. Nothing is
  forced into capitals. Text is 16 to 17 px (14 to 15 before) and the largest heading is 64 px
  (92 before).
- **Color.** One off-white page with off-black type and blue as the only accent. The black and
  red stretch, the pale blue and green bands, and the green, yellow and pink status colors are
  gone. A status keeps its mark and its word.
- **Motion.** Headings no longer come in from scrambled letters: that effect needed a typeface
  in which every letter has the same width.

## 7: the plain layout, taken back

A second step removed the tabs, the sideways card rows, the pop-up boxes, the moving band and
every scroll effect, and set each section out as plain blocks. That went further than asked:
the fonts and the clutter were the problem, not the motion. This pass puts the interactive
parts back in the new type and color.

- **Back:** rows that hold the page while their cards travel sideways, the five-step
  walkthrough, the tabs, the pop-up boxes, the moving band, numbers that count up, statements
  that light up word by word, the opening screen that stays behind, the roadmap filter.
- **Still gone:** the label line on top of every section, the frame and the two bars around the
  opening screen, "Scroll to explore", and caption bars that only repeated a heading.
- **New:** headings come in word by word. The old entrance (scrambled letters) needed a
  typeface in which every letter has the same width.

Still to come: a shorter home page; the other pages.

## Findings

- **The 29% is now 19%.** The page cited the June 2024 edition of UN Trade and Development's
  tracker. The edition of 9 September 2026 lists 38 of 195 countries with no law or only a draft,
  and 2 with no data, which the old figure counted as "no law". All three mentions follow
  `website/src/data/privacy-laws.json`.
- **Territories the source does not list** (Greenland, Taiwan, Kosovo and eight more) are drawn
  as dashed outlines without a name or a status.
- **Logo permission is not confirmed.** UNDP asks for written permission. Ask each owner, or
  delete a file in `website/src/assets/partners/`.
- **Scrolling:** 23,533 px on a laptop, 26,277 px on a phone (16,632 and 23,599 before the
  redesigns).
- **The social preview image** still shows an older look (`scripts/og/template.html`).
- **Possibly out of date:** goal 9's "How we'll know" still lists publishing the benchmark as a
  plan.
- **Learning Planet Festival.** Next: 25 to 29 January 2027. Ways in: the interest form on
  learning-planet.org, or its Youth Design Challenge (ages 15 to 26).

## Rolling back

Leave the fifth pull request unmerged, or press Revert on it after merging.

## Checks run

Build, copy rules, contrast (278 pairs across four tones), data files, 66 registered numbers,
112 browser checks.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
