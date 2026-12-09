# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Install the built package into an empty environment and time a first run.

    python -m build
    python tools/check_fresh_install.py dist

This is what somebody does who has never seen the repository: a new virtual environment,
``pip install`` of the wheel, then the quickstart. It checks that the installed package
works on its own (the repository's source folder is not on the path), that the first
example leaves a privacy report that recomputes, and that the dry run and the privacy label
work. It prints how long the install and the first run took, and fails if the first run
takes longer than five minutes, the roadmap's limit for a quickstart on an ordinary
computer. The install's time is printed and not limited: it is mostly the download of
PyTorch and depends on the connection.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import time
import venv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
QUICKSTART_LIMIT_SECONDS = 300.0


def run(command: list[str], cwd: Path, environment: dict[str, str]) -> str:
    done = subprocess.run(
        command, cwd=cwd, env=environment, capture_output=True, text=True, check=False
    )
    if done.returncode != 0:
        print(done.stdout)
        print(done.stderr, file=sys.stderr)
        raise SystemExit(f'failed: {" ".join(command)}')
    return done.stdout


def main(arguments: list[str] | None = None) -> int:
    arguments = sys.argv[1:] if arguments is None else arguments
    wheels = sorted(Path(arguments[0] if arguments else 'dist').glob('obscuradp-*.whl'))
    if len(wheels) != 1:
        raise SystemExit(f'expected exactly one wheel, found {len(wheels)}')
    wheel = wheels[0].resolve()
    with tempfile.TemporaryDirectory() as scratch:
        folder = Path(scratch)
        venv.EnvBuilder(with_pip=True).create(folder / 'env')
        binaries = folder / 'env' / ('Scripts' if os.name == 'nt' else 'bin')
        python = str(binaries / ('python.exe' if os.name == 'nt' else 'python'))
        tool = str(binaries / ('obscuradp.exe' if os.name == 'nt' else 'obscuradp'))
        # Nothing of the repository may be found by accident: not its folder, not its path.
        environment = {
            key: value for key, value in os.environ.items() if key != 'PYTHONPATH'
        }
        work = folder / 'work'
        work.mkdir()

        started = time.perf_counter()
        run([python, '-m', 'pip', 'install', '--quiet', str(wheel)], work, environment)
        installed = time.perf_counter() - started

        where = run(
            [python, '-c', 'import obscuradp; print(obscuradp.__file__)'],
            work,
            environment,
        ).strip()
        if str(ROOT / 'src') in where:
            raise SystemExit(f"the repository's own source was imported: {where}")
        print(run([tool, '--version'], work, environment).strip())

        example = (ROOT / 'examples' / 'quickstart.py').read_text(encoding='utf-8')
        (work / 'quickstart.py').write_text(example, encoding='utf-8')
        started = time.perf_counter()
        printed = run([python, 'quickstart.py'], work, environment)
        first_run = time.perf_counter() - started
        if not printed.startswith('PRIVACY REPORT'):
            raise SystemExit('the quickstart did not print a privacy report')
        reports = sorted(work.glob('**/privacy_report.json'))
        if len(reports) != 1:
            raise SystemExit('the quickstart did not leave one privacy report')
        checked = run([tool, 'report', 'verify', str(reports[0])], work, environment)
        if 'consistent' not in checked:
            raise SystemExit("the quickstart's report does not recompute")
        label = run([tool, 'report', 'label', str(reports[0])], work, environment)
        if not label.startswith('# Privacy label'):
            raise SystemExit('no privacy label was written')
        doctor = run([tool, 'doctor'], work, environment)
        if 'all in order' not in doctor:
            raise SystemExit('the dry run found something out of order')

    print(f'installed from {wheel.name} in {installed:.0f} s (mostly downloads)')
    print(f'first run (the quickstart) took {first_run:.0f} s; the limit is 300 s')
    print('the report recomputes, a label was written, the dry run is in order')
    if first_run > QUICKSTART_LIMIT_SECONDS:
        print('the first run took longer than five minutes', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
