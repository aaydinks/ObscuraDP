# Website refresh (December 2026)

What the owner asked for on 2026-12-02, what changed and what was found. Two pull requests, so the
redesign can be dropped without losing the fixes.

## Fixes (first pull request)

| Asked | Changed |
|---|---|
| Top links in time order | Problem, Framework, Research, Results, Roadmap, then the rest. The page's own order is untouched. |
| Highlight Results | Its link is a blue pill with a green dot. |
| Hero links as logos | "Read the research" and "Watch the intro" are round icon buttons. |
| "Since 2025" in bold | Added above the headline. |
| GitHub logo for the four sources | The mark replaces "Source: FILE.md". The file name stays as tooltip. |
| Fill the gap under the video | "The real cost" and "Three blockers" now sit directly under it. |
| Circles under 2025 and 2028+ | Every roadmap line has a mark: green for done, red for planned. |
| More green workstreams | Core framework and Security layer are Done (3 of 4). Release stays In progress: nothing is published. The 5% attack target stays "not yet met" under Impact. |
| Global Goals Week logos | A "Took part in Global Goals Week" strip in Community, with its creators' logos and a no-endorsement line. |

## Findings

- **Logo permission is not confirmed.** UNDP asks for written permission before its logo is used. The UN
  Foundation publishes no policy. Project Everyone's licence covers promoting the Goals, not partnership.
  Ask each owner before going live, or delete a file in `website/src/assets/partners/` to drop that logo.
- **Logo quality.** The logos are small crops of the supplied image. The Global Goals Week logo was not in
  it, so the name shows as text until a file is added (`website/CREDITS.md`).
- **Learning Planet Festival.** Run each January by the Learning Planet Institute with UNESCO, around the
  International Day of Education (24 January). The eighth edition is 25 to 29 January 2027, smaller and
  curated with partners, so the open event submission of 2026 does not appear to be offered. Ways in: the
  partner page and interest form on learning-planet.org, or festival@learningplanetinstitute.org. Its Youth
  Design Challenge (ages 15 to 26) fits a student project best. Checked by web search only.
- **Length.** The home page was about 22,900 px tall on a laptop (25 screens). Framework, Open source,
  Problem and Community were the longest sections.

## Redesign (second pull request)

Kept apart because it is large: beige sections and more color, parts that move sideways, more to click,
and a shorter page.

## Rolling back

Leave the second pull request unmerged, or press Revert on it after merging. The fixes are not affected.

## Checks run

Build, copy rules, color contrast, data files, 66 registered numbers, 49 browser checks.
