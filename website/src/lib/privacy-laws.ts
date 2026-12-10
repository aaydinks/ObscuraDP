// SPDX-FileCopyrightText: 2026 Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Data-privacy law by country, from src/data/privacy-laws.json (UN Trade and Development's
// Global Cyberlaw Tracker). Everything the pages say about it is worked out here, so the map,
// its headline and the lines that quote the share cannot drift apart.
import laws from '../data/privacy-laws.json';

export type Status = 'none' | 'draft' | 'nodata' | 'law';
export interface Country {
  id: string;
  name: string;
  status: Status;
}

const STATUSES: Status[] = ['none', 'draft', 'nodata', 'law'];

export const countries = laws.countries as Country[];
export const source = laws.source;
export const count = (s: Status): number => countries.filter((c) => c.status === s).length;

// The totals the file carries are only a check that nothing was lost on the way, and a status
// the pages do not know would otherwise drop its countries without a word.
for (const c of countries) {
  if (!STATUSES.includes(c.status)) throw new Error(`privacy-laws.json: unknown status "${c.status}" for ${c.name}`);
}
for (const s of STATUSES) {
  if (count(s) !== laws.counts[s]) throw new Error(`privacy-laws.json: ${s} count does not match`);
}
if (countries.length !== laws.total) throw new Error('privacy-laws.json: total does not match');

export const total = countries.length;
// No law in force: no law at all, or only a draft. Countries the source has no data for are
// counted on neither side.
export const withoutLaw = count('none') + count('draft');
export const withoutLawShare = Math.round((withoutLaw / total) * 100);
