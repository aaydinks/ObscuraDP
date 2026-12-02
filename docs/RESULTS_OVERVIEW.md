# Results at a glance

Written in step S20 (2026-12-02). This page puts the main measured results of Phases 2 to 5 side by
side. Its tables and figures are **built by a script** (`python -m benchmarks.analysis.build`) from the
stored summaries under `benchmarks/results/`, and a test fails if a stored table or figure differs from
what the script writes. The words around them, and every limit, are in the memos:
`GATE_PHASE2.md`, `PHASE3_RESULTS.md`, `PHASE4_ATTACK_TESTS.md`, `PHASE4_MORE_ATTACKS.md` and
`PHASE5_BENCHMARK.md`.

Words used: a **budget** is the total privacy budget $\varepsilon$ of a whole training run at
$\delta = 10^{-5}$; smaller is stricter. The **default plan** has every participant add all of its own
noise. **Shared noise** has the participants split the noise and send through a secure sum. **AUC** runs
from 0.5 (guessing) to 1 (perfect). An attacker's **advantage** is how much more often it says "used" for
a record that was used than for one that was not; 0% is a coin flip.

<!-- built by benchmarks.analysis.build: begin -->

**What protection costs on tables** (AUC on test rows, mean of five seeds, step S18)

| Dataset | Model | No protection | Default plan, budget 1 | Default plan, budget 8 | Shared noise, budget 1 | Shared noise, budget 8 |
|---|---|---|---|---|---|---|
| Made-up health table | network | 0.802 | 0.791 | 0.799 | 0.797 | 0.797 |
| Made-up health table | logistic regression | 0.804 | 0.800 | 0.804 | 0.800 | 0.801 |
| Stroke table | network | 0.807 | 0.746 | 0.799 | 0.783 | 0.827 |
| Stroke table | logistic regression | 0.816 | 0.766 | 0.802 | 0.783 | 0.823 |
| Loan table | network | 0.980 | 0.966 | 0.973 | 0.970 | 0.972 |
| Loan table | logistic regression | 0.968 | 0.964 | 0.966 | 0.966 | 0.967 |

**What protecting whole participants costs** (share right on test rows, step S18)

| Dataset | Participants | No protection | Budget 8 | Budget 4 | Budget 2 | Budget 1 |
|---|---|---|---|---|---|---|
| Handwriting | 3,400 writers | 77.4% | 73.1% | 72.0% | 68.9% | 58.9% |
| Text | 644 speaking roles | 44.1% | 9.5% | not run | not run | not run |

**What the attacker the default plan is written for found at a total budget of 1** (advantage with its 95% interval; 0% is a coin flip)

| Table | Model | Rows | Measured advantage | Proven limit for the noise used | Runs | Step |
|---|---|---|---|---|---|---|
| Stroke table | network | all rows | -1.1% (-2.1% to -0.1%) | 10.7% | 30 | S15 |
| Stroke table | logistic regression | all rows | 0.5% (-0.5% to 1.4%) | 10.7% | 30 | S15 |
| Loan table | network | all rows | 4.3% (3.1% to 5.6%) | 10.6% | 30 | S15 |
| Loan table | logistic regression | all rows | 5.3% (4.2% to 6.3%) | 10.6% | 30 | S15 |
| Stroke table | network | rare class | 5.4% (2.4% to 8.6%) | 10.7% | 30 | S16 |
| Stroke table | network | other rows | 0.2% (-2.5% to 2.9%) | 10.7% | 30 | S16 |
| Stroke table | logistic regression | rare class | 9.0% (5.7% to 12.9%) | 10.7% | 30 | S16 |
| Stroke table | logistic regression | other rows | 0.4% (-2.1% to 3.1%) | 10.7% | 30 | S16 |
| Made-up health table | network | rare class | 3.7% (2.6% to 4.7%) | 10.5% | 30 | S18 |
| Made-up health table | network | other rows | 0.4% (-0.7% to 1.6%) | 10.5% | 30 | S18 |
| Made-up health table | logistic regression | rare class | 7.4% (6.1% to 8.7%) | 10.5% | 30 | S18 |
| Made-up health table | logistic regression | other rows | 0.4% (-0.9% to 1.6%) | 10.5% | 30 | S18 |

**What one participant uploads per round**

| Way of sending | Size against plain 32-bit numbers | Measured in |
|---|---|---|
| Default plan through the secure sum, 12-bit values | 0.47 to 0.48 | S11, two tables, five participants |
| Shared noise, ordinary | 0.36 to 0.48 (all budgets); 0.38 to 0.50 at a budget of 1 on three tables | S14, S18 |
| Shared noise, whole numbers | 0.57 to 0.69 (all budgets); 0.57 to 0.72 at a budget of 1 on three tables | S14, S18 |
| Whole participants protected | 0.59 to 0.69 (worked out from the layout) | S18 |
| Encryption (CKKS, research only) | 17 and 59 times plain for the two networks | S14 |

<!-- built by benchmarks.analysis.build: end -->

## Figures

Each figure is drawn from the same stored numbers as the tables above.

| | |
|---|---|
| ![Made-up health table, logistic regression](figures/phase5_auc_health_logistic.svg) | ![Made-up health table, network](figures/phase5_auc_health_network.svg) |
| ![Stroke table, logistic regression](figures/phase5_auc_stroke_logistic.svg) | ![Stroke table, network](figures/phase5_auc_stroke_network.svg) |
| ![Loan table, logistic regression](figures/phase5_auc_loan_logistic.svg) | ![Loan table, network](figures/phase5_auc_loan_network.svg) |
| ![Handwriting: whole writers protected](figures/phase5_handwriting.svg) | ![Health table: attack tests by kind of row](figures/phase5_attack_health.svg) |

## How to read this page

- **A small difference between two cells is not a finding.** With five seeds, differences below about
  0.02 AUC usually do not count by the benchmark's written rule, and on the stroke table not even 0.04.
  Which differences count is in `PHASE5_BENCHMARK.md`.
- **The attack table shows what these attacks found.** A small figure is not proof of safety. The proven
  limit beside it is what holds whatever the attack.
- **The made-up health table says nothing about real hospitals.** It was generated from random numbers
  and a hand-written rule.
- **Nobody outside the project has checked the code or these results.**
