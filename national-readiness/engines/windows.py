"""Generate timing witnesses for the two uses of a shared sample in the browser lab."""
import json
from portfolio import assess


def timing(slots, first, routes=('صنع', 'تعلم')):
    # The independent repeat uses its own bench. Only the two trials compete.
    tasks = []
    cases = []
    for route in routes:
        owner = 'ورشة' if route == 'صنع' else 'معهد'
        accept = 'مستلم ' + route
        tasks.extend([
            dict(id=route, owner=owner, depends=[], resources=[owner, 'محطة'], duration=1, cost=1),
            dict(id=accept, owner=accept, depends=[route], resources=[accept], duration=1, cost=1)
        ])
        cases.append(dict(id=route, deadline=3 if route == 'صنع' else 4,
                          options=[dict(id=route, tasks=[accept])]))
    calendar = {r: [1, 2, 3, 4] for t in tasks for r in t['resources']}
    calendar['محطة'] = slots
    if first:
        calendar['ورشة' if first == 'صنع' else 'معهد'] = [min(slots)]
    result = assess(dict(horizon=4, tasks=tasks, cases=cases, calendar=calendar,
                         budget=4, shared_prerequisites=list(routes), reservations=[]))
    return result['feasible'][0]['schedule'] if result['feasible'] else []


def witnesses():
    result = {}
    for slots in ([1, 2], [1, 3], [1], [3]):
        key = ''.join(map(str, slots))
        result[key] = {first: timing(slots, first) for first in ('صنع', 'تعلم')}
        for route in ('صنع', 'تعلم'):
            result[key][route + ' فقط'] = timing(slots, None, (route,))
    return result


if __name__ == '__main__':
    print(json.dumps(witnesses(), ensure_ascii=False, indent=2))
