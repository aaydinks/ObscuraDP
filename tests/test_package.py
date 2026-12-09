# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The package installs, imports and reports a version."""

import importlib
import re
import subprocess
import sys
from importlib.metadata import version


def test_version_matches_metadata() -> None:
    import obscuradp

    assert obscuradp.__version__ == version('obscuradp')
    assert re.match(r'^\d+\.\d+\.\d+', obscuradp.__version__)


def test_public_names_exist() -> None:
    import obscuradp

    for name in obscuradp.__all__:
        assert hasattr(obscuradp, name)


def test_is_typed() -> None:
    from importlib.resources import files

    assert files('obscuradp').joinpath('py.typed').is_file()


def test_import_is_repeatable() -> None:
    module = importlib.import_module('obscuradp')
    assert importlib.reload(module) is module


def test_the_readme_plans_need_only_the_top_level() -> None:
    import obscuradp as odp

    # The five rows of the README's table of plans, written with top-level names only.
    plans = [
        odp.Plan(dp=odp.LocalDPSGD()),
        odp.Plan(
            dp=odp.DistributedDPSGD(max_colluding=1), secure_sum=odp.PairwiseMasking()
        ),
        odp.Plan(
            dp=odp.DistributedDPSGD(max_colluding=1, noise='skellam'),
            secure_sum=odp.PairwiseMasking(),
        ),
        odp.Plan(
            dp=odp.ClientLevelDP(sampling_rate=0.1, max_colluding=1),
            secure_sum=odp.PairwiseMasking(),
        ),
        odp.Plan(dp=odp.CentralDPSGD()),
    ]
    assert len({type(plan.dp) for plan in plans}) == 4
    assert odp.PairwiseMasking is odp.crypto.PairwiseMasking
    for name in (
        'PairwiseMasking',
        'load_report',
        'verify_report',
        'models',
        'tasks',
        'tables',
    ):
        assert name in odp.__all__
    assert odp.models.TabularMLP is not None
    assert odp.tasks.ManyClasses is not None


def test_every_public_name_is_documented() -> None:
    import inspect

    import obscuradp as odp

    modules = [odp, odp.tables, odp.imbalance, odp.models, odp.tasks, odp.crypto]
    for module in modules:
        for name in module.__all__:
            obj = getattr(module, name)
            if inspect.isclass(obj) or inspect.isfunction(obj) or inspect.ismodule(obj):
                doc = inspect.getdoc(obj)
                assert doc, f'{module.__name__}.{name} has no docstring'


def test_the_library_does_not_load_flower_by_itself() -> None:
    """Only ``obscuradp.flower`` loads Flower, which reports usage unless it is told not to."""
    script = "import sys, obscuradp, obscuradp.cli; print('flwr' in sys.modules)"
    done = subprocess.run(
        [sys.executable, '-c', script],
        capture_output=True,
        text=True,
        check=True,
        timeout=300,
    )
    assert done.stdout.strip() == 'False'
