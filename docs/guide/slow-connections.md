# Slow connections

For participants on slow, metered or unreliable links. What counts is how many bytes a participant
has to upload in a round, and how many rounds there are.

## What a participant uploads

Without any measure, a participant uploads its whole model as 32-bit numbers in every round. The
library's secure sum sends whole numbers of a few bits each and so roughly halves that, while also
hiding single updates from the server.

Measured per round, against the same update as plain 32-bit numbers (the table is in [Results at a
glance](../RESULTS_OVERVIEW.md)):

- **The default plan through the secure sum** (12-bit values): a little under half the plain size on
  two tables with five participants.
- **Shared noise** with ordinary noise: 0.36 to 0.48 of the plain size on two tables. But this plan
  needs many more rounds, so over a whole run it uploaded more, not less, in our measurements.
- **Encryption (CKKS)** is the opposite of a saving: 17 and 59 times the plain size for our two
  networks. It is kept for research only.

## See the sizes for your own model

```python
import numpy as np

import obscuradp as odp

generator = np.random.default_rng(1)
participants = []
for index, name in enumerate(('north', 'south', 'east')):
    features = generator.normal(size=(200, 6)).astype(np.float32)
    outcome = (features[:, 0] > 0.5).astype(np.float32)
    participants.append(
        odp.tables.make_client_data(name, features, outcome, seed=index)
    )


def upload(secure_sum):
    result = odp.Simulation(
        model_fn=lambda: odp.models.TabularMLP(6, hidden=(16,)),
        clients=participants,
        plan=odp.Plan(dp=odp.LocalDPSGD(), secure_sum=secure_sum),
        policy=odp.PrivacyPolicy(epsilon=2.0, delta=1e-4),
        rounds=2,
        evaluate_every=0,
    ).run(seed=0)
    return result.communication


plain = upload(None)
masked = upload(odp.PairwiseMasking())
print('plain numbers:', int(plain['upload_bytes_per_round']), 'bytes per round')
print(
    'through the secure sum:', int(masked['upload_bytes_per_round']), 'bytes per round'
)
print('share of the plain size:', round(masked['ratio'], 2))
print('sent once, at the start:', int(masked['setup_bytes']), 'bytes')
```

## What to change first

1. **Fewer rounds.** Every round is one upload and one download. With the default plan a participant
   can train several times over its rows in one round (`local_epochs`), so a run needs tens of
   rounds, not hundreds.
2. **A smaller model.** The upload grows with the number of numbers in the model. Logistic
   regression on a table is a few dozen numbers.
3. **The secure sum.** It halves the upload and hides single updates.
   `PairwiseMasking(value_bits=8)` sends fewer bits still, which cost some accuracy in one of our
   comparisons.
4. **Not the shared-noise plans, if the total matters.** They send less per round and need many more
   rounds.

## What the library does not do yet

- A round in which a participant drops out fails; nothing is repeated for free. Links that drop
  often will lose rounds.
- Downloads are not made smaller: every participant receives the whole model in every round.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
