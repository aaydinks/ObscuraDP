# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Run a plan across real machines with Flower.

The simulator (``obscuradp.Simulation``) plays every participant on one machine. This
package puts the same plan and the same privacy budget on separate machines that talk
through Flower (https://flower.ai): each participant trains on its own rows with its own
noise and keeps its own budget ledger, and the server only averages what it is sent.

    settings = obscuradp.flower.RunSettings(model_fn=..., plan=obscuradp.Plan(),
                                            policy=obscuradp.PrivacyPolicy(1.0, 1e-5), rounds=5)
    # on each participant's machine, in its Flower ClientApp module:
    app = obscuradp.flower.participant_app(
        obscuradp.flower.Participant(data, settings, ledger_path="ledger.json"))
    # on the server, inside a Flower ServerApp's main function, which is given a grid:
    result = obscuradp.flower.Federation(settings).run(grid, seed=0)
    print(result.report.summary())

What this first version covers: the default plan (every participant adds all of its own
noise, ``LocalDPSGD``) and runs without protection. The secure sum and the plans that share
the noise between participants are refused here; they need keys that are checked between
machines, which is not built yet.

Needs the optional extra: ``pip install "obscuradp[flower]"``. Nothing else in the library
loads Flower.

**No usage reports.** Flower sends usage figures to its makers unless it is told not to.
This library promises to send nothing anywhere, so loading this package switches that off
(``FLWR_TELEMETRY_ENABLED=0``) before Flower is loaded.
"""

from obscuradp.flower._flwr import TELEMETRY_VARIABLE, telemetry_is_off
from obscuradp.flower.federation import (
    ASSEMBLED_CAVEAT,
    Federation,
    FederationError,
    FederationResult,
)
from obscuradp.flower.local import LocalGrid
from obscuradp.flower.participant import Participant, participant_app
from obscuradp.flower.settings import RunSettings

__all__ = [
    'ASSEMBLED_CAVEAT',
    'TELEMETRY_VARIABLE',
    'Federation',
    'FederationError',
    'FederationResult',
    'LocalGrid',
    'Participant',
    'RunSettings',
    'participant_app',
    'telemetry_is_off',
]
