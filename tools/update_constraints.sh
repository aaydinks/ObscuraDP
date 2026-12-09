#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
# Regenerate constraints/dev.txt: pinned versions of the core and development dependencies.
# Needs uv (https://docs.astral.sh/uv/). Resolves for the oldest supported Python so the pins
# work on every supported version. GPU helper packages are left out: constraints only pin, and
# CI installs the CPU-only PyTorch build.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
uv pip compile pyproject.toml --extra dev --python-version 3.11 --universal --quiet \
  --no-annotate --no-header \
  | grep -v -i -E '^(nvidia|cuda|triton)' > constraints/dev.tmp
{
  echo "# SPDX-FileCopyrightText: 2026 The Obscura DP contributors"
  echo "# SPDX-License-Identifier: Apache-2.0"
  echo "# Pinned versions of the core and development dependencies."
  echo "# Regenerate with: bash tools/update_constraints.sh"
  echo "# Use with: pip install -c constraints/dev.txt -e \".[dev]\""
  cat constraints/dev.tmp
} > constraints/dev.txt
rm constraints/dev.tmp
echo "wrote constraints/dev.txt"

# constraints/flower.txt: the same with the Flower adapter's extra. Flower needs an older
# version of one package (rich) than the development tools take by themselves, so it has
# pins of its own. Every other package keeps the version of constraints/dev.txt.
grep -v -E '^(#|rich==)' constraints/dev.txt > constraints/shared.tmp
uv pip compile pyproject.toml --extra dev --extra flower --python-version 3.11 --universal --quiet \
  --no-annotate --no-header --constraint constraints/shared.tmp \
  | grep -v -i -E '^(nvidia|cuda|triton)' > constraints/flower.tmp
rm constraints/shared.tmp
{
  echo "# SPDX-FileCopyrightText: 2026 The Obscura DP contributors"
  echo "# SPDX-License-Identifier: Apache-2.0"
  echo "# Pinned versions of the core, the development tools and the Flower adapter."
  echo "# Regenerate with: bash tools/update_constraints.sh"
  echo "# Use with: pip install -c constraints/flower.txt -e \".[dev,flower]\""
  cat constraints/flower.tmp
} > constraints/flower.txt
rm constraints/flower.tmp
echo "wrote constraints/flower.txt"
