# Recipe: many devices

For an app or a service with thousands of users, where everything a user holds should be protected
at once and not only single rows.

## What changes

In the default plan the protected unit is one row. With `ClientLevelDP` the unit is a **whole
participant**: the report's promise then covers everything that participant contributes to training.
That is a much stronger promise, and it is paid for with the number of participants. Hiding one
participant takes noise of about the size of everything one participant contributes, and that noise
only averages out over many of them.

**It needs thousands of participants.** In our measurements it worked among 3,400 writers (73.1% of
test images right at a budget of 8, against 77.4% without protection) and failed among 644 speaking
roles, where the protected model did worse than always giving the most common answer. The library
warns below 1,000 participants.

## How a round goes

1. In every round each participant takes part or not by a secret coin of its own (`sampling_rate` is
   the chance).
2. Those who take part train without noise and shorten their change to the shared model to a fixed
   length (`clip_norm`).
3. The changes go through a secure sum together with a slice of noise from every participant, so the
   server sees only the noisy total.

## A small run to see the pieces

Twelve made-up participants are far too few for a useful model. The run below only shows the
settings and the report (it takes about half a minute). With so few, the library warns, and the
example says that it knows.

```python
import warnings

import numpy as np

import obscuradp as odp

generator = np.random.default_rng(0)
participants = []
for index in range(12):
    features = generator.normal(size=(30, 4)).astype(np.float32)
    outcome = (features[:, 0] > 0).astype(np.float32)
    participants.append(
        odp.tables.make_client_data(f'user-{index:02d}', features, outcome, seed=index)
    )

plan = odp.Plan(
    dp=odp.ClientLevelDP(sampling_rate=0.5, max_colluding=1),
    secure_sum=odp.PairwiseMasking(),
)
with warnings.catch_warnings():
    # twelve is far too few, on purpose
    warnings.simplefilter('ignore', odp.SmallFederationWarning)
    simulation = odp.Simulation(
        model_fn=lambda: odp.models.TabularMLP(4, hidden=()),
        clients=participants,
        plan=plan,
        policy=odp.PrivacyPolicy(epsilon=8.0, delta=1e-3, unit='client'),
        rounds=3,
        crypto_in_loop=False,  # the secure sum is simulated here to keep the example short
        allow_unsafe=True,  # twelve participants cannot support a small delta either
    )
    result = simulation.run(seed=0)

print(result.report.summary())
```

The report says what one unit is ("one participant"), how many participants are assumed to work with
the server, and that the secure sum was simulated in this run.

## What to decide

- **How many participants may work with the server** (`max_colluding`). The report shows the budget
  for every number, so you can see what happens if the assumption fails.
- **Whether you have enough participants.** Below a few thousand, expect little accuracy. Protecting
  single rows with the default plan may then be the more honest choice.
- **Across real machines** this plan is not available yet: the Flower adapter runs the default plan
  only ([Across real machines](across-machines.md)).

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
