# Obscura DP: user guide

`obscuradp` trains a shared model on tables or devices that stay where they are, under **one stated
privacy budget for the whole training run**, and writes a privacy report that anyone can recompute.

**Read this first.** The library is at the stage "Prerun + novel research action", version 0.1. Its
code has **not been checked by anybody outside the project**. Use it to learn, to compare settings
and to try a setup on made-up rows. Do not rely on it alone to protect real people's records.

## Where to start

| If you want to | Read |
|---|---|
| Install it and see a first private run | [Quickstart](../QUICKSTART.md) |
| Decide how strict the protection should be | [Choosing your privacy budget](choosing-a-budget.md) |
| Know what the protection does not cover | [What this does not protect against](not-protected.md) |
| Set up a few clinics or offices with small tables | [Recipe: a few sites with small tables](recipe-small-sites.md) |
| Protect whole users across many devices | [Recipe: many devices](recipe-many-devices.md) |
| Work over slow or costly connections | [Slow connections](slow-connections.md) |
| Run on separate machines, not in one program | [Across real machines](across-machines.md) |
| Prepare a partner before any real row is read | [Partner kit](partner-kit.md) |
| Look up a word | [Glossary](glossary.md) |
| Look up a function | [Reference by purpose](../API.md), [reference from the code](../reference.md) |
| See what was measured | [Results at a glance](../RESULTS_OVERVIEW.md) |

## Three promises the library keeps, and how you can check each

1. **One budget for the whole run.** The noise is worked out from the total budget before any row is
   touched, and every release is written into a ledger before it happens. A run that cannot fit is
   refused. Check: `obscuradp report verify <report file>` recomputes the spend from the recorded
   releases.
2. **Nothing is sent anywhere.** The library opens no network connection and counts nothing. Check:
   its tests run with network access switched off, and `obscuradp doctor` says so at the end of its
   run.
3. **Numbers in these pages come from stored results.** Every figure quoted here is tied to the
   result file it comes from, and a test fails when the two disagree (`benchmarks/claims/` in the
   repository).

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
