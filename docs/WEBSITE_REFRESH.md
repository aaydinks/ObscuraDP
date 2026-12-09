# Website refresh (December 2026)

Four pull requests. The first three are merged. The fourth is a draft and can be dropped without
losing the others.

## 1 to 3: merged

- **Fixes.** Header links in time order, Results highlighted, icon buttons in the hero, "Since
  2025", the GitHub mark on sources, a status mark on every roadmap line, the Global Goals Week
  card.
- **First redesign.** Tabs, a five-step walk-through, card rows, a moving band.
- **Chart text on phones.** Each chart has a narrower drawing for small screens; labels measure
  12.3 to 13.7 px.

## 4: second redesign (draft)

| Asked | Changed |
|---|---|
| Scrolling down moves the page sideways, then lets go | Results, Roadmap and the Global Goals are rows that hold still under the header while their cards travel sideways. After the last card the page scrolls down again. |
| More scroll effects | The opening screen stays behind while Results slide over it. The framework holds still while scrolling walks its five steps. Three cards stack in Problem. The video frame grows into place. Three statements light up word by word. Headings come in from scrambled digits. |
| The look of the example site | Black page, one monospaced typeface, thin gray rules, numbered sections, one orange accent. Mission is the single light band. Nothing was copied from the example. |
| Cut repeats, or hide them in boxes over the page | 43 buttons open sources, conditions, UN target texts, definitions and full statements. Removed: the link list under the video, the pointer to the goals in Impact, the License card, both empty photo slots. |

With reduced motion, without scripts, in print, or when a row does not fit the window, rows can be
swiped and the steps are plain tabs. On phones only the Results row holds the page.

Corrected: goal 9 said three datasets (it is five); the research page called the benchmark a plan
(it has been run).

## Findings

- **Logo permission is not confirmed.** UNDP asks for written permission. Ask each owner, or
  delete a file in `website/src/assets/partners/`.
- **More scrolling:** 26,609 px on a laptop, up from 16,632, because held stretches add distance
  while the screen stands still. Phones: 24,393 px, up from 23,599.
- **The social preview image** still shows the old look (`scripts/og/template.html`).
- **Possibly out of date:** goal 9's "How we'll know" still lists publishing the benchmark as a
  plan.
- **Learning Planet Festival.** Next: 25 to 29 January 2027, curated with partners. Ways in: the
  interest form on learning-planet.org, or its Youth Design Challenge (ages 15 to 26). Checked by
  web search only.

## Rolling back

Leave the fourth pull request unmerged, or press Revert on it after merging.

## Checks run

Build, copy rules, contrast (104 pairs), data files, 66 registered numbers, 89 browser checks.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
