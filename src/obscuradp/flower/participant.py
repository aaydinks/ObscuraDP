# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""One participant's side of a run through Flower."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import torch

from obscuradp.flower._flwr import (
    ArrayRecord,
    ClientApp,
    ConfigRecord,
    Context,
    Message,
    RecordDict,
)
from obscuradp.flower.settings import RunSettings
from obscuradp.ledger import PrivacyLedger
from obscuradp.seeding import derive_seed
from obscuradp.state import State, get_state, set_state
from obscuradp.tables import ClientData

ARRAYS = 'arrays'
CONFIG = 'config'
REPLY = 'obscuradp'


def values_of(message: Message, part: str) -> dict[str, Any]:
    """The named values of one part of a message, as a plain dictionary."""
    record: Any = message.content[part]
    return dict(record)


def state_of(message: Message) -> State:
    """The model a message carries."""
    record: Any = message.content[ARRAYS]
    return dict(record.to_torch_state_dict())


class Participant:
    """A participant: its rows, its noise and its own budget ledger.

    It trains on its own rows with the settings of the run and adds all of its own noise,
    so what it sends is already protected at the budget of its policy, whoever receives it.
    Every release is written into its ledger **before** anything is sent.

    Args:
        data: This participant's rows. They never leave this object.
        settings: The run's settings. They must equal the server's.
        ledger_path: A file in which the ledger is kept. If the file exists, what it
            records counts against the budget, so a second run on the same rows is refused
            once the budget is spent, also after the program was started again. Without it
            the ledger lives only as long as this object. Set it for real records.

    Raises:
        BudgetExceeded: If the run does not fit into what is left of the budget. Nothing is
            trained in that case.
    """

    def __init__(
        self,
        data: ClientData,
        settings: RunSettings,
        ledger_path: str | os.PathLike[str] | None = None,
    ) -> None:
        self.data = data
        self.settings = settings
        self.ledger_path = None if ledger_path is None else Path(ledger_path)
        self._simulation = settings.simulation(data)
        self._loss = self._simulation._loss(
            self._simulation._from_logits(settings.model_fn())
        )
        self._next_round = 0
        self._ledger: PrivacyLedger | None = None
        self._calibration = None
        if settings.policy is not None:
            self._ledger = self._open_ledger()
            self._calibration = self._simulation._calibrate([data.n_train])[data.name]
            # Reserve the whole run first. A run that cannot fit never touches the rows.
            self._ledger.plan(data.name, [self._calibration.event])

    @property
    def name(self) -> str:
        return self.data.name

    @property
    def ledger(self) -> PrivacyLedger | None:
        """This participant's ledger; ``None`` in a run without protection."""
        return self._ledger

    def _open_ledger(self) -> PrivacyLedger:
        policy = self.settings.policy
        assert policy is not None
        if self.ledger_path is None or not self.ledger_path.exists():
            return PrivacyLedger(policy)
        stored = PrivacyLedger.from_dict(
            json.loads(self.ledger_path.read_text(encoding='utf-8'))
        )
        if stored.policy != policy:
            raise ValueError(
                f'{self.ledger_path} was kept under another policy; a budget cannot be '
                'changed by starting again with a new one'
            )
        return stored

    def _store_ledger(self) -> None:
        if self.ledger_path is None or self._ledger is None:
            return
        scratch = self.ledger_path.with_name(self.ledger_path.name + '.part')
        scratch.write_text(
            json.dumps(self._ledger.to_dict(), indent=1) + '\n', encoding='utf-8'
        )
        scratch.replace(self.ledger_path)

    def describe(self) -> dict[str, Any]:
        """What the server may know before training: name, public size and settings."""
        simulation = self._simulation
        private = self.settings.policy is not None and self.settings.plan.dp is not None
        return {
            'name': self.name,
            'rows': int(self.data.n_train),
            'settings': json.dumps(self.settings.described(), sort_keys=True),
            'protection': list(simulation._protection()) if private else [],
            'caveats': list(simulation._caveats()) if private else [],
            'flags': list(simulation._flags.messages),
        }

    def train(self, state: State, round_index: int, index: int, seed: int) -> State:
        """Train one round from ``state`` and return this participant's model.

        ``index`` is this participant's place in the server's list and ``seed`` the run's
        public seed; together with the round they name the random streams, exactly as in
        the simulator. With ``secure_noise`` (the default) the noise and the choice of rows
        do not come from them.
        """
        if round_index != self._next_round:
            raise ValueError(
                f'{self.name!r} expected round {self._next_round} and was asked for round '
                f'{round_index}; a round is trained once'
            )
        simulation = self._simulation
        worker = self.settings.model_fn()
        set_state(worker, state)
        torch.manual_seed(derive_seed(seed, 'train', round_index, index))
        table = simulation._training_tables(seed)[0]
        simulation._train_one(
            worker,
            table,
            self.name,
            self._loss,
            state,
            self._ledger,
            self._calibration,
            seed,
            round_index,
            index,
        )
        # The release is on record before the update leaves this machine.
        self._store_ledger()
        self._next_round += 1
        return get_state(worker)

    def spent(self) -> list[dict[str, Any]]:
        """This participant's recorded releases, as plain data for the server's report."""
        if self._ledger is None:
            return []
        return [event.to_dict() for event in self._ledger.events(self.name)]


def participant_app(participant: Participant) -> ClientApp:
    """The Flower ``ClientApp`` of ``participant``.

    It answers two kinds of message: a query, with the participant's name, public size and
    settings, and a training message, with its model after one round. The program that
    holds it has to stay alive for the whole run: a participant that is started again
    counts the run as new, and its ledger file refuses a second run on a spent budget.
    """
    app = ClientApp()

    @app.query()  # type: ignore[untyped-decorator,unused-ignore]
    def describe(message: Message, context: Context) -> Message:
        described = participant.describe()
        return Message(RecordDict({REPLY: ConfigRecord(described)}), reply_to=message)

    @app.train()  # type: ignore[untyped-decorator,unused-ignore]
    def train(message: Message, context: Context) -> Message:
        config = values_of(message, CONFIG)
        round_index = int(config['round'])
        trained = participant.train(
            state_of(message), round_index, int(config['index']), int(config['seed'])
        )
        reply = ConfigRecord(
            {
                'name': participant.name,
                'round': round_index,
                'spent': json.dumps(participant.spent()),
            }
        )
        return Message(
            RecordDict({ARRAYS: ArrayRecord(torch_state_dict=trained), REPLY: reply}),
            reply_to=message,
        )

    return app
