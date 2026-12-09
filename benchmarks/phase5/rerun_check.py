# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Check that table runs made a second time are the runs that were stored before.

    python -m benchmarks.phase5.rerun_check <commit of the earlier records> <folder of new records>

The table runs of 2026-11-13 did not store recall, precision and F1 at the cut-off chosen on
validation rows, which the written plan lists (section 7; amendments of 2026-12-02). They
were made again with that one setting switched on. Choosing the cut-off happens after
training, so a run made again has to give what the earlier record holds.

Compared exactly: the scores on validation and test rows, the history, the noise levels, the
message sizes, the settings, and the privacy report with two exceptions that the plan's
amendments name. The report of a run made again carries one more caveat (that the cut-off
was chosen on validation rows), and its proven limit on the attacker's advantage may differ
in the last digits: that figure comes out of a numerical convolution whose last digit
depends on the processor. Exits with status 1 on any other difference.
"""

from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

from benchmarks.phase5.run import RESULTS

# What a run made again must reproduce exactly. The time it took, the cut-off and the
# scores at the cut-off are what may differ; the privacy report is compared by same_report.
SAME = ('validation', 'test', 'history', 'noise_multipliers', 'communication')
CUTOFF_CAVEAT = 'The decision threshold was chosen on validation rows.'
LAST_DIGITS = 1e-12
TABLES = ('health_', 'stroke_', 'loan_')


def earlier_record(commit: str, name: str) -> dict[str, Any]:
    """The record ``name`` as ``commit`` stored it."""
    git = shutil.which('git')
    if git is None:
        raise RuntimeError('git is needed to read the earlier records')
    path = f'{commit}:benchmarks/results/phase5/runs/{name}'
    shown = subprocess.run(  # noqa: S603 - fixed arguments, no shell
        [git, 'show', path], capture_output=True, cwd=RESULTS, check=True, timeout=30
    )
    record: dict[str, Any] = json.loads(shown.stdout)
    return record


def same_report(earlier: Any, again: Any, key: str = '') -> bool:
    """Whether two privacy reports agree, apart from the two named exceptions."""
    if key == 'caveats':
        return [text for text in earlier if text != CUTOFF_CAVEAT] == [
            text for text in again if text != CUTOFF_CAVEAT
        ]
    if isinstance(earlier, dict) and isinstance(again, dict):
        return set(earlier) == set(again) and all(
            same_report(earlier[name], again[name], name) for name in earlier
        )
    if isinstance(earlier, list) and isinstance(again, list):
        return len(earlier) == len(again) and all(
            same_report(first, second, key)
            for first, second in zip(earlier, again, strict=True)
        )
    if key == 'attacker_advantage_ceiling' and isinstance(earlier, float):
        return isinstance(again, float) and math.isclose(
            earlier, again, rel_tol=LAST_DIGITS
        )
    return bool(earlier == again)


def differences(earlier: dict[str, Any], again: dict[str, Any]) -> list[str]:
    """Where a run made again differs from the earlier record, apart from what may differ."""
    found = [part for part in SAME if earlier['data'][part] != again['data'][part]]
    if not same_report(
        earlier['data']['privacy_report'], again['data']['privacy_report']
    ):
        found.append('privacy_report')
    before = {**earlier['config'], 'choose_threshold': True}
    if before != again['config']:
        found.append('config')
    if again['data']['test_at_chosen_threshold'] is None:
        found.append('no scores at the chosen cut-off')
    return found


def main(arguments: list[str] | None = None) -> int:
    commit, folder = sys.argv[1:3] if arguments is None else arguments
    files = sorted(
        path for path in Path(folder).glob('*.json') if path.name.startswith(TABLES)
    )
    failed = 0
    for path in files:
        again = json.loads(path.read_text(encoding='utf-8'))
        found = differences(earlier_record(commit, path.name), again)
        if found:
            failed += 1
            print(f'{path.name}: differs in {", ".join(found)}')
    print(f'{len(files)} runs compared, {failed} differ')
    return 1 if failed or not files else 0


if __name__ == '__main__':
    sys.exit(main())
