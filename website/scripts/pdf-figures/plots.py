# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Draws the data figures of the two PDFs from results stored in the repository.

Every number comes from a results file; nothing is computed here except unit changes
(fractions to percent, milliseconds to seconds, bytes to megabytes). The figures are plain:
black lines, gray fills, markers and dash styles instead of colours, serif labels from KaTeX's
Computer Modern font (the PDFs' body font), and no titles; the captions in the PDFs say what
each figure shows.

Writes SVG files next to this script:

    plot-phase3-auc.svg     benchmarks/results/phase3/summary.json
    plot-phase4-attack.svg  benchmarks/results/phase4/summary.json
    plot-exp3-overhead.svg  Experiment 3/results/overhead.json

Run from the repository root (needs matplotlib 3.8 or newer):

    python website/scripts/pdf-figures/plots.py
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("svg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import font_manager  # noqa: E402
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator  # noqa: E402

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
FONTS = REPO / "website" / "node_modules" / "katex" / "dist" / "fonts"

BUDGETS = [0.5, 1.0, 2.0, 4.0, 8.0]
TEXT_WIDTH_IN = 6.5  # US Letter with 1 inch margins


def setup() -> None:
    regular = FONTS / "KaTeX_Main-Regular.ttf"
    if not regular.exists():
        raise SystemExit(f"{regular} is missing; run `npm ci` in website/ first")
    for name in ("KaTeX_Main-Regular.ttf", "KaTeX_Main-Italic.ttf", "KaTeX_Main-Bold.ttf"):
        font_manager.fontManager.addfont(str(FONTS / name))
    plt.rcParams.update(
        {
            "font.family": "KaTeX_Main",
            "font.size": 8.5,
            "mathtext.fontset": "cm",
            "axes.unicode_minus": True,
            "axes.edgecolor": "black",
            "axes.labelcolor": "black",
            "axes.linewidth": 0.6,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "xtick.color": "black",
            "ytick.color": "black",
            "xtick.major.width": 0.6,
            "ytick.major.width": 0.6,
            "xtick.major.size": 3,
            "ytick.major.size": 3,
            "xtick.direction": "out",
            "ytick.direction": "out",
            "lines.linewidth": 0.9,
            "lines.markersize": 4,
            "legend.frameon": False,
            "legend.fontsize": 7.5,
            "legend.handlelength": 2.6,
            "svg.fonttype": "path",
            "svg.hashsalt": "obscuradp",
            "figure.dpi": 72,
        }
    )


def load(path: str) -> dict:
    return json.loads((REPO / path).read_text(encoding="utf-8"))


def budget_axis(ax) -> None:
    ax.set_xscale("log", base=2)
    ax.xaxis.set_major_locator(FixedLocator(BUDGETS))
    ax.xaxis.set_minor_locator(NullLocator())
    ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}"))
    ax.set_xlim(0.42, 9.5)
    ax.set_xlabel(r"total budget $\varepsilon$ for the whole run ($\delta = 10^{-5}$)")


def panel_label(ax, text: str) -> None:
    ax.text(0.0, 1.04, text, transform=ax.transAxes, ha="left", va="bottom")


def save(fig, name: str) -> None:
    out = HERE / name
    fig.savefig(out, format="svg", bbox_inches="tight", pad_inches=0.02, metadata={"Date": None})
    plt.close(fig)
    print(f"wrote {out.relative_to(REPO)}")


# ---------------------------------------------------------------- Phase 3


ARMS = [
    # (arm in the results file, legend label, line style, marker, marker face)
    ("local", "local noise (default plan)", "-", "o", "black"),
    ("shared", "shared noise, ordinary", "--", "s", "white"),
    ("shared_whole", "shared noise, whole numbers", "-.", "^", "white"),
    ("server", "trusted server (upper limit)", ":", "D", "0.55"),
]


def phase3_auc() -> None:
    data = load("benchmarks/results/phase3/summary.json")
    rows = [r for r in data["rows"] if r["dataset"] == "stroke"]
    fig, axes = plt.subplots(1, 2, figsize=(TEXT_WIDTH_IN, 2.55), sharey=True)
    for ax, model, label in zip(axes, ["network", "logistic"], ["(a) network", "(b) logistic regression"]):
        none = next(r for r in rows if r["model"] == model and r["arm"] == "none")
        ax.axhline(none["test_auc"]["mean"], color="0.45", lw=0.7, ls=(0, (1, 2)))
        ax.text(0.45, none["test_auc"]["mean"] + 0.004, "no protection", ha="left", va="bottom", fontsize=7, color="0.3")
        for arm, name, ls, marker, face in ARMS:
            pts = sorted(
                (r["epsilon"], r["test_auc"]["mean"])
                for r in rows
                if r["model"] == model and r["arm"] == arm and r["epsilon"] is not None
            )
            ax.plot(
                [p[0] for p in pts],
                [p[1] for p in pts],
                ls=ls,
                marker=marker,
                color="black",
                markerfacecolor=face,
                markeredgecolor="black",
                markeredgewidth=0.7,
                label=name,
            )
        budget_axis(ax)
        ax.set_ylim(0.58, 0.86)
        panel_label(ax, label)
    axes[0].set_ylabel("AUC on held-out rows (mean of 10 seeds)")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=2, bbox_to_anchor=(0.5, -0.17))
    fig.tight_layout(w_pad=1.5)
    save(fig, "plot-phase3-auc.svg")


# ---------------------------------------------------------------- Phase 4


CELLS = [
    ("stroke", "network", "stroke, network", "o", "black", "-"),
    ("stroke", "logistic", "stroke, logistic", "o", "white", "--"),
    ("loan", "network", "loan, network", "s", "black", "-."),
    ("loan", "logistic", "loan, logistic", "s", "white", ":"),
]


def phase4_attack() -> None:
    data = load("benchmarks/results/phase4/summary.json")
    rows = [r for r in data["rows"] if r["arm"] == "local" and r["attack"] == "updates"]

    def cell(dataset, model):
        return sorted((r for r in rows if r["dataset"] == dataset and r["model"] == model), key=lambda r: r["budget"])

    fig, (left, right) = plt.subplots(1, 2, figsize=(TEXT_WIDTH_IN, 2.6), gridspec_kw={"width_ratios": [1, 1.25]})

    # (a) the two proven ceilings
    stroke = cell("stroke", "network")
    loan = cell("loan", "network")
    eps = [r["budget"] for r in stroke]
    left.plot(eps, [100 * r["ceiling_any"] for r in stroke], "-", color="black", marker="o", markerfacecolor="black", label="any method with this budget")
    left.plot(eps, [100 * r["ceiling_mechanism"] for r in stroke], "--", color="black", marker="s", markerfacecolor="white", label="the noise used, stroke")
    left.plot(eps, [100 * r["ceiling_mechanism"] for r in loan], ":", color="black", marker="^", markerfacecolor="0.55", label="the noise used, loan")
    budget_axis(left)
    left.set_ylim(0, 102)
    left.set_ylabel("advantage, TPR $-$ FPR (%)")
    left.legend(loc="upper center", bbox_to_anchor=(0.5, -0.33), fontsize=7)
    panel_label(left, "(a) proven ceilings")

    # (b) measured advantage of the plan's attacker
    offsets = [-0.06, -0.02, 0.02, 0.06]
    right.axhline(5, color="0.45", lw=0.7, ls=(0, (1, 2)))
    right.text(0.44, 5.3, "5% target", fontsize=7, color="0.3", va="bottom")
    right.axhline(0, color="0.75", lw=0.5)
    for (dataset, model, name, marker, face, ls), off in zip(CELLS, offsets):
        rs = cell(dataset, model)
        x = [r["budget"] * 2**off for r in rs]
        y = [100 * r["advantage"] for r in rs]
        lo = [100 * (r["advantage"] - r["advantage_low"]) for r in rs]
        hi = [100 * (r["advantage_high"] - r["advantage"]) for r in rs]
        right.errorbar(
            x, y, yerr=[lo, hi], fmt=marker, ls=ls, color="black", ecolor="0.35", elinewidth=0.6,
            capsize=1.8, capthick=0.6, markerfacecolor=face, markeredgecolor="black", markeredgewidth=0.7,
            label=name,
        )
    budget_axis(right)
    right.set_ylim(-3, 13)
    right.legend(loc="upper center", bbox_to_anchor=(0.5, -0.33), fontsize=7, ncol=2)
    panel_label(right, "(b) measured, the plan's attacker")
    fig.tight_layout(w_pad=2.0)
    save(fig, "plot-phase4-attack.svg")


# ---------------------------------------------------------------- Experiment 3


def exp3_overhead() -> None:
    data = load("Experiment 3/results/overhead.json")
    rows = sorted(data["rows"], key=lambda r: r["n_params"])
    n = [r["n_params"] for r in rows]
    fig, (left, right) = plt.subplots(1, 2, figsize=(TEXT_WIDTH_IN, 2.45))

    left.plot(n, [r["he_enc_ms"] / 1000 for r in rows], "-", marker="o", color="black", markerfacecolor="black", label="CKKS: encrypt, per client")
    left.plot(n, [r["he_agg_ms"] / 1000 for r in rows], "--", marker="s", color="black", markerfacecolor="white", label="CKKS: aggregate and decrypt")
    left.plot(n, [r["plain_ms"] / 1000 for r in rows], ":", marker="^", color="black", markerfacecolor="0.55", label="plain aggregation")
    left.set_ylabel("time per round (s)")
    left.set_ylim(1e-4, 3e2)
    panel_label(left, "(a) computation")

    right.plot(n, [r["he_ciphertext_bytes"] / 1e6 for r in rows], "-", marker="o", color="black", markerfacecolor="black", label="CKKS ciphertext")
    right.plot(n, [r["plain_payload_bytes"] / 1e6 for r in rows], ":", marker="^", color="black", markerfacecolor="0.55", label="plain 32-bit update")
    right.set_ylabel("upload per client (MB)")
    panel_label(right, "(b) message size")
    names = {"ResNet-34": None, "ResNet-50": "ResNet-34, -50"}
    for r in rows:
        name = names.get(r["model"], r["model"])
        if name:
            right.annotate(name, (r["n_params"], r["plain_payload_bytes"] / 1e6), textcoords="offset points",
                           xytext=(0, -7), ha="center", va="top", rotation=90, fontsize=6.5, color="0.25")
    right.set_ylim(0.01, 3e4)

    for ax in (left, right):
        ax.set_xscale("log")
        ax.set_yscale("log")
        ax.set_xlabel("trainable parameters of the model")
    left.legend(loc="lower right", fontsize=7)
    right.legend(loc="upper left", fontsize=7)
    fig.tight_layout(w_pad=2.0)
    save(fig, "plot-exp3-overhead.svg")


if __name__ == "__main__":
    setup()
    phase3_auc()
    phase4_attack()
    exp3_overhead()
