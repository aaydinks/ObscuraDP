# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""A one-page "privacy label" for a trained model, written from its privacy report.

A privacy report is complete and long. A label is what travels with the model: what was
promised, what was spent, who is protected from whom, and what is not covered, on one page
and in plain words. It is written from a stored report only after that report has been
recomputed, so a label cannot say more than its report supports.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from obscuradp.report import verify_report

UNITS = {
    'record': "one record (one row of one participant's training table)",
    'client': 'one participant, with everything it contributes to training',
}


class LabelRefused(ValueError):
    """No label is written for a report that does not recompute."""


def _percent(value: Any) -> str:
    return f'{100 * float(value):.1f}%'


def privacy_label(report: Mapping[str, Any], name: str = 'this model') -> str:
    """The label for the model that ``report`` (a stored privacy report) belongs to.

    Args:
        report: A report as ``obscuradp.load_report`` returns it.
        name: What to call the model on the label.

    Raises:
        LabelRefused: If the report does not recompute from its recorded releases. The
            message lists what disagrees.
    """
    problems = verify_report(report)
    if problems:
        raise LabelRefused(
            'the report does not recompute, so no label is written: '
            + '; '.join(problems)
        )
    policy = report['policy']
    scopes = report['scopes']
    flags = list(report.get('unsafe_flags', ()))
    spent = float(report['epsilon'])
    unit = UNITS.get(str(policy['unit']), str(policy['unit']))
    lines = [
        f'# Privacy label for {name}',
        '',
        'Written by `obscuradp report label` from a privacy report whose figures were '
        'recomputed from its recorded releases before this label was made.',
        '',
    ]
    if flags:
        lines += [
            '## Read this first: the stated guarantee is weakened or void',
            '',
            *[f'- {text}' for text in flags],
            '',
        ]
    lines += [
        '## What was promised',
        '',
        f'- **Protected unit:** {unit}.',
        f'- **Total budget for the whole training run:** epsilon = {float(policy["epsilon"]):g}, '
        f'delta = {float(policy["delta"]):g}. Smaller is stricter.',
        f'- **Spent:** epsilon = {spent:.4g}'
        + (
            ' (within the budget).'
            if report.get('within_budget')
            else ' (**over the budget**).'
        ),
        f'- **Participants:** {len(scopes)}'
        + (
            ''
            if len(scopes) > 8
            else ' (' + ', '.join(str(scope['scope']) for scope in scopes) + ')'
        )
        + '.',
        '',
        '## What that means for someone whose record was used',
        '',
        'An attacker who tries to tell whether one particular '
        + ('participant took part' if policy['unit'] == 'client' else 'record was used')
        + ' can say "used" for a used one at most '
        f'{_percent(report["attacker_advantage_ceiling"])} more often than for an unused one, '
        'given the noise that was added. For any method with this budget the limit is '
        f'{_percent(report["general_attacker_advantage_ceiling"])}. 0% would be a coin flip. '
        'These are proven limits for the worst case, not measurements.',
        '',
    ]
    protection = list(report.get('protection', ()))
    if protection:
        lines += [
            '## Who is protected from whom',
            '',
            *[f'- {text}' for text in protection],
            '',
        ]
    lines += [
        '## What this label does not cover',
        '',
        *[
            f'- {text}'
            for text in (*report.get('not_covered', ()), *report.get('caveats', ()))
        ],
        '- The library that wrote the report has not been checked by anybody outside its project.',
        '',
        '## How to check this label',
        '',
        'Ask for the privacy report file and run `obscuradp report verify <file>`. It '
        'recomputes every figure above from the releases the report records.',
        '',
    ]
    return '\n'.join(lines)
