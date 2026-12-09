# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
# ruff: noqa: E501 - this script builds wide Markdown tables from long string literals
"""Build the figures, the website's data file and the overview of results.

    python -m benchmarks.analysis.build          # write them
    python -m benchmarks.analysis.build --check  # exit with status 1 if a stored file differs

Everything is taken from the stored summaries of Phases 2 to 5. Nothing is typed in by
hand: the overview's tables, every figure and the data file the website reads are what
this script writes, and a test compares the stored files with its output.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

from benchmarks.analysis.charts import Level, Line, bar_chart, line_chart

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'benchmarks' / 'results'
FIGURES = ROOT / 'docs' / 'figures'
SITE = RESULTS / 'site' / 'benchmark.json'
OVERVIEW = ROOT / 'docs' / 'RESULTS_OVERVIEW.md'
BEGIN = '<!-- built by benchmarks.analysis.build: begin -->'
END = '<!-- built by benchmarks.analysis.build: end -->'

BUDGETS = (0.5, 1.0, 2.0, 4.0, 8.0)
TABLES = {
    'health': 'Made-up health table',
    'stroke': 'Stroke table',
    'loan': 'Loan table',
}
MODELS = {'network': 'network', 'logistic': 'logistic regression'}
ARMS = {
    'local': 'local noise (default plan)',
    'shared': 'shared noise, ordinary',
    'shared_whole': 'shared noise, whole numbers',
}


def _read(name: str) -> Any:
    return json.loads((RESULTS / name).read_text(encoding='utf-8'))


def _cell(cells: list[dict[str, Any]], **wanted: Any) -> dict[str, Any]:
    found = [
        row
        for row in cells
        if all(row.get(key) == value for key, value in wanted.items())
    ]
    if len(found) != 1:
        raise LookupError(f'{wanted} picks {len(found)} cells, not one')
    return found[0]


def _budget(value: float) -> str:
    return f'{value:g}'


def _percent(value: float) -> str:
    return f'{100 * value:.1f}%'


# ------------------------------------------------------------------ the website's data file


def site_data() -> dict[str, Any]:
    """What the website's charts need of the benchmark, and nothing else."""
    summary = _read('phase5/summary.json')
    cells = summary['cells']
    tables = []
    for dataset, name in TABLES.items():
        for model in MODELS:
            plain = _cell(cells, dataset=dataset, model=model, arm='none', epsilon=None)
            tables.append(
                {
                    'dataset': dataset,
                    'name': name,
                    'model': MODELS[model],
                    'measure': 'AUC on test rows',
                    'seeds': len(plain['seeds']),
                    'unprotected': {
                        'mean': plain['headline']['mean'],
                        'sd': plain['headline']['sd'],
                    },
                    'arms': [
                        {
                            'arm': arm,
                            'name': ARMS[arm],
                            'points': [
                                {
                                    'budget': budget,
                                    'mean': row['headline']['mean'],
                                    'sd': row['headline']['sd'],
                                }
                                for budget in BUDGETS
                                for row in [
                                    _cell(
                                        cells,
                                        dataset=dataset,
                                        model=model,
                                        arm=arm,
                                        epsilon=budget,
                                    )
                                ]
                            ],
                        }
                        for arm in ARMS
                    ],
                }
            )
    crowds = []
    for dataset, model, name in (
        ('femnist', 'cnn', 'Handwriting, 3,400 writers'),
        ('shakespeare', 'gru', 'Text, 644 speaking roles'),
    ):
        rows = [row for row in cells if row['dataset'] == dataset]
        plain = _cell(rows, arm='none')
        crowds.append(
            {
                'dataset': dataset,
                'name': name,
                'model': model,
                'measure': 'share right on test rows',
                'unprotected': {
                    'mean': plain['headline']['mean'],
                    'seeds': len(plain['seeds']),
                },
                'protected': [
                    {
                        'budget': row['epsilon'],
                        'mean': row['headline']['mean'],
                        'seeds': len(row['seeds']),
                    }
                    for row in sorted(
                        (row for row in rows if row['arm'] != 'none'),
                        key=lambda row: row['epsilon'],
                    )
                ],
            }
        )
    attacks = [
        {
            'model': MODELS[row['model']],
            'budget': row['epsilon'],
            'attack': row['attack'],
            'proven_limit': row['ceiling_mechanism'],
            'rare_class': row['label_1']['advantage']['mean'],
            'other_rows': row['label_0']['advantage']['mean'],
            'runs': row['runs'],
        }
        for row in summary['health_audit']
    ]
    return {
        'about': (
            'Built by python -m benchmarks.analysis.build from '
            'benchmarks/results/phase5/summary.json. Do not edit by hand.'
        ),
        'budgets': list(BUDGETS),
        'reported_runs': summary['runs_found'],
        'expectations': summary['expectations'],
        'tables': tables,
        'whole_participants': crowds,
        'attack_tests_health_table': attacks,
    }


# ------------------------------------------------------------------ figures


def figures() -> dict[str, str]:
    """Every figure as SVG text, by file name."""
    data = site_data()
    made = {}
    positions = [_budget(budget) for budget in BUDGETS]
    for table in data['tables']:
        values = [point['mean'] for arm in table['arms'] for point in arm['points']]
        values.append(table['unprotected']['mean'])
        low = math.floor(min(values) * 20) / 20
        high = math.ceil(max(values) * 20) / 20
        key = 'logistic' if table['model'] == 'logistic regression' else 'network'
        made[f'phase5_auc_{table["dataset"]}_{key}.svg'] = line_chart(
            f'{table["name"]}, {table["model"]}',
            positions,
            [
                Line(arm['name'], [point['mean'] for point in arm['points']])
                for arm in table['arms']
            ],
            low=low,
            high=high if high > low else low + 0.05,
            x_label='total privacy budget (smaller is stricter)',
            y_label='AUC on test rows, mean of five seeds',
            levels=[Level('no protection', table['unprotected']['mean'])],
        )
    writers = data['whole_participants'][0]
    made['phase5_handwriting.svg'] = line_chart(
        'Handwriting: whole writers protected among 3,400',
        [_budget(point['budget']) for point in writers['protected']],
        [
            Line(
                'whole writers protected',
                [point['mean'] for point in writers['protected']],
            )
        ],
        low=0.0,
        high=1.0,
        x_label='total privacy budget (smaller is stricter)',
        y_label='share of test images right',
        levels=[Level('no protection', writers['unprotected']['mean'])],
    )
    plan_attacker = [
        row for row in data['attack_tests_health_table'] if row['attack'] == 'updates'
    ]
    made['phase5_attack_health.svg'] = bar_chart(
        "Health table: what the plan's attacker finds, by kind of row",
        [
            f'{"logistic" if row["model"] == "logistic regression" else row["model"]}, '
            f'{_budget(row["budget"])}'
            for row in plan_attacker
        ],
        [
            Line(
                'rows of the rare class', [row['rare_class'] for row in plan_attacker]
            ),
            Line('other rows', [row['other_rows'] for row in plan_attacker]),
            Line('proven limit', [row['proven_limit'] for row in plan_attacker]),
        ],
        high=0.6,
        x_label='model and total privacy budget',
        y_label="attacker's advantage (0 is a coin flip)",
        ticks=6,
    )
    return made


# ------------------------------------------------------------------ the overview's tables


def _cost_table(cells: list[dict[str, Any]]) -> str:
    lines = [
        '| Dataset | Model | No protection | Default plan, budget 1 | Default plan, budget 8 '
        '| Shared noise, budget 1 | Shared noise, budget 8 |',
        '|---|---|---|---|---|---|---|',
    ]
    for dataset, name in TABLES.items():
        for model, model_name in MODELS.items():

            def mean(
                arm: str,
                budget: float | None,
                dataset: str = dataset,
                model: str = model,
            ) -> str:
                row = _cell(
                    cells, dataset=dataset, model=model, arm=arm, epsilon=budget
                )
                return f'{row["headline"]["mean"]:.3f}'

            lines.append(
                f'| {name} | {model_name} | {mean("none", None)} | {mean("local", 1.0)} | '
                f'{mean("local", 8.0)} | {mean("shared", 1.0)} | {mean("shared", 8.0)} |'
            )
    return '\n'.join(lines)


def _crowd_table(cells: list[dict[str, Any]]) -> str:
    lines = [
        '| Dataset | Participants | No protection | Budget 8 | Budget 4 | Budget 2 | Budget 1 |',
        '|---|---|---|---|---|---|---|',
    ]
    for dataset, name, participants in (
        ('femnist', 'Handwriting', '3,400 writers'),
        ('shakespeare', 'Text', '644 speaking roles'),
    ):
        rows = {row['epsilon']: row for row in cells if row['dataset'] == dataset}
        shown = [
            _percent(rows[budget]['headline']['mean']) if budget in rows else 'not run'
            for budget in (None, 8.0, 4.0, 2.0, 1.0)
        ]
        lines.append(f'| {name} | {participants} | ' + ' | '.join(shown) + ' |')
    return '\n'.join(lines)


def _attack_table() -> str:
    lines = [
        '| Table | Model | Rows | Measured advantage | Proven limit for the noise used | Runs | Step |',
        '|---|---|---|---|---|---|---|',
    ]
    first = _read('phase4/summary.json')
    for dataset in ('stroke', 'loan'):
        for model, model_name in MODELS.items():
            row = _cell(
                first['rows'],
                dataset=dataset,
                model=model,
                arm='local',
                budget=1.0,
                attack='updates',
            )
            lines.append(
                f'| {TABLES[dataset]} | {model_name} | all rows | {_percent(row["advantage"])} '
                f'({_percent(row["advantage_low"])} to {_percent(row["advantage_high"])}) | '
                f'{_percent(row["ceiling_mechanism"])} | {row["runs"]} | S15 |'
            )
    more = _read('phase4/more/summary.json')
    for model, model_name in MODELS.items():
        row = _cell(more['rare'], model=model, budget=1.0)
        for label, kind in (('label_1', 'rare class'), ('label_0', 'other rows')):
            found = row['advantage']['updates'][label]
            lines.append(
                f'| {TABLES["stroke"]} | {model_name} | {kind} | {_percent(found["mean"])} '
                f'({_percent(found["low"])} to {_percent(found["high"])}) | '
                f'{_percent(row["ceiling_mechanism"])} | {row["runs"]} | S16 |'
            )
    last = _read('phase5/summary.json')
    for model, model_name in MODELS.items():
        row = _cell(last['health_audit'], model=model, epsilon=1.0, attack='updates')
        for label, kind in (('label_1', 'rare class'), ('label_0', 'other rows')):
            found = row[label]['advantage']
            lines.append(
                f'| {TABLES["health"]} | {model_name} | {kind} | {_percent(found["mean"])} '
                f'({_percent(found["low"])} to {_percent(found["high"])}) | '
                f'{_percent(row["ceiling_mechanism"])} | {row["runs"]} | S18 |'
            )
    return '\n'.join(lines)


def _span(values: list[float]) -> str:
    low, high = f'{min(values):.2f}', f'{max(values):.2f}'
    return low if low == high else f'{low} to {high}'


def _message_table() -> str:
    second = _read('phase2/summary.json')['rows']
    third = _read('phase3/summary.json')['rows']
    last = _read('phase5/summary.json')['cells']
    ckks = _read('phase3/ckks_bytes.json')['sizes']

    def ratios(arm: str) -> list[float]:
        return [
            row['upload_bytes_per_round'] / row['plain_bytes_per_round']
            for row in last
            if row['arm'] == arm and row['epsilon'] == 1.0
        ]

    crowd = [
        row['upload_bytes_per_round'] / row['plain_bytes_per_round']
        for row in last
        if row['arm'] == 'participant' and row['epsilon'] == 8.0
    ]
    lines = [
        '| Way of sending | Size against plain 32-bit numbers | Measured in |',
        '|---|---|---|',
        '| Default plan through the secure sum, 12-bit values | '
        f'{_span([row["upload_ratio"] for row in second if row["secure_sum"]])} | '
        'S11, two tables, five participants |',
        '| Shared noise, ordinary | '
        f'{_span([row["upload_ratio_per_round"] for row in third if row["arm"] == "shared"])}'
        f' (all budgets); {_span(ratios("shared"))} at a budget of 1 on three tables | S14, S18 |',
        '| Shared noise, whole numbers | '
        f'{_span([row["upload_ratio_per_round"] for row in third if row["arm"] == "shared_whole"])}'
        f' (all budgets); {_span(ratios("shared_whole"))} at a budget of 1 on three tables '
        '| S14, S18 |',
        f'| Whole participants protected | {_span(crowd)} (worked out from the layout) | S18 |',
        '| Encryption (CKKS, research only) | '
        f'{ckks["stroke/network"]["ratio"]:.0f} and {ckks["loan/network"]["ratio"]:.0f} times '
        'plain for the two networks | S14 |',
    ]
    return '\n'.join(lines)


def overview_tables() -> str:
    """The generated part of ``docs/RESULTS_OVERVIEW.md``."""
    cells = _read('phase5/summary.json')['cells']
    parts = [
        '**What protection costs on tables** (AUC on test rows, mean of five seeds, step S18)',
        '',
        _cost_table(cells),
        '',
        '**What protecting whole participants costs** (share right on test rows, step S18)',
        '',
        _crowd_table(cells),
        '',
        '**What the attacker the default plan is written for found at a total budget of 1** '
        '(advantage with its 95% interval; 0% is a coin flip)',
        '',
        _attack_table(),
        '',
        '**What one participant uploads per round**',
        '',
        _message_table(),
    ]
    return '\n'.join(parts)


def overview(text: str) -> str:
    """``text`` with its generated part replaced by the current tables."""
    if BEGIN not in text or END not in text:
        raise ValueError('the overview has lost the markers of its generated part')
    head, rest = text.split(BEGIN, 1)
    _, tail = rest.split(END, 1)
    return f'{head}{BEGIN}\n\n{overview_tables()}\n\n{END}{tail}'


# ------------------------------------------------------------------ writing and checking


def outputs() -> dict[Path, str]:
    """Every file this script owns, with the text it should hold."""
    made = {SITE: json.dumps(site_data(), indent=1, sort_keys=True) + '\n'}
    for name, text in figures().items():
        made[FIGURES / name] = text
    made[OVERVIEW] = overview(OVERVIEW.read_text(encoding='utf-8'))
    return made


def stale() -> list[str]:
    """The stored files that differ from what this script writes, named as in the repository."""
    return [
        path.relative_to(ROOT).as_posix()
        for path, text in outputs().items()
        if not path.is_file() or path.read_text(encoding='utf-8') != text
    ]


def main(arguments: list[str] | None = None) -> int:
    arguments = sys.argv[1:] if arguments is None else arguments
    if '--check' in arguments:
        differing = stale()
        for name in differing:
            print(f'{name} is not what the script writes')
        print(f'{len(outputs())} files checked, {len(differing)} differ')
        return 1 if differing else 0
    for path, text in outputs().items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
        print(f'wrote {path.relative_to(ROOT).as_posix()}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
