# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The README's first example as a script: three participants, one total budget, one report.

Three made-up participants train one shared model. Every participant adds all the noise its
own rows need (``LocalDPSGD``), so nothing beyond the participant itself has to be trusted.
The run spends at most epsilon = 1 over all of its rounds, and writes a privacy report that
anyone can recompute:

    python examples/quickstart.py
    obscuradp report verify privacy_report.json

Runs offline on a CPU in a few seconds. No real data is used.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np

import obscuradp as odp
from obscuradp.models import TabularMLP


def made_up_clients(seed: int = 0) -> list[odp.tables.ClientData]:
    """Three made-up tables: 6 numeric columns and a yes/no outcome ("yes" for about 1 in 5)."""
    rng = np.random.default_rng(seed)
    clients = []
    for name, rows in [('north', 900), ('south', 600), ('east', 400)]:
        x = rng.normal(size=(rows, 6)).astype(np.float32)
        y = (x[:, 0] + 0.6 * x[:, 1] + rng.normal(scale=0.5, size=rows) > 1.0).astype(
            np.float32
        )
        # Each participant keeps its own training, validation and test rows.
        clients.append(odp.tables.make_client_data(name, x, y, seed=seed))
    return clients


def main(out: Path) -> odp.SimulationResult:
    simulation = odp.Simulation(
        model_fn=lambda: TabularMLP(6, hidden=(16,)),
        clients=made_up_clients(),
        plan=odp.Plan(
            dp=odp.LocalDPSGD(clip_norm=1.0),  # every participant adds its own noise
            # a public figure
            imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),
        ),
        # one budget for the whole run
        policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
        rounds=5,
        learning_rate=0.1,
    )
    result = simulation.run(seed=0)

    assert result.report is not None  # a private plan always produces a report
    # what was promised, what was spent, what is not covered
    print(result.report.summary())
    print()
    print('Scores on test rows (never trained on):', result.test)
    out.mkdir(parents=True, exist_ok=True)
    path = out / 'privacy_report.json'
    result.report.to_json(path)
    print(f'Report written to {path}. Check it with: obscuradp report verify {path}')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        '--out', type=Path, default=Path(), help='folder for the report'
    )
    main(parser.parse_args().out)
