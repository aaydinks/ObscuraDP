# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""What every machine of a run has to agree on."""

from __future__ import annotations

import dataclasses
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from torch import nn

from obscuradp.imbalance import UnsafeOversampling
from obscuradp.plan import LocalDPSGD, Plan
from obscuradp.policy import PrivacyPolicy
from obscuradp.sim.simulation import Simulation
from obscuradp.tables import ClientData
from obscuradp.tasks import ManyClasses, Task, YesNo


@dataclass(frozen=True)
class RunSettings:
    """The plan, the budget and the training settings of one run.

    The server and every participant build this object with the same values. Before any
    training the server compares its own with what each participant reports and refuses to
    start if they differ, so that nobody trains under settings other than those it agreed to.

    Args:
        model_fn: Builds a fresh model. Every machine must build the same one.
        plan: How the run is protected. Through Flower only the default plan
            (``LocalDPSGD``, no secure sum) and runs without protection are available.
        policy: The total budget, or ``None`` for a run without protection.
        rounds: Number of rounds.
        local_epochs: How often each row is expected to be used per round.
        batch_size: Expected number of rows per step.
        learning_rate: Step size of the participants' training.
        optimizer: ``"sgd"`` or ``"adam"``.
        weighted_average: Whether the server weights participants by their training rows.
        allow_unsafe: Accept configurations that weaken the guarantee; they are named in
            the report.
        secure_noise: Draw noise and the choice of rows from the operating system. The
            default, and what real records need. Set it to false only to repeat an
            experiment from its seed; the report then says so.
        outputs: ``"probability"`` or ``"logit"`` if the model's kind of output cannot be
            told from its last layer.
        task: A yes/no outcome (the default) or one of several classes.
    """

    model_fn: Callable[[], nn.Module]
    plan: Plan
    policy: PrivacyPolicy | None
    rounds: int
    local_epochs: float = 1.0
    batch_size: int = 32
    learning_rate: float = 0.05
    optimizer: str = 'sgd'
    weighted_average: bool = True
    allow_unsafe: bool = False
    secure_noise: bool = True
    outputs: str | None = None
    task: Task = field(default_factory=YesNo)

    def __post_init__(self) -> None:
        if self.plan.dp is not None and type(self.plan.dp) is not LocalDPSGD:
            raise ValueError(
                f'{type(self.plan.dp).__name__} cannot be run through Flower yet: plans in '
                'which participants share the noise need a secure sum between machines, with '
                'keys that are checked. Use the default plan (LocalDPSGD), or the simulator.'
            )
        if self.plan.secure_sum is not None:
            raise ValueError(
                'the secure sum cannot be run through Flower yet: its keys would have to be '
                'exchanged and checked between machines. Leave secure_sum unset; with the '
                'default plan every update is already protected by its own noise.'
            )
        if isinstance(self.plan.imbalance, UnsafeOversampling):
            raise ValueError(
                'oversampling cannot be run through Flower; use class weighting'
            )

    def simulation(self, data: ClientData) -> Simulation:
        """A one-participant simulation with these settings: it checks them and trains."""
        return Simulation(
            model_fn=self.model_fn,
            clients=[data],
            plan=self.plan,
            policy=self.policy,
            rounds=self.rounds,
            local_epochs=self.local_epochs,
            batch_size=self.batch_size,
            learning_rate=self.learning_rate,
            optimizer=self.optimizer,
            weighted_average=self.weighted_average,
            evaluate_every=0,
            allow_unsafe=self.allow_unsafe,
            secure_noise=self.secure_noise,
            outputs=self.outputs,
            task=self.task,
        )

    def described(self) -> dict[str, Any]:
        """Everything two machines must agree on, as plain data that can be compared."""
        model = self.model_fn()
        return {
            'rounds': self.rounds,
            'local_epochs': self.local_epochs,
            'batch_size': self.batch_size,
            'learning_rate': self.learning_rate,
            'optimizer': self.optimizer,
            'weighted_average': self.weighted_average,
            'allow_unsafe': self.allow_unsafe,
            'secure_noise': self.secure_noise,
            'outputs': self.outputs,
            'classes': self.task.classes
            if isinstance(self.task, ManyClasses)
            else None,
            'plan': {
                'dp': None
                if self.plan.dp is None
                else {
                    'kind': type(self.plan.dp).__name__,
                    **dataclasses.asdict(self.plan.dp),
                },
                'imbalance': type(self.plan.imbalance).__name__,
                'positive_prior': getattr(self.plan.imbalance, 'positive_prior', None),
                'proximal_mu': self.plan.proximal_mu,
            },
            'policy': None if self.policy is None else self.policy.to_dict(),
            'model': {
                name: list(value.shape) for name, value in model.state_dict().items()
            },
        }
