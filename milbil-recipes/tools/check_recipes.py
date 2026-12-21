#!/usr/bin/env python3
"""
Check the recipe files in data/ against tools/FORMAT.md.

    python3 tools/check_recipes.py              # every data/*.json
    python3 tools/check_recipes.py data/x.json  # just one file

Prints each problem and a count of recipes (with variants) per file. Exits 1
if anything is wrong.
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

CATS = {'cakes', 'sweets', 'desserts', 'breakfast', 'drinks', 'baking', 'lunch', 'snacks', 'dinner'}
LEVELS = {'easy', 'medium', 'hard'}
DECO = set('''none berries strawberries blueberries raspberries cherries banana lemon orange lime mint
herbs chocolate chips sprinkles nuts seeds cream caramel sauce cookie coconut cheese tomato chilli
marshmallows icing-sugar mango kiwi apple peach passionfruit sesame spring-onion egg avocado candy oreo
pineapple grapes watermelon olives mushroom corn peas'''.split())

C = 'color'      # one #rrggbb, or "" where the table says so
CL = 'colors'    # a list of #rrggbb
B = 'bool'
KINDS = {
    'slice':     {'crust': C, 'body': C, 'top': C},
    'cake':      {'body': C, 'icing': C, 'layers': 'int'},
    'cupcakes':  {'case': C, 'body': C, 'icing': C},
    'muffins':   {'body': C, 'case': C},
    'cookies':   {'body': C},
    'bars':      {'body': C, 'top': C, 'base': C},
    'balls':     {'body': C, 'coat': C},
    'donuts':    {'body': C, 'icing': C},
    'pancakes':  {'body': C, 'syrup': C},
    'waffles':   {'body': C, 'syrup': C},
    'crepes':    {'body': C, 'filling': C},
    'pie':       {'crust': C, 'filling': C, 'lattice': B},
    'dish':      {'fill': C, 'top': C},
    'bowl':      {'fill': C, 'style': ['smooth', 'chunky', 'noodles', 'grains', 'leafy'], 'chunks': CL},
    'pasta':     {'pasta': C, 'sauce': C, 'style': ['spaghetti', 'tubes', 'shells', 'bows']},
    'plate':     {'main': C, 'shape': ['slab', 'drumsticks', 'pieces', 'balls', 'mound', 'roll'],
                  'side': C, 'side2': C, 'sauce': C},
    'pizza':     {'sauce': C, 'cheese': C, 'toppings': CL},
    'burger':    {'bun': C, 'patty': C, 'cheese': B, 'salad': B},
    'sandwich':  {'bread': C, 'fillings': CL},
    'wraps':     {'wrap': C, 'fillings': CL},
    'tacos':     {'shell': C, 'fillings': CL},
    'toast':     {'bread': C, 'topping': C},
    'eggs':      {'style': ['fried', 'scrambled', 'omelette', 'boiled']},
    'glass':     {'liquid': C, 'liquid2': C, 'cream': B, 'straw': B},
    'mug':       {'liquid': C, 'cream': B},
    'jar':       {'layers': CL},
    'icecream':  {'scoops': CL, 'cone': B},
    'popsicles': {'colors': CL},
    'skewers':   {'chunks': CL},
    'sushi':     {'style': ['rolls', 'nigiri'], 'fill': CL},
    'dumplings': {'body': C, 'style': ['steamed', 'fried'], 'sauce': C},
    'pieces':    {'body': C, 'shape': ['sticks', 'nuggets', 'rolls', 'wedges', 'triangles', 'rounds'], 'dip': C},
    'bread':     {'crust': C, 'crumb': C,
                  'shape': ['loaf', 'round', 'rolls', 'baguette', 'croissants', 'pretzels', 'scones', 'plait']},
    'pudding':   {'body': C, 'sauce': C},
    'meringue':  {'style': ['pavlova', 'kisses'], 'cream': C},
}
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')
ID = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def check_pic(pic, where, problems, partial=False):
    if not isinstance(pic, dict):
        problems.append(f'{where}: pic is not an object')
        return
    kind = pic.get('kind')
    if not partial and kind not in KINDS:
        problems.append(f'{where}: pic kind {kind!r} is not one of the kinds')
        return
    spec = KINDS.get(kind, {})
    for key, val in pic.items():
        if key in ('kind',):
            continue
        if key == 'deco':
            if val not in DECO:
                problems.append(f'{where}: deco {val!r} is not in the list')
            continue
        want = spec.get(key)
        if want is None:
            if partial:     # a variant's pic can only change fields its base kind has; checked after merging
                continue
            problems.append(f'{where}: {kind} pictures have no field {key!r}')
            continue
        bad = False
        if want == C:
            bad = not (val == '' or (isinstance(val, str) and HEX.match(val)))
        elif want == CL:
            bad = not (isinstance(val, list) and all(isinstance(v, str) and HEX.match(v) for v in val))
        elif want == B:
            bad = not isinstance(val, bool)
        elif want == 'int':
            bad = not (isinstance(val, int) and 1 <= val <= 3)
        elif isinstance(want, list):
            bad = val not in want
        if bad:
            problems.append(f'{where}: {key} = {val!r} is not right for {kind}')


def expand(r):
    """The base recipe and every variant, as complete recipes (as the game builds them)."""
    out = [r]
    for v in r.get('variants', []) or []:
        rr = dict(r)
        rr.pop('variants', None)
        rr['id'] = r['id'] + '--' + slug(v.get('name', ''))
        rr['name'] = v.get('name', '')
        remove = set(v.get('remove', []))
        rr['ing'] = [i for i in r['ing'] if i not in remove] + list(v.get('add', []))
        rr['tags'] = list(r['tags']) + list(v.get('tags', []))
        rr['steps'] = list(r['steps']) + ([v['step']] if v.get('step') else [])
        rr['pic'] = {**r['pic'], **v.get('pic', {})}
        for k in ('level', 'mins', 'wait'):
            if k in v:
                rr[k] = v[k]
        out.append(rr)
    return out


def check_file(path, seen):
    problems = []
    try:
        with open(path, encoding='utf-8') as f:
            data = json.load(f)
    except Exception as e:      # noqa: BLE001 - any parse failure is the answer
        return [f'{path}: not valid JSON: {e}'], 0
    if not isinstance(data, list):
        return [f'{path}: the file must be a JSON array'], 0
    count = 0
    for n, r in enumerate(data):
        where = f'{os.path.basename(path)}[{n}] {r.get("id", "?")}'
        for key, kind in (('id', str), ('name', str), ('level', str), ('mins', int), ('wait', str),
                          ('serves', int), ('cat', str), ('tags', list), ('pic', dict), ('ing', list), ('steps', list)):
            if not isinstance(r.get(key), kind):
                problems.append(f'{where}: {key} is missing or not a {kind.__name__}')
        if problems and problems[-1].startswith(where + ': id'):
            continue
        if not ID.match(r.get('id', '')):
            problems.append(f'{where}: id must be lowercase words joined by -')
        if r.get('level') not in LEVELS:
            problems.append(f'{where}: level must be easy, medium or hard')
        if r.get('cat') not in CATS:
            problems.append(f'{where}: cat {r.get("cat")!r} is not a category')
        if not 3 <= len(r.get('ing', [])) <= 16:
            problems.append(f'{where}: needs 3-16 ingredients')
        if not 2 <= len(r.get('steps', [])) <= 12:
            problems.append(f'{where}: needs 2-12 steps')
        if any(t != t.lower() for t in r.get('tags', [])):
            problems.append(f'{where}: tags must be lowercase')
        check_pic(r.get('pic', {}), where, problems)
        for v in r.get('variants', []) or []:
            vw = f'{where} / {v.get("name", "?")}'
            if not v.get('name'):
                problems.append(f'{vw}: variant has no name')
            for line in v.get('remove', []):
                if line not in r.get('ing', []):
                    problems.append(f'{vw}: remove {line!r} is not one of the ingredient lines')
            if 'pic' in v:
                check_pic(v['pic'], vw, problems, partial=True)
            if 'level' in v and v['level'] not in LEVELS:
                problems.append(f'{vw}: level must be easy, medium or hard')
        for rr in expand(r):
            if rr['id'] in seen:
                problems.append(f'{where}: id {rr["id"]} is used twice (also in {seen[rr["id"]]})')
            seen[rr['id']] = os.path.basename(path)
            check_pic(rr['pic'], f'{where} as {rr["name"]}', problems)
            count += 1
    return problems, count


def main():
    paths = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, 'data', '*.json')))
    seen, total, bad = {}, 0, 0
    for p in paths:
        problems, count = check_file(p, seen)
        total += count
        print(f'{os.path.basename(p)}: {count} recipes' + (f', {len(problems)} problems' if problems else ''))
        for line in problems:
            print('  ', line)
        bad += len(problems)
    print(f'{total} recipes in all' + (f', {bad} problems' if bad else ', all fine'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
