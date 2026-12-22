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

## 7: fourth pass, the scaffolding (draft)

The second of the six steps. It removes what stood between the reader and the content. The
body text is the same. Labels that only repeated a heading are gone, and the notes that were in
pop-up boxes are on the page.

- **Gone:** the label line on top of every section, the caption bars on figures, the frame
  around the opening screen, the moving band, "Scroll to explore", the pill badges and the
  boxes around single sentences.
- **No more hidden content.** The 4 sets of tabs, the 5 sideways card rows and the pop-up
  boxes (43 on the home page, 13 on `/research`) are replaced by plain blocks, one under the
  other. A source or a condition now sits
  right under what it belongs to.
- **Nothing holds the page.** The opening screen, the results, the framework, the roadmap and
  the goals all used to stay put while the page scrolled. They scroll like everything else.
- **Motion.** Numbers no longer count up and statements no longer light up word by word. One
  gentle fade-in is left.
- **The four measured numbers** are a plain row. Their full conditions are on `/research`, and
  each number links there.

The home page is 22,300 px tall on a laptop, close to the 23,500 px of scrolling measured in
the third pass, when several sections held the page. All of it is now visible at once, which makes its
length plain: the next step cuts it to six sections.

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
