"""Illustrative allocation with explicit arrival times. No real-world estimates."""
from itertools import product
SCENARIOS = ((0, 0), (10, 5), (20, 10))

def plans():
    def walk(prefix, budget):
        if len(prefix) == 4:
            yield tuple(prefix)
            return
        t = len(prefix)
        for u in range(1 if t == 3 else 7):
            for v in range(5):
                c = 2*u + 3*v
                if c <= 12 and c <= budget:
                    yield from walk(prefix + [(u, v)], budget-c)
    return walk([], 30)

def evaluate(plan, scenario, corrected=True):
    d, r = scenario
    k, a, pending_u, pending_v = 40, 25, [0, 0], [0]
    rows = []
    for u, v in plan:
        if corrected:
            k = k*(100-d)//100 + pending_u.pop(0)
            a = a*(100-r)//100 + pending_v.pop(0)
            pending_u.append(u)
            pending_v.append(v)
        else:
            k = k*(100-d)//100 + pending_u[-1]
            a = a*(100-r)//100 + v
            pending_u = [u]
        rows.append((k, a, min(k, a)))
    return sum(row[2] for row in rows), sum(2*u+3*v for u,v in plan), rows

def select(all_plans, scenarios, robust, corrected=True):
    def rank(p):
        values = [evaluate(p, s, corrected)[0] for s in scenarios]
        cost = sum(2*u+3*v for u,v in p)
        return (min(values) if robust else sum(values), -cost)
    p = max(all_plans, key=rank)
    return p, [evaluate(p, s, corrected)[0] for s in SCENARIOS], sum(2*u+3*v for u,v in p)

def test():
    ps = list(plans())
    assert len(ps) == 19647, len(ps)
    assert evaluate(((0,4),(0,0),(0,0),(0,0)), (0,0))[2][:2] == [(40,25,25),(40,29,29)]
    assert evaluate(((1,0),(0,0),(0,0),(0,0)), (0,0))[2][:3] == [(40,25,25),(40,25,25),(41,25,25)]
    for corrected, expected in [(False, ([130,110,88],[124,104,93])), (True, ([120,100,81],[114,94,85]))]:
        nominal = select(ps, [SCENARIOS[1]], False, corrected)
        robust = select(ps, SCENARIOS, True, corrected)
        assert (nominal[1], robust[1]) == expected, (nominal,robust)
        print("corrected" if corrected else "original timing", "nominal", nominal, "robust", robust)
    print("19,647 plans; timing and comparison checks passed")

if __name__ == "__main__":
    test()
