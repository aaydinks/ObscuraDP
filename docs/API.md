# API reference

A hand-written guide to what `obscuradp` offers, grouped by purpose. Every name below has a
docstring with the full details (`help(odp.Simulation)` in Python). For a first run, see
[`QUICKSTART.md`](QUICKSTART.md).

```python
import obscuradp as odp
```

**What is stable.** The names in `obscuradp.__all__` and in the `__all__` of the subpackages listed
on this page are the public interface of version 0.1. Until version 1.0 any release may still change
it, and the change will be listed in
[`CHANGELOG.md`](https://github.com/aaydinks/ObscuraDP/blob/main/CHANGELOG.md). Modules not listed
here (for example `obscuradp.mechanisms`, `obscuradp.compression`, `obscuradp.legacy`) are internal.

## Contents

1. [The promise: `PrivacyPolicy`](#1-the-promise-privacypolicy)
2. [The means: `Plan` and the four ways to add
   noise](#2-the-means-plan-and-the-four-ways-to-add-noise)
3. [Running: `Simulation`](#3-running-simulation)
4. [Data: `obscuradp.tables`](#4-data-obscuradptables)
5. [Rare outcomes: `obscuradp.imbalance`](#5-rare-outcomes-obscuradpimbalance)
6. [Models and tasks](#6-models-and-tasks)
7. [The privacy report and checking it](#7-the-privacy-report-and-checking-it)
8. [Errors and warnings](#8-errors-and-warnings)
9. [Secure sums: `obscuradp.crypto`](#9-secure-sums-obscuradpcrypto)
10. [The command line](#10-the-command-line)
11. [For researchers: accounting and attack tests](#11-for-researchers-accounting-and-attack-tests)
12. [Across real machines: `obscuradp.flower`](#12-across-real-machines-obscuradpflower)

## 1. The promise: `PrivacyPolicy`

```python
odp.PrivacyPolicy(
    epsilon,
    delta,
    unit='record',
    adjacency='add_remove',
    accountant='pld',
    per_scope_epsilon={},
    max_records_per_person=1,
)
```

One total privacy budget for the whole run, and what it protects. It is the library's single dial:
the noise every step needs is worked out from it.

| Argument | Meaning |
|---|---|
| `epsilon` | The total budget $\varepsilon$ for the whole run. Smaller is a stronger promise. |
| `delta` | The small chance $\delta$ that the guarantee fails. Keep it well below one over the number of training rows of the smallest participant; otherwise the run is refused unless `allow_unsafe=True`. |
| `unit` | `"record"` protects one row of one participant's table. `"client"` protects a whole participant and goes with `ClientLevelDP`. |
| `accountant` | `"pld"` (tight, the default) or `"rdp"` (looser; needs more noise). |
| `per_scope_epsilon` | Stricter budgets for named participants, for example `{"site-3": 0.5}`. |
| `max_records_per_person` | If one person can own several rows, how many at most. The report then says that protection for such a person is weaker by that factor. |

Useful methods: `describe()` (the promise in plain words), `epsilon_for(scope)`, `to_dict()` and
`from_dict(data)`.

What it does not do: it does not check that a "record" really is one person; that is the
`max_records_per_person` setting's job, and it has to be told.

## 2. The means: `Plan` and the four ways to add noise

```python
odp.Plan(
    dp=odp.LocalDPSGD(), imbalance=NoRebalancing(), secure_sum=None, proximal_mu=0.0
)
```

| Argument | Meaning |
|---|---|
| `dp` | Who adds the noise: one of the four settings below, or `None` for no protection (then pass `policy=None` to `Simulation`). |
| `imbalance` | How a rare outcome is handled (section 5). |
| `secure_sum` | `PairwiseMasking()` to hide each participant's update from the server, or `None` to send updates in the clear. |
| `proximal_mu` | Strength of the FedProx term that keeps local training close to the shared model; 0 is plain federated averaging. Refused by the one-step plans (`DistributedDPSGD`, `CentralDPSGD`). |

A `Plan` refuses combinations that would break the promise when it is created, for example
`DistributedDPSGD` without a secure sum.

### `LocalDPSGD(clip_norm=1.0)`: the default

Every participant trains with private steps and adds all the noise its own rows need before anything
leaves its machine. **Protects** its training rows from the server, from the other participants and
from anyone who sees a model. **Needs** no trust in anyone else. With `secure_sum=PairwiseMasking()`
the updates are also hidden from the server and uploads shrink; the noise does not change.

`clip_norm` is the clipping norm $C$: the most any single record can move one step.

### `DistributedDPSGD(*, max_colluding, max_dropouts=0, clip_norm=1.0, noise="gaussian", sum_bound=None)`

The participants share the noise: each adds a slice, and the slices add up inside the secure sum.
Less noise in total, so often a better model for a few small participants. Every round is one step
of the shared model.

- `max_colluding` ($t$, required): the largest number of participants assumed to pool what they know
  with the server. The report shows the budget for every other number too.
- `max_dropouts` ($d$): participants assumed to be missing from a sum. In this version a sum with
  anyone missing cannot be opened, so a value above 0 only makes every slice larger.
- `noise`: `"gaussian"` (ordinary noise, rows drawn at random each round) or `"skellam"`
  (whole-number noise, every row in every round, no rounding argument needed).
- `sum_bound`: an optional public limit on each number of a participant's gradient sum, for smaller
  messages.

**Protects** training rows from the server and from anyone who sees a model, as long as at most $t$
participants work with the server and the server passes public keys on unchanged. **Needs**
`secure_sum=PairwiseMasking()` (with its default settings); without it the plan is refused and no
setting can force it. The argument for its budget is in [`SHARED_NOISE.md`](SHARED_NOISE.md).

### `ClientLevelDP(*, sampling_rate, clip_norm=1.0, max_colluding=None, max_dropouts=0)`

Protects a whole participant, with all of its rows, instead of one row. Use it with
`PrivacyPolicy(..., unit="client")`. Each round every participant takes part with probability
`sampling_rate`; one that does trains without noise and shortens its change to at most `clip_norm`.

- With `secure_sum=PairwiseMasking()` the noise is shared as above and `max_colluding` is required.
- Without a secure sum the server adds the noise, which needs `allow_unsafe=True` and is flagged in
  the report.

Meant for a thousand participants or more. Below that it emits `SmallFederationWarning`, because
hiding one participant among a few leaves little to learn.

### `CentralDPSGD(clip_norm=1.0)`: a baseline only

The participants send clean gradient sums and a trusted server adds the noise. **Does not protect**
records from the server at all. Needs `Simulation(..., allow_unsafe=True)`, and the report carries
an unsafe flag. It exists so that other plans can be compared with the least noise any method needs.

## 3. Running: `Simulation`

```python
odp.Simulation(
    model_fn,
    clients,
    plan,
    policy,
    rounds,
    local_epochs=1.0,
    batch_size=32,
    learning_rate=0.05,
    optimizer='sgd',
    weighted_average=True,
    evaluate_every=1,
    choose_threshold=False,
    allow_unsafe=False,
    secure_noise=False,
    outputs=None,
    dropouts=None,
    declared_rows=None,
    task=YesNo(),
    participation=1.0,
    crypto_in_loop=True,
)
```

Plays every participant and the server on one machine. `run(seed)` returns a `SimulationResult`.

The arguments most programs set:

| Argument | Meaning |
|---|---|
| `model_fn` | A function that builds a fresh `torch.nn.Module`, for example `lambda: TabularMLP(6, hidden=(16,))`. The model must not mix rows of a batch (no batch normalization). |
| `clients` | One `ClientData` per participant (section 4). |
| `plan`, `policy` | Section 2 and section 1. `policy` must be `None` exactly when `plan.dp` is `None`. |
| `rounds` | Number of rounds. The whole run is paid for out of the one budget. |
| `local_epochs`, `batch_size`, `learning_rate`, `optimizer` | Local training. In a private run `batch_size` is the expected batch size. |
| `choose_threshold` | Also choose the yes/no cut-off on validation rows and report test scores at it. |
| `secure_noise` | Draw the noise from the operating system instead of the seed. **Use it for anything but experiments**: with the default, anyone who knows the seed can remove the noise. |
| `allow_unsafe` | Run settings that weaken the guarantee instead of refusing them; each is then named in the report. |
| `task` | `odp.tasks.ManyClasses(k)` for outcomes with more than two values. |

The rest (`dropouts`, `declared_rows`, `participation`, `crypto_in_loop`, `outputs`,
`weighted_average`, `evaluate_every`) are for audits, large simulated groups and special cases; see
`help(odp.Simulation)`.

**What `run` guarantees.** The noise for the whole run is worked out once from the total budget and
the whole run is reserved in the privacy ledger before any data is touched. Every round is charged
before it happens. Settings are judged on validation rows; test rows are scored once, at the end. A
run that cannot fit its budget raises `BudgetExceeded` or `ValueError` before training. **What it
does not guarantee**: it plays every role in one process, so nothing is hidden from the machine that
runs it. It is a tool for research and for trying a setup, not a deployment.

**Watching a run.** `run(seed, progress=fn)` calls `fn` each time a round has been scored, with that
entry of `SimulationResult.history` (the round's number and the scores on validation rows, see
`evaluate_every`) and nothing else. The run is the same with and without it. A run also writes a
few lines to Python's `logging` under the name `obscuradp`: when the noise levels are found, each
scored round, and the end. Nothing is printed unless the program switches that on:

```python
import logging

logging.basicConfig(level=logging.INFO)
result = simulation.run(
    seed=0, progress=lambda entry: print(entry['round'], entry['auc'])
)
```

The lines hold only what the result holds as well. Nothing about training rows is logged.

### `SimulationResult`

| Field | Meaning |
|---|---|
| `report` | The `PrivacyReport`, or `None` for an unprotected run. |
| `test`, `validation` | Scores of the final model on pooled test and validation rows: `auc`, `ap` (average precision), `accuracy`, `recall`, `precision`, `f1`, `loss`, `pred_pos_rate`. With several classes: `accuracy` and `loss`. |
| `threshold`, `test_at_chosen_threshold` | The cut-off chosen on validation rows (0.5 if none was chosen) and the test scores at it. |
| `history` | Validation scores per evaluated round. |
| `communication` | Bytes one participant uploads per round, the same as plain 32-bit numbers, their ratio and related figures. |
| `noise_multipliers` | The noise level of each participant. |
| `state`, `seed`, `config`, `seconds` | The final model's weights, the seed, the settings and the run time. |

`to_record()` turns the result into a record with the code version, machine, settings fingerprint
and seed.

## 4. Data: `obscuradp.tables`

Preparing tables without spending any budget: every row is encoded on its own from ranges and
categories declared in advance.

| Name | What it does |
|---|---|
| `NumericFeature(name, lower, upper, missing=None)` | A number with a declared range, cut off at the range and scaled to $[-1, 1]$. |
| `CategoricalFeature(name, categories)` | A label from a declared list, one 0/1 column per category. Unknown labels give all zeros. |
| `TableSchema(features)` | The declared columns in order. `encode(table)` turns a mapping of column names to values (a pandas DataFrame works) into a float32 array; `columns` and `width` describe the result. |
| `make_client_data(name, features, labels, *, validation=0.15, test=0.15, seed, stratify=True)` | Cuts one participant's encoded table into training, validation and test rows. Returns a `ClientData`. |
| `ClientData` | One participant's rows: `name`, `train_x`, `train_y`, `validation_x`, `validation_y`, `test_x`, `test_y`, and `n_train`. Only training rows are protected by the budget. |
| `split_indices(n_rows, *, validation, test, seed, labels=None)` | The cut itself, as row numbers. |
| `synthetic_health(seed, *, sites=10, rows=20_000, positive_share=0.06, ...)` | The made-up health table, already encoded and cut per hospital: a list of `ClientData`. **No row describes a real person.** |
| `synthetic_health_rows(seed, ...)` | The same table before encoding, as a `SyntheticTable` (`columns`, `outcome`, `site`). |
| `SYNTHETIC_HEALTH_SCHEMA`, `SYNTHETIC_HEALTH_PRIOR` | The table's declared columns and its public outcome share (0.06), usable as a prior for class weights. |
| `load_schema(path)`, `schema_from_dict(data)`, `schema_to_dict(schema)` | A `TableSchema` as a JSON file that a partner fills in and the others can read: one entry per column with its range or list and where that comes from. The template is `docs/partner/feature_bounds_template.json`. |
| `made_up_rows(schema, rows, seed)` | Rows drawn at random from what a schema allows, for trying a declaration. No row describes anybody. |

What the library cannot check: that your declared ranges and categories really are public knowledge.
Reading them off the private rows leaks something no budget pays for.

## 5. Rare outcomes: `obscuradp.imbalance`

| Name | What it does |
|---|---|
| `NoRebalancing()` | Plain loss; every row counts the same. The default. |
| `ClassWeighted(positive_prior)` | The rare class counts more in the loss. Weights come from a **public** share `positive_prior`. The weights are also applied to the clipping norm, so no row exceeds $C$ and the guarantee is unchanged. |
| `ClassWeighted.from_private_labels(labels, allow_unsafe=False)` | Weights from the real label counts. Refused unless `allow_unsafe=True`, because the counts are released without being paid for; the run is then flagged. |
| `UnsafeOversampling(resample, name)` | Synthetic rows built from real ones (SMOTE and similar) before training. Refused in a private run unless `allow_unsafe=True`, because one real row then shapes many training rows. |

## 6. Models and tasks

`obscuradp.models` holds small ready-made models. Any `torch.nn.Module` without layers that mix the
rows of a batch can be trained.

| Name | What it is |
|---|---|
| `TabularMLP(in_features, hidden=(64, 32), *, probability_output=True)` | A plain network for tables. `hidden=()` gives logistic regression, the recommended choice for tables of a few thousand rows. |
| `SmallCNN(classes=62, side=28)` | A small network for square grey images. |
| `CharGRU(vocabulary=90, embedding=8, hidden=128)` | A small recurrent network that scores the next symbol of a text. |

`obscuradp.tasks` says what a model predicts: `YesNo()` (the default) or `ManyClasses(classes)`,
passed as `Simulation(task=...)`.

## 7. The privacy report and checking it

### `PrivacyReport`

Built by every private run (`result.report`).

| Member | Meaning |
|---|---|
| `summary()` | The report in plain words: the promise, the spend, the worst case for an attacker, who is protected from whom, any unsafe setting, and what is not covered. |
| `to_json(path)`, `to_dict()` | Save the report; the file can be checked by anyone. |
| `epsilon` | The budget the run spent as a whole (the largest spend of any participant). |
| `within_budget`, `is_safe` | No participant over budget; and in addition no unsafe flag. |
| `advantage_ceiling`, `general_advantage_ceiling` | The most an attacker could gain when guessing whether a record was used (true-positive rate minus false-positive rate), against these releases and for any method with this budget. |
| `scopes` | One entry per participant with its `budget`, `epsilon` and recorded `events`. |
| `protection`, `unsafe_flags`, `caveats`, `mode` | Who is protected from whom, what weakens the guarantee, further limits, and how the noise was shared. |

What a report cannot state: releases made outside the library, and whether the code that wrote it
behaved as described. Its "not covered" list says so in every report.

### Checking a saved report

| Name | What it does |
|---|---|
| `load_report(path)` | Reads a report file as a plain dictionary. Checks nothing. |
| `verify_report(data)` | Recomputes every figure from the stored releases. Returns a list of problems; empty means consistent. |

A consistent report means the numbers follow from the releases it lists. It cannot show that a run
listed every release it made.

### `PrivacyLedger(policy)`

Where the budget is enforced. A `Simulation` keeps its own; use one directly only in code that makes
its own noisy releases. `plan(scope, events)` reserves a whole run, `charge(scope, event)` records
one release and must be called **before** it happens, `spent(scope)` and `remaining(scope)` read the
totals, and `PrivacyReport.from_ledger(ledger)` turns it into a report. The events come from
`obscuradp.accounting`.

### A privacy label: `obscuradp.label.privacy_label(report, name="this model")`

One page in plain words for a trained model, written from a stored report: what was promised, what
was spent, the proven limit on what an attacker can find out, who is protected from whom, and what
is not covered. It recomputes the report first and raises `LabelRefused` if the report does not
recompute. `obscuradp.doctor.run_doctor(bounds=None)` is the dry run behind `obscuradp doctor`; it
returns its checks as a list.

## 8. Errors and warnings

| Name | When |
|---|---|
| `BudgetExceeded` | A release, or a whole planned run, would exceed the budget. Nothing was recorded or trained. |
| `UnsafeConfiguration` | A setting that weakens the guarantee was used without `allow_unsafe=True`. A subclass of `ValueError`. |
| `SmallFederationWarning` | `ClientLevelDP` was used with fewer than 1,000 participants. |
| `ValueError` | Settings that make no sense together, or a budget so small that no noise level can meet it. |

## 9. Secure sums: `obscuradp.crypto`

`PairwiseMasking(value_bits=12, value_range=1.0)` (also `odp.PairwiseMasking`) is the default secure
sum, used through `Plan(secure_sum=...)`. Every pair of participants agrees on a secret mask; one
adds it, the other subtracts it, and the masks cancel in the sum. The server learns the exact sum of
all updates and no single one.

What it does not do in this version, stated in every report that uses it: public keys are not
authenticated (a server that swaps them could read updates), and there is no recovery when a
participant's message is missing (the round fails and still counts against the budget).

The lower-level pieces (`MaskingClient`, `MaskingAggregator`, `setup_pairwise_masking`, the
`ClientEncryptor` and `Aggregator` interfaces) are for building a real deployment and for tests.

`obscuradp.crypto.ckks` (needs the `he` extra) is a research-only CKKS backend, refused unless
`allow_unsafe=True`.

## 10. The command line

Installed as `obscuradp`; `python -m obscuradp` does the same.

| Command | What it does |
|---|---|
| `obscuradp report verify FILE` | Recomputes a saved report. Exit status 0 if consistent, 1 if not, 2 if the file cannot be read. |
| `obscuradp report show FILE` | Prints the stored figures without checking them. |
| `obscuradp report label FILE [--name NAME] [--out FILE]` | Writes a one-page privacy label for a model from its report, after recomputing the report. Refuses, with status 1, for a report that does not recompute. |
| `obscuradp doctor [--bounds FILE]` | A dry run on made-up rows: the installation, a private run and its report, a spent budget being refused and, with `--bounds`, a declaration of columns. Reads no table, writes no file, opens no network connection. Exit status 0 if everything is in order. |
| `obscuradp audit self-test [--trials N]` | Shows the attack-based auditor a correct and a broken pipeline; it must tell them apart. Exit status 0 if it does. Takes under a minute on an ordinary computer. |
| `obscuradp --version` | Prints the installed version. |

## 11. For researchers: accounting and attack tests

These subpackages are public but meant for people who study or extend the library.

- `obscuradp.accounting`: privacy events (`SubsampledGaussianEvent`, `GaussianEvent`,
  `SkellamEvent`), the accountants (`epsilon_pld`, `epsilon_rdp`), noise calibration to a total
  budget (`calibrate_noise_multiplier`, `calibrate_skellam`), the three-way `cross_check`, and
  limits on an attacker's advantage.
- `obscuradp.audit`: attack-based checks. `obscuradp.audit.bounds` turns an attack's success into a
  lower limit on the true budget; `membership`, `shadow`, `attribute` and `inversion` attack a run
  from several angles; `views` says what each attacker may see; `selftest` backs the
  `audit self-test` command. A small measured leak is not proof of safety: it only says that these
  attacks found little.
- `obscuradp.sim`: besides `Simulation`, `RoundRecord` and `RoundObserver`, which let an audit watch
  every round. A `RoundRecord` holds more than any single party sees; never hand one to anyone as a
  whole.
- `obscuradp.results`: result records that carry the code version, machine, settings fingerprint and
  seeds.
- `obscuradp.metrics`: scoring with numpy only.

## 12. Across real machines: `obscuradp.flower`

`Simulation` plays every participant on one machine. `obscuradp.flower` runs the same plan with the
same budget on separate machines that talk through [Flower](https://flower.ai). It needs the
optional extra (`pip install "obscuradp[flower]"`); nothing else in the library loads Flower.

| Name | What it is |
|---|---|
| `RunSettings(model_fn, plan, policy, rounds, ...)` | What every machine must agree on: the plan, the total budget and the training settings. The server refuses to start if a participant was set up with other values. |
| `Participant(data, settings, ledger_path=None)` | One participant: its rows, its own noise and its own budget ledger. Every release is written into the ledger before anything is sent. With `ledger_path` the ledger is kept in a file, and a second run on a spent budget is refused, also after the program was started again. |
| `participant_app(participant)` | The Flower `ClientApp` of a participant. |
| `Federation(settings).run(grid, seed)` | The server: it asks every participant in every round, averages what it is sent and puts the privacy report together. Returns a `FederationResult` with `state`, `report`, `participants`, `rounds` and `seed`. |
| `LocalGrid(apps)` | A stand-in for Flower's network inside one program, for tests and for trying a setup. Nothing is sent anywhere. |
| `FederationError` | A run could not start, or a round could not be completed. |

What this first version covers and what it does not:

- **Covered:** the default plan (`LocalDPSGD`, every participant adds all of its own noise) and runs
  without protection. For the same plan, budget and seed, the report equals the simulator's, apart
  from one added sentence saying that the server put it together from what the participants
  reported.
- **Refused:** the secure sum and the plans in which participants share the noise
  (`DistributedDPSGD`, `ClientLevelDP`, `CentralDPSGD`). They need keys that are exchanged and
  checked between machines, which is not built.
- **Every participant takes part in every round.** A round in which one does not answer fails the
  run, and whoever had already sent an update has it on its ledger.
- **The server holds no rows**, so it scores nothing. The final model is returned for the
  participants to score on their own rows.
- **Real noise is the default** (`secure_noise=True`): noise and the choice of rows come from the
  operating system, not from the seed.
- **Tested inside one program only.** Both sides were driven through `LocalGrid`; no run across real
  machines has been made yet.
- **No usage reports.** Flower sends usage figures to its makers unless told not to. Loading
  `obscuradp.flower` switches that off (`FLWR_TELEMETRY_ENABLED=0`); `telemetry_is_off()` says
  whether it is off in the running program.

A complete example on one machine is `examples/flower_local.py`.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
