# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The figures, the website's data file and the overview are what the script writes."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from benchmarks.analysis import build
from benchmarks.analysis.charts import Level, Line, bar_chart, line_chart

pytestmark = pytest.mark.skipif(
    not build.OVERVIEW.is_file(),
    reason='the documents are not part of this installation',
)


def test_no_stored_file_differs_from_what_the_script_writes() -> None:
    """Nobody edits a figure, the data file or the overview's tables by hand."""
    assert build.stale() == []
    assert build.main(['--check']) == 0
    written = {path.relative_to(build.ROOT).as_posix() for path in build.outputs()}
    assert 'benchmarks/results/site/benchmark.json' in written
    assert 'docs/RESULTS_OVERVIEW.md' in written
    assert len([name for name in written if name.endswith('.svg')]) == 8
    # Every figure the overview shows is one the script writes.
    overview = build.OVERVIEW.read_text(encoding='utf-8')
    for name in written:
        if name.endswith('.svg'):
            assert f'figures/{Path(name).name}' in overview
    assert chr(0x2014) not in overview


def test_the_data_file_holds_the_summarys_numbers() -> None:
    summary = json.loads(
        (build.RESULTS / 'phase5' / 'summary.json').read_text(encoding='utf-8')
    )
    data = build.site_data()
    assert data['reported_runs'] == summary['runs_found']
    assert data['expectations'] == summary['expectations']
    assert len(data['tables']) == 6
    stroke = next(
        table
        for table in data['tables']
        if table['dataset'] == 'stroke' and table['model'] == 'logistic regression'
    )
    shared = next(arm for arm in stroke['arms'] if arm['arm'] == 'shared')
    stored = next(
        row
        for row in summary['cells']
        if (row['dataset'], row['model'], row['arm'], row['epsilon'])
        == ('stroke', 'logistic', 'shared', 8.0)
    )
    assert shared['points'][-1] == {
        'budget': 8.0,
        'mean': stored['headline']['mean'],
        'sd': stored['headline']['sd'],
    }
    assert [point['budget'] for point in shared['points']] == list(build.BUDGETS)
    writers, roles = data['whole_participants']
    assert [point['budget'] for point in writers['protected']] == [1.0, 2.0, 4.0, 8.0]
    assert [point['budget'] for point in roles['protected']] == [8.0]
    assert len(data['attack_tests_health_table']) == 8
    for row in data['attack_tests_health_table']:
        assert row['rare_class'] <= row['proven_limit']


def test_a_changed_file_is_reported(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    figures = tmp_path / 'figures'
    figures.mkdir()
    overview = tmp_path / 'overview.md'
    overview.write_text(
        f'Head.\n\n{build.BEGIN}\nold tables\n{build.END}\n\nTail.\n', encoding='utf-8'
    )
    monkeypatch.setattr(build, 'FIGURES', figures)
    monkeypatch.setattr(build, 'SITE', tmp_path / 'site.json')
    monkeypatch.setattr(build, 'OVERVIEW', overview)
    monkeypatch.setattr(build, 'ROOT', tmp_path)
    assert len(build.stale()) == 10
    assert build.main([]) == 0
    assert build.stale() == []
    text = overview.read_text(encoding='utf-8')
    assert text.startswith('Head.\n\n')
    assert text.endswith('\n\nTail.\n')
    assert 'old tables' not in text
    assert '| Stroke table | logistic regression |' in text
    # One number edited by hand in a figure, and the check names the file.
    picture = figures / 'phase5_handwriting.svg'
    picture.write_text(
        picture.read_text(encoding='utf-8').replace('0.774', '0.874'), encoding='utf-8'
    )
    assert build.stale() == ['figures/phase5_handwriting.svg']
    assert build.main(['--check']) == 1
    overview.write_text('no markers here', encoding='utf-8')
    with pytest.raises(ValueError, match='markers'):
        build.outputs()


def test_charts_are_plain_text_that_says_what_it_shows() -> None:
    chart = line_chart(
        'Scores & budgets',
        ['1', '8'],
        [Line('first <arm>', [0.5, 0.75]), Line('second', [None, 0.6])],
        low=0.0,
        high=1.0,
        x_label='budget',
        y_label='score',
        levels=[Level('no protection', 0.8125)],
    )
    assert chart == line_chart(
        'Scores & budgets',
        ['1', '8'],
        [Line('first <arm>', [0.5, 0.75]), Line('second', [None, 0.6])],
        low=0.0,
        high=1.0,
        x_label='budget',
        y_label='score',
        levels=[Level('no protection', 0.8125)],
    )
    assert chart.startswith('<svg ')
    assert chart.endswith('</svg>\n')
    assert '<title>Scores &amp; budgets</title>' in chart
    # A reader who cannot see the picture gets the numbers in words.
    assert '<desc>first &lt;arm&gt;: 1 0.5, 8 0.75; second: 8 0.6</desc>' in chart
    assert (
        'no protection: 0.812 (dotted)' in chart
        or 'no protection: 0.813 (dotted)' in chart
    )
    assert chart.count('<polyline') == 2
    bars = bar_chart(
        'Advantage',
        ['a', 'b'],
        [Line('rare', [0.1, 0.2]), Line('limit', [0.3, None])],
        high=0.5,
        x_label='case',
        y_label='advantage',
    )
    # the background, three bars, two legend marks
    assert bars.count('<rect') == 1 + 3 + 2
    assert '<desc>rare: a 0.1, b 0.2; limit: a 0.3</desc>' in bars
