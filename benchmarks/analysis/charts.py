# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Small line and bar charts written as SVG text, with nothing but the standard library.

The benchmark's figures are built from stored numbers by a script, and a test compares the
stored figures with what the script writes. For that the output has to be the same on every
machine and with every version of every library, which a plotting library does not promise.
So the few shapes needed here are written out directly.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from html import escape

WIDTH, HEIGHT = 680, 360
LEFT, RIGHT, TOP, BOTTOM = 64, 250, 44, 52
INK = '#1f2933'
GRID = '#d5dbe1'
# Colours that stay apart for readers who see red and green alike; lines also differ by dash.
COLOURS = ('#0b6e99', '#d1495b', '#3a7d44', '#6b4e9b')
DASHES = ('', '6 3', '2 3', '8 3 2 3')


@dataclass(frozen=True)
class Line:
    """One line of a chart: a name and one value per position (``None`` where there is none)."""

    name: str
    values: Sequence[float | None]


@dataclass(frozen=True)
class Level:
    """A horizontal reference line, for example the score without protection."""

    name: str
    value: float


def _number(value: float) -> str:
    return f'{value:.2f}'.rstrip('0').rstrip('.')


def _frame(title: str, body: Sequence[str], description: str) -> str:
    head = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'width="{WIDTH}" height="{HEIGHT}" role="img" font-family="sans-serif" font-size="12">'
    )
    return '\n'.join(
        [
            head,
            f'<title>{escape(title)}</title>',
            f'<desc>{escape(description)}</desc>',
            f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#ffffff"/>',
            f'<text x="{LEFT}" y="24" font-size="14" font-weight="bold" fill="{INK}">'
            f'{escape(title)}</text>',
            *body,
            '</svg>',
            '',
        ]
    )


def _axes(
    low: float,
    high: float,
    ticks: int,
    positions: Sequence[str],
    x_label: str,
    y_label: str,
) -> tuple[list[str], list[float]]:
    """The grid, both axes' labels, and the x coordinate of every position."""
    inner_width = WIDTH - LEFT - RIGHT
    inner_height = HEIGHT - TOP - BOTTOM
    parts = []
    for index in range(ticks + 1):
        value = low + (high - low) * index / ticks
        y = TOP + inner_height * (1 - index / ticks)
        parts.append(
            f'<line x1="{LEFT}" y1="{y:.1f}" x2="{LEFT + inner_width}" y2="{y:.1f}" '
            f'stroke="{GRID}"/>'
        )
        parts.append(
            f'<text x="{LEFT - 8}" y="{y + 4:.1f}" text-anchor="end" fill="{INK}">'
            f'{_number(value)}</text>'
        )
    step = inner_width / max(len(positions), 1)
    xs = [LEFT + step * (index + 0.5) for index in range(len(positions))]
    for x, label in zip(xs, positions, strict=True):
        parts.append(
            f'<text x="{x:.1f}" y="{HEIGHT - BOTTOM + 18}" text-anchor="middle" fill="{INK}">'
            f'{escape(label)}</text>'
        )
    parts.append(
        f'<text x="{LEFT + inner_width / 2:.1f}" y="{HEIGHT - 12}" text-anchor="middle" '
        f'fill="{INK}">{escape(x_label)}</text>'
    )
    parts.append(
        f'<text transform="translate(16 {TOP + inner_height / 2:.1f}) rotate(-90)" '
        f'text-anchor="middle" fill="{INK}">{escape(y_label)}</text>'
    )
    return parts, xs


def _height(value: float, low: float, high: float) -> float:
    inner_height = HEIGHT - TOP - BOTTOM
    return TOP + inner_height * (1 - (value - low) / (high - low))


def line_chart(
    title: str,
    positions: Sequence[str],
    lines: Sequence[Line],
    *,
    low: float,
    high: float,
    x_label: str,
    y_label: str,
    levels: Sequence[Level] = (),
    ticks: int = 5,
) -> str:
    """A chart of a few lines over named positions, with a legend at the right."""
    parts, xs = _axes(low, high, ticks, positions, x_label, y_label)
    legend_x = WIDTH - RIGHT + 14
    for index, level in enumerate(levels):
        y = _height(level.value, low, high)
        parts.append(
            f'<line x1="{LEFT}" y1="{y:.1f}" x2="{WIDTH - RIGHT}" y2="{y:.1f}" stroke="{INK}" '
            'stroke-dasharray="1 4"/>'
        )
        parts.append(
            f'<text x="{legend_x}" y="{HEIGHT - BOTTOM - 4 - 30 * index}" fill="{INK}">'
            f'{escape(level.name)}: {level.value:.3f} (dotted)</text>'
        )
    for index, line in enumerate(lines):
        colour, dash = COLOURS[index % len(COLOURS)], DASHES[index % len(DASHES)]
        points = [
            (x, _height(value, low, high))
            for x, value in zip(xs, line.values, strict=True)
            if value is not None
        ]
        path = ' '.join(f'{x:.1f},{y:.1f}' for x, y in points)
        dashed = f' stroke-dasharray="{dash}"' if dash else ''
        parts.append(
            f'<polyline points="{path}" fill="none" stroke="{colour}" stroke-width="2"{dashed}/>'
        )
        parts.extend(
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3" fill="{colour}"/>'
            for x, y in points
        )
        y = TOP + 12 + 20 * index
        parts.append(
            f'<line x1="{legend_x}" y1="{y - 4}" x2="{legend_x + 22}" y2="{y - 4}" '
            f'stroke="{colour}" stroke-width="2"{dashed}/>'
        )
        parts.append(
            f'<text x="{legend_x + 28}" y="{y}" fill="{INK}">{escape(line.name)}</text>'
        )
    described = '; '.join(
        f'{line.name}: '
        + ', '.join(
            f'{position} {_number(value)}'
            for position, value in zip(positions, line.values, strict=True)
            if value is not None
        )
        for line in lines
    )
    return _frame(title, parts, described)


def bar_chart(
    title: str,
    positions: Sequence[str],
    groups: Sequence[Line],
    *,
    high: float,
    x_label: str,
    y_label: str,
    ticks: int = 5,
) -> str:
    """Bars side by side at every position, one colour per group."""
    parts, xs = _axes(0.0, high, ticks, positions, x_label, y_label)
    legend_x = WIDTH - RIGHT + 14
    step = (WIDTH - LEFT - RIGHT) / max(len(positions), 1)
    bar = step * 0.7 / max(len(groups), 1)
    floor = _height(0.0, 0.0, high)
    for index, group in enumerate(groups):
        colour = COLOURS[index % len(COLOURS)]
        for x, value in zip(xs, group.values, strict=True):
            if value is None:
                continue
            top = _height(max(value, 0.0), 0.0, high)
            left = x - step * 0.35 + bar * index
            parts.append(
                f'<rect x="{left:.1f}" y="{top:.1f}" width="{bar:.1f}" '
                f'height="{floor - top:.1f}" fill="{colour}"/>'
            )
        y = TOP + 12 + 20 * index
        parts.append(
            f'<rect x="{legend_x}" y="{y - 10}" width="14" height="10" fill="{colour}"/>'
        )
        parts.append(
            f'<text x="{legend_x + 20}" y="{y}" fill="{INK}">{escape(group.name)}</text>'
        )
    described = '; '.join(
        f'{group.name}: '
        + ', '.join(
            f'{position} {_number(value)}'
            for position, value in zip(positions, group.values, strict=True)
            if value is not None
        )
        for group in groups
    )
    return _frame(title, parts, described)
