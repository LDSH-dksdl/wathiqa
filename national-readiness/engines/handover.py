"""Rehearse a recipient's routing decision on held-out, synthetic service tickets."""
import argparse
from collections import Counter
import json
from plan import read


def evaluate(case, use_research=True):
    decision = case["decision_round"]
    receipt = case["receipt"]
    current = dict(case["prior"])
    reasons = []
    if not use_research:
        reasons.append("حُذفت وصلة البحث في تجربة المقارنة")
    if not receipt["issuer"] or not receipt["receiver"] or receipt["issuer"] == receipt["receiver"]:
        reasons.append("تعذر تمييز المرسل والمستلم")
    if not receipt["accepted"] or not receipt["record"]:
        reasons.append("ينقص سند الاستلام")
    if not 1 <= receipt["observed"] <= receipt["known"] <= decision <= receipt["expires"]:
        reasons.append("الدليل خارج نافذة القرار")
    if receipt["edition"] != case["edition"]:
        reasons.append("تغير معنى الرمز في إصدار الموقع")
    support = {}
    seen = set()
    for row in case["observations"] + case["holdout"]:
        if row["id"] in seen:
            raise ValueError("duplicate or leaked ticket " + row["id"])
        seen.add(row["id"])
    if not case["holdout"]:
        raise ValueError("empty held-out comparison")
    for row in case["observations"]:
        support.setdefault(row["code"], Counter())[row["destination"]] += 1
    if not reasons:
        for code, votes in support.items():
            if len(votes) == 1 and sum(votes.values()) >= 2:
                current[code] = next(iter(votes))
    def score(rule):
        by_group = {}
        for row in case["holdout"]:
            counts = by_group.setdefault(row["group"], [0,0])
            counts[0] += rule.get(row["code"]) == row["destination"]
            counts[1] += 1
        return by_group
    before, after = score(case["prior"]), score(current)
    improved = any(after[g][0] > before[g][0] for g in before)
    harm = any(after[g][0] < before[g][0] for g in before)
    acceptable = improved and not harm and not reasons
    return dict(owner=receipt["receiver"], edition=case["edition"], baseline=before,
                trial=after, evidence=receipt["record"], reasons=reasons,
                decision="احتفظ بالتعديل في التمرين" if acceptable else "احتفظ بالمسار السابق وأعد الفحص",
                selected=current if acceptable else case["prior"], trial_rules=current)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case")
    parser.add_argument("--disconnect", action="store_true")
    args = parser.parse_args()
    print(json.dumps(evaluate(read(args.case), not args.disconnect), ensure_ascii=False, indent=2))
