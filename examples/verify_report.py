# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Check a saved privacy report, and see that an edited one is caught.

A privacy report stores every noisy release a run made. ``verify_report`` recomputes the
budget from those releases and lists every place where the stored figures disagree. The
command ``obscuradp report verify FILE`` does the same from a shell.

    python examples/verify_report.py privacy_report.json

Without a file name, a small run is made first so there is something to check. Runs offline
on a CPU in a few seconds.

What a successful check means: the numbers in the file follow from the releases listed in
the file. It does not prove that the run listed every release it made; that is what the
library's ledger and its tests are for.
"""

from __future__ import annotations

import argparse
import copy
import sys
import tempfile
from pathlib import Path

import obscuradp as odp


def make_a_report(folder: Path) -> Path:
    """Run the quickstart's setup once and save its report."""
    from quickstart import main as quickstart  # the script next to this one

    quickstart(folder)
    return folder / 'privacy_report.json'


def main(path: Path) -> int:
    data = odp.load_report(path)
    problems = odp.verify_report(data)
    if problems:
        print(f'{path}: NOT CONSISTENT')
        for text in problems:
            print(f'  - {text}')
        return 1
    print(
        f'{path}: consistent. epsilon = {data["epsilon"]:.4g} of {data["policy"]["epsilon"]:g}'
    )
    if data['unsafe_flags']:
        print('The report carries unsafe flags, so its guarantee is weakened or void.')

    # Claim a smaller spend than the releases add up to, and check again.
    edited = copy.deepcopy(data)
    edited['epsilon'] = data['epsilon'] / 2
    edited['scopes'][0]['epsilon'] = data['scopes'][0]['epsilon'] / 2
    caught = odp.verify_report(edited)
    print(f'An edited copy is rejected with {len(caught)} problem(s), for example:')
    print(f'  - {caught[0]}')
    return 0 if caught else 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('path', type=Path, nargs='?', help='a privacy report (JSON)')
    arguments = parser.parse_args()
    if arguments.path is not None:
        sys.exit(main(arguments.path))
    with tempfile.TemporaryDirectory() as folder:
        sys.exit(main(make_a_report(Path(folder))))
