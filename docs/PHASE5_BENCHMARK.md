# Phase 5, the benchmark: what protection costs on five datasets

Date: 2026-12-02. Written in step S18. Every number below comes from
`benchmarks/results/phase5/summary.json`, which `python -m benchmarks.phase5.report` builds from 507
reported runs, 241 runs of the settings search, 6 runs of a small case with the real secure sum and the
attack tests (60 records on the made-up health table and one run on whole writers). What would be run,
with which seeds, and how it would be judged was fixed beforehand in `benchmarks/PREREGISTRATION.md`.
That file's amendments list every later decision with its date, and the section "Deviations" below
repeats them in short.

Words used: a **budget** is the total privacy budget $\varepsilon$ of a whole training run at
$\delta = 10^{-5}$. **Local noise** is the default plan, in which every participant adds all of its own
noise. **Shared noise** means the participants split the noise between them and send their messages
through a secure sum, so that only the total is seen. **AUC** is a score between 0.5 (guessing) and 1
(perfect) for how well a model ranks the "yes" rows above the "no" rows.

## In one paragraph

**On the three tables, protection from a budget of 1 upwards costs little, and the plan's main
expectation was not confirmed.** At a budget of 1 the default plan is about 0.003 to 0.014 AUC below a
model without protection on the made-up health table and on the loan table, and 0.05 to 0.06 below it
on the small stroke table. The plan had expected shared noise to beat local noise on the health and the
stroke table at every budget from 1 upwards. By the written rule that holds in 3 of 32 comparisons, all
on the stroke table with the network. On the health table the two do equally well from a budget of 1.
On the stroke table the averages favour ordinary shared noise by about 0.02 to 0.04, but five seeds do
not show it. The two other expectations about tables were confirmed: on the loan table no two protected
arms differ by more than 0.01 (largest gap 0.005), and at a budget of 8 shared noise is within 0.03 of
no protection on all three tables (largest gap 0.009). **Protecting whole participants works among
3,400 writers and fails among 644 speaking roles.** On handwriting, 73.1% of test images are classified
right at a budget of 8 and 68.9% at a budget of 2, against 77.4% without protection; the plan had
feared a model that learned nothing at small budgets. On the text dataset the protected model gets 9.5%
of the next symbols right at a budget of 8, against 44.1% without protection and below the 18% that
always guessing a blank would give. **The attack tests again find the rare rows more easily than the
others, within the proven limits:** on the health table the attacker the default plan is written for
reaches an advantage of 3.7% (network) and 7.4% (logistic regression) for rows of the rare class at a
budget of 1, and about 0.4% for the other rows. Every protected run stayed within its budget and every
stored privacy report recomputes.

## What was asked

What does protection by a stated budget cost in model quality and in messages, for the ways of
protecting a run that this library offers, on five datasets: a made-up health table of 10 hospitals,
the stroke and the loan table of the earlier phases with 5 participants each, handwriting by 3,400
writers, and the lines of 644 speaking roles of plays. On the tables a budget protects one row. On
handwriting and text it protects a whole participant with everything it holds, which is a much stronger
promise and needs many participants. It is not a comparison with other libraries.

## How it was run

- **Settings** (learning rate and clipping norm) for the health table and for handwriting were chosen
  on validation rows with seeds that no reported run uses; stroke and loan keep the settings of the
  earlier phases; the text dataset was run without a search, as the plan fixed after the timing pilot.
- **Reported runs:** seeds 1000 to 1004 (text: 1000 to 1002), budgets 0.5, 1, 2, 4 and 8 on the tables,
  2, 4 and 8 on handwriting with one single run at 1, and 8 on text.
- **Judging:** a cell is the mean of its seeds with the sample standard deviation. Two arms are compared
  seed by seed, and **a difference counts only if its 95% interval does not contain zero**.
- **Secure sum:** real in every round on the three tables. For handwriting and text it is simulated,
  because thousands of participants would need millions of shared secrets; a small case with 60 writers
  runs both ways as a check.
- **Cost:** about 12.5 hours of computing for the search and the reported runs. The plan had estimated
  35 hours at most; a protected handwriting run takes about 10 minutes, not 39.

## Results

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

## The six expectations, one by one

1. **Shared noise beats local noise on the health and the stroke table from a budget of 1: not
   confirmed.** It holds in 3 of 32 comparisons (stroke table, network: ordinary shared noise at a
   budget of 4, whole-number shared noise at budgets 4 and 8). In no comparison is local noise ahead by
   the same rule. On the health table every difference from a budget of 1 upwards is within 0.006 of
   zero. Phase 3 had found shared noise ahead on the stroke table with ten seeds; here the averages
   point the same way for ordinary shared noise, and five seeds are too few to show it.
2. **Loan table, no two protected arms more than 0.01 apart: confirmed** (30 of 30, largest gap 0.005).
3. **At a budget of 8, shared noise within 0.03 of no protection: confirmed** (12 of 12, largest gap
   0.009). On the stroke table the shared arms' averages at a budget of 8 are even above the unprotected
   one, which is scatter between seeds and not a gain.
4. **Handwriting: protection of whole writers costs a great deal, and may leave nothing at budgets of 2
   and 1.** The first half holds in a milder form than expected: 4.3 points of accuracy at a budget of
   8, 5.4 at 4 and 8.5 at 2. The second half did not happen: the single run at a budget of 1 still gets
   58.9% right, against 5.7% for a model that learned nothing.
5. **Text: the protected model is at the level of a model that learned nothing.** It is below that
   level: 9.5% against the 18% of always guessing a blank. With 644 roles, about 50 of them in a round,
   the noise is larger than what the roles have in common.
6. **Every protected run stays within its budget and every stored report recomputes: holds.** The
   report script recomputes every stored privacy report and lists no failed check.

Expectations 4 to 6 were not given a rule in numbers beforehand; they are reported, not "confirmed".

## Found without having been expected

- **Whole-number shared noise is worse than ordinary shared noise on the stroke table with the network
  at a budget of 1**, by 0.085 AUC (interval 0.045 to 0.125), and its average is below local noise at
  budgets 0.5 and 1. At budgets of 4 and 8 the two shared arms do equally well.
- **At a budget of 0.5 on the health table with the network, both shared arms are ahead of local noise**
  by about 0.04, and the difference counts. A budget of 0.5 was outside expectation 1.
- **On the loan table several differences count although they are tiny** (0.005 at most). With about
  ninety comparisons at 95% each, a few are expected to count by chance.
- **An outsider who only gets the final model finds rows of the rare class with an advantage of about
  1.2%**, in all four cells of the health table, with intervals that end just above zero. Phase 4 had
  found nothing measurable for an outsider on the average row.
- **The benchmark cost about a third of the estimate**, because the pilot's times for protected runs
  were scaled up from three rounds.

## What this means for the targets and for the default plan

- **Attacker advantage of at most 5% at a budget of 1.** For rows of the rare class of the health table
  the plan's attacker reaches 3.7% with the network (interval up to 4.7%) and 7.4% with logistic
  regression. For the other rows it is about 0.4%. The target is met for some rows and models and not
  for others, as on the stroke and loan tables in Phase 4. The proven limit for the noise used is 10.5%.
- **At least 50% fewer bytes per round.** Ordinary shared noise sends 0.38 to 0.50 of the plain size,
  whole-number shared noise 0.57 to 0.72, protection of whole participants 0.69 (handwriting) and 0.59
  (text). The local arm of this benchmark sends plain numbers; its saving through the secure sum was
  measured in Phase 2.
- **The default plan.** Nothing here speaks against the decision of 2026-11-11 to keep local noise as
  the default and to recommend shared noise for groups of few small participants. The stroke table is
  such a group and its averages favour ordinary shared noise; the health table, with larger
  participants, shows no difference from a budget of 1.
- **Whole participants.** The library's warning below 1,000 participants is borne out: the mode works
  with 3,400 and fails with 644.

## Deviations from the written plan

All of them are recorded with their dates in the amendments of `benchmarks/PREREGISTRATION.md`.

- **The table runs were made twice.** The runs of 2026-11-13 did not store recall, precision and F1 at
  the cut-off chosen on validation rows, which the plan lists. One setting that acts after training was
  switched on and all 480 runs were made again. Every measured number came out exactly as before. Two
  things differ and were accepted by a rule that was **changed after seeing them**: the reports carry
  one more caveat, and in 285 runs the proven limit differs in its last digits (it is worked out
  numerically and the earlier machine was another). The earlier records are in the repository's history
  at commit `d185aef`; `python -m benchmarks.phase5.rerun_check d185aef benchmarks/results/phase5/runs`
  compares them again.
- **The handwriting runs and the attack tests on the health table were made a second time.** A working
  session of 2026-11-13 had finished them and was stopped before storing them. Nothing of those runs
  was kept.
- **The step's first four commits were made again with the repository's owner as author.** The records
  of the search name the commit that made them (`bac59e0`), which stays reachable through pull request
  37.
- **The machine restarted once** when the last stage had just begun. The text runs and the attack test
  on whole writers were started again from nothing.
- **A table of recall, precision and F1 was added to the report after the results were in.** It shows
  stored numbers and judges nothing.
- **The text dataset has three seeds and no search for settings**, as the plan fixed after the timing
  pilot.
- **No cut was needed.** The runs took less time than estimated.
- **The tag `benchmark-plan-v1` is still not set.** Every record names the commit that made it, and the
  report script checks that each comes after the plan's commit.

## Limits of this evidence

- **Five seeds.** An interval of five differences is wide; differences below about 0.02 AUC often do not
  count, and on the stroke table not even 0.04. "Does not count" is not "no difference".
- **Many comparisons, no correction.** Every comparison is shown. Only expectations 1 to 3 are called
  confirmed or not.
- **The health table is made up.** It was generated from random numbers and a hand-written rule. It
  shows how the methods behave on a table of that shape and says nothing about real hospitals.
- **The secure sum of handwriting and text was simulated.** The small real case agrees with it by the
  plan's rule, but with three seeds its interval runs from -0.118 to +0.146: it could not have shown a
  small difference. Message sizes there are worked out from the protocol's layout, not measured.
- **Whole participants are protected under an assumption:** at most a tenth of them work with the
  server. The run at a budget of 1 is a single run.
- **The text result is the result of one setting.** No search was made; another learning rate or
  clipping norm might do better. What is shown is that this setting fails.
- **The attack tests show what these attacks found.** The test on whole writers is one run with 400
  test writers; whatever the attack, it could have shown at most 1.28 of a budget of 7.99. A small
  figure there is no proof of safety.
- **The search for settings is not counted in any budget.** No row of these datasets is private. On
  private rows a search would cost something, and the library does not count that yet.
- **Stroke and loan have five participants**, and their licenses were not found (`docs/DATASETS.md`).
- **No outside review.** Nobody outside the project has checked the code or these results.

## Corrections

- **2026-12-02 (step S20).** "about 0.004 to 0.014 AUC" in the first paragraph now reads "0.003 to 0.014". The
  first figure had been taken from two rounded means; the stored means differ by 0.003. Found by the claims
  check (`python -m benchmarks.claims.check`).
