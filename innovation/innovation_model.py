"""Illustrative value of diagnostic information. All gains and costs are hypothetical."""
import argparse, json, math

def solve(prior=0.5, accuracy=0.8, delay=1.0, budget=10):
    if not (0 <= prior <= 1 and 0 <= accuracy <= 1 and delay >= 0 and budget >= 0):
        raise ValueError("Invalid input")
    # States R and A denote the binding recognition or access constraint.
    # Actions R and A each cost 8; gains are incremental people reaching outcome.
    states = ("R", "A")
    actions = ("none", "R", "A")
    gain = {"none": (0, 0), "R": (14, 2), "A": (2, 14)}
    cost = {"none": 0, "R": 8, "A": 8}
    weights = (prior, 1-prior)
    def value(action, weights):
        return sum(w*g for w,g in zip(weights,gain[action]))
    feasible = [a for a in actions if cost[a] <= budget]
    fixed = max(feasible, key=lambda a: value(a,weights))
    fixed_value = value(fixed,weights)
    out = {"fixed_action":fixed, "fixed_value":fixed_value,
           "diagnostic_available":budget >= 2, "diagnostic_policy":[],
           "diagnostic_net":None, "preferred":"fixed"}
    if budget < 2:
        return out
    possible = [a for a in actions if cost[a]+2 <= budget]
    gross = 0.0
    for j,signal in enumerate(states):
        joint = [weights[i]*(accuracy if i==j else 1-accuracy) for i in range(2)]
        prob = sum(joint)
        if prob == 0:
            continue
        posterior = [x/prob for x in joint]
        action = max(possible, key=lambda a:value(a,posterior))
        gross += prob*value(action,posterior)
        out["diagnostic_policy"].append({"signal":signal, "probability":prob,
                                          "posterior_R":posterior[0], "action":action})
    out["diagnostic_gross"] = gross
    out["diagnostic_net"] = gross-delay
    out["preferred"] = "diagnostic" if gross-delay > fixed_value+1e-9 else "fixed"
    return out

def tests():
    assert math.isclose(solve()["diagnostic_gross"], 11.6)
    assert math.isclose(solve()["fixed_value"], 8)
    assert math.isclose(solve()["diagnostic_net"], 10.6)
    assert solve(accuracy=.55)["preferred"] == "fixed"
    assert solve(prior=.9)["preferred"] == "fixed"
    assert solve(budget=8)["preferred"] == "fixed"
    assert solve(budget=1)["fixed_value"] == 0
    assert solve(accuracy=.5)["preferred"] == "fixed"
    assert math.isclose(solve(accuracy=1,delay=0)["diagnostic_gross"],14)
    for p in (0,.1,.5,.9,1):
        for q in (0,.25,.5,.75,1):
            r=solve(p,q,0,10)
            assert r["diagnostic_gross"] <= 14+1e-9
            assert r["diagnostic_gross"] >= r["fixed_value"]-1e-9
    return True

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--prior",type=float,default=.5)
    p.add_argument("--accuracy",type=float,default=.8)
    p.add_argument("--delay",type=float,default=1)
    p.add_argument("--budget",type=float,default=10)
    p.add_argument("--test",action="store_true")
    a=p.parse_args()
    if a.test: tests()
    print(json.dumps(solve(a.prior,a.accuracy,a.delay,a.budget),ensure_ascii=False,indent=2))
