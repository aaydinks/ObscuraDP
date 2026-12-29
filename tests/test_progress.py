# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Progress during a run: log lines, the hook, and a root logger that is left alone."""

from __future__ import annotations

import logging
from typing import Any

import numpy as np
import pytest

import obscuradp as odp
from obscuradp.accounting import accountants
from obscuradp.accounting.events import SubsampledGaussianEvent
from obscuradp.models import TabularMLP


def _clients() -> list[odp.tables.ClientData]:
    rng = np.random.default_rng(0)
    clients = []
    for index, rows in enumerate([300, 200]):
        x = rng.normal(size=(rows, 4)).astype(np.float32)
        y = (x[:, 0] > 0.5).astype(np.float32)
        clients.append(odp.tables.make_client_data(f'site-{index}', x, y, seed=index))
    return clients


def _simulation(private: bool, **settings: Any) -> odp.Simulation:
    return odp.Simulation(
        model_fn=lambda: TabularMLP(4, hidden=()),
        clients=_clients(),
        plan=odp.Plan(dp=odp.LocalDPSGD() if private else None),
        policy=odp.PrivacyPolicy(epsilon=8.0, delta=1e-4) if private else None,
        rounds=4,
        **settings,
    )


@pytest.mark.parametrize('private', [False, True])
def test_the_hook_gets_every_history_entry_and_changes_nothing(private: bool) -> None:
    seen: list[dict[str, Any]] = []
    quiet = _simulation(private, evaluate_every=2).run(seed=3)
    watched = _simulation(private, evaluate_every=2).run(seed=3, progress=seen.append)

    assert [entry['round'] for entry in seen] == [2, 4]
    assert seen == list(watched.history)
    assert watched.history == quiet.history
    assert watched.test == quiet.test
    for name, value in quiet.state.items():
        np.testing.assert_array_equal(watched.state[name], value)


def test_the_hook_cannot_change_the_history() -> None:
    def spoil(entry: Any) -> None:
        entry['round'] = -1

    result = _simulation(False).run(seed=0, progress=spoil)
    assert [entry['round'] for entry in result.history] == [1, 2, 3, 4]


def test_shared_noise_rounds_reach_the_hook() -> None:
    seen: list[Any] = []
    simulation = odp.Simulation(
        model_fn=lambda: TabularMLP(4, hidden=()),
        clients=_three_clients(),
        plan=odp.Plan(
            dp=odp.DistributedDPSGD(max_colluding=0),
            secure_sum=odp.PairwiseMasking(),
        ),
        policy=odp.PrivacyPolicy(epsilon=8.0, delta=1e-4),
        rounds=3,
        batch_size=100,
    )
    result = simulation.run(seed=1, progress=seen.append)
    assert seen == list(result.history)
    assert len(seen) == 3


def _three_clients() -> list[odp.tables.ClientData]:
    rng = np.random.default_rng(1)
    clients = []
    for index in range(3):
        x = rng.normal(size=(200, 4)).astype(np.float32)
        y = (x[:, 0] > 0.5).astype(np.float32)
        clients.append(odp.tables.make_client_data(f'site-{index}', x, y, seed=index))
    return clients


def test_a_run_logs_its_progress_under_the_library_name(
    caplog: pytest.LogCaptureFixture,
) -> None:
    with caplog.at_level(logging.INFO, logger='obscuradp'):
        _simulation(True, evaluate_every=2).run(seed=0)
    lines = [record.getMessage() for record in caplog.records]
    assert all(record.name.startswith('obscuradp') for record in caplog.records)
    assert lines[0].startswith('run started: 2 participants, 4 rounds, LocalDPSGD')
    assert any(
        line.startswith('noise levels for a total budget of 8') for line in lines
    )
    assert sum(line.startswith('round ') for line in lines) == 2
    assert lines[-1].startswith('run finished in ')


def test_the_library_is_silent_unless_asked(capsys: pytest.CaptureFixture[str]) -> None:
    _simulation(False).run(seed=0)
    captured = capsys.readouterr()
    assert captured.out == ''
    assert captured.err == ''
    handlers = logging.getLogger('obscuradp').handlers
    assert any(isinstance(handler, logging.NullHandler) for handler in handlers)


def test_the_accountant_leaves_the_root_logger_level_alone() -> None:
    root = logging.getLogger()
    before = root.level
    levels = []

    class Watch(logging.Filter):
        def filter(self, record: logging.LogRecord) -> bool:
            levels.append(root.level)
            return True

    watch = Watch()
    root.addFilter(watch)
    root.setLevel(logging.INFO)
    try:
        with accountants._quiet_library_logging():
            # A program's own line, written while an accountant is at work, still passes.
            assert root.isEnabledFor(logging.INFO)
            logging.getLogger().info('a line of the program itself')
        accountants.epsilon_rdp([SubsampledGaussianEvent(1.3, 0.02, 7)], 1e-5)
        assert root.level == logging.INFO
    finally:
        root.removeFilter(watch)
        root.setLevel(before)
    assert levels == [logging.INFO]


def test_routine_messages_of_the_accounting_library_are_dropped() -> None:
    routine = logging.LogRecord(
        'absl', logging.WARNING, '/x/dp_accounting/rdp/a.py', 1, 'routine', None, None
    )
    serious = logging.LogRecord(
        'absl', logging.ERROR, '/x/dp_accounting/rdp/a.py', 1, 'serious', None, None
    )
    other = logging.LogRecord(
        'root', logging.WARNING, '/x/program.py', 1, 'other', None, None
    )
    keep = accountants._ROUTINE_MESSAGES.filter
    assert not keep(routine)
    assert keep(serious)
    assert keep(other)
