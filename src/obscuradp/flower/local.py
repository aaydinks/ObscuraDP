# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""A stand-in for Flower's network on one machine."""

from __future__ import annotations

import itertools
from collections.abc import Iterable, Sequence
from typing import Any

from obscuradp.flower._flwr import ClientApp, Context, Error, Grid, Message, RecordDict

_RUN = 1
_SERVER = 0
# What Flower's own error replies use for "the ClientApp raised an exception".
_CLIENT_APP_RAISED = 2


def _claim_identity() -> None:
    """Outside Flower's own runtime nobody has said which run this process belongs to."""
    try:
        from flwr.supercore.task_identity import TaskIdentity
    except ImportError:  # pragma: no cover - other versions of Flower need no identity
        return
    for name, value in (('_run_id', _RUN), ('_node_id', _SERVER), ('_task_id', 0)):
        if getattr(TaskIdentity, name, None) is None:
            setattr(TaskIdentity, name, value)


class LocalGrid(Grid):  # type: ignore[misc,unused-ignore]
    """Deliver messages to participants that live in this very program.

    It takes the place of Flower's connection (the ``grid`` a ``ServerApp`` is given) when
    the server and all participants are objects in one process: for tests, and for trying
    a setup before any machine is connected. Nothing is sent anywhere and no network
    connection is opened. A participant that raises an error answers with an error message,
    as it would across a network.

    Args:
        apps: The participants' ``ClientApp`` objects. They are numbered from 1.
    """

    def __init__(self, apps: Sequence[ClientApp]) -> None:
        _claim_identity()
        self._apps = {number: app for number, app in enumerate(apps, start=1)}
        self._contexts = {
            number: Context(
                run_id=_RUN,
                node_id=number,
                node_config={},
                state=RecordDict(),
                run_config={},
            )
            for number in self._apps
        }
        self._replies: dict[str, Message] = {}
        self._numbers = itertools.count(1)
        self._run: Any = None

    def set_run(self, run: Any) -> None:
        self._run = run

    @property
    def run(self) -> Any:
        if self._run is None:
            raise RuntimeError('a LocalGrid belongs to no Flower run')
        return self._run

    def create_message(
        self,
        content: RecordDict,
        message_type: str,
        dst_node_id: int,
        group_id: str,
        ttl: float | None = None,
    ) -> Message:
        return Message(content, dst_node_id, message_type, ttl=ttl, group_id=group_id)

    def get_node_ids(self) -> Iterable[int]:
        return list(self._apps)

    def _stamp(self, message: Message) -> str:
        identifier = f'local-{next(self._numbers)}'
        message.metadata.__dict__['_message_id'] = identifier
        return identifier

    def push_messages(self, messages: Iterable[Message]) -> Iterable[str]:
        identifiers = []
        for message in messages:
            identifier = self._stamp(message)
            node = message.metadata.dst_node_id
            try:
                if node not in self._apps:
                    raise LookupError(f'no participant has the number {node}')
                reply = self._apps[node](message, self._contexts[node])
            except Exception as error:
                reply = Message(
                    Error(
                        code=_CLIENT_APP_RAISED,
                        reason=f'{type(error).__name__}: {error}',
                    ),
                    reply_to=message,
                )
            self._stamp(reply)
            self._replies[identifier] = reply
            identifiers.append(identifier)
        return identifiers

    def pull_messages(
        self,
        reply_to_message_ids: Iterable[str] | None = None,
        *,
        message_ids: Iterable[str] | None = None,
    ) -> Iterable[Message]:
        asked = (
            reply_to_message_ids if reply_to_message_ids is not None else message_ids
        )
        wanted = list(self._replies) if asked is None else list(asked)
        return [self._replies.pop(name) for name in wanted if name in self._replies]

    def send_and_receive(
        self, messages: Iterable[Message], *, timeout: float | None = None
    ) -> Iterable[Message]:
        return list(self.pull_messages(list(self.push_messages(messages))))
