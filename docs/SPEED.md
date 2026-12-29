# Speed: how long the main operations take

Written on 2026-12-29. This page records how long the library's main operations take on made-up
data, measured by one script, and what a first round of speed work changed. Its table is **built by
that script** from two stored result files, and a test fails if the table here differs from them.

```bash
python -m benchmarks.speed.run --label NAME
```

```bash
python -m benchmarks.speed.run --table
```

The first line measures and writes `benchmarks/results/speed/NAME.json`. The second prints the
table below from the stored files `before.json` and `after.json`.

## What was measured

Both files were measured on the same machine, one after the other, on one processor core
(4 cores, Python 3.13, PyTorch 2.15 for CPU, `dp-accounting` 0.6.0). "Before" is the code at commit
`986bfdd`. Times on another machine will differ; the last column is what can be compared.

<!-- built by benchmarks.speed.run: begin -->

| What | Before | After | Time left |
|---|---|---|---|
| Finding the noise levels of four participants | 4.12 s | 3.44 s | 84% |
| One private step, logistic, 20 columns | 1.09 ms | 1.04 ms | 95% |
| One private step, network 20-64-32 | 6.99 ms | 3.49 ms | 50% |
| One private step, network 100-256-128 | 212.6 ms | 96.6 ms | 45% |
| One message with whole-number noise | 381.5 ms | 260.2 ms | 68% |
| The first example in a new program | 5.46 s | 4.89 s | 90% |
| The first example again | 0.36 s | 0.35 s | 97% |
| Shared noise, twelve rounds | 4.88 s | 4.38 s | 90% |
| Recomputing a stored report | 0.78 s | 0.77 s | 99% |

<!-- built by benchmarks.speed.run: end -->

The rows, in the order of the table:

- **Finding the noise levels** is the search that turns a total budget into the amount of noise per
  step, here for the four participants of reference table 1 in `KPI_MAPPING.md` at a budget of 1.
- **One private step** computes a gradient for each of 256 rows, shortens each to the clipping
  norm, adds them up and adds the noise. The three models have 21, about 3,500 and about 59,000
  numbers.
- **One message with whole-number noise** is one participant's part of a round with 2,000 rows.
- **The first example** is the one in the README: three participants, five rounds. "In a new
  program" includes the search for the noise levels; "again" is a second run in the same program,
  which remembers them.
- **Shared noise** is five participants and twelve rounds through the secure sum.
- **Recomputing a stored report** is what `obscuradp report verify` does.

## What changed, and why the results did not

Every change leaves every computed number exactly as it was. Each result file keeps, beside its
times, the noise levels each case found and a fingerprint of each gradient, message and trained
model. A test compares them between the two files and fails on any difference
(`tests/test_speed.py`).

1. **The private step builds fewer large arrays.** For every step the library holds one gradient
   per row. The old code copied that whole block three times on the way to the sum: once to replace
   rows that are not finite numbers by zeros (almost always there are none), once to square it and
   once to scale it. The new code checks first whether any row needs replacing, squares its own
   64-bit copy where it stands, and scales the block where it stands when the block was made for
   this step only. The arithmetic and its order are the same. The gain grows with the model: none
   for logistic regression, about half the time for the two networks.
2. **The search for a noise level asks one question once.** Before each exact evaluation the
   accountant checks with a cheaper limit that the budget is not absurdly large (above 200), which
   would cost gigabytes to compute. That limit only falls as the noise grows, so one answer settles
   it for all larger noise levels, and the search no longer works it out at every step.

## What this does not change

- **Most of a short run is still the search for the noise levels**: about 3.4 of the 4.9 seconds of
  the first example. Nearly all of that time is spent inside the accounting dependency. A second
  run in the same program takes a third of a second, because the levels are remembered; a new
  program pays again. Keeping found levels in a file between programs would remove most of that
  for repeated runs and is not built.
- **Nothing here changes what a model learns at a given budget**, the attack results or the bytes
  sent. Those are the benchmark's subject (`RESULTS_OVERVIEW.md`).
- **One machine, one measurement per label.** The table shows the size of an effect, not a
  precise figure. Differences of a few percent between two labels are not findings.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
