# Release gate (step S22): what is ready, and what waits for the owner

Date: 2026-12-02. Status: **decision 1 is answered; decisions 2 to 8 wait for the owner**. The owner
merged this step's pull request (aaydinks/ObscuraDP#54) on 2026-12-02 at 22:41 UTC, which put the
website changes online. The package has not been published anywhere. The text below is as it was
written before that merge; the section "Answers" at the end records what has been decided since.

Why it is not merged: the website is deployed from `main` by itself. Merging this step's pull request
would put its website changes online, and the roadmap asks for a stop before anything is published.

## What is ready

**The package**

- Version `0.1.0a1` (the label the owner chose on 2026-12-02), license Apache-2.0, README and guide say
  plainly that nobody outside the project has checked the code.
- Every pull request builds the source archive and the wheel, checks them with `twine` and checks that no
  data, experiment or website file is inside.
- **New: a fresh install on three systems.** A job builds the wheel, installs it into an empty
  environment on Linux, macOS and Windows, runs the quickstart, checks that its privacy report
  recomputes, writes a privacy label and runs `obscuradp doctor`. It fails if the first run takes more
  than five minutes (`tools/check_fresh_install.py`).
- **New: a release workflow** (`.github/workflows/release.yml`). It is started by hand, asks for the
  version to be typed in full, and can publish only after the two one-time settings below exist.

**The website** (in the draft pull request, not online)

- The benchmark's numbers are read from a data file that a script builds from the stored results; none
  is typed into the page. The stale count of tests is gone.
- Two new checks in the website's job: the data files are in step with the results, and every
  registered number on the site matches its result file.
- The roadmap shows the benchmark as done and the release as in progress; the research plan is linked;
  the user guide and the overview of results are linked.

## Decisions for the owner

| # | Decision | What the working session suggests |
|---|---|---|
| 1 | Put the website changes online (merge this step's pull request)? | Yes, after a look at the page. They add measured results and remove one stale figure |
| 2 | Publish `0.1.0a1` to PyPI? | Only after a trial on the test index (decision 3). An early test release is installed only by people who ask for it with `--pre`, which fits its state |
| 3 | The one-time setup of the test index and of PyPI (below) | Needed for decision 2. Only the owner can do it |
| 4 | Where the documentation site lives, and whether formulas are rendered there | GitHub Pages is the least work. Rendering formulas needs a bundled script; until then they read as typed |
| 5 | The website items that are still open (list below) | After the release, in a step of their own. None of them is false today; they are missing links and older labels |
| 6 | An outside review | Ask for one after the release (risk 10). Until then every page says that there has been none |
| 7 | The Flower adapter covers the default plan only | Accept for 0.1 and say so (the guide does). The secure sum between machines needs checked keys first |
| 8 | Carried over | Set the tag `benchmark-plan-v1` on `5b8e623`; keep the branch `claude/new-session-g4gck0`; the license field on the two Kaggle pages; Dependabot's two open pull requests |

## The one-time setup (decision 3)

1. **Test index.** On test.pypi.org, add a "trusted publisher" for the repository `aaydinks/ObscuraDP`, the
   workflow `release-dry-run.yml` and the environment `testpypi`. In the repository's settings, create
   an environment named `testpypi`.
2. **PyPI.** The same on pypi.org for the workflow `release.yml` and the environment `pypi`, and an
   environment `pypi` in the repository, best with the owner as required reviewer.

No password or token is stored anywhere; the two sites trust the named workflow.

## The steps of a release, once decided

1. Run the workflow "Release dry run" with upload switched on. It builds and uploads to the test index.
2. Install from there on one machine: `pip install --pre -i https://test.pypi.org/simple/ obscuradp`
   (PyTorch still comes from the usual index) and run `obscuradp doctor`.
3. In `CHANGELOG.md`, turn the heading "Unreleased" into the version and the date.
4. Run the workflow "Release to PyPI" and type the version.
5. On the website, add the line `pip install --pre obscuradp` (item 25 of `WEBSITE_MISMATCHES.md`).

## What this step did not do

- **Nothing was uploaded to the test index.** That needs the setup above. In its place the wheel that
  every pull request builds is installed into an empty environment on three systems.
- **The two PDFs on the website were not rebuilt.** Their results end with Phase 4 (item 37).
- **These website items stay open:** 18 (the headline keeps "Mathematically guaranteed", with the
  research-stage line under it), 19 (a link from "a bound you can check" to `obscuradp report verify`),
  20 and 30 (the corrected Trial 07/27 results on the research page), 23 (the sample standard
  deviation in the older tables), 24 ("only the mean is decrypted": by whom), 25 (the install line,
  after publishing), 29 (labels of the Experiment 1 charts), 37 (the PDFs).
- **The benchmark's figures are not on the website.** The data file for them is copied into the site;
  drawing them in the site's own style is left for the step that takes up the open items.

## Answers

| # | Decision | Answer |
|---|---|---|
| 1 | Put the website changes online | **Yes.** The owner merged aaydinks/ObscuraDP#54 on 2026-12-02 (as `f9fb38b`), with all 14 checks green |
| 2 to 8 | | Open |

Measured by the new job on that pull request, on machines that had never seen the package: the first
run took 9 seconds on Linux, 8 on macOS and 7 on Windows, against the limit of 300; the install took 33,
27 and 59 seconds.
