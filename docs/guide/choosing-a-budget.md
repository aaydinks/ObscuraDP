# Choosing your privacy budget

The **budget** is one number, written $\varepsilon$ (epsilon), that says how much a whole training
run may give away about any one record. Smaller is stricter. It always comes with a second, very
small number $\delta$ (delta): the chance that the promise fails outright.

## What the number means

The plainest reading is through an attacker who wants to know whether one particular record was used
for training. The attacker's **advantage** is how much more often it says "used" for a record that
was used than for one that was not. 0% is a coin flip, 100% is certainty. A budget puts a proven
limit on that advantage, whatever the attacker knows or does.

The library can print the limit for any budget:

```python
import obscuradp as odp

for epsilon in (0.5, 1, 2, 4, 8):
    limit = odp.accounting.general_advantage_ceiling(epsilon, delta=1e-5)
    print(f"budget {epsilon}: an attacker's advantage is at most {limit:.1%}")
```

This limit holds for **any** method that keeps the budget. The noise this library adds is kinder
than the worst method, so every privacy report states a second, smaller limit for the releases a run
really made. At a budget of 1 that second limit was 10.5% on the made-up health table, and the
attacks we ran found less (next section).

Two things the number does **not** mean. It is not a share of the data that leaks. And a budget of 8
is not "eight times" a budget of 1: the limit grows much faster than the number, as the table shows.

## What a budget cost in our measurements

These are measurements on five datasets, not promises about yours. The tables are in [Results at a
glance](../RESULTS_OVERVIEW.md) and the full account in [the benchmark
memo](../PHASE5_BENCHMARK.md).

- **Tables.** At a budget of 1 the default plan was about 0.003 to 0.014 AUC below a model without
  protection on the made-up health table and on the loan table, and 0.05 to 0.06 below it on the
  small stroke table. (AUC is a score from 0.5, guessing, to 1, perfect.)
- **Small tables do better with a simple model.** On the stroke table at a budget of 1, logistic
  regression reached an AUC of 0.766 and the small network 0.746.
- **Whole participants.** Protecting everything a participant holds worked among 3,400 writers
  (73.1% of test images right at a budget of 8, against 77.4% without protection) and failed among
  644 speaking roles.

## What the attacks found

A proven limit is the worst case. We also ran attacks and measured what they found.

- On the made-up health table at a budget of 1, the attacker the default plan is written for reached
  3.7% (network) and 7.4% (logistic regression) for rows of the rare class, and about 0.4% for the
  other rows.
- **Rows of a rare class are easier to find than the average row.** Where a rare outcome is given
  more weight in training, those rows carry more of the signal. If the rare rows are the sensitive
  ones (the patients who had the stroke), judge the budget by them, not by the average.
- A small measured figure is not proof of safety. It says that these attacks found little.

## How to choose

1. **Choose before you look at results.** Decide the strictest budget you can defend to the people
   whose records are used, then see what it costs. A budget that is loosened until the scores look
   good is not a promise.
2. **Start strict.** In published work budgets from 1 to 8 are common. Our tables lost little at 1
   and almost nothing at 8; small tables with rare outcomes lost the most.
3. **Pick delta well below one over the number of training rows** of the smallest participant. The
   library refuses a delta that is not, unless you pass `allow_unsafe=True`, and then says so in the
   report.
4. **One budget per dataset, for good.** Every run on the same rows spends from the same budget. Two
   runs at a budget of 1 are not a budget of 1. Through the Flower adapter a participant can keep
   its ledger in a file so that this is enforced ([Across real machines](across-machines.md)).
5. **Trying settings costs budget too.** Choosing a learning rate by looking at results on private
   rows gives something away, and the library does not count that yet. Tune on made-up rows or on
   public data, as our benchmark did.
6. **Each participant may be stricter.**
   `PrivacyPolicy(1.0, 1e-5, per_scope_epsilon={"north": 0.5})` gives one participant a smaller
   budget than the others.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
