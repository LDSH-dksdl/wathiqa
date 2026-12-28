"""Find usable intersections of idle capacity and recipient decisions, before booking."""
import argparse
from itertools import product
import json
from plan import read


def discover(network):
    out = []
    offers = network["offers"]
    if len({offer["id"] for offer in offers}) != len(offers):
        raise ValueError("duplicate offer")
    for question in network["questions"]:
        choices = []
        for role in ("research","review","receive"):
            choices.append([o for o in offers if o["role"] == role and question["topic"] in o["topics"]
                            and (question["site"] in o["serves"]) and
                            (role != "receive" or o["institution"] == question["owner"])])
        candidates = []
        for author, reviewer, recipient in product(*choices):
            if author["institution"] == reviewer["institution"]:
                continue
            chain = []
            end = 0
            for offer, role in zip((author,reviewer,recipient),("research","review","receive")):
                free = set(offer["slots"]) - set(offer["reserved"])
                duration = question["duration"][role]
                if type(duration) is not int or duration < 1:
                    raise ValueError("invalid duration")
                start = next((t for t in sorted(free) if t > end and
                              set(range(t,t+duration)) <= free and t+duration-1 <= question["due"]),None)
                if start is None:
                    break
                end = start+duration-1
                chain.append(dict(offer=offer["id"], start=start,end=end))
            if len(chain) == 3:
                candidates.append(chain)
        out.append(dict(question=question["id"], choice=question["decision"], proposed_by=question["proposer"],
                        candidates=candidates))
    # Report conflicts between candidates on different files. The owners choose which to reserve.
    conflicts = []
    for i, first in enumerate(out):
        for second in out[i+1:]:
            for a,b in product(first["candidates"],second["candidates"]):
                common = [(x["offer"], max(x["start"],y["start"]), min(x["end"],y["end"]))
                          for x,y in product(a,b) if x["offer"]==y["offer"] and
                          max(x["start"],y["start"])<=min(x["end"],y["end"])]
                if common:
                    conflicts.append(dict(questions=[first["question"],second["question"]], overlap=common))
    return dict(questions=out, competing_slots=conflicts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("network")
    args = parser.parse_args()
    print(json.dumps(discover(read(args.network)),ensure_ascii=False,indent=2))
