"""Small portfolio rehearsal. Run python plan.py case.json. Each slot is indivisible."""
import argparse
import json
from itertools import combinations
from pathlib import Path


def validate(case):
    horizon = case["deadline"]
    if type(horizon) is not int or not 1 <= horizon <= 16:
        raise ValueError("deadline must be 1..16")
    if type(case["budget"]) is not int or case["budget"] < 0:
        raise ValueError("invalid budget")
    calendar = case["calendar"]
    for slots in calendar.values():
        if len(set(slots)) != len(slots) or any(type(t) is not int or t < 1 for t in slots):
            raise ValueError("invalid calendar")
    for item in case["reservations"]:
        if item["resource"] not in calendar or not item["case"] or not item["slots"]:
            raise ValueError("invalid reservation")
    tasks = case["changes"]
    if len(tasks) > 12 or len({t["id"] for t in tasks}) != len(tasks):
        raise ValueError("at most 12 distinct changes")
    for t in tasks:
        if type(t["cost"]) is not int or t["cost"] < 0 or type(t["duration"]) is not int or t["duration"] < 1:
            raise ValueError("invalid cost or duration")
        resources = [t["owner"], *t["resources"]]
        if len(resources) != len(set(resources)) or not set(resources) <= calendar.keys():
            raise ValueError("unknown or repeated resource: " + t["id"])
    if not case["goal"] or not case["selected_by"] or not case["stop_rule"]:
        raise ValueError("record the goal, its proposer and the stopping rule")


def plan(case):
    validate(case)
    missing = [k for k in ("mandate", "appeal", "independent_review", "protected_service")
               if not case["safeguards"].get(k)]
    if missing:
        return {"status": "hold", "missing": missing, "alternatives": []}
    horizon = case["deadline"]
    blocked = {(r["resource"], t) for r in case["reservations"] for t in r["slots"]}
    facts = set(case["given"])
    goal = set(case["goal"])
    pool = [t for t in case["changes"] if t["id"] in case["permitted"]]
    relevant = set(goal)
    for _ in pool:
        for t in pool:
            if relevant.intersection(t["produces"]):
                relevant.update(t["needs"])
    pool = [t for t in pool if relevant.intersection(t["produces"])]
    # Search all subpackages. Report earliest feasible completion per inclusion-minimal set.
    answers = []
    minimal = []
    for n in range(len(pool) + 1):
        for subset in combinations(pool, n):
            ids = {t["id"] for t in subset}
            if any(previous <= ids for previous in minimal):
                continue
            cost = sum(t["cost"] for t in subset)
            if cost > case["budget"]:
                continue
            options = {}
            def schedule(left, known, busy, trace):
                if not left:
                    if goal <= known.keys():
                        finish = max((x["end"] for x in trace), default=0)
                        if not options or finish < options["finish"]:
                            options.update(finish=finish, schedule=sorted(trace, key=lambda x:x["start"]))
                    return
                # Choose a topologically ready task. Enumerating its possible start
                # times includes schedules where independent tasks execute earlier.
                ready = [t for t in left if set(t["needs"]) <= known.keys()]
                # With overlapping producers, explore every ready ordering so a
                # later-enumerated producer can supply an earlier usable result.
                for task in ready if overlapping else ready[:1]:
                    earliest = max([1] + [known[k]+1 for k in task["needs"]])
                    for start in range(earliest, horizon-task["duration"]+2):
                        end = start+task["duration"]-1
                        slots = {(r,t) for r in [task["owner"], *task["resources"]] for t in range(start,end+1)}
                        if busy & slots or any(t not in case["calendar"][r] for r,t in slots):
                            continue
                        updated = dict(known)
                        for fact in task["produces"]:
                            updated[fact] = min(updated.get(fact,end), end)
                        entry = dict(change=task["id"], owner=task["owner"], start=start, end=end)
                        schedule([t for t in left if t != task], updated, busy | slots, trace+[entry])
            produced = [f for task in subset for f in task["produces"] if f not in facts]
            overlapping = len(produced) != len(set(produced))
            schedule(list(subset), dict.fromkeys(facts,0), blocked, [])
            if options:
                minimal.append(ids)
                answers.append(dict(cost=cost, changes=sorted(ids), **options))
    return dict(status="existing" if goal<=facts else "candidate" if answers else "unresolved",
                selected_by=case["selected_by"], goal=case["goal"], stop_rule=case["stop_rule"],
                reservations=case["reservations"], alternatives=sorted(answers,key=lambda x:(x["cost"],x["finish"])))


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case")
    args = parser.parse_args()
    print(json.dumps(plan(read(args.case)), ensure_ascii=False, indent=2))
