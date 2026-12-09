# Recipe: a few sites with small tables

For three to ten clinics, schools or offices that each hold a table of a few hundred to a few
thousand rows and want one shared model for a yes/no outcome.

## Before any real row is read

1. **Agree on the columns and their allowed values**, from public knowledge only. Fill in the
   [declaration template](partner-kit.md) and try it:

   ```bash
   obscuradp doctor --bounds my_columns.json
   ```

2. **Agree on the budget** ([Choosing your privacy budget](choosing-a-budget.md)) and on how common
   the outcome is, again from public knowledge (a published rate, not a count of your own rows).
3. **Use a simple model.** For tables of a few thousand rows, logistic regression is the better
   protected choice: it has few numbers to hide noise in, and in our measurements it did better than
   a small network at strict budgets.

## A first run on made-up rows

The example below plays three sites on one machine with the library's made-up health table. No row
in it describes a real person. It uses logistic regression (a network without hidden layers), the
default plan and class weighting for a rare outcome.

```python
import obscuradp as odp

sites = odp.tables.synthetic_health(seed=7, sites=3, rows=1500)
columns = sites[0].train_x.shape[1]

plan = odp.Plan(
    dp=odp.LocalDPSGD(),  # every site adds all of its own noise
    imbalance=odp.imbalance.ClassWeighted(positive_prior=0.06),  # a public rate
)
simulation = odp.Simulation(
    model_fn=lambda: odp.models.TabularMLP(columns, hidden=()),  # logistic regression
    clients=sites,
    plan=plan,
    policy=odp.PrivacyPolicy(epsilon=1.0, delta=1e-5),
    rounds=3,
    choose_threshold=True,  # the yes/no cut-off is chosen on validation rows
)
result = simulation.run(seed=0)

print(result.report.summary())
print('AUC on test rows:', round(result.test['auc'], 3))
result.report.to_json('privacy_report.json')
```

For real rows, pass `secure_noise=True` to `Simulation`, so that the noise does not come from a
seed.

## Which plan

- **The default plan** (`LocalDPSGD`): each site adds all of its own noise. What leaves a site is
  protected from everybody, including the server. Start here.
- **Shared noise** (`DistributedDPSGD` with a secure sum): the sites split the noise, which needs
  less of it. In our measurements on a small table with five sites the averages favoured it, though
  five repeated runs could not show the difference by our written rule. In exchange you have to
  trust that no more than the assumed number of sites work together with the server, and the keys
  are not checked yet ([What this does not protect against](not-protected.md)).

The quickstart's section "Choose a plan" lists all plans side by side.

## After the run

1. Check the report: `obscuradp report verify privacy_report.json`.
2. Write the label that goes with the model:

   ```bash
   obscuradp report label privacy_report.json --name "stroke risk model, 2026" --out label.md
   ```

3. Remember what the budget covered. This run is spent. A second run on the same rows spends again.

## What to tell the people whose records are used

Say what the label says, in the same order: what one protected unit is, the budget, the proven limit
on what an attacker can find out, who is protected from whom, and what is not covered. Do not say
"your data cannot be identified": the promise is a limit, not an impossibility.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
