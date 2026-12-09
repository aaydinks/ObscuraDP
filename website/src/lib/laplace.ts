// SPDX-FileCopyrightText: 2026 The Obscura DP contributors
// SPDX-License-Identifier: Apache-2.0
// Laplace noise with scale b: inverse-CDF sampling from a uniform in (0, 1).
export function laplace(rand: () => number, scale: number): number {
  const u = rand() - 0.5;
  const safe = Math.max(1e-12, Math.abs(u));
  return -scale * Math.sign(u) * Math.log(1 - 2 * safe);
}

// Released count: true count plus Laplace(1/epsilon), rounded and clamped at 0.
export function releaseCount(trueCount: number, epsilon: number, rand: () => number): number {
  return Math.max(0, Math.round(trueCount + laplace(rand, 1 / epsilon)));
}

// Two forms of the same proven limit for any method with budget epsilon. Both leave out the
// tiny extra term from delta, which is far below the rounding shown on the site.
//
// Accuracy form: the most often an attacker can be right when guessing whether a record was
// used, from a 50/50 start. 50% is a coin flip. At epsilon = 1 this is 73.1%.
export function attackerCeiling(epsilon: number): number {
  const e = Math.exp(epsilon);
  return e / (1 + e);
}

// Advantage form: true-positive rate minus false-positive rate, the unit of the 5% target and
// of the measured attack tests. 0 is a coin flip. At epsilon = 1 this is 46.2%.
// It equals 2 * attackerCeiling(epsilon) - 1.
export function advantageCeiling(epsilon: number): number {
  const e = Math.exp(epsilon);
  return (e - 1) / (e + 1);
}
