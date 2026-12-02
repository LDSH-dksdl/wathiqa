#!/usr/bin/env python3
"""Validate a directed dependency graph against its declared mutual groups.
Usage: python verify_groups.py explore-data.js explore-groups.js
Reads local files only. Does not publish or modify data.
"""
import json
import sys
from pathlib import Path


def load(path, prefix):
    text = Path(path).read_text(encoding='utf-8').strip()
    if not text.startswith(prefix) or not text.endswith(';'):
        raise ValueError('Unexpected data format')
    return json.loads(text[len(prefix):-1])


def verify(moves, groups):
    reach = {}
    for key in moves:
        seen, todo = set(), [key]
        while todo:
            item = todo.pop()
            if item not in seen:
                seen.add(item)
                todo.extend(moves[item]['dep'])
        reach[key] = seen
    components = {frozenset(x for x in reach[k] if k in reach[x]) for k in moves}
    actual = {c for c in components if len(c) > 1}
    declared = [frozenset(g['members']) for g in groups.values()]
    if any(len(g['members']) != len(set(g['members'])) for g in groups.values()):
        raise ValueError('Repeated member')
    if len(set(declared)) != len(declared) or set(declared) != actual:
        raise ValueError('Group membership mismatch')
    return {'groups': len(actual), 'members': sum(map(len, actual)),
            'moves': len(moves), 'edges': sum(len(v['dep']) for v in moves.values())}


if __name__ == '__main__':
    data = load(sys.argv[1], 'window.SAMIA_DATA=')
    groups = load(sys.argv[2], 'window.SAMIA_GROUPS=')
    print(json.dumps(verify(data['moves'], groups), ensure_ascii=False))
