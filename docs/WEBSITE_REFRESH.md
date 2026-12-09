# Website refresh (December 2026)

Asked on 2026-12-02. Two pull requests, so the redesign can be dropped without losing the fixes.

## Fixes (first pull request)

| Asked | Changed |
|---|---|
| Top links in time order | Problem, Framework, Research, Results, Roadmap, then the rest. Page order untouched. |
| Highlight Results | Its link is a blue pill with a green dot. |
| Hero links as logos | Both are round icon buttons. |
| "Since 2025" in bold | Added above the headline. |
| GitHub logo for the four sources | The mark replaces "Source: FILE.md". |
| Fill the gap under the video | "The real cost" and "Three blockers" sit directly under it. |
| Circles under 2025 and 2028+ | Every roadmap line has a mark: green for done, red for planned. |
| More green workstreams | 3 of 4 are Done. Release stays In progress: nothing is published. |
| Global Goals Week logos | A "Took part in" card with its creators' logos and a no-endorsement line. |

## Redesign (second pull request)

| Asked | Changed |
|---|---|
| More color, beige | Sections alternate beige, light blue, white and one dark band. Teal and clay join blue. The five UN goals use their own colors. Every pair passes the contrast check. |
| Sideways and moving parts | A slow band of phrases under the hero (with a pause button), a reading-progress line in the header, and card rows that scroll sideways: results, roadmap, targets, goals, screenshots, documents. |
| Interactive | The framework is a five-step walk-through. "Why it matters" and Open source have tabs. Roadmap lines filter by status. Goal buttons jump to their card. |
| Shorter | 23,246 to 16,632 px on a laptop (28% less), 35,870 to 23,599 px on a phone (34% less). Nothing was cut: long parts moved into tabs and rows. |

## Chart text on phones (third pull request)

| Asked | Changed |
|---|---|
| Chart text of 12 px or more at 390 and 360 px wide | Every chart carries a second, narrower drawing that takes over when its box is narrow. Labels measure 12.3 to 13.7 px on phones (were 6 to 11 px). The numbers, the source lines and the laptop drawings are unchanged. How to add one: `website/README.md`, "Charts on phones". |

## Findings

- **Logo permission is not confirmed.** UNDP asks for written permission. Ask each owner first, or
  delete a file in `website/src/assets/partners/` to drop a logo.
- **Logo quality.** Small crops of the supplied image. The Global Goals Week logo was not in it, so
  its name shows as text (`website/CREDITS.md`).
- **Learning Planet Festival.** Run each January by the Learning Planet Institute with UNESCO. The
  eighth edition is 25 to 29 January 2027, smaller and curated with partners, so open submissions do
  not appear to be offered. Ways in: the interest form on learning-planet.org, or
  festival@learningplanetinstitute.org. Its Youth Design Challenge (ages 15 to 26) fits a student
  project best. Checked by web search only.
- **Left open:** two empty photo slots (Problem, About). On laptops the hero illustration's labels
  are 8 to 11 px and the dial's are 11.5 px; the phone fix below was asked to leave the laptop view
  as it was.

## Rolling back

Leave the second pull request unmerged, or press Revert on it after merging. The fixes are not
affected.

## Checks run

Build, copy rules, color contrast, data files, 66 registered numbers, 76 browser checks.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
