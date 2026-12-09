# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""A table's declared columns as a file a partner can fill in.

A declaration says, for every column, what values are allowed: a range for a number, a
list for a label. It must come from public knowledge (a form's allowed values, a reference
range), never from the private rows themselves. Writing it down in a file lets a partner
agree on it with the others, and lets ``obscuradp doctor`` try the whole setup on made-up
rows before any real row is read.

The file is JSON::

    {
      "features": [
        {"name": "age", "kind": "number", "lower": 18, "upper": 95,
         "source": "the intake form allows 18 to 95"},
        {"name": "sex", "kind": "category", "categories": ["female", "male"],
         "source": "the intake form's two choices"}
      ]
    }

``source`` is for people: it says where each range or list comes from. The library keeps
it but cannot check it.
"""

from __future__ import annotations

import json
import os
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import numpy as np

from obscuradp.tables.schema import CategoricalFeature, NumericFeature, TableSchema

NUMBER = 'number'
CATEGORY = 'category'


def schema_from_dict(data: Mapping[str, Any]) -> TableSchema:
    """The declared columns in ``data`` (the layout shown in this module's description).

    Raises:
        ValueError: If the declaration is incomplete or names a kind of column that does
            not exist. The message says which column and what is missing.
    """
    declared = data.get('features')
    if not isinstance(declared, list) or not declared:
        raise ValueError(
            'a declaration needs a list "features" with at least one column'
        )
    features: list[NumericFeature | CategoricalFeature] = []
    for position, column in enumerate(declared, start=1):
        if not isinstance(column, Mapping) or not isinstance(column.get('name'), str):
            raise ValueError(f'column {position} of the declaration has no name')
        name, kind = column['name'], column.get('kind')
        if kind == NUMBER:
            if 'lower' not in column or 'upper' not in column:
                raise ValueError(
                    f'the number {name!r} needs a declared range: lower and upper'
                )
            features.append(
                NumericFeature(
                    name,
                    float(column['lower']),
                    float(column['upper']),
                    None if column.get('missing') is None else float(column['missing']),
                )
            )
        elif kind == CATEGORY:
            categories = column.get('categories')
            if not isinstance(categories, list) or not categories:
                raise ValueError(
                    f'the label {name!r} needs a declared list: categories'
                )
            features.append(
                CategoricalFeature(name, tuple(str(label) for label in categories))
            )
        else:
            raise ValueError(
                f'column {name!r} has the kind {kind!r}; it must be {NUMBER!r} or {CATEGORY!r}'
            )
    return TableSchema(tuple(features))


def schema_to_dict(schema: TableSchema) -> dict[str, Any]:
    """``schema`` in the layout that ``schema_from_dict`` reads."""
    features: list[dict[str, Any]] = []
    for feature in schema.features:
        if isinstance(feature, NumericFeature):
            column: dict[str, Any] = {
                'name': feature.name,
                'kind': NUMBER,
                'lower': feature.lower,
                'upper': feature.upper,
            }
            if feature.missing is not None:
                column['missing'] = feature.missing
        else:
            column = {
                'name': feature.name,
                'kind': CATEGORY,
                'categories': list(feature.categories),
            }
        features.append(column)
    return {'features': features}


def load_schema(path: str | os.PathLike[str]) -> TableSchema:
    """Read a declaration file.

    Raises:
        OSError: If the file cannot be read.
        ValueError: If it is not JSON or not a complete declaration.
    """
    try:
        data = json.loads(Path(path).read_text(encoding='utf-8'))
    except json.JSONDecodeError as error:
        raise ValueError(f'{path} is not JSON: {error}') from error
    if not isinstance(data, Mapping):
        raise ValueError(f'{path} does not hold a declaration')
    return schema_from_dict(data)


def made_up_rows(schema: TableSchema, rows: int, seed: int) -> dict[str, list[Any]]:
    """Rows drawn at random from what ``schema`` allows. No row describes anybody.

    Numbers are spread evenly over their declared range and labels over their declared
    list. Such rows show whether a declaration can be used; they say nothing about how a
    model will do on real rows.
    """
    if rows < 1:
        raise ValueError('rows must be at least 1')
    generator = np.random.default_rng(seed)
    table: dict[str, list[Any]] = {}
    for feature in schema.features:
        if isinstance(feature, NumericFeature):
            table[feature.name] = generator.uniform(
                feature.lower, feature.upper, rows
            ).tolist()
        else:
            picked = generator.integers(0, len(feature.categories), rows)
            table[feature.name] = [feature.categories[int(index)] for index in picked]
    return table
