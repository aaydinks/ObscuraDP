# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Obscura DP: federated learning with a total privacy budget and a checkable privacy report.

The pieces most programs need are available here directly::

    import obscuradp as odp
    from obscuradp.models import TabularMLP

    policy = odp.PrivacyPolicy(epsilon=1.0, delta=1e-5)
    plan = odp.Plan(dp=odp.LocalDPSGD(clip_norm=1.0), imbalance=odp.imbalance.ClassWeighted(0.05))
    result = odp.Simulation(model_fn, clients, plan, policy, rounds=20).run(seed=0)
    print(result.report.summary())

What is exported here, by purpose:

- The promise: ``PrivacyPolicy`` (a total budget for the whole run and what it protects).
- The means: ``Plan`` with one of ``LocalDPSGD`` (the default), ``DistributedDPSGD``,
  ``ClientLevelDP`` or ``CentralDPSGD``, and the secure sum ``PairwiseMasking``.
- Running: ``Simulation`` and its ``SimulationResult``.
- Checking: ``PrivacyReport``, ``load_report`` and ``verify_report``.
- Errors and warnings: ``BudgetExceeded``, ``UnsafeConfiguration``,
  ``SmallFederationWarning``.
- Subpackages for the rest: ``tables`` (preparing data, the made-up health table),
  ``imbalance`` (rare outcomes), ``models`` (small ready-made models), ``tasks`` (yes/no
  or several classes), ``crypto`` (secure sums).

``PrivacyLedger`` is exported for code that makes its own releases; a ``Simulation`` keeps
one for you. Everything not listed in ``__all__`` may change without notice before 1.0.

Importing the package never opens a network connection and never reads or sends any data.
"""

import logging
from importlib.metadata import PackageNotFoundError, version

try:
    __version__ = version('obscuradp')
except PackageNotFoundError:  # running from a source tree that was never installed
    __version__ = '0.0.0+unknown'

from obscuradp import crypto, imbalance, models, tables, tasks
from obscuradp.crypto.pairwise_masking import PairwiseMasking
from obscuradp.ledger import BudgetExceeded, PrivacyLedger
from obscuradp.plan import (
    CentralDPSGD,
    ClientLevelDP,
    DistributedDPSGD,
    LocalDPSGD,
    Plan,
    SmallFederationWarning,
)
from obscuradp.policy import PrivacyPolicy
from obscuradp.report import PrivacyReport, load_report, verify_report
from obscuradp.sim import Simulation, SimulationResult
from obscuradp.unsafe import UnsafeConfiguration

# The library reports progress under this name and stays silent until a program asks for it,
# for example with ``logging.basicConfig(level=logging.INFO)``.
logging.getLogger(__name__).addHandler(logging.NullHandler())

__all__ = [
    'BudgetExceeded',
    'CentralDPSGD',
    'ClientLevelDP',
    'DistributedDPSGD',
    'LocalDPSGD',
    'PairwiseMasking',
    'Plan',
    'PrivacyLedger',
    'PrivacyPolicy',
    'PrivacyReport',
    'Simulation',
    'SimulationResult',
    'SmallFederationWarning',
    'UnsafeConfiguration',
    '__version__',
    'crypto',
    'imbalance',
    'load_report',
    'models',
    'tables',
    'tasks',
    'verify_report',
]
