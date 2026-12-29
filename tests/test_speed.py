# SPDX-FileCopyrightText: 2026 Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The shortcuts that save time give the same numbers, and the speed benchmark runs."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

import pytest
import torch

from obscuradp.accounting import accountants
from obscuradp.accounting.calibrate import calibrate_noise_multiplier
from obscuradp.accounting.events import GaussianEvent, SubsampledGaussianEvent
from obscuradp.mechanisms.dpsgd import (
    _clipped_sum,
    _HandedOver,
    clipped_records,
    clipped_sum,
    record_norms,
)

ROOT = Path(__file__).resolve().parents[1]

if not (ROOT / 'benchmarks' / 'speed' / 'run.py').is_file():
    pytest.skip(
        'the benchmark scripts are not part of this installation',
        allow_module_level=True,
    )

sys.path.insert(0, str(ROOT))

from benchmarks.speed import run as speed  # noqa: E402


def _gradients(dtype: torch.dtype, records: int = 9) -> dict[str, torch.Tensor]:
    generator = torch.Generator().manual_seed(5)
    return {
        'weight': 3.0 * torch.randn(records, 4, 3, generator=generator, dtype=dtype),
        'bias': torch.randn(records, 4, generator=generator, dtype=dtype),
    }


def _copy(gradients: dict[str, torch.Tensor]) -> dict[str, torch.Tensor]:
    return {name: value.clone() for name, value in gradients.items()}


@pytest.mark.parametrize('dtype', [torch.float32, torch.float64])
@pytest.mark.parametrize('broken', [False, True])
@pytest.mark.parametrize('scaled', [False, True])
def test_overwriting_the_gradients_gives_the_same_sum(
    dtype: torch.dtype, broken: bool, scaled: bool
) -> None:
    gradients = _gradients(dtype)
    if broken:
        gradients['weight'][2, 0, 0] = math.nan
        gradients['bias'][5, 1] = math.inf
    scale = torch.linspace(0.2, 1.0, 9) if scaled else None
    kept = _copy(gradients)

    plain = clipped_sum(gradients, 1.0, scale)
    # The public function leaves what it was given as it was.
    for name, value in kept.items():
        assert torch.equal(gradients[name].nan_to_num(), value.nan_to_num())
    reused = _clipped_sum(_copy(gradients), 1.0, scale, reuse=True)
    handed_over = clipped_sum(_HandedOver(_copy(gradients)), 1.0, scale)

    for name, value in plain.items():
        assert torch.isfinite(value).all()
        assert torch.equal(reused[name], value)
        assert torch.equal(handed_over[name], value)


def test_the_sum_is_what_the_plain_formula_gives() -> None:
    """Clip each record by hand, replace broken ones by zeros, and add up."""
    gradients = _gradients(torch.float32)
    gradients['bias'][4, 0] = math.nan
    norms = torch.stack(
        [value.double().flatten(1).pow(2).sum(dim=1) for value in gradients.values()]
    )
    norms = norms.sum(dim=0).sqrt()
    finite = torch.isfinite(norms)
    limit = 1.0 * (1.0 - 1e-6)
    factors = torch.where(finite, (limit / norms.clamp_min(1e-300)).clamp(max=1.0), 0.0)
    result = clipped_sum(gradients, 1.0)
    for name, value in gradients.items():
        shape = (-1, *([1] * (value.dim() - 1)))
        kept = torch.where(finite.view(shape), value, torch.zeros_like(value))
        expected = (kept * factors.to(value.dtype).view(shape)).sum(dim=0)
        assert torch.equal(result[name], expected)


@pytest.mark.parametrize('dtype', [torch.float32, torch.float64])
def test_lengths_and_single_records_leave_the_gradients_alone(
    dtype: torch.dtype,
) -> None:
    gradients = _gradients(dtype)
    kept = _copy(gradients)
    norms = record_norms(gradients)
    rows = clipped_records(gradients, 1.0)
    for name, value in kept.items():
        assert torch.equal(gradients[name], value)
    flat = torch.cat([value.double().flatten(1) for value in kept.values()], dim=1)
    assert torch.allclose(norms, flat.norm(dim=1), rtol=1e-12, atol=0.0)
    assert float(rows.norm(dim=1).max()) <= 1.0
    total = torch.cat(
        [value.double().flatten() for value in clipped_sum(kept, 1.0).values()]
    )
    assert torch.allclose(rows.sum(dim=0), total, atol=1e-6)


def test_a_handed_over_mapping_is_overwritten_and_no_other() -> None:
    plain = _gradients(torch.float32)
    kept = _copy(plain)
    clipped_sum(plain, 0.1)
    assert all(torch.equal(plain[name], kept[name]) for name in kept)
    handed = _HandedOver(_copy(kept))
    clipped_sum(handed, 0.1)
    assert not torch.equal(handed['weight'], kept['weight'])


def _rdp_evaluations() -> int:
    return int(accountants._epsilon_rdp.cache_info().misses)


def test_the_guard_remembers_on_which_side_a_noise_level_fell() -> None:
    speed.forget_accounting()
    delta = 1e-5

    def beyond(sigma: float) -> bool:
        return accountants._beyond_meaning(
            [SubsampledGaussianEvent(sigma, 0.2, 50)], delta
        )

    assert beyond(1.0) is False
    counted = _rdp_evaluations()
    # More noise can only cost less: no new evaluation is needed.
    assert beyond(1.5) is False
    assert beyond(7.0) is False
    assert _rdp_evaluations() == counted

    assert beyond(0.06) is True
    counted = _rdp_evaluations()
    assert beyond(0.055) is True
    assert _rdp_evaluations() == counted
    # Between the two known levels it is worked out.
    assert beyond(0.5) is False
    assert _rdp_evaluations() == counted + 1


@pytest.mark.parametrize(
    'event',
    [
        SubsampledGaussianEvent(0.07, 0.5, 400),
        SubsampledGaussianEvent(0.4, 0.5, 400),
        SubsampledGaussianEvent(2.0, 0.01, 1000),
        GaussianEvent(0.05, 3),
        GaussianEvent(3.0, 3),
    ],
)
def test_the_guard_answers_as_the_plain_rule_does(event: Any) -> None:
    speed.forget_accounting()
    delta = 1e-5
    plain = accountants.epsilon_rdp([event], delta) > accountants.MEANINGLESS_EPSILON
    # Asked in every order, with neighbours asked first, the answer is the plain rule's.
    for factor in (4.0, 0.25, 1.0, 1.0):
        other = type(event)(event.noise_multiplier * factor, *_rest(event))
        expected = (
            accountants.epsilon_rdp([other], delta) > accountants.MEANINGLESS_EPSILON
        )
        assert accountants._beyond_meaning([other], delta) is expected
    assert accountants._beyond_meaning([event], delta) is plain


def _rest(event: Any) -> tuple[Any, ...]:
    if isinstance(event, SubsampledGaussianEvent):
        return (event.sampling_rate, event.steps)
    return (event.count,)


def test_the_search_for_a_noise_level_needs_fewer_evaluations(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    speed.forget_accounting()
    found = calibrate_noise_multiplier(2.0, 1e-5, 0.1, 60)
    with_memory = _rdp_evaluations()
    assert int(accountants._epsilon_pld.cache_info().misses) >= 3

    # Without the memory every PLD evaluation costs one RDP evaluation of its own.
    speed.forget_accounting()
    monkeypatch.setattr(accountants, '_note_guard', lambda *_: None)
    again = calibrate_noise_multiplier(2.0, 1e-5, 0.1, 60)
    assert _rdp_evaluations() > with_memory
    assert again == found


def test_stored_speed_results_computed_the_same_numbers() -> None:
    """Faster code must not have changed a single computed number."""

    def computed(value: Any) -> Any:
        if isinstance(value, dict):
            return {
                key: computed(entry)
                for key, entry in value.items()
                if key not in ('seconds', 'milliseconds')
            }
        return value

    stored = sorted(speed.RESULTS.glob('*.json'))
    assert len(stored) >= 2
    records = [json.loads(path.read_text()) for path in stored]
    first = computed(records[0]['data'])
    for record in records[1:]:
        assert computed(record['data']) == first


def test_the_page_shows_the_stored_times() -> None:
    page = (speed.RESULTS.parents[2] / 'docs' / 'SPEED.md').read_text(encoding='utf-8')
    begin = '<!-- built by benchmarks.speed.run: begin -->\n\n'
    end = '\n<!-- built by benchmarks.speed.run: end -->'
    shown = page[page.index(begin) + len(begin) : page.index(end)]
    assert shown == speed.stored_table()


def test_fingerprints_tell_numbers_apart() -> None:
    one = {'a': torch.arange(4.0).numpy()}
    two = {'a': torch.arange(4.0).numpy() + 1e-7}
    assert speed.fingerprint(one) == speed.fingerprint(dict(one))
    assert speed.fingerprint(one) != speed.fingerprint(two)


@pytest.mark.slow
def test_the_speed_benchmark_runs() -> None:
    data = speed.measure(quick=True)
    assert data['report_verify']['problems'] == 0
    assert data['first_run']['fingerprint'] == data['second_run']['fingerprint']
    assert data['second_run']['seconds'] < data['first_run']['seconds']
    assert len(speed.lines(data)) == 9
