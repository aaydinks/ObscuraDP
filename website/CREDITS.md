# Credits

## Photos

The site uses one photograph. To add another, list it here and mirror it in `src/lib/credits.ts` (rendered at `/credits`). Use only photos under the free [Unsplash License](https://unsplash.com/license), or ones you hold the rights to. Skip anything marked Unsplash+.

| Where | File | Photographer | Source | License |
|---|---|---|---|---|
| Founder portrait, home page and About page | `src/assets/brand/founder.jpg` | Supplied by Aayush Dinker | _n/a_ | All rights reserved |

## Icons

The impact page shows the United Nations' own icons for Sustainable Development Goals 3, 4, 9, 16 and 17
(`src/assets/sdg/`). Mirrored in `ICON_CREDITS` in `src/lib/credits.ts`.

| Icons | Source | Terms |
|---|---|---|
| SDG icons 3, 4, 9, 16 and 17 (English, 1536 px PNG) | [United Nations communications materials](https://www.un.org/sustainabledevelopment/news/communications-material/); the files are the copies held by Wikimedia Commons (`Sustainable Development Goal 3.png` and so on) | The UN's guidelines for the use of the SDG logo and the 17 icons |

The icons are shown unaltered and only to name the goals. The UN's guidelines allow that use without asking
when it is for information and not for fundraising or sales, and ask for a link to
`un.org/sustainabledevelopment` and a sentence saying the content is not approved by the United Nations: the
impact page carries both. Read the current guidelines before using the icons anywhere else, and never recolor,
crop or otherwise change them. Every other icon on the site is drawn for it and shares the repository's Apache
2.0 license.

## Logos of other organizations

The impact page says the project took part in Global Goals Week and names the week's three creators by
their logos. The files in `src/assets/partners/` were cropped from the "Created by" strip the owner supplied.
Mirrored in `LOGO_CREDITS` in `src/lib/credits.ts`.

| Logo | File | Owner |
|---|---|---|
| Project Everyone | `src/assets/partners/project-everyone.png` | [Project Everyone](https://www.project-everyone.org/) |
| United Nations Foundation | `src/assets/partners/un-foundation.png` | [United Nations Foundation](https://unfoundation.org/) |
| UNDP | `src/assets/partners/undp.png` | [United Nations Development Programme](https://www.undp.org/) |

Each logo belongs to its owner and is shown only to name that organization; none of them endorses this
project. Before the page goes live, confirm with each owner that the logo may be shown: UNDP asks for written
permission before its logo is used. The crops are small (65 to 171 px tall), so replace them with the owners'
official files when you have them, under the same file names. The week's own logo is optional: save it as
`src/assets/partners/global-goals-week.png` (or `.svg`, `.webp`) and it replaces the text name.

## Figures in the PDFs

The two PDFs in `public/downloads/` reprint two openly licensed figures from Wikimedia Commons; every other
figure in them is a plot of the project's own stored results. Full details are in
`scripts/pdf-figures/SOURCES.md`.

| Figure | Used in | Author | License | Change made |
|---|---|---|---|---|
| [Federated learning process, central case](https://commons.wikimedia.org/wiki/File:Federated_learning_process_central_case.png) | Technical overview, Figure 1; mathematics report, Figure 1 | Jeromemetronome | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Grayscale, scaled; shared under the same license |
| [Laplace mechanism](https://commons.wikimedia.org/wiki/File:Laplace_mechanism.png) | Mathematics report, Figure 2 | Rc4 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Grayscale, scaled |

## Data

- Map: Natural Earth via the `world-atlas` npm package, public domain.
- Charts: results from this repository's `Experiment 1/`, `Experiment 2/` and `Experiment 3/` folders.

## Fonts

Newsreader (Production Type), Public Sans (U.S. General Services Administration) and IBM Plex Mono (IBM), all under the SIL Open Font License 1.1, self-hosted via Fontsource.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
