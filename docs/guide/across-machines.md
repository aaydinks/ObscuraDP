# Across real machines

`Simulation` plays every participant in one program. To run on separate machines, the library
connects to [Flower](https://flower.ai), a tool that carries messages between a server and
participants. This needs the optional extra:

```bash
pip install "obscuradp[flower]"
```

## What this first version covers

- **Covered:** the default plan, in which every participant adds all of its own noise, and runs
  without protection.
- **Not covered:** the secure sum and the plans that share the noise. They need keys that are
  exchanged and checked between machines, which is not built. The adapter refuses them in plain
  words.
- **Tested inside one program only.** No run across real machines has been made yet.

## The three objects

- **`RunSettings`** holds what every machine has to agree on: the plan, the total budget and the
  training settings. The server refuses to start if a participant was set up with other values.
- **`Participant`** is one participant's side: its rows, its own noise and its own budget ledger.
  Every release is written into the ledger before anything is sent.
- **`Federation`** is the server. It asks every participant in every round, averages what it is sent
  and puts the privacy report together. It holds no rows.

## Try it in one program

`LocalGrid` stands in for the network, so that the same objects can be tried without connecting any
machine. Nothing is sent anywhere.

```python
import numpy as np

import obscuradp as odp
from obscuradp import flower


def model_fn():
    return odp.models.TabularMLP(6, hidden=(8,))


settings = flower.RunSettings(
    model_fn=model_fn,
    plan=odp.Plan(),  # the default plan
    policy=odp.PrivacyPolicy(epsilon=4.0, delta=1e-4),
    rounds=2,
)
generator = np.random.default_rng(0)
participants = []
for index, name in enumerate(('east', 'north', 'south')):
    features = generator.normal(size=(300, 6)).astype(np.float32)
    outcome = (features[:, 0] > 0.8).astype(np.float32)
    table = odp.tables.make_client_data(name, features, outcome, seed=index)
    participants.append(
        flower.Participant(table, settings, ledger_path=f'ledger_{name}.json')
    )

grid = flower.LocalGrid([flower.participant_app(one) for one in participants])
result = flower.Federation(settings).run(grid, seed=0)

print(result.report.summary())
print("Flower's usage reports are switched off:", flower.telemetry_is_off())
```

On real machines each participant's program holds one `Participant` and hands
`flower.participant_app(participant)` to Flower as its ClientApp. The server calls
`flower.Federation(settings).run(grid, seed)` inside the main function of its ServerApp, where
Flower provides `grid`.

## The ledger file

With `ledger_path`, a participant keeps its ledger in a file.

- A release is in the file before the update leaves the machine.
- If the file exists when the program starts, what it records counts. A second run on the same rows
  is refused once the budget is spent, also after the program was started again.
- The budget cannot be raised by starting again with another policy: the file belongs to the policy
  it was written under.
- A participant whose program stops in the middle of a run cannot rejoin that run. It counts the run
  as new, and its ledger decides whether a new run still fits.

Keep the file with the rows it belongs to, and back it up with them.

## No usage reports

Flower sends usage figures to its makers unless it is told not to. This library promises to send
nothing anywhere, so loading `obscuradp.flower` switches that off before Flower is loaded.
`flower.telemetry_is_off()` says whether it is off in the running program, and `obscuradp doctor`
checks it where Flower is installed.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
