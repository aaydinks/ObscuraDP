# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The server's side of a run through Flower."""

from __future__ import annotations

import json
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any

import torch

from obscuradp.aggregation import aggregate_states
from obscuradp.flower._flwr import (
    ArrayRecord,
    ConfigRecord,
    Grid,
    Message,
    MessageType,
    RecordDict,
)
from obscuradp.flower.participant import ARRAYS, CONFIG, REPLY, state_of, values_of
from obscuradp.flower.settings import RunSettings
from obscuradp.ledger import PrivacyLedger
from obscuradp.report import PrivacyReport
from obscuradp.seeding import derive_seed
from obscuradp.state import State, get_state

ASSEMBLED_CAVEAT = (
    'This report was put together by the server from what each participant reported about '
    "its own releases. Each participant's own ledger is the record of what it spent."
)


class FederationError(RuntimeError):
    """A run through Flower could not start, or a round could not be completed."""


@dataclass(frozen=True)
class FederationResult:
    """What a run through Flower leaves behind.

    Attributes:
        state: The final shared model.
        report: The privacy report, or ``None`` for a run without protection. It is put
            together from what the participants reported and says so.
        participants: Every participant's name with its public number of training rows,
            in the order the server used.
        rounds: Number of completed rounds.
        seed: The run's public seed.
    """

    state: State
    report: PrivacyReport | None
    participants: Mapping[str, int]
    rounds: int
    seed: int


@dataclass(frozen=True)
class _Member:
    node: int
    name: str
    rows: int
    described: Mapping[str, Any]


class Federation:
    """The server of a run: it asks, averages and writes the report. It holds no rows.

    Args:
        settings: The run's settings. Every participant must have been built with equal
            ones; the server checks this before the first round.
    """

    def __init__(self, settings: RunSettings) -> None:
        self.settings = settings

    def run(
        self, grid: Grid, seed: int, timeout: float | None = 3600.0
    ) -> FederationResult:
        """Run all rounds with the participants that ``grid`` reaches.

        Every participant takes part in every round. A round in which a participant does
        not answer, or answers with an error, fails the run: the model of the last complete
        round is not returned, and whoever had already sent an update has it on its ledger.

        Args:
            grid: Flower's connection to the participants (the argument of a ``ServerApp``'s
                main function), or a ``LocalGrid`` on one machine.
            seed: The run's public seed. It fixes the starting model.
            timeout: Seconds to wait for the answers of one round.

        Raises:
            FederationError: If the participants cannot be used as they are, or a round
                fails.
        """
        members = self._members(grid, timeout)
        torch.manual_seed(derive_seed(seed, 'init'))
        state = get_state(self.settings.model_fn())
        sizes = [member.rows for member in members]
        spent: dict[str, list[dict[str, Any]]] = {member.name: [] for member in members}
        for round_index in range(self.settings.rounds):
            messages = [
                Message(
                    RecordDict(
                        {
                            ARRAYS: ArrayRecord(torch_state_dict=state),
                            CONFIG: ConfigRecord(
                                {'round': round_index, 'index': index, 'seed': seed}
                            ),
                        }
                    ),
                    dst_node_id=member.node,
                    message_type=MessageType.TRAIN,
                )
                for index, member in enumerate(members)
            ]
            replies = _by_node(grid.send_and_receive(messages, timeout=timeout))
            _check_replies(replies, members, f'round {round_index}')
            updates = []
            for member in members:
                answer = values_of(replies[member.node], REPLY)
                if answer['name'] != member.name or int(answer['round']) != round_index:
                    raise FederationError(
                        f'round {round_index}: the answer from {member.name!r} is for '
                        'another participant or round'
                    )
                updates.append(state_of(replies[member.node]))
                spent[member.name] = json.loads(str(answer['spent']))
            state = aggregate_states(
                updates, sizes, weighted=self.settings.weighted_average
            )
        return FederationResult(
            state=state,
            report=self._report(members, spent),
            participants={member.name: member.rows for member in members},
            rounds=self.settings.rounds,
            seed=seed,
        )

    def _members(self, grid: Grid, timeout: float | None) -> list[_Member]:
        nodes = sorted(grid.get_node_ids())
        if not nodes:
            raise FederationError('no participant is connected')
        questions = [
            Message(RecordDict({}), dst_node_id=node, message_type=MessageType.QUERY)
            for node in nodes
        ]
        replies = _by_node(grid.send_and_receive(questions, timeout=timeout))
        missing = [
            node for node in nodes if node not in replies or replies[node].has_error()
        ]
        if missing:
            reasons = [_reason(replies[node]) for node in missing if node in replies]
            raise FederationError(
                f'{len(missing)} of {len(nodes)} participants did not describe themselves'
                + (': ' + '; '.join(reasons) if reasons else '')
            )
        members = []
        for node in nodes:
            described = values_of(replies[node], REPLY)
            members.append(
                _Member(node, str(described['name']), int(described['rows']), described)
            )
        members.sort(key=lambda member: member.name)
        names = [member.name for member in members]
        if len(set(names)) != len(names):
            raise FederationError('two participants use the same name')
        mine = json.dumps(self.settings.described(), sort_keys=True)
        differing = [
            member.name for member in members if member.described['settings'] != mine
        ]
        if differing:
            raise FederationError(
                "these participants were set up with other settings than the server's "
                f'(plan, budget, rounds, model or training settings): {", ".join(differing)}'
            )
        return members

    def _report(
        self, members: Sequence[_Member], spent: Mapping[str, list[dict[str, Any]]]
    ) -> PrivacyReport | None:
        policy = self.settings.policy
        if policy is None or self.settings.plan.dp is None:
            return None
        first = members[0].described
        for member in members[1:]:
            for part in ('protection', 'caveats'):
                if list(member.described[part]) != list(first[part]):
                    raise FederationError(
                        f'{member.name!r} states another {part} than {members[0].name!r}'
                    )
        flags: list[str] = []
        for member in members:
            flags.extend(
                text for text in member.described['flags'] if text not in flags
            )
        ledger = PrivacyLedger.from_dict(
            {
                'policy': policy.to_dict(),
                'scopes': {member.name: spent[member.name] for member in members},
            }
        )
        return PrivacyReport.from_ledger(
            ledger,
            protection=tuple(first['protection']),
            unsafe_flags=tuple(flags),
            caveats=(*first['caveats'], ASSEMBLED_CAVEAT),
        )


def _reason(reply: Message) -> str:
    return str(reply.error.reason or 'no reason given')


def _by_node(replies: Iterable[Message]) -> dict[int, Message]:
    return {int(reply.metadata.src_node_id): reply for reply in replies}


def _check_replies(
    replies: Mapping[int, Message], members: Sequence[_Member], when: str
) -> None:
    failed = []
    for member in members:
        reply = replies.get(member.node)
        if reply is None:
            failed.append(f'{member.name} (no answer)')
        elif reply.has_error():
            failed.append(f'{member.name} ({_reason(reply)})')
    if failed:
        raise FederationError(f'{when} failed: {"; ".join(failed)}')
