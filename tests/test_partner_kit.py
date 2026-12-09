# SPDX-FileCopyrightText: 2026 The Obscura DP contributors
# SPDX-License-Identifier: Apache-2.0
"""The partner kit: a declaration of columns in a file, the dry run, the privacy label."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import numpy as np
import pytest

import obscuradp as odp
from obscuradp import doctor
from obscuradp.cli import main
from obscuradp.label import LabelRefused, privacy_label
from obscuradp.tables import (
    CategoricalFeature,
    NumericFeature,
    TableSchema,
    load_schema,
    made_up_rows,
    schema_from_dict,
    schema_to_dict,
)

TEMPLATE = (
    Path(__file__).resolve().parents[1]
    / 'docs'
    / 'partner'
    / 'feature_bounds_template.json'
)
SCHEMA = TableSchema(
    (
        NumericFeature('age', 18, 95),
        NumericFeature('pressure', 70, 250, 120),
        CategoricalFeature('sex', ('female', 'male')),
    )
)


# --------------------------------------------------------------------- the declaration file


def test_a_declaration_survives_being_written_and_read(tmp_path: Path) -> None:
    written = schema_to_dict(SCHEMA)
    assert schema_from_dict(written) == SCHEMA
    assert written['features'][1] == {
        'name': 'pressure',
        'kind': 'number',
        'lower': 70.0,
        'upper': 250.0,
        'missing': 120.0,
    }
    path = tmp_path / 'columns.json'
    # What a partner adds for people (where a range comes from) is kept out of the way.
    written['features'][0]['source'] = 'the intake form'
    path.write_text(json.dumps(written), encoding='utf-8')
    assert load_schema(path) == SCHEMA


@pytest.mark.parametrize(
    ('declared', 'words'),
    [
        ({}, 'needs a list "features"'),
        ({'features': []}, 'needs a list "features"'),
        ({'features': [{'kind': 'number'}]}, 'column 1 of the declaration has no name'),
        (
            {'features': [{'name': 'age', 'kind': 'number', 'lower': 1}]},
            "'age' needs a declared range",
        ),
        (
            {'features': [{'name': 'sex', 'kind': 'category'}]},
            "'sex' needs a declared list",
        ),
        (
            {'features': [{'name': 'x', 'kind': 'date'}]},
            "must be 'number' or 'category'",
        ),
    ],
)
def test_an_incomplete_declaration_says_what_is_missing(
    declared: dict[str, object], words: str
) -> None:
    with pytest.raises(ValueError, match=words):
        schema_from_dict(declared)


def test_a_file_that_is_no_declaration_is_refused(tmp_path: Path) -> None:
    path = tmp_path / 'columns.json'
    path.write_text('age: 18 to 95', encoding='utf-8')
    with pytest.raises(ValueError, match='is not JSON'):
        load_schema(path)
    path.write_text('[1, 2]', encoding='utf-8')
    with pytest.raises(ValueError, match='does not hold a declaration'):
        load_schema(path)
    with pytest.raises(OSError, match='columns'):
        load_schema(tmp_path / 'no_columns.json')


def test_made_up_rows_follow_the_declaration_and_the_seed() -> None:
    rows = made_up_rows(SCHEMA, 500, seed=3)
    assert rows == made_up_rows(SCHEMA, 500, seed=3)
    assert rows != made_up_rows(SCHEMA, 500, seed=4)
    assert min(rows['age']) >= 18
    assert max(rows['age']) <= 95
    assert set(rows['sex']) == {'female', 'male'}
    encoded = SCHEMA.encode(rows)
    assert encoded.shape == (500, SCHEMA.width)
    assert float(np.abs(encoded).max()) <= 1.0
    with pytest.raises(ValueError, match='at least 1'):
        made_up_rows(SCHEMA, 0, seed=0)


def test_the_template_is_a_declaration_the_library_reads() -> None:
    if not TEMPLATE.is_file():
        pytest.skip('the documents are not part of this installation')
    schema = load_schema(TEMPLATE)
    assert [feature.name for feature in schema.features] == [
        'age',
        'systolic_pressure',
        'sex',
        'smoking',
    ]
    # Every entry of the template says where its range or list comes from.
    declared = json.loads(TEMPLATE.read_text(encoding='utf-8'))['features']
    assert all(column.get('source') for column in declared)


# --------------------------------------------------------------------- the dry run


def test_the_doctor_finds_a_working_setup_in_order(
    capsys: pytest.CaptureFixture[str],
) -> None:
    checks = doctor.run_doctor()
    assert all(check.passed for check in checks), [
        check for check in checks if not check.passed
    ]
    names = [check.name for check in checks]
    assert names[:3] == [
        'The installation is complete',
        'A private run stays within its budget and its report recomputes',
        'A spent budget refuses further releases',
    ]
    # Flower's usage reports are looked at only where Flower is installed.
    assert ("Flower's usage reports are switched off" in names) == (
        importlib.util.find_spec('flwr') is not None
    )
    assert main(['doctor']) == 0
    printed = capsys.readouterr().out
    assert 'all in order' in printed
    assert (
        'No table was read, no file was written and no network connection was opened.'
        in printed
    )


def test_the_doctor_tries_a_declaration_on_made_up_rows(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / 'columns.json'
    path.write_text(json.dumps(schema_to_dict(SCHEMA)), encoding='utf-8')
    checks = doctor.run_doctor(str(path))
    assert all(check.passed for check in checks)
    assert [check.name for check in checks][-3:] == [
        'The declaration of columns can be read',
        'Rows that follow the declaration stay inside the encoded range',
        'A private run works on rows that follow the declaration',
    ]
    assert '3 declared columns become 4 numbers per row' in checks[-3].detail
    # A declaration that cannot be used fails the dry run and says why.
    path.write_text(
        '{"features": [{"name": "age", "kind": "number"}]}', encoding='utf-8'
    )
    assert main(['doctor', '--bounds', str(path)]) == 1
    printed = capsys.readouterr().out
    assert (
        "FAILED  The declaration of columns can be read: the number 'age' needs"
        in printed
    )
    assert '1 failed' in printed


# --------------------------------------------------------------------- the privacy label


@pytest.fixture(scope='module')
def stored_report() -> dict[str, object]:
    generator = np.random.default_rng(0)
    participants = []
    for index, name in enumerate(('north', 'south')):
        features = generator.normal(size=(200, 4)).astype(np.float32)
        outcome = (features[:, 0] > 0.5).astype(np.float32)
        participants.append(
            odp.tables.make_client_data(name, features, outcome, seed=index)
        )
    result = odp.Simulation(
        model_fn=lambda: odp.models.TabularMLP(4, hidden=(4,)),
        clients=participants,
        plan=odp.Plan(),
        policy=odp.PrivacyPolicy(2.0, 1e-4),
        rounds=2,
        evaluate_every=0,
    ).run(seed=1)
    assert result.report is not None
    return result.report.to_dict()


def test_a_label_says_what_was_promised_and_what_is_not_covered(
    stored_report: dict[str, object],
) -> None:
    label = privacy_label(stored_report, "the clinic's model")
    assert label.startswith("# Privacy label for the clinic's model\n")
    assert (
        "**Protected unit:** one record (one row of one participant's training table)."
        in label
    )
    assert 'epsilon = 2, delta = 0.0001' in label
    assert '(within the budget)' in label
    assert '**Participants:** 2 (north, south).' in label
    assert 'These are proven limits for the worst case, not measurements.' in label
    assert '## Who is protected from whom' in label
    assert 'has not been checked by anybody outside its project' in label
    assert 'obscuradp report verify' in label
    assert 'Read this first' not in label
    assert chr(0x2014) not in label


def test_no_label_is_written_for_a_report_that_does_not_recompute(
    stored_report: dict[str, object], tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    edited = json.loads(json.dumps(stored_report))
    edited['epsilon'] = 0.1
    with pytest.raises(LabelRefused, match='does not recompute'):
        privacy_label(edited)
    good, bad = tmp_path / 'report.json', tmp_path / 'edited.json'
    good.write_text(json.dumps(stored_report), encoding='utf-8')
    bad.write_text(json.dumps(edited), encoding='utf-8')
    assert main(['report', 'label', str(bad)]) == 1
    assert 'no label is written' in capsys.readouterr().out
    assert (
        main(
            [
                'report',
                'label',
                str(good),
                '--name',
                'a model',
                '--out',
                str(tmp_path / 'l.md'),
            ]
        )
        == 0
    )
    assert (
        (tmp_path / 'l.md')
        .read_text(encoding='utf-8')
        .startswith('# Privacy label for a model')
    )
    assert main(['report', 'label', str(good)]) == 0
    assert '# Privacy label for this model' in capsys.readouterr().out
    assert main(['report', 'label', str(tmp_path / 'missing.json')]) == 2


def test_a_weakened_guarantee_is_the_first_thing_a_label_says(
    stored_report: dict[str, object],
) -> None:
    flagged = json.loads(json.dumps(stored_report))
    flagged['unsafe_flags'] = [
        'trusted_server: the server adds the noise and sees every update'
    ]
    if odp.verify_report(flagged):
        pytest.skip("this report's flags are part of what is recomputed")
    label = privacy_label(flagged)
    assert label.index('Read this first') < label.index('## What was promised')
    assert 'trusted_server' in label
