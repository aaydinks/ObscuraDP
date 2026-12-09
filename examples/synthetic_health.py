# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Hospitals with a rare outcome: the made-up health table.

``obscuradp.tables.synthetic_health`` draws a table of made-up patients spread over
hospitals of very different sizes, with an outcome that about 6% of them have. **No row
describes a real person.** It is meant for trying a setup before any real record is used.

The table is encoded from ranges and categories declared in advance
(``SYNTHETIC_HEALTH_SCHEMA``), so preparing it costs no privacy budget. The rare outcome is
handled with class weights from a public figure (``SYNTHETIC_HEALTH_PRIOR``), never from
the hospitals' own counts. The model is logistic regression (``TabularMLP`` with no hidden
layer), which the documentation recommends for tables of a few thousand rows.

    python examples/synthetic_health.py

Runs offline on a CPU in well under a minute.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import obscuradp as odp
from obscuradp.models import TabularMLP
from obscuradp.tables import (
    SYNTHETIC_HEALTH_PRIOR,
    SYNTHETIC_HEALTH_SCHEMA,
    synthetic_health,
)


def main(out: Path) -> odp.SimulationResult:
    # Smaller than the default table (20,000 rows in 10 hospitals) so the example is quick.
    hospitals = synthetic_health(seed=0, sites=4, rows=6_000)
    for hospital in hospitals:
        print(f'{hospital.name}: {hospital.n_train} training rows')
    print(f'Encoded columns: {", ".join(SYNTHETIC_HEALTH_SCHEMA.columns)}')

    simulation = odp.Simulation(
        model_fn=lambda: TabularMLP(SYNTHETIC_HEALTH_SCHEMA.width, hidden=()),
        clients=hospitals,
        plan=odp.Plan(
            dp=odp.LocalDPSGD(clip_norm=1.0),
            imbalance=odp.imbalance.ClassWeighted(
                positive_prior=SYNTHETIC_HEALTH_PRIOR
            ),
        ),
        policy=odp.PrivacyPolicy(epsilon=2.0, delta=1e-5),
        rounds=5,
        batch_size=64,
        learning_rate=0.2,
        choose_threshold=True,  # pick the cut-off on validation rows, never on test rows
    )
    result = simulation.run(seed=0)

    assert result.report is not None
    print()
    print(result.report.summary())
    print()
    print(
        f'Test AUC {result.test["auc"]:.3f}, average precision {result.test["ap"]:.3f}'
    )
    print(f'Cut-off chosen on validation rows: {result.threshold:.3f}')
    print('At that cut-off:', result.test_at_chosen_threshold)
    out.mkdir(parents=True, exist_ok=True)
    path = out / 'synthetic_health_report.json'
    result.report.to_json(path)
    print(f'Report written to {path}.')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        '--out', type=Path, default=Path(), help='folder for the report'
    )
    main(parser.parse_args().out)
