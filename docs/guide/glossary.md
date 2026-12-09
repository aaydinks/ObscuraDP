# Glossary

Words as these pages use them, in everyday terms.

**Advantage (of an attacker).** How much more often an attacker says "used" for a record that was
used in training than for one that was not. 0% is a coin flip. The budget puts a proven limit on it.

**AUC.** A score for a model with a yes/no outcome: how well it ranks the "yes" rows above the "no"
rows. 0.5 is guessing, 1 is perfect. It does not depend on where the yes/no cut-off is put.

**Budget (privacy budget), epsilon.** One number for a whole training run that says how much the run
may give away about any one protected unit. Smaller is stricter.

**Class weighting.** Giving the rows of a rare outcome more weight in training, so that the model
does not ignore them. The weight comes from a publicly known rate, not from counting private rows.

**Clipping.** Shortening what one record (or one participant) can contribute to a training step to a
fixed length, so that the noise can be sized to hide it.

**Colluding.** Working together against the others. The shared-noise plans ask how many participants
may work together with the server, and the report shows the budget for every such number.

**Declaration (of columns).** A list of the allowed values of every column, from public knowledge: a
range for a number, a list for a label.

**Delta.** A very small number that comes with the budget: the chance that the promise fails
outright. It should be well below one over the number of training rows.

**Federated training.** Training one shared model on data that stays with its holders. Only model
updates travel.

**Ledger.** The record of every noisy release a participant has made, and what it has spent of its
budget. A release is written down before it happens.

**Noise.** Random numbers added on purpose, sized so that the presence or absence of one record
cannot be told from the result with more than the stated advantage.

**Participant.** One holder of data in a run: a clinic, an office, a device.

**Plan.** How a run is protected: who adds the noise, and whether updates go through a secure sum.

**Privacy label.** One page that travels with a trained model: what was promised, what was spent,
who is protected from whom, and what is not covered.

**Privacy report.** The full record of a run's promise and spending, with every release, so that
anyone can recompute it.

**Release.** Anything computed from private rows that leaves a participant, such as a model update.

**Round.** One cycle of a run: the participants train from the shared model, send their updates, and
the server combines them into the next shared model.

**Secure sum.** A way for the server to learn only the total of the participants' messages and no
single message. Here it is done with masks that cancel out when all messages are added.

**Seed.** The number from which a program draws its "random" choices. The same seed gives the same
run. Noise drawn from a seed can be removed by anyone who knows the seed.

**Shared noise.** A plan in which the participants split the noise between them, so that less is
needed in total, at the price of trusting the secure sum and an assumption about who works together.

**Unit (of privacy).** What the budget protects: one row of a table, or one whole participant with
everything it contributes.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
