# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Turning a list of events into a privacy budget, three independent ways.

- **PLD** (privacy loss distributions, from Google's ``dp-accounting``) is the tight one and
  the one the library calibrates noise with. It can report an upper estimate (never below the
  truth, up to its discretization) and a lower estimate.
- **RDP** (Renyi differential privacy, the older method Opacus uses by default) is always an
  upper limit, and a looser one. It serves as an independent cross-check.
- For plain Gaussian noise without subsampling the exact answer is known (see ``analytic``).

Whole-number (Skellam) noise is the exception: only its Renyi curve is proven (see
``skellam``), so for releases with that noise every function here falls back on the RDP
method. ``epsilon_pld`` then returns the RDP limit as its upper figure, and as its lower
figure what Gaussian noise of the same size would cost by the PLD method, which serves as a
reference and as a check (it must not be above the upper figure).

All functions use the add-or-remove-one-record neighbouring relation.
"""

from __future__ import annotations

import logging
import math
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from functools import lru_cache
from typing import Any

from obscuradp.accounting.events import (
    Event,
    GaussianEvent,
    SkellamEvent,
    SubsampledGaussianEvent,
    merge_events,
)
from obscuradp.accounting.skellam import ORDERS, skellam_rdp

# Grid spacing of the PLD accountant for the upper estimate. Smaller is tighter and slower.
DISCRETIZATION = 1e-4
# The lower estimate uses a cruder algorithm whose error grows with the number of repetitions,
# so its grid is refined as the run gets longer (bounded so that it stays fast).
_LOWER_ERROR_BUDGET = 0.05
_FINEST_DISCRETIZATION = 2e-6
# Budgets above this are reported as infinite: they promise nothing and cost gigabytes to compute.
MEANINGLESS_EPSILON = 200.0


class _RoutineMessages(logging.Filter):
    """Drops what dp-accounting logs below the level of an error, and nothing else."""

    def filter(self, record: logging.LogRecord) -> bool:
        routine = record.levelno < logging.ERROR and 'dp_accounting' in record.pathname
        return not routine


_ROUTINE_MESSAGES = _RoutineMessages()


@contextmanager
def _quiet_library_logging() -> Iterator[None]:
    """dp-accounting reports routine choices through the root logger; keep them out of user logs.

    Only records that come from dp-accounting's own files are dropped. The level of the
    root logger is never changed, so a program's own log lines pass at all times, also
    those of another thread while an accountant is at work.
    """
    for name in (None, 'absl'):
        logger = logging.getLogger(name)
        if _ROUTINE_MESSAGES not in logger.filters:
            logger.addFilter(_ROUTINE_MESSAGES)
    yield


def _event_parts(event: Event) -> tuple[float, float, int]:
    if isinstance(event, SubsampledGaussianEvent):
        return event.noise_multiplier, event.sampling_rate, event.steps
    if isinstance(event, GaussianEvent):
        return event.noise_multiplier, 1.0, event.count
    raise TypeError(f'unsupported event type {type(event).__name__}')


def has_skellam(events: Sequence[Event]) -> bool:
    """True if any of ``events`` uses whole-number noise, which only the RDP method covers."""
    return any(isinstance(event, SkellamEvent) for event in events)


def _as_gaussian(events: Sequence[Event]) -> tuple[Event, ...]:
    """Every whole-number release replaced by Gaussian noise of the same size."""
    return merge_events(
        GaussianEvent(event.noise_multiplier, event.count)
        if isinstance(event, SkellamEvent)
        else event
        for event in events
    )


@lru_cache(maxsize=256)
def _pld_single(
    noise_multiplier: float,
    sampling_rate: float,
    repetitions: int,
    pessimistic: bool,
    interval: float,
) -> Any:
    from dp_accounting.pld import privacy_loss_distribution as pldlib

    with _quiet_library_logging():
        base = pldlib.from_gaussian_mechanism(
            standard_deviation=noise_multiplier,
            sensitivity=1.0,
            pessimistic_estimate=pessimistic,
            value_discretization_interval=interval,
            sampling_prob=sampling_rate,
            use_connect_dots=pessimistic,
        )
        return base.self_compose(repetitions) if repetitions > 1 else base


def _interval(merged: Sequence[Event], pessimistic: bool) -> float:
    if pessimistic:
        return DISCRETIZATION
    repetitions = sum(event.repetitions for event in merged)
    return min(
        DISCRETIZATION,
        max(_FINEST_DISCRETIZATION, _LOWER_ERROR_BUDGET / max(1, repetitions)),
    )


def _pld(events: Sequence[Event], pessimistic: bool) -> Any:
    merged = merge_events(events)
    if not merged:
        return None
    interval = _interval(merged, pessimistic)
    with _quiet_library_logging():
        total = None
        for event in merged:
            sigma, rate, repetitions = _event_parts(event)
            part = _pld_single(sigma, rate, repetitions, pessimistic, interval)
            total = part if total is None else total.compose(part)
        return total


def epsilon_pld(
    events: Sequence[Event], delta: float, *, pessimistic: bool = True
) -> float:
    """Budget of ``events`` at ``delta`` by privacy loss distributions.

    With ``pessimistic=True`` (the default, used for all guarantees) the result errs on the
    high side. With ``pessimistic=False`` it errs on the low side; the truth lies between.
    """
    _check_delta(delta)
    merged = merge_events(events)
    if not merged:
        return 0.0
    if has_skellam(merged):
        if pessimistic:
            return _epsilon_rdp(merged, delta)
        return _epsilon_pld(_as_gaussian(merged), delta, False)
    return _epsilon_pld(merged, delta, pessimistic)


@lru_cache(maxsize=1024)
def _epsilon_pld(merged: tuple[Event, ...], delta: float, pessimistic: bool) -> float:
    """Cached by the merged releases: many participants and rounds repeat the same settings."""
    if _beyond_meaning(merged, delta):
        return math.inf
    total = _pld(merged, pessimistic)
    with _quiet_library_logging():
        return float(total.get_epsilon_for_delta(delta))


def delta_pld(
    events: Sequence[Event], epsilon: float, *, pessimistic: bool = True
) -> float:
    """$\\delta$ of ``events`` at a given $\\varepsilon$ by privacy loss distributions."""
    if epsilon < 0:
        raise ValueError('epsilon must not be negative')
    merged = merge_events(events)
    if not merged:
        return 0.0
    if has_skellam(merged):
        if not pessimistic:
            return delta_pld(_as_gaussian(merged), epsilon, pessimistic=False)
        return _delta_rdp(merged, epsilon)
    if _beyond_meaning(events, 1e-5):
        return 1.0
    total = _pld(events, pessimistic)
    with _quiet_library_logging():
        return float(total.get_delta_for_epsilon(epsilon))


def _beyond_meaning(events: Sequence[Event], delta: float) -> bool:
    """True if the budget is so large that it protects nothing and is costly to compute exactly.

    The PLD accountant needs memory in proportion to the size of the budget. A run whose RDP
    limit is above ``MEANINGLESS_EPSILON`` is reported as unbounded without running it.

    For one kind of release the RDP limit only falls as the noise grows. An answer for one
    noise level therefore settles the question for every larger level (if it was within the
    limit) or every smaller one (if it was beyond), and the search for a noise level, which
    asks about many levels close together, computes the RDP limit once instead of every time.
    """
    merged = merge_events(events)
    if len(merged) != 1 or isinstance(merged[0], SkellamEvent):
        return epsilon_rdp(merged, delta) > MEANINGLESS_EPSILON
    sigma, rate, repetitions = _event_parts(merged[0])
    known = _GUARD_KNOWN.setdefault((rate, repetitions, delta), [0.0, math.inf])
    if sigma <= known[0]:
        return True
    if sigma >= known[1]:
        return False
    beyond = epsilon_rdp(merged, delta) > MEANINGLESS_EPSILON
    _note_guard(merged, delta, beyond)
    return beyond


# For releases of one kind (sampling rate, repetitions, delta): the largest noise level known
# to be beyond ``MEANINGLESS_EPSILON`` and the smallest one known to be within it.
_GUARD_KNOWN: dict[tuple[float, int, float], list[float]] = {}
_GUARD_KINDS = 4096


def _note_guard(merged: Sequence[Event], delta: float, beyond: bool) -> None:
    """Remember on which side of ``MEANINGLESS_EPSILON`` a single kind of release fell."""
    if len(merged) != 1 or isinstance(merged[0], SkellamEvent):
        return
    if len(_GUARD_KNOWN) >= _GUARD_KINDS:
        _GUARD_KNOWN.clear()
    sigma, rate, repetitions = _event_parts(merged[0])
    known = _GUARD_KNOWN.setdefault((rate, repetitions, delta), [0.0, math.inf])
    if beyond:
        known[0] = max(known[0], sigma)
    else:
        known[1] = min(known[1], sigma)


def epsilon_rdp(events: Sequence[Event], delta: float) -> float:
    """Budget of ``events`` at ``delta`` by Renyi differential privacy (an upper limit)."""
    _check_delta(delta)
    merged = merge_events(events)
    if not merged:
        return 0.0
    value = _epsilon_rdp(merged, delta)
    _note_guard(merged, delta, value > MEANINGLESS_EPSILON)
    return value


def _rdp_curve(merged: Sequence[Event]) -> tuple[list[float], list[float]]:
    """Orders and summed Renyi divergences of releases that include whole-number noise."""
    import dp_accounting as dpa
    from dp_accounting import rdp

    orders = [float(order) for order in ORDERS]
    total = [0.0] * len(ORDERS)
    with _quiet_library_logging():
        accountant = rdp.RdpAccountant(orders=orders)
        for event in merged:
            if isinstance(event, SkellamEvent):
                for index, order in enumerate(ORDERS):
                    total[index] += event.count * skellam_rdp(
                        order,
                        event.variance,
                        event.l2_sensitivity,
                        event.l1_sensitivity,
                    )
                continue
            sigma, rate, repetitions = _event_parts(event)
            base: Any = dpa.GaussianDpEvent(sigma)
            if rate < 1.0:
                base = dpa.PoissonSampledDpEvent(rate, base)
            accountant.compose(dpa.SelfComposedDpEvent(base, repetitions))
        others = [float(value) for value in accountant.rdp]
    return orders, [a + b for a, b in zip(total, others, strict=True)]


@lru_cache(maxsize=1024)
def _delta_rdp(merged: tuple[Event, ...], epsilon: float) -> float:
    from dp_accounting import rdp

    orders, curve = _rdp_curve(merged)
    with _quiet_library_logging():
        value = float(
            rdp.rdp_privacy_accountant.compute_delta(orders, curve, epsilon)[0]
        )
    return 1.0 if math.isnan(value) else min(1.0, value)


@lru_cache(maxsize=1024)
def _epsilon_rdp(merged: tuple[Event, ...], delta: float) -> float:
    import dp_accounting as dpa
    from dp_accounting import rdp

    if has_skellam(merged):
        orders, curve = _rdp_curve(merged)
        with _quiet_library_logging():
            value = float(rdp.compute_epsilon(orders, curve, delta)[0])
        return math.inf if math.isnan(value) else value
    with _quiet_library_logging():
        accountant = rdp.RdpAccountant()
        for event in merged:
            sigma, rate, repetitions = _event_parts(event)
            base: Any = dpa.GaussianDpEvent(sigma)
            if rate < 1.0:
                base = dpa.PoissonSampledDpEvent(rate, base)
            accountant.compose(dpa.SelfComposedDpEvent(base, repetitions))
        value = float(accountant.get_epsilon(delta))
    return math.inf if math.isnan(value) else value


def attacker_advantage_ceiling(events: Sequence[Event]) -> float:
    """Largest advantage any attacker can have against exactly these events.

    Advantage is the true-positive rate minus the false-positive rate when guessing whether a
    record was used. For a set of noise mechanisms the best possible attacker reaches the
    total variation distance, which is $\\delta$ at $\\varepsilon = 0$. This is tighter than
    the general ceiling that holds for any mechanism with the same budget.
    """
    return delta_pld(events, 0.0, pessimistic=True)


def general_advantage_ceiling(epsilon: float, delta: float) -> float:
    """Largest advantage any attacker can have against ANY mechanism with this budget.

    $(e^{\\varepsilon} - 1 + 2\\delta) / (e^{\\varepsilon} + 1)$, capped at 1.
    """
    if epsilon < 0:
        raise ValueError('epsilon must not be negative')
    if not 0.0 <= delta <= 1.0:
        raise ValueError('delta must be in [0, 1]')
    if epsilon > 700.0:
        return 1.0
    grown = math.exp(epsilon)
    return min(1.0, (grown - 1.0 + 2.0 * delta) / (grown + 1.0))


def _check_delta(delta: float) -> None:
    if not 0.0 < delta < 1.0:
        raise ValueError('delta must be in (0, 1)')
