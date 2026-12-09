# Roadmap to version 1.0: from an unpublished early version to a complete library

Written on 2026-12-03, at commit `2638b44`. It continues `docs/ROADMAP.md`, whose sessions S1 to S22
took the research code to an installable package, and replaces the short "Phase 7" paragraph there.
Progress is tracked in `docs/ROADMAP_STATUS.md` as before. **This plan is a proposal until the owner
accepts it.**

The question it answers: is `obscuradp` a complete library today? **No.** It is a well-tested early
version that is ready to publish and has never been published. The sections below say what is there,
what is missing, and in which order to add it.

## Where the library stands

What is in good order. Each line was checked on 2026-12-03, on this commit, in the way named.

| What | State | How it was checked |
|---|---|---|
| Code style, formatting, strict type checks, ignore rules | Pass | `ruff check`, `ruff format --check`, `mypy`, `tools/check_gitignore.py` |
| The tests that run with every change | Pass: 776 passed, none failed. 145 were skipped because the optional packages they need (those of the research code, Flower, pandas) are not installed in the working environment; the 15 slow ones run nightly | `pytest -m "not slow"`, 13 minutes on 4 cores |
| The package builds and holds only what it should | Pass: wheel with 89 files, source archive with 158 | `python -m build`, `twine check --strict`, `tools/check_release_contents.py` |
| A dry run on made-up rows | Pass: 3 checks in order, 12 seconds | `obscuradp doctor` |
| One total budget per run, a report anyone can recompute, refusal of unsafe settings | Built (S7 to S9) | Covered by the tests above |
| Four ways to add the noise, a secure sum, whole-number noise | Built (S10 to S14) | The same |
| Attack tests and a self-test of the auditor | Built (S15, S16) | The same |
| A benchmark planned in writing before its runs, with every quoted number tied to a result file | Done (S17, S18, S20) | `python -m benchmarks.claims.check` runs with the tests |
| A user guide, a reference, a partner kit | Written (S21) | Its examples run with the tests |

What is missing. Each line is a fact about today, not an opinion.

| # | What is missing | Evidence |
|---|---|---|
| 1 | **Nobody can install it by name.** The package is on neither index | `pypi.org/pypi/obscuradp/json` and the same address on the test index both answer 404 |
| 2 | **There is no release.** No tag, no release page, and the changelog has one heading, "Unreleased" | The repository lists no tags and no releases |
| 3 | **The documentation is not online.** It is built in the checks and thrown away | GitHub Pages is off; the package's documentation link leads to one Markdown file |
| 4 | **Across real machines it runs one plan only, and has never left one program.** The adapter refuses the secure sum and both plans that share the noise | `docs/API.md`, section 12: "Tested inside one program only" |
| 5 | **Public keys are not checked.** A server that swaps them could read single messages | `docs/THREAT_MODEL.md`; `docs/API.md`, section 9 |
| 6 | **One missing participant fails a round**, and those who had sent a message are charged for it | `docs/THREAT_MODEL.md` |
| 7 | **Nobody outside the project has checked the code** (risk 10, rated high and high) | `docs/RISK_REGISTER.md`, `SECURITY.md` |
| 8 | **One step of the shared-noise argument is argued on paper and tested in one dimension, not proven** | `docs/SHARED_NOISE.md`, "The step that is argued, not proven" |
| 9 | **A budget covers one run, not one table.** A second run on the same rows starts with a fresh budget, and no report mentions the first | Tried: `Simulation.run` twice on one object. `docs/guide/choosing-a-budget.md` says the library "does not count that yet" |
| 10 | **Nothing shows how to use the trained model.** `result.state` loads into a model with `load_state_dict`, but no guide page or example says so, and nothing saves a model together with its columns, its cut-off and its report | Tried; searched `docs/` and `examples/` |
| 11 | **Outcomes are yes/no or one of several classes.** There is no task for a number (for example a length of stay) | `obscuradp.tasks` holds `YesNo` and `ManyClasses` |
| 12 | **A long run prints nothing until it ends** | `src/obscuradp` writes no log lines and has no progress hook; its one use of `logging` quiets a dependency |
| 13 | **No promise of a stable interface.** The classifier says "Pre-Alpha"; the reference says any release may change the public names | `pyproject.toml`, `docs/API.md` |
| 14 | **The wheel carries the copied research code.** `obscuradp.legacy` (12 files) exists for the comparison tests and is "not for real data" | Contents of the built wheel |
| 15 | **Narrow version ranges.** `flwr>=1.45,<1.46`, `dp-accounting<0.7`; the checks cover Python 3.11 to 3.13 and no newer one; no job installs the oldest versions the package claims to accept | `pyproject.toml`, `.github/workflows/` |
| 16 | **No templates for reports from users**, and the repository page's description stops in the middle of a sentence | `.github/` holds workflows and `dependabot.yml` only |

Two housekeeping points found on the way:

- `docs/ROADMAP_STATUS.md` called the pull request of S22 (aaydinks/ObscuraDP#54) a draft that
  waits. It was merged as `f9fb38b` on 2026-12-02, so its website changes are online. No answer to
  decisions 2 to 8 of `docs/GATE_RELEASE.md` is recorded. A dated update in the status file now says
  so.
- The README is in the middle of an edit (the last commit is named "1/2"): lines 9 to 11 say one
  thing twice, the second time from the middle of a sentence; the status section has "Thrack"; the
  heading "Three ways to add the noise" stands above a table of five rows. It is left alone here and
  is the first item of S23.

## What "complete" means here

Seven conditions. Version 1.0 is the release at which all seven hold, and each can be checked.

1. **Anyone can install it.** `pip install obscuradp` works in an empty environment on Linux, macOS
   and Windows; every release has a tag, a release page and a dated changelog entry.
2. **Anyone can read how to use it** at one public address, and the pages describe the release that
   `pip` installs.
3. **It does its main job outside one program.** Every plan the simulator offers runs across
   separate machines, with checked keys, and a run survives a participant that goes missing.
4. **It covers what comes around training.** The trained model can be saved, loaded and used to
   predict; a budget can be held for a table over several runs; outcomes that are numbers are
   supported; a long run shows its progress.
5. **Somebody outside the project has checked it**, and what they found is fixed and published.
6. **Its interface is a promise.** Public names change only after one release of warnings; a privacy
   report written by any release since 0.1 can still be recomputed; the supported versions of Python
   and of the main dependencies are written down and tested at both ends.
7. **Others can keep it going.** Reports from users have a place and a form; a release is a written
   routine; the package carries no research leftovers.

Today conditions 1, 2, 5 and 6 do not hold at all. Conditions 3, 4 and 7 hold in part.

## Sessions

One session is one pull request, as before. **GATE** means stop and wait for the owner.

| # | Phase | Release | Content | Exit check |
|---|---|---|---|---|
| S23 | 7 | 0.1.0a1 | First release: the owner's one-time setup, the test index, PyPI, tag and release page; status file, README, changelog, templates for reports. **GATE** (owner's actions) | Installed from the index on three systems; first run under 5 minutes |
| S24 | 7 | 0.1.0 | Documentation online, formulas rendered, linked from the README, the package page and the website | Every page answers; the built site names no other server |
| S25 | 8 | | Using the trained model: get it out, save, load, predict | A saved model gives the same predictions after loading in a fresh program |
| S26 | 8 | | One budget for a table over several runs; a counted search for settings | A run beyond the budget is refused; the total over all runs recomputes |
| S27 | 8 | | Outcomes that are numbers; progress during a run; plain messages for common mistakes | The single-step attack check passes with the new loss |
| S28 | 8 | 0.2.0 | A lighter package and wider versions; research folders under `research/` | No `legacy` in the wheel; jobs pass on the oldest and the newest versions |
| S29 | 9 | | The default plan across separate programs with Flower's own runtime; a participant may miss a round | The report equals the simulator's |
| S30 | 9 | | Checked keys | A server that swaps a key is caught before any update is sent |
| S31 | 9 | | A secure sum that opens with up to $d$ participants missing. Decision record first | The sum of those present is exact; with more than $d$ missing nothing opens |
| S32 | 9 | 0.3.0 | The secure sum and the shared-noise plans across machines. **GATE** | Every report equals the simulator's; the adapter refuses no plan |
| S33 | 10 | | A pack for reviewers; the rounding step counted or proven; the request for an outside review. **GATE** (who reviews) | A person who has not seen the code can run every check from the pack |
| S34 | 10 | 1.0.0rc1 | Findings of the review fixed, each with a failing test first | Every finding has a test and a changelog line |
| S35 | 11 | | The interface fixed: public names, the report format, rules for change and for supported versions | A changed public name fails the checks until the changelog names it |
| S36 | 11 | 1.0.0 | Version 1.0, a citable archive, a paper draft, an adopters page | The seven conditions above, checked one by one |

Fourteen sessions. The one part whose timing is not ours is the outside review (S33 to S34).

## Phase 7, publish what exists (S23, S24)

No new feature is built here. What exists is ready and waits (`docs/GATE_RELEASE.md`).

- **S23, the owner's part** (short: mostly forms on two websites): answer decisions 2 to 8 of
  `docs/GATE_RELEASE.md`; add the "trusted publisher" on test.pypi.org and on pypi.org and create
  the environments `testpypi` and `pypi`; run "Release dry run" with upload switched on; after the
  check below, run "Release to PyPI"; set the tag `benchmark-plan-v1` on `5b8e623`; on the
  repository page, finish the description, add the website's address and topics, and switch on
  private reports of vulnerabilities, which `SECURITY.md` already points to.
- **S23, the session's part**: finish the README edit and add the install line; bring
  `docs/ROADMAP_STATUS.md` up to date; turn the changelog's "Unreleased" into the version and the
  date; extend `release.yml` so that a release also sets the tag `v<version>` and creates the
  release page with the same two files; let `tools/check_fresh_install.py` install from an index and
  run it on three systems after the upload; add forms for a bug report and a question, a pointer to
  private reporting for anything about privacy, and a pull-request form that repeats the ground
  rules of `CONTRIBUTING.md`; item 25 of `docs/WEBSITE_MISMATCHES.md` (the install line), in step
  with the three open website pull requests.
- **S24**: the owner chooses where the pages live (decision 4; `mkdocs.yml` already names
  `https://obscuradp.org/docs/`). Formulas are rendered by a script that is shipped inside the site,
  so the site still loads nothing from elsewhere. The package's documentation link, the README and
  the website point to it. From the second release on, the pages of earlier releases stay reachable.
  `GATE_RELEASE.md` joins the working documents that `mkdocs.yml` leaves out; today it is built into
  the site without a menu entry.
- **0.1.0** follows 0.1.0a1 once S24 is done and no report of a wrong privacy figure is open. The
  classifier moves to "Alpha". Until an outside review, every page keeps the sentence that there has
  been none.

## Phase 8, everyday use (S25 to S28), released as 0.2.0

- **S25, the trained model.** `SimulationResult` and `FederationResult` gain a way to hand back the
  model with its weights. A model file holds the weights, the declaration of columns, the task, the
  cut-off chosen on validation rows, the privacy report and the library's version. Loading it runs
  no code from the file (plain arrays and JSON, no pickled objects). A function predicts from a
  table through the stored declaration, so rows are encoded exactly as in training. A guide page, an
  example, and `obscuradp model show FILE`.
- **S26, one budget over several runs.** Three steps, each useful alone.
  1. Every report says that it covers one run and that other runs on the same rows are not counted
     in it.
  2. The simulator can keep its ledger in a file, as a Flower participant already can (S19). A study
     object holds one budget for a group of tables. Every run draws on it, and all releases of all
     runs are counted together by the same accountant, which usually gives a smaller total than
     adding the runs' budgets up. A run that does not fit is refused before training.
  3. A search for settings inside a study: the number of trials is declared first and the noise is
     sized for all of them. Choosing the best trial on validation rows then costs nothing more,
     because those rows are outside the budget. The tighter method with a random number of trials
     (Papernot and Steinke, 2022) is the first thing to cut.
- **S27, more kinds of work.** A task for an outcome that is a number inside a declared range, with
  its measures. Progress through Python's `logging` under the name `obscuradp`, silent unless
  switched on, and a hook that is called after each round with what the run already publishes (the
  round number and the validation scores) and nothing else. The accountant stops changing the level
  of Python's root logger while it works, which today can hide a program's own log lines for that
  moment. Messages in plain words for the mistakes a first user makes: labels that are not 0 or 1,
  missing values, a model that mixes the rows of a batch, columns outside their declared range.
- **S28, weight and versions.** `obscuradp.legacy` moves out of the wheel to where the comparison
  tests live; the tests stay (they are on the never-cut list). The checks gain the newest Python
  that PyTorch supports, and a job that installs the oldest versions `pyproject.toml` accepts. The
  limit on `dp-accounting` is lifted if its newer releases allow it; the Flower range grows to every
  version the adapter's tests pass on. `Experiment 1` to `3` and `Trial 07` move under `research/`,
  together with the fingerprint list and the roughly 20 website links that point at them.

## Phase 9, real deployments (S29 to S32), released as 0.3.0. GATE

This is the hardest part, and it closes the gap between what the website describes and what runs
today.

- **S29, separate programs.** The default plan through Flower's own server and client programs on
  one machine, in a job of its own that may open connections to that machine only. Three
  participants; the report must equal the simulator's. A participant that does not answer is left
  out of that round's average, and is charged only if it had already trained. This is safe in the
  default plan, where every update carries all of its own noise. One run on three real machines by
  the owner, written up in the guide.
- **S30, checked keys.** Every participant holds a signing key of its own. The list of participants
  with the fingerprints of those keys is agreed outside the server and is part of what every machine
  must agree on. The public keys of a run are signed, and the signature covers the run's settings
  and the round, so an old one cannot be used again. A server that swaps or repeats a key is caught
  by every honest participant before any update leaves. This closes the item open since S12.
- **S31, missing participants.** A decision record first: build on Flower's own protocol for this,
  or extend the library's masking. The proposal is the second, because the core must work without
  Flower and the simulator and the adapter must run the same code (the rule S19 set). The known
  method: every participant splits the secrets behind its masks into shares for the others, and
  enough of the others can remove the masks of one who went missing. In the shared-noise plans each
  slice of the noise already has standard deviation $\sigma C / \sqrt{N - t - d}$, so the budget
  holds with up to $d$ missing. With more than $d$ missing the sum must not open.
- **S32, every plan across machines.** The adapter stops refusing the secure sum, `DistributedDPSGD`
  and `ClientLevelDP`. For each, the report equals the simulator's. The guide's page on real
  machines is rewritten. **Gate:** the threat model is read again line by line against what was
  built, and `docs/WEBSITE_MISMATCHES.md` is brought up to date with it.

## Phase 10, an outside check (S33, S34), released as 1.0.0rc1. GATE

- **S33.** A pack for reviewers: what to check, ordered by what would hurt most (that the steps
  counted are the steps run; the private training step; the shared-noise argument; the secure sum
  with its keys and shares; the recomputation of a report), where each lives, how to run every
  attack test and every test with a planted defect, and the known limits. The rounding step of
  `docs/SHARED_NOISE.md` is closed in one of two ways: its error is written out for all coordinates
  and rounds as a number that the report adds to $\delta$, or the whole-number path, which does not
  have the step, becomes the one the guide recommends for real rows. **Gate:** the owner decides
  whom to ask. A paid security review, a review by researchers in the field and the review that
  comes with a journal submission are different things, and the documents must say which one took
  place.
- **S34.** Every finding gets a failing test first, then a fix, then a line in the changelog and,
  where a published number is affected, a dated correction beside the old value (the rule of
  `SECURITY.md`).

## Phase 11, a stable interface (S35, S36), released as 1.0.0

- **S35.** Every name in every public `__all__` is kept, renamed or made private, once. A stored
  list of public names and their arguments is compared with the code in the checks. Written rules: a
  public name is removed only after one release that warns; a report written by any release since
  0.1 stays readable by `obscuradp report verify`, with a test file per format; which versions of
  Python, PyTorch and numpy are supported and for how long. A written routine for a release.
- **S36.** Version 1.0.0; the classifier moves to "Production/Stable"; an archive with a DOI for
  citation; the paper draft; the adopters page and the template for partners to report protected
  record counts, sent by them and never by the software; starter issues for student contributors.

## What only the owner can do

- The setup on the two package indexes and the two environments (S23).
- Tags, the repository page's settings and private vulnerability reports (S23).
- Where the documentation lives (S24).
- A run on three real machines (S29).
- Whom to ask for a review, and whether to pay for one (S33).
- A second person with the right to release, so that the project does not rest on one account.

## Cut order

First to go first: a package for conda; the paper draft; the tighter counted search with a random
number of trials; `ClientLevelDP` across machines; outcomes that are numbers; keeping the pages of
earlier releases; moving the research folders.

Not planned before 1.0: training on a graphics card (the project is CPU only by a standing decision
and has no machine to test it on), the exact encryption backend through OpenFHE, adaptive clipping.

Never cut: checked keys before any secure sum crosses a network; the sentence "nobody outside the
project has checked this" until somebody has; the label 1.0 only after an outside review (without
one the library stays at 0.x, however complete the rest is); old reports stay checkable; the
comparison tests against the research code; a failing test before every privacy fix.

## Risks of this plan

| Risk | Likelihood | Impact | What is done about it |
|---|---|---|---|
| No reviewer is found, or a review takes many months | High | High | Ask early (the pack of S33 needs nothing from Phase 9 except its design); stay at 0.x and say so; never call a volunteer's reading an audit |
| The protocol for missing participants (S31) has a flaw of its own | Medium | High | Follow a published protocol step by step; tests with a planted defect; it is the first item in the reviewers' pack |
| A review finds a privacy defect in a published version | Medium | High | The rule of `docs/RISK_REGISTER.md`: stop feature work, fix, add the test first; withdraw the affected release from the index |
| Flower changes under the adapter (its range is one minor version today) | High | Medium | The nightly job against the newest Flower in range; the core never depends on it |
| Publishing invites use on real rows before Phase 9 and 10 | Medium | High | The early-version label; the limits stated in every report; `obscuradp doctor`; the page on what is not protected |
| The project rests on one person | High | Medium | A written release routine; a second person with release rights; templates and starter issues |

## Verification per phase

- Phase 7: `pip install --pre obscuradp` from the real index in an empty environment on three
  systems; the quickstart runs in under 5 minutes and its report recomputes; the files on the
  release page have the same sha256 as those on the index; every page of the documentation answers.
- Phase 8: a model saved by one program predicts the same in another; a study refuses the run that
  would exceed its budget, and its total recomputes from the stored releases; the wheel holds no
  `legacy`.
- Phase 9: across separate programs every plan's report equals the simulator's; a swapped key stops
  the run; a sum with up to $d$ missing equals the plain sum of those present, exactly.
- Phase 10: every finding has a test that failed before its fix.
- Phase 11: the stored list of public names equals the code; a report from every earlier format
  recomputes.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
