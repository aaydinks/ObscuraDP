# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The one place that loads Flower, after switching its usage reports off.

Every other module of this package imports Flower's names from here, so that the switch is
set before any part of Flower is loaded, whatever is imported first.
"""

from __future__ import annotations

import importlib
import os
import sys
import warnings

TELEMETRY_VARIABLE = 'FLWR_TELEMETRY_ENABLED'
# Flower reads the variable once, when its telemetry module is loaded. Where that module
# lives has changed between versions; whichever is present is switched off as well, in
# case Flower was loaded before this package.
_TELEMETRY_MODULES = ('flwr.supercore.telemetry', 'flwr.common.telemetry')

os.environ[TELEMETRY_VARIABLE] = '0'

try:
    with warnings.catch_warnings():
        # Packages that Flower loads warn about each other's coming changes. Those are
        # not about this library, and a program that turns warnings into errors (as this
        # library's own tests do) could not load Flower at all.
        warnings.simplefilter('ignore', DeprecationWarning)
        from flwr.app import (
            ArrayRecord,
            ConfigRecord,
            Context,
            Error,
            Message,
            MessageType,
            RecordDict,
        )
        from flwr.clientapp import ClientApp
        from flwr.serverapp import Grid
except ImportError as error:  # pragma: no cover - depends on the installation
    raise ImportError(
        "obscuradp.flower needs Flower. Install it with: pip install 'obscuradp[flower]'"
    ) from error


def _switch_off_loaded_modules() -> None:
    for name in _TELEMETRY_MODULES:
        module = sys.modules.get(name)
        if module is None:
            try:
                module = importlib.import_module(name)
            except ImportError:
                continue
        if hasattr(module, TELEMETRY_VARIABLE):
            setattr(module, TELEMETRY_VARIABLE, '0')


def telemetry_is_off() -> bool:
    """Whether Flower's usage reports are switched off in this process."""
    if os.environ.get(TELEMETRY_VARIABLE) != '0':
        return False
    for name in _TELEMETRY_MODULES:
        module = sys.modules.get(name)
        if module is not None and getattr(module, TELEMETRY_VARIABLE, '0') != '0':
            return False
    return True


_switch_off_loaded_modules()

__all__ = [
    'TELEMETRY_VARIABLE',
    'ArrayRecord',
    'ClientApp',
    'ConfigRecord',
    'Context',
    'Error',
    'Grid',
    'Message',
    'MessageType',
    'RecordDict',
    'telemetry_is_off',
]
