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
    description: 'Portrait of Aayush Dinker, to be supplied by the founder.',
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
