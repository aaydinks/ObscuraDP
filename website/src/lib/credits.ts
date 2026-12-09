// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Photo credits. Fill in photographer, URLs and license when the photos are added
// to src/assets/photos/ (photo-a.jpg, photo-b.jpg) and mirror them in CREDITS.md.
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
    where: 'Problem section (Photo A)',
    file: 'src/assets/photos/photo-a.jpg',
    description: 'A health worker or clinic scene in a low- or middle-income country, natural light.',
  },
  {
    where: 'About section (Photo B)',
    file: 'src/assets/photos/photo-b.jpg',
    description: 'Students working together on a laptop.',
  },
  {
    where: 'About section (founder portrait)',
    file: 'src/assets/brand/founder.jpg',
    description: 'Portrait of Aayush Dinker, supplied by the founder.',
  },
];

// Third-party icons. Mirrored in CREDITS.md. The other skill icons in
// SkillIcon.astro (machine learning, web apps, embedded systems, soldering)
// are drawn for this site.
export interface IconCredit {
  where: string;
  file: string;
  icons: string;
  source: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
}

export const ICON_CREDITS: IconCredit[] = [
  {
    where: 'About section (founder skill badges)',
    file: 'src/components/SkillIcon.astro',
    icons: 'Python, C++',
    source: 'Simple Icons 16.39.0',
    sourceUrl: 'https://simpleicons.org',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  {
    where: 'About section (founder skill badges)',
    file: 'src/components/SkillIcon.astro',
    icons: 'JavaScript',
    source: 'Simple Icons 16.39.0, from the logo.js project (voodootikigod/logo.js)',
    sourceUrl: 'https://github.com/voodootikigod/logo.js',
    license: 'MIT',
    licenseUrl: 'https://spdx.org/licenses/MIT',
  },
];

// Logos of other organizations (src/assets/partners/), shown in the Community section to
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
