# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Allow ``python -m obscuradp``."""

import sys

from obscuradp.cli import main

sys.exit(main())
