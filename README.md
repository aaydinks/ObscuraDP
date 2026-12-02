# Obscura DP

**Obscura DP is a Python library built for privacy, `obscuradp`.**
The goal: let several organizations train a shared machine-learning model on sensitive data without handing that data to anyone,
with a stated, checkable limit on how much the result can reveal about any one record.

It combines three modules. **Federated learning:** Each participant trains on its own data and only sends model updates.
**Differential privacy:** The influence of each data entry on the set as a whole is capped with clipped noise being added.
  The result changes very little whether or not an entry is added or not. The privacy budget (ε) determines this.
  result changes very little whether or not any single record was used. One number, the privacy budget
  (written ε), says how little.
**A secure sum:** The server only ever learns the combined update of all participants, never an
  individual one.

Website: [obscuradp.org](https://obscuradp.org)

## Status

**Stage: "Prerun + novel research action".** The library is under construction and is not on PyPI yet.

Read this before relying on anything here:

- The code has **not been independently audited**.
- The research folders (`Experiment 1` to `3`, `Trial 07/27`) are replications and experiments. An internal
  audit found that their privacy numbers do not mean what a reader would assume: for example, some budgets
  are counted per training round and not for the whole run. The findings are in
  [`docs/AUDIT.md`](docs/AUDIT.md). Do not reuse those folders for real data.
- The library is being rebuilt so that every run prints a privacy report whose total can be recomputed by
  anyone. Progress is tracked in [`docs/ROADMAP_STATUS.md`](docs/ROADMAP_STATUS.md).

## Install from source

Requires Python 3.11 or newer.

```bash
git clone https://github.com/aaydinks/ObscuraDP.git
```

```bash
cd ObscuraDP && bash tools/bootstrap.sh
```

The bootstrap script creates `.venv`, installs a CPU-only build of PyTorch when it can reach the download
server, and installs the package with its development tools. To do it by hand:

```bash
python -m venv .venv && . .venv/bin/activate && pip install -e ".[dev]"
```

## A first example

Three participants with made-up data train one shared model under a single privacy budget for the whole
run. Nothing here needs real data or a network connection.

```python
import numpy as np

import obscuradp as odp
from obscuradp.models import TabularMLP

# Made-up tables: 6 numeric columns and a yes/no outcome that is "yes" for about one row in five.
rng = np.random.default_rng(0)
clients = []
for name, rows in [("north", 900), ("south", 600), ("east", 400)]:
    x = rng.normal(size=(rows, 6)).astype(np.float32)
    y = (x[:, 0] + 0.6 * x[:, 1] + rng.normal(scale=0.5, size=rows) > 1.0).astype(np.float32)
    # Each participant keeps its own training, validation and test rows.
    clients.append(odp.tables.make_client_data(name, x, y, seed=0))

simulation = odp.Simulation(
    model_fn=lambda: TabularMLP(6, hidden=(16,)),
    clients=clients,
    plan=odp.Plan(
        dp=odp.LocalDPSGD(clip_norm=1.0),  # every participant adds its own noise
        imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),  # a public figure, not a count
    ),
    policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),  # one budget for the whole run
    rounds=5,
    learning_rate=0.1,
)
result = simulation.run(seed=0)

print(result.report.summary())  # what was promised, what was spent, what is not covered
print(result.test)  # scores on rows that were never trained on
result.report.to_json("privacy_report.json")
```

The report stores every noisy release that was made, so anyone can recompute its total:

```bash
obscuradp report verify privacy_report.json
```

Settings that would quietly break the promise (for example making synthetic rows from real ones before
private training) are refused unless you pass `allow_unsafe=True`, and are then named in the report.

This example is also in [`examples/quickstart.py`](examples/quickstart.py), next to three more: shared
noise through a secure sum, checking a saved report, and hospitals with a rare outcome on a made-up health
table. [`docs/QUICKSTART.md`](docs/QUICKSTART.md) walks through installing, reading the report and choosing
a plan.

## Three ways to add the noise

The example above uses `LocalDPSGD`. The `dp` setting of a `Plan` chooses who adds the noise:

| Setting | Who adds the noise | What must be trusted | Use |
|---|---|---|---|
| `LocalDPSGD()` | Every participant adds all the noise its own rows need | Nothing beyond the participant itself | The safe default |
| `DistributedDPSGD(max_colluding=t)` with `secure_sum=PairwiseMasking()` | Every participant adds a slice; the slices add up inside the secure sum | The secure sum, and that at most `t` participants pool what they know with the server | Less noise in total. The report prints the budget for every other number of colluders |
| the same with `noise="skellam"` | As above, with whole-number noise and every row in every round | As above | No floating-point number carries the noise and no rounding has to be argued away. Needs somewhat more noise and larger messages |
| `ClientLevelDP(sampling_rate=q, max_colluding=t)` with `PrivacyPolicy(unit="client")` and the secure sum | Every participant adds a slice, every round | As for `DistributedDPSGD` | Protects a whole participant, not one row. Only useful with a thousand participants or more; the library warns below that |
| `CentralDPSGD()` with `allow_unsafe=True` | The server, which sees every participant's clean sums | The server, completely | A baseline for comparisons only |

`DistributedDPSGD` is refused without a secure sum, because a single message would carry only a slice of
the noise. The argument for its budget, and the one step that is argued and not yet machine-proven, are
in [`docs/SHARED_NOISE.md`](docs/SHARED_NOISE.md). Whether sharing the noise gives better models at the
same budget was measured on two small tables: on the harder one it does from a total budget of 1 or 2
upwards, on the easier one it makes no real difference, and it always uploads more in total
([`docs/PHASE3_RESULTS.md`](docs/PHASE3_RESULTS.md)). Local noise stays the default; the reasons are in
[`docs/adr/0005-default-plan.md`](docs/adr/0005-default-plan.md).

Every name in the table can be reached from the top level, for example `odp.DistributedDPSGD` and
`odp.PairwiseMasking`.

## Check that it works

```bash
pytest
```

```bash
ruff check . && ruff format --check . && mypy && python tools/check_gitignore.py
```

## Where things are

| Path | What it is |
|---|---|
| `src/obscuradp/` | The library |
| `examples/` | Small scripts that run fast, for exemplification/ease of use. |
| `tests/` | Tests. |
| `docs/` | Basically everything that is less code and more jargon: start with [`RESULTS_OVERVIEW.md`](docs/RESULTS_OVERVIEW.md) |
| `benchmarks/` | The scripts and stored results behind every number in the documents. `benchmarks/claims/` ties each quoted number to its result file |
| `constraints/` | Pinned package versions for repeatable installs |
| `tools/` | Small scripts used by developers and CI |
| `Experiment 1/` | Replication of SMOTETomek + FedProx ([arXiv:2508.10017](https://arxiv.org/abs/2508.10017)) on stroke data |
| `Experiment 2/` | Replication of standard, private and encrypted federated learning on loan data ([Sci. Rep. 10.1038/s41598-025-34536-9](https://doi.org/10.1038/s41598-025-34536-9)) |
| `Experiment 3/` | Replication of the FedML-HE encryption overhead benchmarks ([arXiv:2303.10837](https://arxiv.org/abs/2303.10837)) |
| `Trial 07/27/` | All three experiments combined in one pipeline |
| `website/` | The public website (Astro, Cloudflare Workers) |

Each experiment folder has its own README with setup, with info on how to reproduce.

## Documentation for users

[`docs/guide/index.md`](docs/guide/index.md): User guide. Builds into a site with `pip install -e ".[docs]"` and `mkdocs build --strict`.
[`docs/QUICKSTART.md`](docs/QUICKSTART.md): Install, a first run, etc.
[`docs/API.md`](docs/API.md): Public interface.
[`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md): Scope + who's affected.

## Documentation for contributors

[`docs/AUDIT.md`](docs/AUDIT.md): What's wrong with the code.
[`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md): Scope + who's affected.
[`docs/KPI_MAPPING.md`](docs/KPI_MAPPING.md): Target definition.
[`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md), [`CHANGELOG.md`](CHANGELOG.md).

## Privacy of this project

No telemetry. 

## License

Apache License 2.0. See [`LICENSE`](LICENSE).

## Citing

See [`CITATION.cff`](CITATION.cff).
