# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The scripts in ``examples/`` run as printed, offline, and leave reports that verify.

Each example starts its own Python process, as a user would, and so pays for importing
PyTorch. The quickstart runs with every pull request; the others take several seconds each
and run with the slow tests (the nightly job, or ``pytest -m slow``).
"""

import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

from obscuradp.cli import main

EXAMPLES = Path(__file__).resolve().parents[1] / 'examples'

pytestmark = pytest.mark.skipif(
    not EXAMPLES.is_dir(), reason='the examples are not part of this installation'
)


def _run(script: str, *arguments: str, cwd: Path) -> str:
    """Run one example as a script in its own process, the way a user would."""
    done = subprocess.run(
        [sys.executable, str(EXAMPLES / script), *arguments],
        cwd=cwd,
        capture_output=True,
        text=True,
        timeout=300,
        check=False,
    )
    assert done.returncode == 0, done.stdout + done.stderr
    return done.stdout


def test_every_example_is_tested() -> None:
    scripts = {path.name for path in EXAMPLES.glob('*.py')}
    assert scripts == {
        'flower_local.py',
        'quickstart.py',
        'shared_noise.py',
        'synthetic_health.py',
        'verify_report.py',
    }


def test_the_quickstart_runs_and_its_report_verifies(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    printed = _run('quickstart.py', '--out', str(tmp_path), cwd=tmp_path)
    assert printed.startswith('PRIVACY REPORT')
    assert '(within budget; the largest spend of any scope)' in printed
    report = tmp_path / 'privacy_report.json'
    assert report.is_file()
    assert main(['report', 'verify', str(report)]) == 0
    assert 'consistent' in capsys.readouterr().out
    # The checking example accepts the file and catches an edited copy.
    checked = _run('verify_report.py', str(report), cwd=tmp_path)
    assert 'consistent' in checked
    assert 'An edited copy is rejected' in checked


@pytest.mark.slow
def test_the_checking_example_makes_its_own_report_when_given_none(
    tmp_path: Path,
) -> None:
    printed = _run('verify_report.py', cwd=tmp_path)
    assert 'consistent' in printed
    assert 'An edited copy is rejected' in printed


@pytest.mark.slow
def test_the_shared_noise_example_prints_the_table_of_colluders(tmp_path: Path) -> None:
    printed = _run('shared_noise.py', '--out', str(tmp_path), cwd=tmp_path)
    assert 'How the noise was added: shared.' in printed
    assert '(more than assumed)' in printed
    assert main(['report', 'verify', str(tmp_path / 'shared_noise_report.json')]) == 0


@pytest.mark.slow
def test_the_health_table_example_runs(tmp_path: Path) -> None:
    printed = _run('synthetic_health.py', '--out', str(tmp_path), cwd=tmp_path)
    assert 'Cut-off chosen on validation rows' in printed
    assert (
        main(['report', 'verify', str(tmp_path / 'synthetic_health_report.json')]) == 0
    )


@pytest.mark.skipif(
    importlib.util.find_spec('flwr') is None,
    reason="the Flower example needs the optional extra 'flower'",
)
def test_the_flower_example_runs_and_its_report_verifies(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    printed = _run('flower_local.py', cwd=tmp_path)
    assert printed.startswith('PRIVACY REPORT')
    assert "Flower's usage reports are switched off: True" in printed
    assert main(['report', 'verify', str(tmp_path / 'flower_report.json')]) == 0
    assert 'consistent' in capsys.readouterr().out
    assert {path.name for path in tmp_path.glob('ledger_*.json')} == {
        'ledger_east.json',
        'ledger_north.json',
        'ledger_south.json',
    }
    # A second run starts from fresh ledgers, as the example says, and works again.
    assert _run('flower_local.py', cwd=tmp_path).startswith('PRIVACY REPORT')
