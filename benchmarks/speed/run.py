# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Measure how long the library's main operations take on made-up data.

    python -m benchmarks.speed.run --label NAME    (writes benchmarks/results/speed/NAME.json)

Every case runs on random numbers from a fixed seed, so no dataset is needed. The times
depend on the machine; what can be compared is two labels measured on the same machine, one
after the other. Beside each time the result keeps the numbers the case computed (the noise
levels, a fingerprint of the trained model), so that a change that makes a case faster can
be shown to have left its results exactly as they were.

The cases:

- ``calibration``: the search for the noise level of four participants (the sizes of
  reference table 1 in ``docs/KPI_MAPPING.md``), starting with nothing remembered.
- ``private_step``: one private training step (per-record gradients, clipping, noise) for
  logistic regression and for two networks.
- ``integer_step``: one participant's message with whole-number noise.
- ``first_run`` and ``second_run``: the README's first example, as a new program pays for
  it and again once the noise levels are remembered.
- ``shared_noise_run``: twelve rounds with shared noise through the secure sum.
- ``report_verify``: recomputing the total of a stored privacy report.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import statistics
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

import numpy as np
import torch

import obscuradp as odp
from obscuradp.accounting import accountants, calibrate
from obscuradp.client.trainer import integer_sum_step
from obscuradp.ledger import PrivacyLedger
from obscuradp.mechanisms.dpsgd import private_gradient
from obscuradp.mechanisms.skellam import plan_integer_step
from obscuradp.models import TabularMLP
from obscuradp.report import verify_report
from obscuradp.results import make_result

RESULTS = Path(__file__).resolve().parents[1] / 'results' / 'speed'
SEED = 0
# (sampling rate, steps) of the four participants of reference table 1, at a budget of 1.
CALIBRATION_CASES = ((0.1455, 420), (0.0814, 740), (0.0129, 4660), (0.0469, 1300))
STEP_MODELS: dict[str, tuple[int, tuple[int, ...]]] = {
    'logistic, 20 columns': (20, ()),
    'network 20-64-32': (20, (64, 32)),
    'network 100-256-128': (100, (256, 128)),
}
STEP_BATCH = 256


def forget_accounting() -> None:
    """Empty every in-process store of the accountants, as in a program that just started."""
    for module in (accountants, calibrate):
        for value in vars(module).values():
            clear = getattr(value, 'cache_clear', None)
            if callable(clear):
                clear()
    known = getattr(accountants, '_GUARD_KNOWN', None)
    if known is not None:
        known.clear()


def fingerprint(state: Any) -> str:
    """A short fingerprint of a model's weights, equal only for identical numbers."""
    digest = hashlib.sha256()
    for name in sorted(state):
        digest.update(name.encode())
        digest.update(np.ascontiguousarray(np.asarray(state[name])).tobytes())
    return digest.hexdigest()[:16]


def made_up_clients(sizes: tuple[int, ...]) -> list[odp.tables.ClientData]:
    rng = np.random.default_rng(SEED)
    clients = []
    for index, rows in enumerate(sizes):
        x = rng.normal(size=(rows, 6)).astype(np.float32)
        noise = rng.normal(scale=0.5, size=rows)
        y = (x[:, 0] + 0.6 * x[:, 1] + noise > 1.0).astype(np.float32)
        clients.append(
            odp.tables.make_client_data(f'site-{index}', x, y, seed=SEED + index)
        )
    return clients


def timed(action: Callable[[], Any]) -> tuple[float, Any]:
    started = time.perf_counter()
    value = action()
    return time.perf_counter() - started, value


def case_calibration() -> dict[str, Any]:
    forget_accounting()
    levels = []
    started = time.perf_counter()
    for rate, steps in CALIBRATION_CASES:
        found = calibrate.calibrate_noise_multiplier(1.0, 1e-5, rate, steps)
        levels.append([found.noise_multiplier, found.epsilon])
    return {'seconds': time.perf_counter() - started, 'noise_levels': levels}


def case_private_step(repeats: int) -> dict[str, Any]:
    out: dict[str, Any] = {}
    loss = torch.nn.BCEWithLogitsLoss(reduction='none')
    for name, (columns, hidden) in STEP_MODELS.items():
        torch.manual_seed(SEED)
        model = TabularMLP(columns, hidden=hidden, probability_output=False)
        generator = torch.Generator().manual_seed(SEED)
        x = torch.randn(STEP_BATCH, columns, generator=generator)
        y = (torch.rand(STEP_BATCH, generator=generator) < 0.3).float()
        times = []
        gradient: dict[str, torch.Tensor] = {}
        for _ in range(repeats + 3):
            started = time.perf_counter()
            gradient = private_gradient(
                model,
                loss,
                x,
                y,
                clip_norm=1.0,
                noise_multiplier=1.0,
                expected_batch_size=float(STEP_BATCH),
                generator=generator,
            )
            times.append(time.perf_counter() - started)
        out[name] = {
            # The first three calls warm the machine up and are not counted.
            'milliseconds': 1000.0 * statistics.median(times[3:]),
            'fingerprint': fingerprint(
                {key: value.numpy() for key, value in gradient.items()}
            ),
        }
    return out


def case_integer_step(repeats: int) -> dict[str, Any]:
    torch.manual_seed(SEED)
    model = TabularMLP(20, hidden=(64, 32), probability_output=False)
    generator = torch.Generator().manual_seed(SEED)
    rows = 2000
    x = torch.randn(rows, 20, generator=generator)
    y = (torch.rand(rows, generator=generator) < 0.3).float()
    dimension = sum(int(value.numel()) for value in model.parameters())
    step = plan_integer_step(dimension)
    variance = (4.0 * step.l2_sensitivity) ** 2
    rounding = np.random.default_rng(SEED)
    noise = np.random.default_rng(SEED + 1)
    times = []
    message = np.zeros(0, dtype=np.int64)
    for _ in range(repeats + 1):
        ledger = PrivacyLedger(odp.PrivacyPolicy(epsilon=50.0, delta=1e-5))
        seconds, message = timed(
            lambda ledger=ledger: integer_sum_step(
                model,
                x,
                y,
                loss_fn=torch.nn.BCEWithLogitsLoss(reduction='none'),
                ledger=ledger,
                scope='site',
                clip_norm=1.0,
                step=step,
                variance=variance,
                share_variance=variance / 4.0,
                rounding_generator=rounding,
                noise_generator=noise,
            )
        )
        times.append(seconds)
    return {
        'milliseconds': 1000.0 * statistics.median(times[1:]),
        'fingerprint': fingerprint({'message': message}),
    }


def first_example() -> odp.Simulation:
    return odp.Simulation(
        model_fn=lambda: TabularMLP(6, hidden=(16,)),
        clients=made_up_clients((900, 600, 400)),
        plan=odp.Plan(
            dp=odp.LocalDPSGD(clip_norm=1.0),
            imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),
        ),
        policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
        rounds=5,
        learning_rate=0.1,
    )


def shared_noise_example() -> odp.Simulation:
    return odp.Simulation(
        model_fn=lambda: TabularMLP(6, hidden=(16,)),
        clients=made_up_clients((900, 700, 600, 500, 400)),
        plan=odp.Plan(
            dp=odp.DistributedDPSGD(max_colluding=1, clip_norm=1.0),
            secure_sum=odp.PairwiseMasking(),
            imbalance=odp.imbalance.ClassWeighted(positive_prior=0.2),
        ),
        policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
        rounds=12,
        batch_size=190,
        learning_rate=0.5,
    )


def case_run(build: Callable[[], odp.Simulation], fresh: bool) -> dict[str, Any]:
    if fresh:
        forget_accounting()
    seconds, result = timed(lambda: build().run(seed=SEED))
    return {
        'seconds': seconds,
        'fingerprint': fingerprint(result.state),
        'noise_levels': sorted(result.noise_multipliers.values()),
    }


def case_report_verify() -> dict[str, Any]:
    result = first_example().run(seed=SEED)
    assert result.report is not None
    stored = result.report.to_dict()
    forget_accounting()
    seconds, verdict = timed(lambda: verify_report(stored))
    return {'seconds': seconds, 'problems': len(verdict)}


def measure(quick: bool = False) -> dict[str, Any]:
    """Run every case once and return its times and what it computed."""
    repeats = 5 if quick else 60
    torch.set_num_threads(1)
    data: dict[str, Any] = {}
    data['calibration'] = case_calibration()
    data['private_step'] = case_private_step(repeats)
    data['integer_step'] = case_integer_step(max(2, repeats // 6))
    data['first_run'] = case_run(first_example, fresh=True)
    data['second_run'] = case_run(first_example, fresh=False)
    data['shared_noise_run'] = case_run(shared_noise_example, fresh=True)
    data['report_verify'] = case_report_verify()
    return data


def lines(data: dict[str, Any]) -> list[str]:
    """The measured times as lines of text."""
    out = [f'calibration of four participants: {data["calibration"]["seconds"]:.2f} s']
    for name, entry in data['private_step'].items():
        out.append(f'private step, {name}: {entry["milliseconds"]:.2f} ms')
    out.append(f'whole-number message: {data["integer_step"]["milliseconds"]:.1f} ms')
    for key, words in (
        ('first_run', 'first example, new program'),
        ('second_run', 'first example, again'),
        ('shared_noise_run', 'shared noise, twelve rounds'),
        ('report_verify', 'recomputing a report'),
    ):
        out.append(f'{words}: {data[key]["seconds"]:.2f} s')
    return out


ROWS: tuple[tuple[str, tuple[str, ...], str], ...] = (
    ('Finding the noise levels of four participants', ('calibration', 'seconds'), 's'),
    *(
        (f'One private step, {name}', ('private_step', name, 'milliseconds'), 'ms')
        for name in STEP_MODELS
    ),
    ('One message with whole-number noise', ('integer_step', 'milliseconds'), 'ms'),
    ('The first example in a new program', ('first_run', 'seconds'), 's'),
    ('The first example again', ('second_run', 'seconds'), 's'),
    ('Shared noise, twelve rounds', ('shared_noise_run', 'seconds'), 's'),
    ('Recomputing a stored report', ('report_verify', 'seconds'), 's'),
)


def table(before: dict[str, Any], after: dict[str, Any]) -> str:
    """A Markdown table of two stored results, the earlier one first."""
    out = ['| What | Before | After | Time left |', '|---|---|---|---|']
    for words, keys, unit in ROWS:
        values = []
        for data in (before, after):
            value: Any = data
            for key in keys:
                value = value[key]
            values.append(float(value))
        digits = 1 if unit == 'ms' and values[0] >= 100 else 2
        out.append(
            f'| {words} | {values[0]:.{digits}f} {unit} | {values[1]:.{digits}f} {unit} '
            f'| {100.0 * values[1] / values[0]:.0f}% |'
        )
    return '\n'.join(out) + '\n'


def stored_table(first: str = 'before', second: str = 'after') -> str:
    """The table of two result files under ``benchmarks/results/speed``."""
    data = [
        json.loads((RESULTS / f'{label}.json').read_text())['data']
        for label in (first, second)
    ]
    return table(data[0], data[1])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--label', help='name of the result file')
    parser.add_argument(
        '--table', action='store_true', help='print the table of "before" and "after"'
    )
    parser.add_argument('--quick', action='store_true', help='few repeats, for a try')
    arguments = parser.parse_args()
    if arguments.table:
        print(stored_table(), end='')
        return
    if not arguments.label:
        parser.error('--label is required unless --table is given')
    data = measure(quick=arguments.quick)
    record = make_result(
        kind='speed',
        config={'quick': arguments.quick, 'threads': 1, 'step_batch': STEP_BATCH},
        seeds=[SEED],
        data=data,
        directory=str(Path(__file__).resolve().parents[2]),
    )
    RESULTS.mkdir(parents=True, exist_ok=True)
    path = RESULTS / f'{arguments.label}.json'
    path.write_text(json.dumps(record, indent=1, sort_keys=True) + '\n')
    print('\n'.join(lines(data)))
    print(f'written to {path}')


if __name__ == '__main__':
    main()
