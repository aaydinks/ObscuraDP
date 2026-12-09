# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The user guide's examples run as printed, its commands exist, and its wording follows the rules.

Every block of Python in ``docs/guide`` is run, page by page, in an empty folder. Blocks of
one page share their names, so a later block may build on an earlier one. One page's example
takes half a minute and runs with the slow tests (nightly); the one that needs Flower runs
in the job that installs it. Commands that
start with ``obscuradp`` are read by the command line's own parser. The writing rules are
the website's (``website/scripts/lint-copy.mjs``): no em dashes and none of its banned words.
"""

from __future__ import annotations

import importlib.util
import json
import re
import shlex
from pathlib import Path

import pytest

from obscuradp.cli import _build_parser

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / 'docs' / 'guide'
PAGES = sorted(GUIDE.glob('*.md')) if GUIDE.is_dir() else []
LINT = ROOT / 'website' / 'scripts' / 'lint-copy.mjs'
BLOCK = re.compile(r'^( *)```(\w+)\n(.*?)^\1```', flags=re.DOTALL | re.MULTILINE)
NEEDS_FLOWER = {'across-machines.md'}
# Protecting whole participants takes half a minute even on a dozen of them; nightly.
SLOW = {'recipe-many-devices.md'}
EXAMPLE_PAGES = [
    pytest.param(page, marks=pytest.mark.slow, id=page.name)
    if page.name in SLOW
    else pytest.param(page, id=page.name)
    for page in PAGES
]

pytestmark = pytest.mark.skipif(
    not PAGES, reason='the guide is not part of this installation'
)


def blocks(page: Path, language: str) -> list[str]:
    found = []
    for indent, name, body in BLOCK.findall(page.read_text(encoding='utf-8')):
        if name == language:
            found.append(
                '\n'.join(line[len(indent) :] for line in body.splitlines()) + '\n'
            )
    return found


def test_the_guide_has_the_pages_the_roadmap_asks_for() -> None:
    assert {page.name for page in PAGES} == {
        'index.md',
        'choosing-a-budget.md',
        'not-protected.md',
        'recipe-small-sites.md',
        'recipe-many-devices.md',
        'slow-connections.md',
        'across-machines.md',
        'glossary.md',
        'partner-kit.md',
    }


@pytest.mark.parametrize('page', EXAMPLE_PAGES)
def test_every_python_example_runs_as_printed(
    page: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    examples = blocks(page, 'python')
    if not examples:
        pytest.skip('this page has no Python example')
    if page.name in NEEDS_FLOWER and importlib.util.find_spec('flwr') is None:
        pytest.skip("this page's example needs the optional extra 'flower'")
    monkeypatch.chdir(tmp_path)
    names: dict[str, object] = {'__name__': 'guide_example'}
    for number, source in enumerate(examples, start=1):
        exec(compile(source, f'{page.name}, example {number}', 'exec'), names)  # noqa: S102
    printed = capsys.readouterr().out
    assert printed.strip(), 'an example that prints nothing shows nothing'
    # A report written by an example is one that recomputes.
    for report in tmp_path.glob('*report*.json'):
        import obscuradp as odp

        assert odp.verify_report(odp.load_report(report)) == []


def test_every_command_in_the_guide_is_one_the_command_line_knows() -> None:
    parser = _build_parser()
    commands = []
    for page in PAGES:
        for block in blocks(page, 'bash'):
            for line in block.splitlines():
                if line.startswith('obscuradp '):
                    commands.append((page.name, line))
    assert len(commands) >= 5
    for name, line in commands:
        try:
            parser.parse_args(shlex.split(line)[1:])
        except (
            SystemExit
        ) as error:  # argparse leaves through SystemExit on a bad command
            raise AssertionError(
                f'{name}: the command line does not know: {line}'
            ) from error


def test_every_json_example_is_a_declaration_the_library_reads() -> None:
    from obscuradp.tables import schema_from_dict

    examples = [block for page in PAGES for block in blocks(page, 'json')]
    assert examples
    for example in examples:
        assert schema_from_dict(json.loads(example)).width > 0


def test_links_between_pages_lead_somewhere() -> None:
    for page in PAGES:
        for target in re.findall(
            r'\]\(([^)#]+\.md)(?:#[^)]*)?\)', page.read_text(encoding='utf-8')
        ):
            if not target.startswith('http'):
                assert (page.parent / target).resolve().is_file(), (
                    f'{page.name} links to {target}'
                )


def test_the_guide_follows_the_websites_writing_rules() -> None:
    if not LINT.is_file():
        pytest.skip("the website's rules are not part of this installation")
    listed = re.search(
        r'const BANNED = \[(.*?)\];', LINT.read_text(encoding='utf-8'), flags=re.DOTALL
    )
    assert listed is not None
    words = [
        first or second
        for first, second in re.findall(r"'([^']+)'|\"([^\"]+)\"", listed.group(1))
    ]
    assert 'unlock' in words
    banned = re.compile(r'\b(' + '|'.join(words) + ')', flags=re.IGNORECASE)
    checked = [
        *PAGES,
        ROOT / 'docs' / 'RESULTS_OVERVIEW.md',
        ROOT / 'docs' / 'PHASE5_BENCHMARK.md',
    ]
    for page in checked:
        text = page.read_text(encoding='utf-8')
        assert chr(0x2014) not in text, f'{page.name} has an em dash'
        # Code is not copy: a name such as "leverage" in an example would not be a claim.
        prose = BLOCK.sub('', text)
        found = banned.search(prose)
        assert found is None, f'{page.name} uses the banned word {found.group(0)!r}'
