# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The default plan through the Flower adapter, with every machine played in one program.

    pip install "obscuradp[flower]"
    python examples/flower_local.py

Three participants ("east", "north", "south") each hold a made-up table. Each one trains on
its own rows with its own noise and keeps its own budget ledger in a file; the server only
averages what it is sent and puts the privacy report together. Here all of them are objects
in one program, connected by ``LocalGrid``, so nothing is sent anywhere. Across real
machines the same ``Participant`` and ``Federation`` objects are used inside Flower's
ClientApp and ServerApp, with Flower's own connection in place of ``LocalGrid``.

Writes ``flower_report.json`` and one ledger file per participant into the current folder.
"""

from pathlib import Path

import numpy as np

import obscuradp as odp
from obscuradp import flower


def model_fn() -> odp.models.TabularMLP:
    return odp.models.TabularMLP(6, hidden=(8,))


def made_up_table(name: str, rows: int, seed: int) -> odp.tables.ClientData:
    """Six numeric columns and a yes/no outcome. No row describes a real person."""
    generator = np.random.default_rng(seed)
    features = generator.normal(size=(rows, 6)).astype(np.float32)
    outcome = (features[:, 0] + 0.5 * generator.normal(size=rows) > 0.8).astype(
        np.float32
    )
    return odp.tables.make_client_data(name, features, outcome, seed=seed)


def main() -> None:
    # What every machine has to agree on: the plan, the total budget, the training settings.
    settings = flower.RunSettings(
        model_fn=model_fn,
        plan=odp.Plan(),  # the default: every participant adds all of its own noise
        policy=odp.PrivacyPolicy(epsilon=4.0, delta=1e-4),
        rounds=3,
    )
    tables = [
        made_up_table('east', 300, 1),
        made_up_table('north', 420, 2),
        made_up_table('south', 260, 3),
    ]
    for table in tables:
        # A ledger file left by an earlier run would refuse this one: its budget is spent.
        Path(f'ledger_{table.name}.json').unlink(missing_ok=True)
    participants = [
        flower.Participant(table, settings, ledger_path=f'ledger_{table.name}.json')
        for table in tables
    ]
    grid = flower.LocalGrid([flower.participant_app(one) for one in participants])

    result = flower.Federation(settings).run(grid, seed=0)

    assert result.report is not None
    print(result.report.summary())
    result.report.to_json('flower_report.json')
    print("Flower's usage reports are switched off:", flower.telemetry_is_off())
    print('Check the report with: obscuradp report verify flower_report.json')


if __name__ == '__main__':
    main()
