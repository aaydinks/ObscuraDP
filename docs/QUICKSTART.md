# Quickstart

This page takes you from nothing to a first private training run and its privacy report in a few
minutes, on an ordinary computer without a graphics card. Everything here uses made-up data and
works without a network connection once the package is installed.

Read this first: `obscuradp` is a research library at the stage "Prerun + novel research action".
Its code has **not been independently audited**. Use it to learn, to compare settings and to try a
setup on made-up data, not yet to protect real people's records on its own.

## 1. Install

You need Python 3.11 or newer. The package is not on PyPI yet, so install it from a copy of the
repository:

```bash
git clone https://github.com/aaydinks/ObscuraDP.git
```

```bash
cd ObscuraDP && python -m venv .venv && . .venv/bin/activate
```

```bash
pip install -e .
```

The library needs PyTorch. On a machine without a graphics card the CPU-only build is much smaller;
to get it, install it first:

```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
```

Optional extras: `pip install -e ".[he]"` adds the research-only CKKS encryption backend,
`pip install -e ".[flower]"` adds the adapter for runs across real machines (section 12 of
[`API.md`](API.md)), and `pip install -e ".[dev]"` adds the tools used to test and build the
library.

Check that it worked:

```bash
obscuradp --version
```

## 2. Run the first example

```bash
python examples/quickstart.py
```

It plays three participants ("north", "south" and "east"), each with its own made-up table of 6
numeric columns and a yes/no outcome. They train one shared model for 5 rounds under one total
privacy budget of $\varepsilon = 1$ for the whole run. Each participant adds all the noise its own
rows need before anything leaves its machine. It takes a few seconds and writes
`privacy_report.json` to the current folder.

The code is short; this is its core:

```python
import obscuradp as odp
from obscuradp.models import TabularMLP

simulation = odp.Simulation(
    model_fn=lambda: TabularMLP(6, hidden=(16,)),
    clients=clients,  # one odp.tables.ClientData per participant
    plan=odp.Plan(
        dp=odp.LocalDPSGD(clip_norm=1.0),
        imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),
    ),
    policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
    rounds=5,
    learning_rate=0.1,
)
result = simulation.run(seed=0)
print(result.report.summary())
result.report.to_json('privacy_report.json')
```

Three objects carry the whole idea:

- **`PrivacyPolicy`** is the promise: a total budget for the whole run ($\varepsilon$ and a small
  failure probability $\delta$) and what it protects (by default one row of one participant's
  table).
- **`Plan`** is the means: who adds the noise, whether a secure sum hides single updates from the
  server, and how a rare outcome is handled.
- **`Simulation`** runs every participant and the server on your machine and returns the model, its
  scores and the privacy report.

Other examples in [`examples/`](../examples):

| Script | What it shows |
|---|---|
| `quickstart.py` | The example above |
| `shared_noise.py` | Five participants that share the noise through a secure sum (`DistributedDPSGD` with `PairwiseMasking`) |
| `verify_report.py` | Checking a saved report from Python, and seeing an edited copy rejected |
| `synthetic_health.py` | Hospitals with a rare outcome, on the made-up health table `obscuradp.tables.synthetic_health` |

## 3. Read the report

`result.report.summary()` prints the report in plain words. Its parts, from the top:

1. **The promise.** What one unit of privacy is (one record, or one whole participant) and the total
   budget.
2. **What was spent.** "Budget spent by the run as a whole" is the largest spend of any participant.
   The library plans the noise so that this lands just under the budget, so a value such as 0.9996
   of 1 is expected. The two cross-checks below it are computed by other methods; the first is a
   lower estimate, the second an older, looser upper limit.
3. **Worst case for an attacker.** How much better than a coin toss someone could guess whether a
   particular record was used (true-positive rate minus false-positive rate): first against the
   releases this run made, then for any method with this budget. Smaller is better.
4. **Per scope.** Each participant's own spend and how many noisy releases it made.
5. **How the noise was added** (only for shared noise and the trusted-server baseline). With shared
   noise this includes a table of the budget for every number of participants who might work with
   the server. Rows marked "more than assumed" are what you get if the assumption you made fails.
6. **Who is protected from whom.** The guarantee in words, for this configuration.
7. **UNSAFE** (only if present). A setting that weakens or voids the guarantee was allowed with
   `allow_unsafe=True`. A report with this section does not mean what its numbers say.
8. **Not covered.** What no report can vouch for: data handled outside the library, the validation
   and test rows, side channels such as timing, and anyone who does not follow the protocol.

Two lines deserve attention in every example run: the noise is drawn from the seed so that the run
can be repeated, and anyone who knows the seed can remove it. For real data pass `secure_noise=True`
to `Simulation`. And the participants' scores on validation and test rows are not protected by the
budget.

### Check a report yourself

The report stores every noisy release the run made, so anyone can recompute its numbers:

```bash
obscuradp report verify privacy_report.json
```

It prints `consistent` and exits with status 0, or lists every disagreement and exits with status 1
(useful in scripts). `obscuradp report show privacy_report.json` prints the stored figures without
checking them. From Python, use `odp.verify_report(odp.load_report(path))`, which returns the list
of problems (empty if the report is consistent).

A successful check means that the stated numbers follow from the releases listed in the file. It
cannot show that a run listed every release it made.

## 4. Choose a plan

The `dp` setting of a `Plan` chooses who adds the noise. Start with the default and move away from
it only for a reason you can name.

| You have | Use | What you must trust |
|---|---|---|
| Any group, and you want the fewest assumptions | `Plan(dp=LocalDPSGD())` (the default) | Nothing beyond each participant itself |
| A few participants with small tables, where local noise costs too much accuracy | `Plan(dp=DistributedDPSGD(max_colluding=t), secure_sum=PairwiseMasking())` | The secure sum, that the server passes public keys on unchanged, and that at most `t` participants work with the server |
| The same, but no floating-point noise and no argued rounding step | the same with `DistributedDPSGD(..., noise="skellam")` | As above. Needs every row in every round and somewhat larger messages |
| A thousand participants or more, each one a person or device | `Plan(dp=ClientLevelDP(sampling_rate=q, max_colluding=t), secure_sum=PairwiseMasking())` with `PrivacyPolicy(..., unit="client")` | As for shared noise. Protects a whole participant, not one row |
| A comparison baseline only | `Plan(dp=CentralDPSGD())` with `Simulation(..., allow_unsafe=True)` | The server, completely. Never for real data |
| No protection at all, for comparison | `Plan(dp=None)` with `policy=None` | Everyone; there is no report |

Some points that are easy to miss:

- `DistributedDPSGD` is refused without a secure sum, because one message carries only a slice of
  the noise. `max_colluding` has no default: you must decide how many participants might work with
  the server. The report then shows what happens for every other number.
- `LocalDPSGD` also accepts `secure_sum=PairwiseMasking()`. The noise stays local; the secure sum
  only hides each participant's update from the server and shrinks what is uploaded.
- For a rare outcome use `imbalance=odp.imbalance.ClassWeighted(positive_prior=p)` with a **public**
  figure `p`, such as a published prevalence. Computing `p` from the participants' own labels is
  refused unless you pass `allow_unsafe=True`.
- Choosing the budget: a smaller $\varepsilon$ is a stronger promise and gives a noisier model.
  Decide the budget you can defend before you look at scores, then see what it costs; measured
  trade-offs on two small tables are in [`PHASE3_RESULTS.md`](PHASE3_RESULTS.md). Pick $\delta$ well
  below one over the number of training rows of the smallest participant. A $\delta$ that is not
  below it is refused unless you pass `allow_unsafe=True`.
- For tables of a few thousand rows, logistic regression (`TabularMLP(columns, hidden=())`) is
  usually the better protected choice than a network.

The reasons behind these recommendations are in
[`adr/0005-default-plan.md`](adr/0005-default-plan.md) and [`PHASE3_RESULTS.md`](PHASE3_RESULTS.md).
The argument for shared noise is in [`SHARED_NOISE.md`](SHARED_NOISE.md), and who is protected from
whom in general is in [`THREAT_MODEL.md`](THREAT_MODEL.md).

## 5. Bring your own table

1. Declare each column's range or list of categories from public knowledge (a form's allowed values,
   a reference range), with `odp.tables.TableSchema`, `NumericFeature` and `CategoricalFeature`.
   Never read ranges off the private rows: that would leak something no budget pays for.
2. On each participant's machine, encode the table with `schema.encode(columns)` and cut it with
   `odp.tables.make_client_data(name, features, labels, seed=...)`.
3. Choose a plan and a policy as above, and run the simulation.

The full list of what the package offers is in [`API.md`](API.md).

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
