from persona_runner import run

def test_frozen_persona_suite_matches_reading_of_rules():
    rows = run()
    assert len(rows) == 30
    assert all(row['pass'] for row in rows), [row for row in rows if not row['pass']]
