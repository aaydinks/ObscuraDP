# Changelog

All notable changes to the `obscuradp` library are recorded here. The format follows [Keep a
Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic
Versioning](https://semver.org/spec/v2.0.0.html). Until version 1.0.0 any release may change the
public interface.

## [Unreleased]

### Added

- Package skeleton `obscuradp` (`src/` layout, typed, version read from package metadata).
- Tests that run with network access switched off, an ignore-rule guard, and a check that the
  library never imports the research folders.
- Tooling: ruff, mypy, pytest, pre-commit; continuous integration on Python 3.11 to 3.13.
- `LICENSE`: Apache License 2.0.
- Project documents: roadmap, audit of the research code, threat model, target definitions, decision
  records.

- First library modules: `obscuradp.state` (a model's state as one flat vector, buffers included),
  `obscuradp.models.TabularMLP`, `obscuradp.partition` (even and uneven splits among simulated
  participants), `obscuradp.aggregation` (averaging in the clear) and `obscuradp.metrics` (yes/no
  measures with numpy only; run summaries use the sample standard deviation).
- `obscuradp.legacy`: a faithful copy of the Trial 07/27 settings, data preparation, model
  construction and evaluation, kept only so tests can compare old and new code number for number.
  Not for real data.
- Comparison tests (`tests/golden/`) that run the research code and the library side by side and
  require bit-for-bit equal results, and a fingerprint list that keeps the research folders frozen.
- More library modules: `obscuradp.selection` (masks over a model's flat vector and ways to compare
  them), `obscuradp.crypto.chunking`, `obscuradp.bench.payload` (how large encrypted messages are),
  `obscuradp.seeding` (collision-free seeds for every random stream of a run) and
  `obscuradp.results` (result records that carry the code version, machine, settings fingerprint and
  seeds).
- `obscuradp.legacy` now holds the complete Trial 07/27 pipeline (accounting, local training,
  encrypted aggregation, mask scoring, the training loop and the benchmarks), compared against the
  research code: bit for bit without encryption, within stated tolerances with it.
- Privacy bookkeeping: `PrivacyPolicy` (one total budget for a whole run), `PrivacyLedger` (every
  noisy release is charged before it happens and refused if it would exceed the budget) and
  `PrivacyReport` (what was promised, what was spent, and the stored releases so anyone can
  recompute it).
- `obscuradp.accounting`: budgets computed three independent ways and cross-checked, noise
  calibrated to a total budget, and worst-case limits on an attacker's advantage.
- Command `obscuradp report verify FILE` (also `python -m obscuradp`), which recomputes a stored
  report from its recorded releases and exits with status 1 if anything disagrees.
- New dependency: `dp-accounting`.
- The library's own private training step (`obscuradp.mechanisms`,
  `obscuradp.client.train_private_round`): exact Poisson sampling, one joint clipping norm, noise on
  every step including empty batches, and the whole round charged to the ledger before any data is
  used.
- `obscuradp.audit.bounds`: lower limits on the true privacy budget from the results of an attack,
  used by tests that attack the trainer and catch planted defects.
- `obscuradp.Simulation` with `obscuradp.Plan` and `obscuradp.LocalDPSGD`: a whole federation on one
  machine under one total privacy budget, scored on validation rows, with a privacy report for every
  run.
- `obscuradp.tables`: encoding from declared ranges and categories, and each participant's own
  training, validation and test rows.
- `obscuradp.imbalance.ClassWeighted`: weights from a public figure that keep working under
  clipping.
- `obscuradp.unsafe`: settings that weaken the guarantee are refused unless `allow_unsafe=True`, and
  are then named in the privacy report.
- A first worked example in the README, run by the tests.
- `obscuradp.crypto.PairwiseMasking`: the default secure sum. The server learns the exact total of
  the participants' updates and no single update. Use it with `Plan(secure_sum=...)`.
- `obscuradp.compression`: updates rounded to a few bits per number and packed tightly; every run
  reports its measured upload size (44% of plain for three participants with 12-bit values).
- `obscuradp.crypto.ckks` (research only, refused unless `allow_unsafe=True`) and
  `obscuradp.selection.policy` (which numbers to encrypt, chosen without leaking through the
  choice).
- New dependency: `cryptography`. `dp-accounting` is limited to versions below 0.7 for now.
- Phase 2 results (`benchmarks/results/phase2/`, `docs/GATE_PHASE2.md`): the research experiments
  run again with one total privacy budget per run, no synthetic rows and held-out rows at their
  natural mix. They replace the earlier Trial 07/27 numbers, whose budgets were per round.

- `obscuradp.DistributedDPSGD(max_colluding=t, max_dropouts=d)`: the participants share the noise.
  Each adds a slice of standard deviation $\sigma C / \sqrt{N - t - d}$, one clipped gradient sum
  per round goes through the secure sum, and the server only sees the total. Refused without a
  secure sum. The privacy report gains a table of the budget for every real number of colluding
  participants, which `obscuradp report verify` recomputes.
- `DistributedDPSGD(noise="skellam")`: whole-number noise for the shared-noise mode. Each record is
  rounded before the noise is added and its length is checked in exact whole-number arithmetic;
  slices of the noise add up exactly. The budget is counted with the formula of Agarwal, Kairouz and
  Liu (2021), which the tests compare with an exact computation. Every row takes part in every round
  in this path.
- `DistributedDPSGD(sum_bound=...)`: an optional public limit on a participant's sums, for smaller
  messages. Every result reports the share of numbers it cut off.
- `obscuradp.ClientLevelDP` with `PrivacyPolicy(unit="client")`: a budget that protects a whole
  participant with all of its rows. With the secure sum every participant sends a message every
  round and adds a slice of the noise; without it the server adds the noise and the run is flagged.
  Warns below 1,000 participants.
- Phase 3 results (`benchmarks/results/phase3/`, `docs/PHASE3_RESULTS.md`): every way of adding the
  noise compared at equal total budgets on the two research tables, 960 runs. A proposal for the
  default plan is in `docs/adr/0005-default-plan.md`.
- `obscuradp.CentralDPSGD`: a trusted server adds the noise. A baseline for comparisons, refused
  unless `allow_unsafe=True` and then flagged in the report.
- `obscuradp.compression.SumGrid`: whole numbers for a secure sum that never cut a value off (values
  wrap around the modulus), with a grid planned from public numbers.
- `Simulation(dropouts=...)` plays missing participants in the shared-noise mode. A round that fails
  is charged to everyone who sent a message.
- `docs/SHARED_NOISE.md` (the argument behind the shared-noise mode and what is not yet proven) and
  `docs/DATASETS.md` (source and license of the two dataset files, as far as they could be found).

- `obscuradp.audit.membership`: an attack test on a whole training run that trains only once (the
  method of Steinke, Nasr and Jagielski, 2023). About a quarter of each participant's rows become
  test records, each kept or left out by a fair coin; two attacks guess the coins from what their
  attacker can see. Every result shows the proven limit for any method, the proven limit for the
  noise used and the measured value side by side, with the most the test could have shown.
- `obscuradp.audit.mechanism`: the strongest-attacker checks of the private training step, the two
  shared-noise modes and the whole-participant mode, which lived in the tests, as public functions.
- `obscuradp.audit.views`: what the server (with any colluding participants) and a model observer
  may see of a round. `obscuradp.audit.one_run_epsilon_lower_bound` and `one_run_p_value`: the
  paper's routine.
- `obscuradp audit self-test` (`obscuradp.audit.selftest`): the auditor is shown a correct and a
  broken pipeline and must tell them apart.
- `Simulation.run(observer=...)` hands an audit everything that was sent in each round (a
  `RoundRecord`), and `Simulation(declared_rows=...)` fixes the participants' public sizes so that
  leaving a row out changes nothing an observer could read off directly. Runs that use neither are
  unchanged.
- Phase 4 results (`benchmarks/results/phase4/`, `docs/PHASE4_ATTACK_TESTS.md`): attack tests on the
  two research tables, 1,080 runs, with the measured attacker advantage at every budget.
- `obscuradp.audit.shadow`: the shadow-model attack, which judges each record against how the same
  record fared in other runs. `obscuradp.audit.attribute`: guessing a hidden column with the model,
  against an attacker without it. `obscuradp.audit.inversion`: reading a record back out of an
  update.
- `obscuradp.audit.membership.audit_run(eligible=...)` tests one group of rows, for example those of
  a rare class; an audited run reports its test records' labels.
- Further Phase 4 results (`benchmarks/results/phase4/more/`, `docs/PHASE4_MORE_ATTACKS.md`): the
  three further attacks and the stroke table read by class. They correct one statement of the first
  memo: the rows of the rare class are far easier to find than the average row.

- `obscuradp.tasks.ManyClasses` and `Simulation(task=...)`: outcomes with more than two classes
  (labels from 0, one raw score per class, scored by accuracy).
  `obscuradp.metrics.multiclass_metrics`. `obscuradp.models.SmallCNN` (images) and
  `obscuradp.models.CharGRU` (text).
- `Simulation(participation=...)`: in a plan without protection, each participant takes part in a
  round with a given chance. `Simulation(crypto_in_loop=False)` simulates the secure sum of
  `ClientLevelDP` for groups too large to play on one machine, and says so in the report.
  Participants that sit a round out cost no work.
- `obscuradp.tables.synthetic_health`: a made-up health table of 20,000 rows in 10 hospitals that
  differ from each other. No row describes a real person.
- For groups of more than 64 participants the report's table of budgets by number of colluders keeps
  a selection of rows (`obscuradp.report.collusion_counts`) instead of one per participant.
- `benchmarks/PREREGISTRATION.md`: the benchmark's plan, written before any of its runs.
  `benchmarks/phase5/`: checked downloads of two public datasets, their readers, the runner and the
  timing pilot. New optional dependency in the `bench` extra: `h5py`.
- The benchmark's scripts (`benchmarks/phase5/`): `search` (learning rate and clipping norm on
  validation rows, with seeds no reported run uses), `main` (the reported runs and a small case with
  the real secure sum), `audit` (attack tests on the health table by class, and one on whole
  writers), `report` (checks and tables, judged by the written rule) and `plan` (a guard that the
  plan's text above its amendments is unchanged and that every run was made after it).
- The benchmark's results (`benchmarks/results/phase5/`, `docs/PHASE5_BENCHMARK.md`): 507 reported
  runs on five datasets, the settings search, a small case with the real secure sum and the attack
  tests. `benchmarks/phase5/rerun_check` compares runs made a second time with their earlier
  records.
- `benchmarks/claims/`: a registry of numbers quoted in documents and on the website, each with the
  result file and field it comes from, and `python -m benchmarks.claims.check`, which fails when a
  document and its result file disagree. It runs with the tests.
- `benchmarks/analysis/`: `python -m benchmarks.analysis.build` writes the figures of
  `docs/figures/`, the data file for the website's charts (`benchmarks/results/site/benchmark.json`)
  and the tables of `docs/RESULTS_OVERVIEW.md` from the stored summaries. A test fails if a stored
  file differs from what the script writes. The figures are written as plain SVG text, without a
  plotting library.
- A user guide (`docs/guide/`): choosing a privacy budget, what is not protected, a recipe for a few
  sites with small tables and one for many devices, slow connections, running across real machines,
  a partner kit and a glossary. Every Python example in it is run by the tests, every command is
  read by the command line's own parser, and its wording follows the website's rules.
- A documentation site (`mkdocs.yml`, `docs/reference.md` built from the code's own descriptions),
  built with `mkdocs build --strict` in a "Documentation site" job. It loads nothing from other
  servers.
- Partner kit: `obscuradp doctor [--bounds FILE]`, a dry run on made-up rows that reads no table,
  writes no file and opens no network connection; `obscuradp report label FILE`, a one-page privacy
  label for a model, written only from a report that recomputes; a declaration of columns as a JSON
  file (`obscuradp.tables.load_schema`, `schema_from_dict`, `schema_to_dict`, `made_up_rows`, and
  the template `docs/partner/feature_bounds_template.json`).
- Release checks: every pull request installs the built wheel into an empty environment on Linux,
  macOS and Windows, runs the quickstart and fails if that first run takes more than five minutes
  (`tools/check_fresh_install.py`). `.github/workflows/release.yml` publishes to PyPI, by hand only
  and only once the owner has set it up; `docs/GATE_RELEASE.md` lists what is ready and what waits.
- Website: the benchmark's numbers are read from a data file built from the stored results
  (`npm run sync-data`), and the website's job checks that the data files are current
  (`npm run check:data`) and that every registered number matches its result file
  (`npm run check:claims`).

- Packaging for a first release: `examples/` with four small scripts that run offline in seconds
  (`quickstart.py`, `shared_noise.py`, `verify_report.py`, `synthetic_health.py`), each run by the
  tests and shipped in the source archive. `docs/QUICKSTART.md` (install, first run, reading the
  report, choosing a plan) and `docs/API.md` (the public interface by purpose), linked from the
  README.
- Top-level names `odp.PairwiseMasking`, `odp.load_report`, `odp.SmallFederationWarning` and the
  subpackages `odp.models` and `odp.tasks`, so every plan in the README's table needs only
  `import obscuradp as odp`. The earlier import paths keep working.
- A project URL for the documentation, and more classifiers and keywords in the package metadata.
- `obscuradp.flower` (optional extra `flower`): the default plan across real machines through
  Flower. `RunSettings`, `Participant` with a budget ledger kept in a file, `participant_app`,
  `Federation` and `LocalGrid`, a stand-in for the network inside one program. For the same plan,
  budget and seed its privacy report equals the simulator's. The secure sum and the shared-noise
  plans are refused there. Loading it switches Flower's usage reports off.
  `examples/flower_local.py` shows a whole run.
- `constraints/flower.txt`: pinned versions for the adapter, which needs one package older than the
  development tools take. A "Flower adapter" job in the checks and a nightly job against the newest
  Flower in the tested range.
- Progress during a run: `Simulation.run(seed, progress=fn)` calls `fn` with every new entry of the
  history, and a run writes a few lines to Python's `logging` under the name `obscuradp` (silent
  unless a program switches it on). Only what the result holds as well is passed on or logged.
- A speed benchmark on made-up data (`python -m benchmarks.speed.run --label NAME`), with stored
  results before and after this change and a test that both computed the same numbers
  (`docs/SPEED.md`).

### Changed

- Seven figures in earlier memos were brought in line with the stored results, each with a dated
  note in a section "Corrections" of its document (`GATE_PHASE2.md`, `KPI_MAPPING.md`,
  `PHASE4_ATTACK_TESTS.md`, `PHASE4_MORE_ATTACKS.md`, `PHASE5_BENCHMARK.md`). No result changed.
- The optional extra `flower` asks for `flwr>=1.45,<1.46`, the version the adapter is tested with,
  and no longer for `flwr-datasets`, which nothing in the library uses.
- Version label `0.1.0a1` (an early test release: pip installs it only with `--pre`). Nothing is
  uploaded to PyPI yet.

- Root `.gitignore` rules are anchored to the repository root so they can no longer hide source
  folders.
- With `secure_noise=True` the choice of rows for every private step now comes from the operating
  system too, not only the noise. Runs with seeded noise are unchanged.
- `obscuradp.imbalance`, `obscuradp.models` and `obscuradp.tasks` declare their public names in
  `__all__`. Docstrings of the public classes and functions now say what each one protects and what
  it does not.
- Faster, with every result unchanged number for number: a private training step no longer builds
  arrays it does not need (about half the time for networks, measured in `docs/SPEED.md`), and
  the search for a noise level works out the limit that guards against meaningless budgets once
  instead of at every step of the search.
- The accountants no longer change the level of Python's root logger while they work. They now
  drop only the routine messages of the accounting dependency itself, so a program's own log lines
  always pass.

### Security

- Nothing released yet. The research folders must not be used with real data; see `docs/AUDIT.md`.

<!-- SPDX-FileCopyrightText: 2026 Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
