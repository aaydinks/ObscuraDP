# Credits

## Photos

The site uses one photograph. To add another, list it here and mirror it in `src/lib/credits.ts` (rendered at `/credits`). Use only photos under the free [Unsplash License](https://unsplash.com/license), or ones you hold the rights to. Skip anything marked Unsplash+.

| Where | File | Photographer | Source | License |
|---|---|---|---|---|
| Founder portrait, About section | `src/assets/brand/founder.jpg` | Supplied by Aayush Dinker | _n/a_ | All rights reserved |

## Icons

The founder skill badges in the About section use inline SVG icons from `src/components/SkillIcon.astro`. Mirrored in `ICON_CREDITS` in `src/lib/credits.ts`.

| Icons | Source | License |
|---|---|---|
| Python, C++ | [Simple Icons](https://simpleicons.org) 16.39.0, paths copied unchanged | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| JavaScript | [Simple Icons](https://simpleicons.org) 16.39.0, which takes it from [voodootikigod/logo.js](https://github.com/voodootikigod/logo.js) | [MIT](https://spdx.org/licenses/MIT) |
| Machine learning, Web apps, Embedded systems, Soldering | Drawn for this site | Apache 2.0, like the rest of the repository |

The logos are trademarks of their owners and are used only to name the skills.

## Logos of other organizations

The Community section says the project took part in Global Goals Week and names the week's three creators by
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

Newsreader (Production Type), Public Sans (U.S. General Services Administration), IBM Plex Mono (IBM) and Source Serif 4 (Adobe), all under the SIL Open Font License 1.1, self-hosted via Fontsource.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
