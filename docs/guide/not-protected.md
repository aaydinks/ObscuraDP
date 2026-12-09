# What this does not protect against

A privacy budget is a precise promise about one thing: what the training run's releases give away
about one protected unit. Everything else needs other means. Every privacy report repeats the main
points of this page under "Not covered by this report".

## Outside the budget

- **Validation and test rows.** Only training rows are protected. Scores computed on the other rows,
  and the rows themselves, are not.
- **Anything computed from private rows outside the library.** Averages used to scale a column, a
  list of categories read off the data, a learning rate chosen by looking at private results: each
  gives something away that no budget here pays for. Declare ranges and lists from public knowledge
  ([Partner kit](partner-kit.md)).
- **Earlier and later runs.** A budget covers one run. Every further run on the same rows adds to
  what is given away.
- **People with many rows.** The default unit is one row. Somebody with twenty rows in a table is
  protected twenty times more weakly than the report's figure suggests.
- **Rows of a rare class.** They are protected by the same proven limit, but our attack tests found
  them far more easily than the average row ([Choosing your privacy budget](choosing-a-budget.md)).

## Outside the mathematics

- **Whoever does not follow the protocol.** A participant that sends something else, or a server
  that alters messages, is outside what the report covers.
- **Side channels.** How long a step takes, how large a message is, and who was online are visible
  to whoever watches the network.
- **What is treated as public.** The number of training rows each participant declares, the columns
  and their ranges, and the shape of the model.
- **Unchecked keys in the shared-noise plans.** There the participants split the noise and rely on a
  secure sum. The library does not yet check the participants' keys against a list agreed
  beforehand. A server that swaps keys could read single messages, and then the stated budget would
  not hold. The default plan does not depend on this: every update carries all of its own noise.
- **Noise drawn from a seed.** Examples draw their noise from the run's seed so that they can be
  repeated. Anyone who knows the seed can remove that noise. Real rows need `secure_noise=True`.

## Outside this project's evidence

- **No outside review.** Nobody outside the project has checked the code, the proofs it relies on or
  the results.
- **Attack tests show what those attacks found.** They can catch a broken setup, such as noise that
  is missing. They cannot confirm that a budget holds.
- **Our measurements are on five datasets**, one of them made up. They say how the methods behaved
  there.

## What does help

- Keep raw rows where they are: that is what federated training is for.
- Use the strictest budget you can defend, and judge it by the rows that matter most.
- Run `obscuradp doctor` before real rows are read and `obscuradp report verify` after every run.
- Hand out the [privacy label](partner-kit.md) with a model, so that whoever receives it knows what
  was promised and what was not.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
