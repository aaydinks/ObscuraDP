# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""Preparing participants' tables without spending privacy budget."""

from obscuradp.tables.declaration import (
    load_schema,
    made_up_rows,
    schema_from_dict,
    schema_to_dict,
)
from obscuradp.tables.schema import CategoricalFeature, NumericFeature, TableSchema
from obscuradp.tables.split import ClientData, make_client_data, split_indices
from obscuradp.tables.synthetic import (
    SYNTHETIC_HEALTH_PRIOR,
    SYNTHETIC_HEALTH_SCHEMA,
    SyntheticTable,
    synthetic_health,
    synthetic_health_rows,
)

__all__ = [
    'SYNTHETIC_HEALTH_PRIOR',
    'SYNTHETIC_HEALTH_SCHEMA',
    'CategoricalFeature',
    'ClientData',
    'NumericFeature',
    'SyntheticTable',
    'TableSchema',
    'load_schema',
    'made_up_rows',
    'make_client_data',
    'schema_from_dict',
    'schema_to_dict',
    'split_indices',
    'synthetic_health',
    'synthetic_health_rows',
]
