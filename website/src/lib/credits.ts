// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Photo credits, mirrored in CREDITS.md. To add a photograph, list it here with its
// photographer, source link and license.
export interface Credit {
  where: string;
  file: string;
  description: string;
  photographer?: string;
  photographerUrl?: string;
  sourceUrl?: string;
  license?: string;
}

export const CREDITS: Credit[] = [
  {
    where: 'Home page and About page (founder portrait)',
    file: 'src/assets/brand/founder.jpg',
    description: 'Portrait of Aayush Dinker, supplied by the founder.',
  },
];

// Third-party icons. Mirrored in CREDITS.md.
export interface IconCredit {
  where: string;
  file: string;
  icons: string;
  source: string;
  sourceUrl: string;
  // The terms the icons are used under, and where to read them.
  license: string;
  licenseUrl: string;
}

// The UN's own icons for the Sustainable Development Goals. They are shown unaltered, to name
// the goals, which the UN's guidelines allow without asking for information purposes. The
// impact page carries the link and the sentence those guidelines ask for.
export const ICON_CREDITS: IconCredit[] = [
  {
    where: 'Impact page, beside each of the five goals',
    file: 'src/assets/sdg/',
    icons: 'Sustainable Development Goal icons 3, 4, 9, 16 and 17',
    source: 'United Nations, communications materials for the Sustainable Development Goals',
    sourceUrl: 'https://www.un.org/sustainabledevelopment/news/communications-material/',
    license: "the UN's guidelines for the use of the SDG logo and the 17 icons",
    licenseUrl: 'https://www.un.org/sustainabledevelopment/news/communications-material/',
  },
];

// Logos of other organizations (src/assets/partners/), shown on the impact page to
// name the creators of Global Goals Week. Mirrored in CREDITS.md.
export interface LogoCredit {
  owner: string;
  file: string;
  url: string;
}

export const LOGO_CREDITS: LogoCredit[] = [
  { owner: 'Project Everyone', file: 'src/assets/partners/project-everyone.png', url: 'https://www.project-everyone.org/' },
  { owner: 'United Nations Foundation', file: 'src/assets/partners/un-foundation.png', url: 'https://unfoundation.org/' },
  {
    owner: 'United Nations Development Programme (UNDP)',
    file: 'src/assets/partners/undp.png',
    url: 'https://www.undp.org/',
  },
];

// Openly licensed figures reprinted in the two PDFs (public/downloads/). Full
// details, file hashes and the plots of the project's own results are in
// scripts/pdf-figures/SOURCES.md.
export interface FigureCredit {
  title: string;
  usedIn: string;
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  change: string;
}

export const FIGURE_CREDITS: FigureCredit[] = [
  {
    title: 'Federated learning process, central case',
    usedIn: 'Technical overview, Figure 1; mathematics report, Figure 1',
    author: 'Jeromemetronome',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Federated_learning_process_central_case.png',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    change: 'converted to grayscale and scaled; the adapted figure is shared under the same license',
  },
  {
    title: 'Laplace mechanism',
    usedIn: 'Mathematics report, Figure 2',
    author: 'Rc4',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Laplace_mechanism.png',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    change: 'converted to grayscale and scaled',
  },
];
