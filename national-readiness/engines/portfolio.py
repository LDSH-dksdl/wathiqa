"""Rehearse a small multi-case portfolio with shared tasks and exclusive calendars."""
import argparse
from itertools import product
import json
from plan import read


def assess(data):
    tasks = {t['id']: t for t in data['tasks']}
    if len(tasks) != len(data['tasks']):
        raise ValueError('duplicate task')
    calendar = {r: set(times) for r, times in data['calendar'].items()}
    protected = {(r, n) for row in data['reservations'] for r, n in
                 product([row['resource']], row['slots'])}
    if not protected <= {(r, n) for r, times in calendar.items() for n in times}:
        raise ValueError('reservation outside calendar')
    cases = data['cases']
    if not cases or len(cases) > 5 or len(tasks) > 16:
        raise ValueError('small rehearsal only')
    for t in tasks.values():
        if set(t['resources']) - calendar.keys() or t['duration'] < 1:
            raise ValueError('invalid resources or duration')
        if set(t['depends']) - tasks.keys() or t['id'] in t['depends']:
            raise ValueError('invalid dependency')
    for c in cases:
        if c['deadline'] < 1 or not c['options']:
            raise ValueError('invalid case')
        if any(set(option['tasks']) - tasks.keys() for option in c['options']):
            raise ValueError('unknown task')
    outcomes = []
    for selected in product(*(c['options'] for c in cases)):
        chosen = set().union(*(set(o['tasks']) for o in selected))
        # Shared products are computed once. A task may serve two owners only
        # where both case options explicitly cite that task.
        needed = set(chosen)
        for _ in tasks:
            needed |= {d for t in needed for d in tasks[t]['depends']}
        allowed = set().union(*(set(o['tasks']) for o in selected))
        allowed |= set(data.get('shared_prerequisites', []))
        if needed - allowed:
            continue
        budget = sum(tasks[t]['cost'] for t in needed)
        if budget > data['budget']:
            continue
        best = None
        def visit(placed, busy, trace):
            nonlocal best
            if len(placed) == len(needed):
                ends = {t['task']: t['end'] for t in trace}
                if any(max((ends[t] for t in option['tasks']), default=0) > case['deadline']
                       for case, option in zip(cases, selected)):
                    return
                finish = max(ends.values(), default=0)
                candidate = (finish, sorted(trace, key=lambda x:(x['start'],x['task'])))
                if best is None or (finish, [(x['start'],x['task']) for x in candidate[1]]) < (best[0], [(x['start'],x['task']) for x in best[1]]):
                    best = candidate
                return
            for name in sorted(needed - placed):
                task = tasks[name]
                if not set(task['depends']) <= placed:
                    continue
                earliest = max([1] + [next(x['end'] + 1 for x in trace if x['task'] == d)
                                      for d in task['depends']])
                # A task shared by two options must meet both deadlines.
                latest = min([c['deadline'] for c, option in zip(cases, selected)
                              if name in option['tasks']] or [data['horizon']])
                for start in range(earliest, min(latest, data['horizon']) - task['duration'] + 2):
                    end = start + task['duration'] - 1
                    slots = {(r, n) for r, n in product(task['resources'], range(start, end+1))}
                    if slots & (busy | protected) or any(n not in calendar[r] for r,n in slots):
                        continue
                    visit(placed | {name}, busy | slots,
                          trace + [dict(task=name,start=start,end=end)])
        visit(set(), set(), [])
        if best:
            outcomes.append(dict(options=[o['id'] for o in selected],cost=budget,
                                 finish=best[0],schedule=best[1],tasks=sorted(needed)))
    outcomes.sort(key=lambda x:(x['cost'],x['finish'],x['options']))
    return dict(status='candidate' if outcomes else 'unresolved',feasible=outcomes,
                distinct_tasks=sum(len(x['tasks']) for x in outcomes),
                note='كل خيار في الجدول مرشح تدريب، ويحدد أصحاب الولاية المستفيد والتوزيع')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input')
    args = parser.parse_args()
    print(json.dumps(assess(read(args.input)),ensure_ascii=False,indent=2))
