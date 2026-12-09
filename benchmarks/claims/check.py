# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Check that the numbers quoted in documents are the numbers in the stored results.

    python -m benchmarks.claims.check

``claims.json`` lists claims. A claim names a file, a piece of its text with numbered gaps,
and for every gap where the number comes from:

    {
      "id": "phase5-expectation-1",
      "file": "docs/PHASE5_BENCHMARK.md",
      "text": "holds in {0} of {1} comparisons",
      "values": [
        {"source": "benchmarks/results/phase5/summary.json", "path": "expectations.1.holds",
         "format": "d"},
        {"source": "benchmarks/results/phase5/summary.json", "path": "expectations.1.of",
         "format": "d"}
      ]
    }

The check reads each number from its result file, writes it the way the claim says, puts
it into the text and requires the file to contain exactly that text (line breaks and
runs of blanks count as one blank). A number that is edited in a document, or that changes
in a result file, fails the check. It exits with status 1 if any claim fails.

How a value is found (``path``): names separated by dots walk into dictionaries;
``rows[dataset=stroke,epsilon=1.0]`` picks the one entry of a list whose fields have these
values (written as JSON, so ``null`` for none); ``rows[dataset=loan]*`` picks all matching
entries, for use with ``reduce``. Further keys of a value, applied in this order:
``reduce`` (``min``, ``max``, ``count``, ``sum``, ``mean`` over what was picked, or
``total_length`` for the summed lengths of picked lists), ``plus`` (a list of further
values to add), ``minus`` (another value to subtract), ``over`` (another value to divide
by), ``complement`` (one minus the value), ``absolute`` (drop the sign), ``scale`` (a
factor, 100 for percent), ``format`` (how the number is written, as in Python's
``format``; the default is ``g``).

This continues the claims check of the research code (``Trial 07/27/verify_claims.py``):
there every verdict was re-derived from a results file on each run, here every quoted
number is.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Mapping, Sequence
from functools import cache
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = Path(__file__).resolve().parent / 'claims.json'
_STEP = re.compile(r'^(?P<name>[^\[\]]*)(?:\[(?P<where>[^\]]*)\](?P<all>\*)?)?$')
_REDUCE = {
    'min': min,
    'max': max,
    'count': len,
    'sum': sum,
    'mean': lambda values: sum(values) / len(values),
    'total_length': lambda values: sum(len(value) for value in values),
}


class ClaimError(ValueError):
    """A claim cannot be read or its value cannot be found."""


@cache
def _load(source: str) -> Any:
    return json.loads((ROOT / source).read_text(encoding='utf-8'))


@cache
def _text(file: str) -> str:
    return ' '.join((ROOT / file).read_text(encoding='utf-8').split())


def _steps(path: str) -> list[str]:
    """Split a path at dots that are not inside square brackets."""
    steps, depth, current = [], 0, ''
    for symbol in path:
        if symbol == '.' and depth == 0:
            steps.append(current)
            current = ''
            continue
        depth += symbol == '['
        depth -= symbol == ']'
        current += symbol
    return [*steps, current]


def _matches(entry: Any, where: str) -> bool:
    if not isinstance(entry, Mapping):
        return False
    for condition in filter(None, (part.strip() for part in where.split(','))):
        name, _, wanted = condition.partition('=')
        try:
            value = json.loads(wanted)
        except json.JSONDecodeError:
            value = wanted
        if entry.get(name.strip()) != value:
            return False
    return True


def locate(data: Any, path: str) -> Any:
    """The value at ``path`` in ``data``. A step ending in ``*`` gives a list of values."""
    found: list[Any] = [data]
    many = False
    for step in _steps(path):
        matched = _STEP.match(step)
        if matched is None:
            raise ClaimError(f'cannot read the step {step!r} of {path!r}')
        name, where, every = matched['name'], matched['where'], matched['all']
        following = []
        for item in found:
            if name:
                if isinstance(item, Mapping) and name in item:
                    item = item[name]
                elif (
                    isinstance(item, Sequence)
                    and not isinstance(item, str)
                    and name.isdigit()
                ):
                    item = item[int(name)]
                else:
                    raise ClaimError(f'{path!r}: nothing is called {name!r} there')
            if where is None:
                following.append(item)
                continue
            if not isinstance(item, Sequence) or isinstance(item, str):
                raise ClaimError(f'{path!r}: {name!r} is not a list to pick from')
            picked = [entry for entry in item if _matches(entry, where)]
            if every:
                many = True
            elif len(picked) != 1:
                raise ClaimError(
                    f'{path!r}: [{where}] picks {len(picked)} entries, not one'
                )
            following.extend(picked)
        found = following
    return found if many else found[0]


def value_of(spec: Mapping[str, Any]) -> float:
    """The number a value's description stands for."""
    value = locate(_load(spec['source']), spec['path'])
    if 'reduce' in spec:
        if spec['reduce'] not in _REDUCE:
            raise ClaimError(f'unknown reduce {spec["reduce"]!r}')
        value = _REDUCE[spec['reduce']](list(value))
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ClaimError(f'{spec["path"]!r} is not a number: {value!r}')
    for further in spec.get('plus', ()):
        value = value + value_of(further)
    if 'minus' in spec:
        value = value - value_of(spec['minus'])
    if 'over' in spec:
        value = value / value_of(spec['over'])
    if spec.get('complement'):
        value = 1.0 - value
    if spec.get('absolute'):
        value = abs(value)
    return float(value) * float(spec.get('scale', 1.0))


def written(spec: Mapping[str, Any]) -> str:
    """The number as the document writes it."""
    value = value_of(spec)
    form = str(spec.get('format', 'g'))
    return format(round(value) if form.endswith('d') else value, form)


def check_claim(claim: Mapping[str, Any]) -> str | None:
    """``None`` if the claim holds, else what is wrong with it."""
    try:
        expected = claim['text'].format(*(written(spec) for spec in claim['values']))
        if ' '.join(expected.split()) not in _text(claim['file']):
            return f'{claim["file"]} does not say: {expected}'
    except (ClaimError, KeyError, IndexError, OSError, ValueError) as error:
        return f'{type(error).__name__}: {error}'
    return None


def load_registry(path: Path = REGISTRY) -> list[dict[str, Any]]:
    claims: list[dict[str, Any]] = json.loads(path.read_text(encoding='utf-8'))[
        'claims'
    ]
    identifiers = [claim['id'] for claim in claims]
    repeated = sorted({name for name in identifiers if identifiers.count(name) > 1})
    if repeated:
        raise ClaimError(f'claims with the same id: {", ".join(repeated)}')
    return claims


def check_all(path: Path = REGISTRY) -> list[str]:
    """Every failed claim, as ``id: what is wrong``."""
    failed = []
    for claim in load_registry(path):
        problem = check_claim(claim)
        if problem is not None:
            failed.append(f'{claim["id"]}: {problem}')
    return failed


def main(arguments: list[str] | None = None) -> int:
    arguments = sys.argv[1:] if arguments is None else arguments
    path = Path(arguments[0]) if arguments else REGISTRY
    failed = check_all(path)
    for line in failed:
        print(line)
    print(f'{len(load_registry(path))} claims checked, {len(failed)} failed')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
