# Phase 5, the benchmark: results

Built by `python -m benchmarks.phase5.report` from 507 reported runs, 241 runs of the settings search and the attack tests (about 12.5 hours of computing for the search and the reported runs).

**What was expected, and what was found**

| Expectation | Verdict | What was found |
|---|---|---|
| 1. Health and stroke: shared noise beats local noise at every budget from 1 upwards | **not confirmed** | holds in 3 of 32 comparisons; in 0 local noise is ahead by the same rule |
| 2. Loan: no two protected arms differ by more than 0.01 AUC | **confirmed** | holds in 30 of 30 comparisons; largest gap 0.005 |
| 3. Budget 8: shared noise within 0.03 AUC of no protection | **confirmed** | holds in 12 of 12 comparisons; largest gap 0.009 |

**Made-up health table, network: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.758 ± 0.040 | 0.791 ± 0.022 | 0.798 ± 0.023 | 0.799 ± 0.023 | 0.799 ± 0.023 |
| shared noise, ordinary | 0.796 ± 0.021 | 0.797 ± 0.022 | 0.797 ± 0.023 | 0.797 ± 0.023 | 0.797 ± 0.023 |
| shared noise, whole numbers | 0.794 ± 0.022 | 0.796 ± 0.023 | 0.797 ± 0.022 | 0.797 ± 0.023 | 0.797 ± 0.023 |

No protection: 0.802 ± 0.022.

**Made-up health table, network: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.038 [+0.004, +0.072], **counts** | +0.006 [-0.005, +0.016], does not count | -0.001 [-0.008, +0.006], does not count | -0.002 [-0.007, +0.004], does not count | -0.002 [-0.007, +0.003], does not count |
| shared noise, whole numbers minus local noise (default plan) | +0.037 [+0.001, +0.072], **counts** | +0.005 [-0.011, +0.021], does not count | -0.001 [-0.010, +0.008], does not count | -0.002 [-0.008, +0.004], does not count | -0.002 [-0.007, +0.002], does not count |
| shared noise, whole numbers minus shared noise, ordinary | -0.001 [-0.005, +0.002], does not count | -0.001 [-0.007, +0.005], does not count | +0.000 [-0.002, +0.002], does not count | -0.000 [-0.001, +0.000], does not count | -0.000 [-0.001, +0.000], does not count |

**Made-up health table, logistic regression: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.795 ± 0.025 | 0.800 ± 0.023 | 0.802 ± 0.023 | 0.804 ± 0.022 | 0.804 ± 0.022 |
| shared noise, ordinary | 0.798 ± 0.024 | 0.800 ± 0.023 | 0.800 ± 0.023 | 0.800 ± 0.023 | 0.801 ± 0.023 |
| shared noise, whole numbers | 0.801 ± 0.022 | 0.801 ± 0.022 | 0.801 ± 0.023 | 0.801 ± 0.023 | 0.801 ± 0.023 |

No protection: 0.804 ± 0.022.

**Made-up health table, logistic regression: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.003 [-0.006, +0.012], does not count | -0.001 [-0.007, +0.006], does not count | -0.002 [-0.007, +0.004], does not count | -0.004 [-0.009, +0.002], does not count | -0.004 [-0.009, +0.002], does not count |
| shared noise, whole numbers minus local noise (default plan) | +0.007 [-0.003, +0.017], does not count | +0.001 [-0.005, +0.007], does not count | -0.001 [-0.006, +0.004], does not count | -0.003 [-0.008, +0.001], does not count | -0.004 [-0.009, +0.001], does not count |
| shared noise, whole numbers minus shared noise, ordinary | +0.004 [-0.004, +0.011], does not count | +0.002 [-0.002, +0.006], does not count | +0.001 [-0.002, +0.003], does not count | +0.000 [-0.001, +0.002], does not count | +0.000 [-0.001, +0.002], does not count |

**Stroke table, network: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.678 ± 0.056 | 0.746 ± 0.052 | 0.761 ± 0.059 | 0.783 ± 0.015 | 0.799 ± 0.019 |
| shared noise, ordinary | 0.719 ± 0.059 | 0.783 ± 0.042 | 0.802 ± 0.028 | 0.824 ± 0.034 | 0.827 ± 0.030 |
| shared noise, whole numbers | 0.656 ± 0.051 | 0.698 ± 0.032 | 0.764 ± 0.044 | 0.817 ± 0.022 | 0.829 ± 0.026 |

No protection: 0.807 ± 0.035.

**Stroke table, network: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.041 [-0.050, +0.132], does not count | +0.037 [-0.055, +0.129], does not count | +0.041 [-0.042, +0.124], does not count | +0.041 [+0.004, +0.079], **counts** | +0.028 [-0.006, +0.062], does not count |
| shared noise, whole numbers minus local noise (default plan) | -0.022 [-0.113, +0.070], does not count | -0.048 [-0.105, +0.009], does not count | +0.002 [-0.087, +0.091], does not count | +0.034 [+0.010, +0.057], **counts** | +0.030 [+0.000, +0.060], **counts** |
| shared noise, whole numbers minus shared noise, ordinary | -0.063 [-0.170, +0.044], does not count | -0.085 [-0.125, -0.045], **counts** | -0.039 [-0.085, +0.007], does not count | -0.007 [-0.030, +0.015], does not count | +0.002 [-0.003, +0.007], does not count |

**Stroke table, logistic regression: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.727 ± 0.042 | 0.766 ± 0.022 | 0.784 ± 0.024 | 0.797 ± 0.020 | 0.802 ± 0.020 |
| shared noise, ordinary | 0.729 ± 0.047 | 0.783 ± 0.025 | 0.806 ± 0.021 | 0.817 ± 0.025 | 0.823 ± 0.028 |
| shared noise, whole numbers | 0.725 ± 0.065 | 0.783 ± 0.045 | 0.805 ± 0.033 | 0.814 ± 0.028 | 0.817 ± 0.028 |

No protection: 0.816 ± 0.032.

**Stroke table, logistic regression: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.002 [-0.068, +0.073], does not count | +0.017 [-0.034, +0.069], does not count | +0.022 [-0.022, +0.065], does not count | +0.020 [-0.015, +0.055], does not count | +0.020 [-0.008, +0.049], does not count |
| shared noise, whole numbers minus local noise (default plan) | -0.002 [-0.104, +0.100], does not count | +0.017 [-0.046, +0.080], does not count | +0.020 [-0.026, +0.066], does not count | +0.017 [-0.017, +0.051], does not count | +0.015 [-0.012, +0.041], does not count |
| shared noise, whole numbers minus shared noise, ordinary | -0.005 [-0.051, +0.042], does not count | -0.000 [-0.040, +0.039], does not count | -0.001 [-0.022, +0.020], does not count | -0.003 [-0.014, +0.009], does not count | -0.006 [-0.014, +0.003], does not count |

**Loan table, network: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.964 ± 0.008 | 0.966 ± 0.006 | 0.966 ± 0.006 | 0.973 ± 0.005 | 0.973 ± 0.005 |
| shared noise, ordinary | 0.967 ± 0.009 | 0.970 ± 0.007 | 0.971 ± 0.006 | 0.971 ± 0.005 | 0.972 ± 0.005 |
| shared noise, whole numbers | 0.965 ± 0.007 | 0.967 ± 0.007 | 0.968 ± 0.006 | 0.971 ± 0.004 | 0.972 ± 0.005 |

No protection: 0.980 ± 0.004.

**Loan table, network: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.004 [-0.001, +0.008], does not count | +0.004 [+0.001, +0.008], **counts** | +0.005 [+0.003, +0.007], **counts** | -0.002 [-0.005, +0.001], does not count | -0.002 [-0.004, -0.000], **counts** |
| shared noise, whole numbers minus local noise (default plan) | +0.001 [-0.002, +0.004], does not count | +0.001 [-0.001, +0.003], does not count | +0.002 [+0.001, +0.003], **counts** | -0.002 [-0.004, +0.001], does not count | -0.002 [-0.004, +0.000], does not count |
| shared noise, whole numbers minus shared noise, ordinary | -0.003 [-0.009, +0.003], does not count | -0.003 [-0.008, +0.001], does not count | -0.003 [-0.006, -0.001], **counts** | +0.000 [-0.001, +0.001], does not count | +0.000 [-0.000, +0.001], does not count |

**Loan table, logistic regression: AUC on test rows** (mean of five seeds ± sample standard deviation)

| Arm | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| local noise (default plan) | 0.962 ± 0.006 | 0.964 ± 0.006 | 0.965 ± 0.006 | 0.966 ± 0.006 | 0.966 ± 0.006 |
| shared noise, ordinary | 0.966 ± 0.005 | 0.966 ± 0.005 | 0.966 ± 0.005 | 0.967 ± 0.005 | 0.967 ± 0.005 |
| shared noise, whole numbers | 0.965 ± 0.005 | 0.966 ± 0.005 | 0.966 ± 0.006 | 0.966 ± 0.006 | 0.966 ± 0.006 |

No protection: 0.968 ± 0.005.

**Loan table, logistic regression: differences seed by seed** (mean difference in AUC with its 95% interval)

| Compared | budget 0.5 | budget 1 | budget 2 | budget 4 | budget 8 |
|---|---|---|---|---|---|
| shared noise, ordinary minus local noise (default plan) | +0.004 [+0.001, +0.006], **counts** | +0.002 [+0.000, +0.003], **counts** | +0.001 [+0.000, +0.002], **counts** | +0.001 [-0.000, +0.002], does not count | +0.001 [-0.000, +0.002], does not count |
| shared noise, whole numbers minus local noise (default plan) | +0.003 [+0.000, +0.006], **counts** | +0.001 [+0.000, +0.003], **counts** | +0.001 [-0.000, +0.001], does not count | +0.000 [-0.000, +0.001], does not count | +0.000 [-0.000, +0.000], does not count |
| shared noise, whole numbers minus shared noise, ordinary | -0.000 [-0.002, +0.001], does not count | -0.000 [-0.001, +0.000], does not count | -0.000 [-0.001, -0.000], **counts** | -0.001 [-0.001, -0.000], **counts** | -0.001 [-0.001, -0.000], **counts** |

**Tables: recall, precision and F1 on test rows, at the cut-off chosen on validation rows** (mean of five seeds ± sample standard deviation; budgets 1 and 8)

| Table | Model | Arm | Budget | Recall | Precision | F1 |
|---|---|---|---|---|---|---|
| Made-up health table | network | no protection | none | 0.39 ± 0.06 | 0.30 ± 0.06 | 0.34 ± 0.05 |
| Made-up health table | network | local noise (default plan) | 1 | 0.42 ± 0.06 | 0.27 ± 0.05 | 0.32 ± 0.04 |
| Made-up health table | network | local noise (default plan) | 8 | 0.40 ± 0.06 | 0.29 ± 0.06 | 0.33 ± 0.06 |
| Made-up health table | network | shared noise, ordinary | 1 | 0.34 ± 0.10 | 0.30 ± 0.06 | 0.32 ± 0.06 |
| Made-up health table | network | shared noise, ordinary | 8 | 0.39 ± 0.07 | 0.28 ± 0.06 | 0.33 ± 0.06 |
| Made-up health table | network | shared noise, whole numbers | 1 | 0.37 ± 0.07 | 0.30 ± 0.07 | 0.33 ± 0.05 |
| Made-up health table | network | shared noise, whole numbers | 8 | 0.40 ± 0.07 | 0.29 ± 0.06 | 0.33 ± 0.05 |
| Made-up health table | logistic regression | no protection | none | 0.39 ± 0.05 | 0.30 ± 0.06 | 0.34 ± 0.05 |
| Made-up health table | logistic regression | local noise (default plan) | 1 | 0.37 ± 0.06 | 0.31 ± 0.05 | 0.34 ± 0.04 |
| Made-up health table | logistic regression | local noise (default plan) | 8 | 0.36 ± 0.07 | 0.33 ± 0.04 | 0.35 ± 0.04 |
| Made-up health table | logistic regression | shared noise, ordinary | 1 | 0.38 ± 0.03 | 0.32 ± 0.06 | 0.34 ± 0.05 |
| Made-up health table | logistic regression | shared noise, ordinary | 8 | 0.39 ± 0.06 | 0.30 ± 0.06 | 0.34 ± 0.06 |
| Made-up health table | logistic regression | shared noise, whole numbers | 1 | 0.37 ± 0.07 | 0.31 ± 0.05 | 0.34 ± 0.05 |
| Made-up health table | logistic regression | shared noise, whole numbers | 8 | 0.39 ± 0.09 | 0.30 ± 0.04 | 0.34 ± 0.06 |
| Stroke table | network | no protection | none | 0.31 ± 0.08 | 0.15 ± 0.02 | 0.20 ± 0.04 |
| Stroke table | network | local noise (default plan) | 1 | 0.27 ± 0.09 | 0.18 ± 0.09 | 0.20 ± 0.07 |
| Stroke table | network | local noise (default plan) | 8 | 0.38 ± 0.14 | 0.18 ± 0.03 | 0.24 ± 0.04 |
| Stroke table | network | shared noise, ordinary | 1 | 0.39 ± 0.22 | 0.14 ± 0.04 | 0.20 ± 0.05 |
| Stroke table | network | shared noise, ordinary | 8 | 0.39 ± 0.08 | 0.19 ± 0.04 | 0.25 ± 0.03 |
| Stroke table | network | shared noise, whole numbers | 1 | 0.16 ± 0.12 | 0.11 ± 0.04 | 0.11 ± 0.04 |
| Stroke table | network | shared noise, whole numbers | 8 | 0.50 ± 0.11 | 0.18 ± 0.04 | 0.26 ± 0.04 |
| Stroke table | logistic regression | no protection | none | 0.32 ± 0.10 | 0.17 ± 0.04 | 0.21 ± 0.05 |
| Stroke table | logistic regression | local noise (default plan) | 1 | 0.35 ± 0.13 | 0.18 ± 0.04 | 0.23 ± 0.06 |
| Stroke table | logistic regression | local noise (default plan) | 8 | 0.43 ± 0.26 | 0.18 ± 0.06 | 0.23 ± 0.04 |
| Stroke table | logistic regression | shared noise, ordinary | 1 | 0.42 ± 0.21 | 0.14 ± 0.03 | 0.21 ± 0.06 |
| Stroke table | logistic regression | shared noise, ordinary | 8 | 0.44 ± 0.19 | 0.15 ± 0.03 | 0.22 ± 0.05 |
| Stroke table | logistic regression | shared noise, whole numbers | 1 | 0.45 ± 0.13 | 0.15 ± 0.03 | 0.23 ± 0.04 |
| Stroke table | logistic regression | shared noise, whole numbers | 8 | 0.38 ± 0.18 | 0.15 ± 0.03 | 0.21 ± 0.03 |
| Loan table | network | no protection | none | 0.93 ± 0.01 | 0.97 ± 0.01 | 0.95 ± 0.01 |
| Loan table | network | local noise (default plan) | 1 | 0.93 ± 0.00 | 0.94 ± 0.01 | 0.94 ± 0.01 |
| Loan table | network | local noise (default plan) | 8 | 0.94 ± 0.01 | 0.95 ± 0.01 | 0.95 ± 0.00 |
| Loan table | network | shared noise, ordinary | 1 | 0.93 ± 0.02 | 0.96 ± 0.02 | 0.94 ± 0.01 |
| Loan table | network | shared noise, ordinary | 8 | 0.93 ± 0.01 | 0.96 ± 0.01 | 0.95 ± 0.01 |
| Loan table | network | shared noise, whole numbers | 1 | 0.92 ± 0.02 | 0.96 ± 0.02 | 0.94 ± 0.01 |
| Loan table | network | shared noise, whole numbers | 8 | 0.93 ± 0.02 | 0.96 ± 0.02 | 0.95 ± 0.01 |
| Loan table | logistic regression | no protection | none | 0.93 ± 0.02 | 0.94 ± 0.01 | 0.93 ± 0.01 |
| Loan table | logistic regression | local noise (default plan) | 1 | 0.92 ± 0.02 | 0.97 ± 0.01 | 0.94 ± 0.01 |
| Loan table | logistic regression | local noise (default plan) | 8 | 0.93 ± 0.02 | 0.96 ± 0.01 | 0.95 ± 0.01 |
| Loan table | logistic regression | shared noise, ordinary | 1 | 0.94 ± 0.01 | 0.95 ± 0.02 | 0.94 ± 0.01 |
| Loan table | logistic regression | shared noise, ordinary | 8 | 0.93 ± 0.01 | 0.96 ± 0.01 | 0.94 ± 0.01 |
| Loan table | logistic regression | shared noise, whole numbers | 1 | 0.93 ± 0.02 | 0.96 ± 0.01 | 0.94 ± 0.01 |
| Loan table | logistic regression | shared noise, whole numbers | 8 | 0.93 ± 0.01 | 0.96 ± 0.01 | 0.95 ± 0.01 |

**Handwriting: 3,400 writers, whole writers protected**

| Protection | Share right on test rows | Seeds | Proven limit on the attacker's advantage for the noise used |
|---|---|---|---|
| none | 0.774 ± 0.004 | 5 | no limit |
| whole participants, budget 8 | 0.731 ± 0.004 | 5 | 41.0% |
| whole participants, budget 4 | 0.720 ± 0.004 | 5 | 27.1% |
| whole participants, budget 2 | 0.689 ± 0.002 | 5 | 17.0% |
| whole participants, budget 1 | 0.589 ± 0.000 | 1 | 9.9% |

A model that learned nothing: about 0.057.

**Text: 644 speaking roles, whole roles protected**

| Protection | Share right on test rows | Seeds | Proven limit on the attacker's advantage for the noise used |
|---|---|---|---|
| none | 0.441 ± 0.002 | 3 | no limit |
| whole participants, budget 8 | 0.095 ± 0.030 | 3 | 44.4% |

A model that learned nothing: about 0.18.

**What one participant uploads per round**

| Dataset | Model | Arm | Budget | Bytes one participant uploads per round | Against plain 32-bit numbers |
|---|---|---|---|---|---|
| Made-up health table | network | local noise (default plan) | 1 | 5,284 | 1.00 times |
| Made-up health table | network | shared noise, ordinary | 1 | 2,642 | 0.50 times |
| Made-up health table | network | shared noise, whole numbers | 1 | 3,798 | 0.72 times |
| Made-up health table | logistic regression | local noise (default plan) | 1 | 48 | 1.00 times |
| Made-up health table | logistic regression | shared noise, ordinary | 1 | 24 | 0.50 times |
| Made-up health table | logistic regression | shared noise, whole numbers | 1 | 32 | 0.67 times |
| Stroke table | network | local noise (default plan) | 1 | 13,828 | 1.00 times |
| Stroke table | network | shared noise, ordinary | 1 | 5,618 | 0.41 times |
| Stroke table | network | shared noise, whole numbers | 1 | 9,507 | 0.69 times |
| Stroke table | logistic regression | local noise (default plan) | 1 | 84 | 1.00 times |
| Stroke table | logistic regression | shared noise, ordinary | 1 | 32 | 0.38 times |
| Stroke table | logistic regression | shared noise, whole numbers | 1 | 50 | 0.60 times |
| Loan table | network | local noise (default plan) | 1 | 3,972 | 1.00 times |
| Loan table | network | shared noise, ordinary | 1 | 1,490 | 0.38 times |
| Loan table | network | shared noise, whole numbers | 1 | 2,483 | 0.63 times |
| Loan table | logistic regression | local noise (default plan) | 1 | 56 | 1.00 times |
| Loan table | logistic regression | shared noise, ordinary | 1 | 21 | 0.38 times |
| Loan table | logistic regression | shared noise, whole numbers | 1 | 32 | 0.57 times |
| Handwriting | image network | whole participants protected | 8 | 121,875 | 0.69 times |
| Text | text network | whole participants protected | 8 | 151,886 | 0.59 times |

**The small real case: real against simulated secure sum** (first 60 writers, 20 rounds, budget 8, three seeds)

| Secure sum | Share right on test rows |
|---|---|
| real | 0.206 ± 0.022 |
| simulated | 0.192 ± 0.033 |

Difference seed by seed: +0.014 [-0.118, +0.146]. The two agree by the plan's rule.

**Attack tests on the health table, by class** (default plan; mean advantage over 30 runs with a 95% interval from resampling runs)

| Model | Budget | Attack | Proven limit for the noise used | Rows of the rare class | Rows of the common class | Lower limit on the budget, rare class |
|---|---|---|---|---|---|---|
| network | 1 | updates | 10.5% | 3.7% [2.6%, 4.7%] | 0.4% [-0.7%, 1.6%] | 0.15 |
| network | 1 | final model | 10.5% | 1.2% [0.2%, 2.4%] | 0.1% [-0.6%, 0.9%] | 0.06 |
| network | 8 | updates | 54.0% | 13.4% [12.0%, 14.9%] | 0.0% [-1.1%, 1.2%] | 0.86 |
| network | 8 | final model | 54.0% | 1.2% [0.1%, 2.5%] | 0.4% [-0.7%, 1.7%] | 0.06 |
| logistic regression | 1 | updates | 10.5% | 7.4% [6.1%, 8.7%] | 0.4% [-0.9%, 1.6%] | 0.35 |
| logistic regression | 1 | final model | 10.5% | 1.2% [0.3%, 2.2%] | -0.3% [-1.2%, 0.6%] | 0.04 |
| logistic regression | 8 | updates | 54.0% | 15.1% [13.8%, 16.4%] | 1.3% [0.1%, 2.5%] | 1.01 |
| logistic regression | 8 | final model | 54.0% | 1.2% [0.1%, 2.2%] | -0.5% [-1.5%, 0.7%] | 0.02 |

**Attack test on whole writers** (handwriting, budget 8, one run)

| Figure | Value |
|---|---|
| Test writers (kept in the run) | 400 (185) |
| Guesses made, of them right | 20, 11 |
| Measured advantage of the attack | 1.9% |
| Proven limit for the noise used | 41.8% |
| Proven limit for any method with this budget | 99.9% |
| Budget spent | 7.99 |
| Lower limit on the budget shown by the test | 0.00 |
| The most this test could have shown | 1.28 |
