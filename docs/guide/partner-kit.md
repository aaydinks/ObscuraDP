# Partner kit

Three things for an organization that considers joining a run. All of them work **before any real
row is read**.

## 1. A declaration of your columns

Private training needs to know, for every column, what values are allowed: a range for a number, a
list for a label. These must come from **public knowledge** (a form's allowed values, a reference
range, a device's limits). A range read off the private rows gives something away about them that no
budget pays for.

Copy the template `docs/partner/feature_bounds_template.json` from the repository and fill in one
entry per column:

```json
{
  "features": [
    {"name": "age", "kind": "number", "lower": 18, "upper": 95,
     "source": "the intake form allows 18 to 95"},
    {"name": "sex", "kind": "category", "categories": ["female", "male"],
     "source": "the two choices of the intake form"}
  ]
}
```

- A **number** needs `lower` and `upper`. Values outside are cut off at the range. `missing` is the
  value used for an empty or unreadable entry (by default the middle of the range).
- A **category** needs `categories`. An entry that is not on the list counts as none of them.
- `source` is for people. It says where the range or list comes from, so that the others can check
  that it is public.

All participants of a run use the same declaration. In Python it becomes a schema that turns raw
columns into the numbers the model sees:

```python
import obscuradp as odp

declared = {
    'features': [
        {'name': 'age', 'kind': 'number', 'lower': 18, 'upper': 95},
        {'name': 'sex', 'kind': 'category', 'categories': ['female', 'male']},
    ]
}
schema = odp.tables.schema_from_dict(declared)
encoded = schema.encode({'age': [40, 71, 120], 'sex': ['female', 'male', 'unknown']})
print(schema.columns)
print(encoded)  # the age of 120 is cut off at 95; "unknown" is neither category
```

## 2. A dry run: `obscuradp doctor`

```bash
obscuradp doctor
```

```bash
obscuradp doctor --bounds my_columns.json
```

The doctor checks, on made-up rows only:

- that the installation is complete;
- that a private run stays within its budget and leaves a report that recomputes;
- that a spent budget refuses further releases;
- where Flower is installed, that its usage reports are switched off;
- with `--bounds`: that your declaration can be read, that rows following it stay inside the encoded
  range, and that a private run works on such rows.

It reads no table, writes no file and opens no network connection. It ends with status 0 if
everything is in order and 1 otherwise. A clean result says that the setup works here. It says
nothing about how a model will do on your rows.

## 3. A privacy label for a trained model

```bash
obscuradp report label privacy_report.json --name "stroke risk model, 2026" --out label.md
```

The label is one page in plain words, written from the run's privacy report: what one protected unit
is, the budget and what was spent, the proven limit on what an attacker can find out, who is
protected from whom, and what is not covered. If the run allowed something that weakens its
guarantee, the label says so first.

A label is written only after the report has been recomputed from its recorded releases. For a
report that does not recompute, the command refuses and lists what disagrees.

Hand the label out with the model, and keep the report file: whoever doubts the label can ask for
the file and run `obscuradp report verify` on it.

## A short checklist before real rows are read

1. Every range and list in the declaration comes from public knowledge, and its `source` says which.
2. The budget was agreed before anybody looked at results ([Choosing your privacy
   budget](choosing-a-budget.md)).
3. `obscuradp doctor --bounds <your file>` ends with "all in order" on every participant's machine.
4. Everybody has read [What this does not protect against](not-protected.md).
5. Real runs use `secure_noise=True`, and each participant keeps its ledger.

<!-- SPDX-FileCopyrightText: 2026 The Obscura DP contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
