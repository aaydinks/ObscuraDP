# Figures of the two PDFs

The technical overview (`scripts/pdf/`) and the mathematics report (`scripts/math-pdf/`) use two kinds of
figure, and nothing else: openly licensed figures downloaded from Wikimedia Commons, and plots of results
stored in this repository. There are no drawn diagrams, icons or screenshots.

## Downloaded figures (`web/`)

The files in `web/` are kept exactly as downloaded. The render scripts convert them to grayscale (after
flattening any transparency onto white) and scale them to the text width when they build the PDFs; the
files themselves are not changed. Each licence was read from the file's `extmetadata` and wikitext through
the Commons API on 2 December 2026, not inferred.

| File | File page | Author | Licence | Change made | Used in |
|---|---|---|---|---|---|
| `web/Federated_learning_process_central_case.png` (906 x 435, SHA-1 `73e4eb2ae4691876d21c43509abb7bc6401194fc`, the original upload) | https://commons.wikimedia.org/wiki/File:Federated_learning_process_central_case.png | Jeromemetronome (own work, 2019) | CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ (the page also offers GFDL; CC BY-SA 4.0 is the one used) | Converted to grayscale and scaled | Overview, Figure 1; mathematics report, Figure 1 |
| `web/Laplace_mechanism.png` (528 x 417, SHA-1 `35bcf1c37a722b7f83d1be77b0b45eda415074fd`, the original upload) | https://commons.wikimedia.org/wiki/File:Laplace_mechanism.png | Rc4 (uploader; transferred from English Wikipedia, own work released by its author) | CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/ | Converted to grayscale (transparent background flattened onto white) and scaled | Mathematics report, Figure 2 |

The captions in the PDFs credit each figure in the form its licence asks for: author, source, licence, file
page, and the change made. CC BY-SA 4.0 requires that adaptations stay under the same licence; the
grayscale version of the federated learning figure is therefore also CC BY-SA 4.0. CC0 requires no
attribution; it is given anyway.

## Plots of the repository's own results

Drawn by `plots.py` in this folder (matplotlib, KaTeX's Computer Modern font, black and gray only). Run it
from the repository root with `python website/scripts/pdf-figures/plots.py` after `npm ci` in `website/`.

| File | Data | Used in |
|---|---|---|
| `plot-phase3-auc.svg` | `benchmarks/results/phase3/summary.json` (AUC on the stroke table, mean of ten seeds, four plans) | Overview, Figure 2; mathematics report, Figure 3 |
| `plot-phase4-attack.svg` | `benchmarks/results/phase4/summary.json` (default plan, the plan's attacker: ceilings and measured advantage) | Overview, Figure 3; mathematics report, Figure 4 |
| `plot-exp3-overhead.svg` | `Experiment 3/results/overhead.json` (CKKS time and message size against model size) | Overview, Figure 4 |

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
