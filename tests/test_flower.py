# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The Flower adapter does what the simulator does, on machines of its own.

Both sides are driven inside one process through ``obscuradp.flower.LocalGrid``, so no
network connection is opened. The tests are skipped where Flower is not installed; the
"Flower adapter" job of the checks installs it.
"""

from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
import torch

import obscuradp as odp
from obscuradp.tables import ClientData, make_client_data

if importlib.util.find_spec('flwr') is None:
    pytest.skip(
        "the Flower adapter needs the optional extra 'flower'", allow_module_level=True
    )

from obscuradp import flower

SEED = 5
ROUNDS = 3


def model_fn() -> torch.nn.Module:
    return odp.models.TabularMLP(6, hidden=(8,))


@pytest.fixture(scope='module')
def tables() -> list[ClientData]:
    """Three made-up participants of different sizes, in the order of their names."""
    generator = np.random.default_rng(0)
    made = []
    for name, rows, seed in (('east', 300, 1), ('north', 420, 2), ('south', 260, 3)):
        features = generator.normal(size=(rows, 6)).astype(np.float32)
        labels = (features[:, 0] + 0.5 * generator.normal(size=rows) > 0.8).astype(
            np.float32
        )
        made.append(make_client_data(name, features, labels, seed=seed))
    return made


def settings_for(
    policy: odp.PrivacyPolicy | None,
    *,
    secure_noise: bool = False,
    rounds: int = ROUNDS,
) -> flower.RunSettings:
    plan = odp.Plan() if policy is not None else odp.Plan(dp=None)
    return flower.RunSettings(
        model_fn=model_fn,
        plan=plan,
        policy=policy,
        rounds=rounds,
        secure_noise=secure_noise,
    )


def grid_of(
    tables: list[ClientData], settings: flower.RunSettings, folder: Path | None = None
) -> tuple[flower.LocalGrid, list[flower.Participant]]:
    """The participants connect in another order than their names, as real ones would."""
    participants = [
        flower.Participant(
            table, settings, None if folder is None else folder / f'{table.name}.json'
        )
        for table in reversed(tables)
    ]
    return flower.LocalGrid(
        [flower.participant_app(one) for one in participants]
    ), participants


def same_state(first: odp.state.State, second: odp.state.State) -> bool:
    return set(first) == set(second) and all(
        torch.equal(first[key], second[key]) for key in first
    )


def test_the_report_and_the_model_equal_the_simulators(
    tables: list[ClientData],
) -> None:
    """The step's exit check: the same plan, budget and seed give the same privacy report."""
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    simulated = odp.Simulation(
        model_fn=model_fn,
        clients=tables,
        plan=odp.Plan(),
        policy=policy,
        rounds=ROUNDS,
        evaluate_every=0,
    ).run(seed=SEED)
    settings = settings_for(policy)
    grid, _ = grid_of(tables, settings)
    result = flower.Federation(settings).run(grid, seed=SEED)

    assert simulated.report is not None
    assert result.report is not None
    theirs = simulated.report.to_dict()
    ours = result.report.to_dict()
    # The one difference: the adapter says that the server put the report together.
    assert ours['caveats'] == [*theirs['caveats'], flower.ASSEMBLED_CAVEAT]
    ours['caveats'] = theirs['caveats']
    assert ours == theirs
    assert odp.verify_report(result.report.to_dict()) == []
    assert result.report.within_budget
    # Stronger than the report: with the noise drawn from the seed, the models are equal.
    assert same_state(result.state, simulated.state)
    assert dict(result.participants) == {table.name: table.n_train for table in tables}
    assert result.rounds == ROUNDS


def test_a_run_without_protection_equals_the_simulators_and_has_no_report(
    tables: list[ClientData],
) -> None:
    simulated = odp.Simulation(
        model_fn=model_fn,
        clients=tables,
        plan=odp.Plan(dp=None),
        policy=None,
        rounds=ROUNDS,
        evaluate_every=0,
    ).run(seed=SEED)
    settings = settings_for(None)
    grid, participants = grid_of(tables, settings)
    result = flower.Federation(settings).run(grid, seed=SEED)
    assert result.report is None
    assert same_state(result.state, simulated.state)
    assert all(one.ledger is None for one in participants)


def test_real_noise_is_the_default_and_the_report_does_not_mention_a_seed(
    tables: list[ClientData],
) -> None:
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    settings = flower.RunSettings(
        model_fn=model_fn, plan=odp.Plan(), policy=policy, rounds=2
    )
    assert settings.secure_noise is True
    grid, _ = grid_of(tables, settings)
    first = flower.Federation(settings).run(grid, seed=SEED)
    grid, _ = grid_of(tables, settings)
    second = flower.Federation(settings).run(grid, seed=SEED)
    assert first.report is not None
    assert not any('seed' in text for text in first.report.to_dict()['caveats'])
    # Noise from the operating system: the same seed does not give the same model twice.
    assert not same_state(first.state, second.state)


def test_a_ledger_file_refuses_a_second_run_on_a_spent_budget(
    tables: list[ClientData], tmp_path: Path
) -> None:
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    settings = settings_for(policy)
    grid, participants = grid_of(tables, settings, tmp_path)
    flower.Federation(settings).run(grid, seed=SEED)
    for one in participants:
        stored = json.loads((tmp_path / f'{one.name}.json').read_text(encoding='utf-8'))
        assert list(stored['scopes']) == [one.name]
        assert one.ledger is not None
        assert one.ledger.spent(one.name) <= policy.epsilon
    # The programs are started again with the same files: the budget is already spent.
    with pytest.raises(odp.BudgetExceeded):
        flower.Participant(tables[0], settings, tmp_path / f'{tables[0].name}.json')
    # A ledger cannot be given a larger budget by starting again with another policy.
    larger = settings_for(odp.PrivacyPolicy(40.0, 1e-4))
    with pytest.raises(ValueError, match='another policy'):
        flower.Participant(tables[0], larger, tmp_path / f'{tables[0].name}.json')


def test_a_ledger_is_written_before_an_update_leaves(
    tables: list[ClientData], tmp_path: Path
) -> None:
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    settings = settings_for(policy)
    path = tmp_path / 'east.json'
    participant = flower.Participant(tables[0], settings, path)
    assert not path.exists()
    torch.manual_seed(0)
    start = odp.state.get_state(model_fn())
    participant.train(start, 0, 0, SEED)
    stored = json.loads(path.read_text(encoding='utf-8'))
    assert stored['scopes']['east'] == participant.spent()
    assert participant.spent()[0]['steps'] > 0
    # A round is trained once: the same round again is refused and nothing more is spent.
    before = participant.spent()
    with pytest.raises(ValueError, match='a round is trained once'):
        participant.train(start, 0, 0, SEED)
    assert participant.spent() == before


def test_the_server_refuses_participants_with_other_settings(
    tables: list[ClientData],
) -> None:
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    settings = settings_for(policy)
    looser = settings_for(odp.PrivacyPolicy(8.0, 1e-4))
    apps = [
        flower.participant_app(flower.Participant(tables[0], settings)),
        flower.participant_app(flower.Participant(tables[1], looser)),
        flower.participant_app(flower.Participant(tables[2], settings)),
    ]
    with pytest.raises(flower.FederationError, match=r'other settings.*: north'):
        flower.Federation(settings).run(flower.LocalGrid(apps), seed=SEED)
    with pytest.raises(flower.FederationError, match='no participant is connected'):
        flower.Federation(settings).run(flower.LocalGrid([]), seed=SEED)
    twice = [
        flower.participant_app(flower.Participant(tables[0], settings))
        for _ in range(2)
    ]
    with pytest.raises(flower.FederationError, match='same name'):
        flower.Federation(settings).run(flower.LocalGrid(twice), seed=SEED)


def test_a_round_fails_when_a_participant_cannot_answer(
    tables: list[ClientData],
) -> None:
    policy = odp.PrivacyPolicy(4.0, 1e-4)
    settings = settings_for(policy)
    grid, participants = grid_of(tables, settings)
    # One participant has already trained round 0 elsewhere; it refuses to do so again.
    torch.manual_seed(0)
    by_name = {one.name: one for one in participants}
    by_name['north'].train(odp.state.get_state(model_fn()), 0, 1, SEED)
    with pytest.raises(
        flower.FederationError, match=r'round 0 failed: north \(ValueError'
    ):
        flower.Federation(settings).run(grid, seed=SEED)
    # Those who sent an update in the failed round have it on their ledgers.
    assert by_name['east'].spent()
    assert by_name['south'].spent()


@pytest.mark.parametrize(
    ('plan', 'words'),
    [
        (
            odp.Plan(
                dp=odp.DistributedDPSGD(max_colluding=1),
                secure_sum=odp.PairwiseMasking(),
            ),
            'DistributedDPSGD cannot be run through Flower',
        ),
        (odp.Plan(dp=odp.CentralDPSGD()), 'CentralDPSGD cannot be run through Flower'),
        (
            odp.Plan(dp=odp.LocalDPSGD(), secure_sum=odp.PairwiseMasking()),
            'secure sum cannot be run through Flower',
        ),
    ],
)
def test_plans_that_need_checked_keys_are_refused(plan: odp.Plan, words: str) -> None:
    with pytest.raises(ValueError, match=words):
        flower.RunSettings(
            model_fn=model_fn, plan=plan, policy=odp.PrivacyPolicy(4.0, 1e-4), rounds=2
        )


def test_flowers_usage_reports_are_switched_off() -> None:
    """The library promises to send nothing anywhere; Flower reports usage unless told not to."""
    assert flower.telemetry_is_off()
    assert os.environ[flower.TELEMETRY_VARIABLE] == '0'
    # Also when Flower was loaded first, with its reports left on.
    script = (
        'import os, sys\n'
        "os.environ.pop('FLWR_TELEMETRY_ENABLED', None)\n"
        'import warnings\n'
        "warnings.simplefilter('ignore')\n"
        'import flwr\n'
        'import obscuradp.flower as adapter\n'
        'import flwr.supercore.telemetry as reports\n'
        "assert reports.FLWR_TELEMETRY_ENABLED == '0', reports.FLWR_TELEMETRY_ENABLED\n"
        'assert adapter.telemetry_is_off()\n'
        "print('off')\n"
    )
    done = subprocess.run(
        [sys.executable, '-c', script],
        capture_output=True,
        text=True,
        check=False,
        timeout=300,
    )
    assert done.stdout.strip() == 'off', done.stderr
