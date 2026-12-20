import json
from pathlib import Path
from app.engine import evaluate_scheme

ROOT = Path(__file__).resolve().parent

def run():
    personas = json.loads((ROOT / 'personas.json').read_text(encoding='utf-8'))
    rules = json.loads((ROOT / 'rules' / 'pm_sym.json').read_text(encoding='utf-8'))
    rows = []
    for persona in personas:
        actual = evaluate_scheme(rules, persona['profile'])['status']
        expected = persona['expected']['pm-sym']
        rows.append({'id':persona['id'], 'label':persona['label'], 'expected':expected, 'actual':actual, 'pass':expected == actual})
    return rows

if __name__ == '__main__':
    rows = run()
    print(json.dumps({'total':len(rows), 'passed':sum(row['pass'] for row in rows), 'failed':[row for row in rows if not row['pass']]}, indent=2))
