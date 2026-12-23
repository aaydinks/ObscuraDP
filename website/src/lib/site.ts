// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Site-wide constants. Placeholders in square brackets are meant to be replaced
// once the real values exist; they are collected here so it is a single edit.
export const SITE = {
  name: 'Obscura DP',
  url: 'https://obscuradp.org',
  title: 'Obscura DP: Mathematically guaranteed privacy for AI',
  description:
    'Obscura DP is an open-source privacy framework for AI that combines differential privacy, federated learning and a secure sum in one pipeline, free for any model training workflow. Research stage, open-source release planned for 2026-27.',
  github: 'https://github.com/aaydinks/ObscuraDP',
  githubTree: 'https://github.com/aaydinks/ObscuraDP/tree/main',
  contactEmail: 'aayushdinker@gmail.com',
  // The benchmark's plan, written before any of its runs and kept in the repository.
  preregistrationUrl: 'https://github.com/aaydinks/ObscuraDP/blob/main/benchmarks/PREREGISTRATION.md',
  founderLinks: [] as { label: string; href: string }[], // [FOUNDER LINKS]
  statusLine: 'Research stage, not yet independently audited · Open-source release planned for 2026–27',
  introVideo: {
    id: 'ez8MoY2MsYU',
    url: 'https://youtu.be/ez8MoY2MsYU',
    title: 'Obscura DP: project introduction',
  },
};

// The header links: one per page, in the order a first-time reader would want them.
export const NAV: { href: string; label: string }[] = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/research', label: 'Research' },
  { href: '/roadmap', label: 'Roadmap' },
  { href: '/about', label: 'About' },
];

// Pages that are reached from the text and the footer, not from the header.
export const MORE: { href: string; label: string }[] = [
  { href: '/impact', label: 'Impact' },
  { href: '/code', label: 'Code' },
];

export const EXPERIMENT_FOLDERS = {
  exp1: `${SITE.githubTree}/Experiment%201`,
  exp2: `${SITE.githubTree}/Experiment%202`,
  exp3: `${SITE.githubTree}/Experiment%203`,
};

export const PAPERS = {
  exp1: { label: 'arXiv:2508.10017', href: 'https://arxiv.org/abs/2508.10017' },
  exp2: {
    label: 'Sci. Rep. 2025, DOI 10.1038/s41598-025-34536-9',
    href: 'https://doi.org/10.1038/s41598-025-34536-9',
  },
  exp3: { label: 'FedML-HE, arXiv:2303.10837', href: 'https://arxiv.org/abs/2303.10837' },
};
