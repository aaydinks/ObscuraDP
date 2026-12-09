# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Numbers quoted in documents are the numbers in the stored results."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from benchmarks.claims import check

pytestmark = pytest.mark.skipif(
    not (check.ROOT / 'docs').is_dir(),
    reason='the documents are not part of this installation',
)

DATA = {
    'runs': 12,
    'rows': [
        {'table': 'a', 'budget': None, 'score': {'mean': 0.8125}, 'seeds': [1, 2, 3]},
        {'table': 'a', 'budget': 1.0, 'score': {'mean': 0.7512}, 'seeds': [1, 2]},
        {'table': 'b', 'budget': 1.0, 'score': {'mean': 0.9}, 'seeds': [1]},
    ],
    'names with/slash': {'ratio': 17.02},
}


def test_every_registered_claim_holds() -> None:
    """The step's exit check: no document quotes a number its result file does not hold."""
    assert check.check_all() == []
    assert check.main([]) == 0


def test_the_registry_is_well_formed() -> None:
    claims = check.load_registry()
    assert len(claims) >= 50
    for claim in claims:
        assert set(claim) == {'id', 'file', 'text', 'values'}
        assert claim['values'], f'{claim["id"]} names no number'
        assert (check.ROOT / claim['file']).is_file()
        # Every gap of the text is filled, and nothing is given that the text does not use.
        assert claim['text'].format(*['x'] * len(claim['values'])).count('x') >= 1
        assert f'{{{len(claim["values"]) - 1}}}' in claim['text']
        for value in claim['values']:
            assert (check.ROOT / value['source']).is_file()
            assert 'results' in value['source']
    covered = {claim['file'] for claim in claims}
    assert {
        'docs/PHASE5_BENCHMARK.md',
        'docs/PHASE4_ATTACK_TESTS.md',
        'docs/PHASE3_RESULTS.md',
        'docs/GATE_PHASE2.md',
        'docs/KPI_MAPPING.md',
        'website/src/sections/Results.astro',
    } <= covered


def test_a_value_is_found_by_its_path() -> None:
    assert check.locate(DATA, 'runs') == 12
    assert check.locate(DATA, 'rows[table=a,budget=1.0].score.mean') == 0.7512
    assert check.locate(DATA, 'rows[table=a,budget=null].score.mean') == 0.8125
    assert check.locate(DATA, 'rows[budget=1.0]*.score.mean') == [0.7512, 0.9]
    assert check.locate(DATA, 'rows.0.seeds') == [1, 2, 3]
    # A dot inside a name is fine as long as the name has no dot of its own to split at.
    assert check.locate(DATA, 'names with/slash.ratio') == 17.02
    with pytest.raises(check.ClaimError, match='picks 2 entries, not one'):
        check.locate(DATA, 'rows[table=a].score.mean')
    with pytest.raises(check.ClaimError, match='picks 0 entries'):
        check.locate(DATA, 'rows[table=c].score.mean')
    with pytest.raises(check.ClaimError, match="nothing is called 'missing'"):
        check.locate(DATA, 'missing.value')
    with pytest.raises(check.ClaimError, match='not a list'):
        check.locate(DATA, 'runs[table=a]')


@pytest.fixture
def made_up(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A small repository of its own: one result file and one document."""
    (tmp_path / 'results').mkdir()
    (tmp_path / 'results' / 'summary.json').write_text(
        json.dumps(DATA), encoding='utf-8'
    )
    (tmp_path / 'memo.md').write_text(
        'Protection costs 6.1 points (81.2% against\n   75.1%), over 6 runs of 12.\n',
        encoding='utf-8',
    )
    monkeypatch.setattr(check, 'ROOT', tmp_path)
    check._load.cache_clear()
    check._text.cache_clear()
    return tmp_path


def value(path: str, **more: Any) -> dict[str, Any]:
    return {'source': 'results/summary.json', 'path': path, **more}


def test_numbers_are_derived_and_written_as_the_claim_says(made_up: Path) -> None:
    plain = value('rows[table=a,budget=null].score.mean')
    protected = value('rows[table=a,budget=1.0].score.mean')
    assert check.written({**plain, 'scale': 100, 'format': '.1f'}) == '81.2'
    assert (
        check.written({**plain, 'minus': protected, 'scale': 100, 'format': '.1f'})
        == '6.1'
    )
    assert (
        check.written({**protected, 'minus': plain, 'absolute': True, 'format': '.3f'})
        == '0.061'
    )
    assert check.written({**protected, 'over': plain, 'format': '.2f'}) == '0.92'
    assert check.written({**protected, 'complement': True, 'format': '.2f'}) == '0.25'
    assert (
        check.written(value('rows[table=a]*.seeds', reduce='total_length', format='d'))
        == '5'
    )
    assert check.written(value('rows[budget=1.0]*.score.mean', reduce='max')) == '0.9'
    assert (
        check.written(value('rows[budget=1.0]*.score.mean', reduce='count', format='d'))
        == '2'
    )
    assert check.written(value('runs', plus=[value('runs')], format=',d')) == '24'
    with pytest.raises(check.ClaimError, match='not a number'):
        check.written(value('rows.0.seeds'))
    with pytest.raises(check.ClaimError, match='unknown reduce'):
        check.written(value('rows[table=a]*.seeds', reduce='median'))


def test_a_claim_holds_only_if_the_document_says_exactly_that(made_up: Path) -> None:
    plain = value('rows[table=a,budget=null].score.mean', scale=100, format='.1f')
    protected = value('rows[table=a,budget=1.0].score.mean', scale=100, format='.1f')
    claim = {
        'id': 'cost',
        'file': 'memo.md',
        'text': '({0}% against {1}%)',
        'values': [plain, protected],
    }
    # The document breaks the line inside the sentence; that does not matter.
    assert check.check_claim(claim) is None

    # A number edited in the document is caught ...
    memo = made_up / 'memo.md'
    memo.write_text(
        memo.read_text(encoding='utf-8').replace('81.2%', '82.1%'), encoding='utf-8'
    )
    check._text.cache_clear()
    assert 'does not say: (81.2% against 75.1%)' in str(check.check_claim(claim))
    # ... and so is a result that changes under an unchanged document.
    memo.write_text(
        memo.read_text(encoding='utf-8').replace('82.1%', '81.2%'), encoding='utf-8'
    )
    changed = json.loads(json.dumps(DATA))
    changed['rows'][1]['score']['mean'] = 0.7449
    (made_up / 'results' / 'summary.json').write_text(
        json.dumps(changed), encoding='utf-8'
    )
    check._text.cache_clear()
    check._load.cache_clear()
    assert 'does not say: (81.2% against 74.5%)' in str(check.check_claim(claim))
    # A claim that cannot be read is a failure, not an exception.
    broken = {**claim, 'values': [value('rows[table=z].score.mean')]}
    assert 'ClaimError' in str(check.check_claim(broken))


def test_the_registry_is_checked_as_a_whole(
    made_up: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    claims = [
        {
            'id': 'runs',
            'file': 'memo.md',
            'text': 'over 6 runs of {0}',
            'values': [value('runs', format='d')],
        },
        {
            'id': 'wrong',
            'file': 'memo.md',
            'text': 'over 7 runs of {0}',
            'values': [value('runs', format='d')],
        },
    ]
    registry = made_up / 'claims.json'
    registry.write_text(json.dumps({'claims': claims}), encoding='utf-8')
    assert check.check_all(registry) == [
        'wrong: memo.md does not say: over 7 runs of 12'
    ]
    assert check.main([str(registry)]) == 1
    assert '2 claims checked, 1 failed' in capsys.readouterr().out
    registry.write_text(
        json.dumps({'claims': [claims[0], claims[0]]}), encoding='utf-8'
    )
    with pytest.raises(check.ClaimError, match='same id: runs'):
        check.load_registry(registry)
