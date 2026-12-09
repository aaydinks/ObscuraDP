# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""A dry run that checks a setup on made-up rows, before any real row is read.

    obscuradp doctor
    obscuradp doctor --bounds my_columns.json

It answers "would this work here?" for a partner: is the installation complete, does a
private run finish within its budget and leave a report that recomputes, does the library
refuse what it should refuse, and, if a declaration of columns is given, can that
declaration be used. Every row it trains on is drawn from random numbers. It reads no
table, writes no file and opens no network connection.
"""

from __future__ import annotations

import importlib.util
import os
import platform
import sys
from collections.abc import Callable
from dataclasses import dataclass
from importlib.metadata import version

import numpy as np
import torch

from obscuradp.ledger import BudgetExceeded, PrivacyLedger
from obscuradp.models import TabularMLP
from obscuradp.plan import LocalDPSGD, Plan
from obscuradp.policy import PrivacyPolicy
from obscuradp.report import verify_report
from obscuradp.sim.simulation import Simulation
from obscuradp.tables import ClientData, make_client_data
from obscuradp.tables.declaration import load_schema, made_up_rows
from obscuradp.tables.schema import TableSchema

PARTICIPANTS = ('first', 'second', 'third')
ROWS = 240
BUDGET = 4.0
DELTA = 1e-4


@dataclass(frozen=True)
class Check:
    """One thing the doctor looked at: what, whether it is in order, and what was seen."""

    name: str
    passed: bool
    detail: str


def _made_up_participants(
    schema: TableSchema | None, seed: int = 0
) -> list[ClientData]:
    """Three participants with rows from random numbers: from the declaration, if given."""
    generator = np.random.default_rng(seed)
    participants = []
    for index, name in enumerate(PARTICIPANTS):
        if schema is None:
            features = generator.normal(size=(ROWS, 6)).astype(np.float32)
        else:
            features = schema.encode(made_up_rows(schema, ROWS, seed + index)).astype(
                np.float32
            )
        outcome = (generator.random(ROWS) < 0.3).astype(np.float32)
        participants.append(
            make_client_data(name, features, outcome, seed=seed + index)
        )
    return participants


def _private_run(participants: list[ClientData], epsilon: float = BUDGET) -> Simulation:
    width = int(participants[0].train_x.shape[1])
    return Simulation(
        model_fn=lambda: TabularMLP(width, hidden=(8,)),
        clients=participants,
        plan=Plan(dp=LocalDPSGD()),
        policy=PrivacyPolicy(epsilon, DELTA),
        rounds=2,
        evaluate_every=0,
    )


def _installation() -> Check:
    found = (
        f'Python {platform.python_version()}, obscuradp {version("obscuradp")}, '
        f'torch {torch.__version__}, numpy {np.__version__}, '
        f'{os.cpu_count()} processor cores, no graphics card needed'
    )
    return Check('The installation is complete', sys.version_info >= (3, 11), found)


def _run_and_report(schema: TableSchema | None) -> Check:
    result = _private_run(_made_up_participants(schema)).run(seed=0)
    report = result.report
    if report is None:
        return Check(
            'A private run leaves a privacy report', False, 'the run left no report'
        )
    problems = verify_report(report.to_dict())
    passed = report.within_budget and not problems
    detail = (
        f'3 made-up participants, 2 rounds, budget {BUDGET:g}: spent {report.epsilon:.3f}, '
        + ('the report recomputes' if not problems else '; '.join(problems))
    )
    return Check(
        'A private run stays within its budget and its report recomputes',
        passed,
        detail,
    )


def _refusals() -> Check:
    """A ledger that holds a whole run's releases must refuse the same run a second time."""
    name = 'A spent budget refuses further releases'
    report = _private_run(_made_up_participants(None)).run(seed=0).report
    if report is None:
        return Check(name, False, 'the run left no report')
    policy = PrivacyPolicy(BUDGET, DELTA)
    ledger = PrivacyLedger(policy)
    scope = report.scopes[0]
    for event in scope.events:
        ledger.charge(scope.scope, event)
    try:
        ledger.plan(scope.scope, scope.events)
    except BudgetExceeded:
        return Check(
            name,
            True,
            f'after a run that spent {ledger.spent(scope.scope):.3f} of {BUDGET:g}, the same run '
            'again was refused before training',
        )
    return Check(name, False, 'a second run on a spent budget was not refused')


def _declaration(path: str) -> list[Check]:
    try:
        schema = load_schema(path)
    except (OSError, ValueError) as error:
        return [Check('The declaration of columns can be read', False, str(error))]
    encoded = schema.encode(made_up_rows(schema, ROWS, 0))
    inside = bool(np.all(encoded >= -1.0) and np.all(encoded <= 1.0))
    checks = [
        Check(
            'The declaration of columns can be read',
            True,
            f'{len(schema.features)} declared columns become {schema.width} numbers per row',
        ),
        Check(
            'Rows that follow the declaration stay inside the encoded range',
            inside,
            f'{ROWS} made-up rows, every number between -1 and 1'
            if inside
            else 'a number left',
        ),
    ]
    run = _run_and_report(schema)
    checks.append(
        Check(
            'A private run works on rows that follow the declaration',
            run.passed,
            run.detail,
        )
    )
    return checks


def _flower() -> Check | None:
    if importlib.util.find_spec('flwr') is None:
        return None
    from obscuradp.flower import telemetry_is_off

    off = telemetry_is_off()
    return Check(
        "Flower's usage reports are switched off",
        off,
        'off'
        if off
        else 'Flower would send usage figures; set FLWR_TELEMETRY_ENABLED=0',
    )


def run_doctor(bounds: str | None = None) -> list[Check]:
    """Every check, in order. Nothing here reads a real row."""
    steps: list[Callable[[], Check | None]] = [
        _installation,
        lambda: _run_and_report(None),
        _refusals,
        _flower,
    ]
    checks = [check for check in (step() for step in steps) if check is not None]
    if bounds is not None:
        checks.extend(_declaration(bounds))
    return checks


def report_lines(checks: list[Check]) -> list[str]:
    """The doctor's findings as lines of text."""
    lines = [
        f'{"ok    " if check.passed else "FAILED"}  {check.name}: {check.detail}'
        for check in checks
    ]
    failed = sum(not check.passed for check in checks)
    lines.append('')
    lines.append(
        'Every row used here was made up. No table was read, no file was written and no '
        'network connection was opened.'
    )
    lines.append(
        f'{len(checks)} checks, {failed} failed.'
        if failed
        else f'{len(checks)} checks, all in order. This says the setup works; it says nothing '
        'about how a model will do on real rows.'
    )
    return lines
