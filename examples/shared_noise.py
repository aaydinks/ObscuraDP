# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Shared noise: every participant adds a slice, and the slices add up inside a secure sum.

With ``DistributedDPSGD`` no participant adds all the noise its rows need. Each adds a slice,
and the slices only reach the full amount once they are added up. That is why the plan
refuses to run without a secure sum (``PairwiseMasking``): the server must only ever see
the total, never a single message.

What has to be trusted in exchange: the secure sum, and that at most ``max_colluding``
participants pool what they know with the server. The report prints the budget for every
other number of colluders, so a reader can see what happens if that assumption fails.

    python examples/shared_noise.py

Runs offline on a CPU in a few seconds. No real data is used.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np

import obscuradp as odp
from obscuradp.models import TabularMLP


def made_up_clients(seed: int = 0) -> list[odp.tables.ClientData]:
    """Five made-up hospitals of different sizes with a yes/no outcome."""
    rng = np.random.default_rng(seed)
    clients = []
    for index, rows in enumerate([900, 700, 600, 500, 400]):
        x = rng.normal(size=(rows, 6)).astype(np.float32)
        signal = (
            x[:, 0] + 0.6 * x[:, 1] - 0.4 * x[:, 2] + rng.normal(scale=0.5, size=rows)
        )
        y = (signal > 1.0).astype(np.float32)
        clients.append(
            odp.tables.make_client_data(f'site-{index}', x, y, seed=seed + index)
        )
    return clients


def main(out: Path) -> odp.SimulationResult:
    plan = odp.Plan(
        # At most one participant is assumed to work with the server. The noise of the
        # other four slices must add up to the full amount on its own.
        dp=odp.DistributedDPSGD(max_colluding=1, clip_norm=1.0),
        secure_sum=odp.PairwiseMasking(),  # required: one message alone carries too little noise
        imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),
    )
    simulation = odp.Simulation(
        model_fn=lambda: TabularMLP(6, hidden=(16,)),
        clients=made_up_clients(),
        plan=plan,
        policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
        rounds=12,  # with shared noise, one round is one step of the shared model
        batch_size=190,  # expected rows per step over all participants together
        learning_rate=0.5,
    )
    result = simulation.run(seed=0)

    assert result.report is not None
    print(result.report.summary())
    print()
    print('Scores on test rows:', result.test)
    upload = result.communication
    print(
        f'Each participant uploads {upload["upload_bytes_per_round"]:.0f} bytes per round '
        f'({upload["ratio"]:.2f} times the same update as plain 32-bit numbers).'
    )
    out.mkdir(parents=True, exist_ok=True)
    path = out / 'shared_noise_report.json'
    result.report.to_json(path)
    print(f'Report written to {path}.')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        '--out', type=Path, default=Path(), help='folder for the report'
    )
    main(parser.parse_args().out)
