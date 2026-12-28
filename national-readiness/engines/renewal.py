"""Compose declared capability contracts; reuse the existing portfolio scheduler.
All outputs are candidate schedules, never field evidence or authorization.
"""
from itertools import product, combinations
from pathlib import Path
import csv, hashlib, json
from portfolio import assess

ROOT = Path(__file__).resolve().parents[1]
def catalog():
    with (ROOT/'moves.csv').open(encoding='utf-8-sig',newline='') as f:
        return {r['الحركة']: r for r in csv.DictReader(f)}

def key(value):
    # A title alone never establishes equivalence.
    if not isinstance(value,list) or len(value)!=4 or not all(isinstance(x,str) and x.strip() for x in value):
        raise ValueError('contract needs product, context, metric and edition')
    return tuple(value)

def signature(value):
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def analyze(data):
    if data.get('mode')!='synthetic':
        raise ValueError('only synthetic rehearsal; actual validation remains with owners')
    guards=('mandate','appeal','independent_review','protected_service')
    missing=[g for g in guards if data.get('safeguards',{}).get(g) is not True]
    if missing:
        return dict(status='hold',missing=missing,opportunities=[],portfolio=[])
    moves=catalog()
    actions=data['actions']; assets=data['assets']
    if not 1<=len(actions)<=24 or len(assets)>24:
        raise ValueError('bounded pilot: at most 24 actions and assets')
    if len({a['id'] for a in actions})!=len(actions) or len({a['id'] for a in assets})!=len(assets):
        raise ValueError('duplicate identity')
    rejected=[]; gaps=[]; variants={}; by_output={}; goals={}
    horizon=data['horizon']
    if type(horizon) is not int or not 1<=horizon<=16 or type(data['budget']) is not int or data['budget']<0:
        raise ValueError('invalid horizon or budget')
    for a in actions:
        k=key(a['output'])
        if type(a['cost']) is not int or a['cost']<0 or type(a['duration']) is not int or a['duration']<1:
            raise ValueError('invalid cost or duration')
        for n in a['needs']: key(n)
        if not a.get('owner') or not a.get('reviewer') or a['owner']==a['reviewer']:
            raise ValueError('separate accountable owner and reviewer')
        if a.get('movement'):
            if a['movement'] not in moves or not a.get('mapping'):
                raise ValueError('untraceable movement mapping')
        elif not a.get('new_function'):
            raise ValueError('explain new function instead of inventing movement code')
        if a.get('purpose'):
            g=(a['purpose'],a['beneficiary'],a['proposer'],a['stop_rule'],a['deadline'],a['recipient'])
            if not all(g) or not 1<=g[4]<=horizon or a['recipient'] not in a['receivers']:
                raise ValueError('incomplete proposed opportunity')
            if k in goals and goals[k]!=g:
                raise ValueError('inconsistent goal contract')
            goals[k]=g
        if a.get('permission') is not True or a.get('conditions') is not True:
            rejected.append(dict(action=a['id'],reason='permission or condition not established in scenario'))
            continue
        by_output.setdefault(k,[]).append(a)
    for asset in assets:
        key(asset['contract'])
    def supplied(contract,receiver):
        for asset in assets:
            if key(asset['contract'])!=contract: continue
            for receipt in asset.get('receipts',[]):
                if receipt.get('receiver')!=receiver: continue
                valid=(asset.get('state') in ('offer','observed','transferred') and asset.get('record')
                    and receipt.get('accepted') is True and receipt.get('record')
                    and asset.get('issuer') and receipt.get('source')==asset.get('issuer') and receipt.get('source')!=receiver
                    and receipt.get('reviewer') not in (None,'',receiver,asset.get('issuer'))
                    and receipt.get('contract')==asset['contract']
                    and type(receipt.get('known')) is int and type(receipt.get('expires')) is int
                    and type(asset.get('observed')) is int
                    and 0<=asset['observed']<=receipt['known']<=receipt['expires']
                    and asset.get('revoked') is not True and receipt.get('revoked') is not True)
                if valid:
                    yield ('asset',asset['id'],receipt['record'],receipt['known'],receipt['expires'])
                else:
                    rejected.append(dict(asset=asset['id'],receiver=receiver,reason='reuse receipt invalid'))
    def routes(contract,receiver,stack=(),allow_asset=True):
        found=False
        if allow_asset:
            for source in supplied(contract,receiver):
                found=True
                yield source
        if contract in stack:
            if not found: gaps.append(dict(contract=contract,receiver=receiver,reason='circular dependency without an accepted initial asset'))
            return
        for a in by_output.get(contract,[]):
            if receiver not in a['receivers']:
                continue
            alternatives=[list(routes(key(n),a['owner'],stack+(contract,))) for n in a['needs']]
            if any(not x for x in alternatives):
                continue
            for dependencies in product(*alternatives):
                ident=signature([a['id'],dependencies])[:24]
                deps=sorted({x[1] for x in dependencies if x[0]=='task'})
                windows=[(x[3],x[4]) for x in dependencies if x[0]=='asset']
                window=sorted(set.intersection(set(range(1,horizon+1)),*(set(range(max(1,lo+1),hi+1)) for lo,hi in windows)))
                guard='window:'+ident
                resources=list(dict.fromkeys([a['owner'],*a['resources'],guard]))
                variants[ident]=dict(id=ident,owner=a['owner'],depends=deps,resources=resources,
                    cost=a['cost'],duration=a['duration'],action=a['id'],inputs=list(dependencies),
                    output=a['output'],window=window,guard=guard,movement=a.get('movement'),
                    title=moves[a['movement']]['العنوان'] if a.get('movement') else a['new_function'])
                if len(variants)>64: raise ValueError('candidate bound exceeded: narrow explicitly')
                found=True
                yield ('task',ident)
        if not found:
            gaps.append(dict(contract=contract,receiver=receiver,reason='no accepted initial asset or eligible producer chain'))
    roots={}
    for k,g in goals.items():
        roots[k]=list(dict.fromkeys(r[1] for r in routes(k,g[-1],allow_asset=False)))
    def closure(ids):
        selected=set(ids)
        while True:
            expanded=selected|{d for t in selected for d in variants[t]['depends']}
            if expanded==selected: return selected
            selected=expanded
    def schedule(keys):
        combos=1
        for k in keys: combos*=len(roots[k])
        if combos>256: raise ValueError('portfolio bound exceeded: narrow explicitly')
        feasible=[]
        for chosen in product(*(roots[k] for k in keys)):
            needed=closure(chosen)
            if len(needed)>16: raise ValueError('existing portfolio bound exceeded')
            selected=[variants[i] for i in sorted(needed)]
            # Do not silently duplicate the same declared action with conflicting lineages.
            if len({v['action'] for v in selected})!=len(selected):
                continue
            calendar={k:list(v) for k,v in data['calendar'].items()}
            for v in selected: calendar[v['guard']]=v['window']
            cases=[dict(id=k[0],deadline=goals[k][4],options=[dict(id=root,tasks=[root])]) for k,root in zip(keys,chosen)]
            inp=dict(horizon=horizon,budget=data['budget'],calendar=calendar,reservations=data['reservations'],
                tasks=[{k:v[k] for k in ('id','owner','depends','resources','cost','duration')} for v in selected],
                cases=cases,shared_prerequisites=sorted(needed))
            for ans in assess(inp)['feasible']:
                trace=[dict(row,action=variants[row['task']]['action'],output=variants[row['task']]['output'][0],
                    owner=variants[row['task']]['owner'],movement=variants[row['task']]['title'],
                    inputs=variants[row['task']]['inputs']) for row in ans['schedule']]
                feasible.append(dict(cost=ans['cost'],finish=ans['finish'],roots=list(chosen),
                    actions=sorted(v['action'] for v in selected),trace=trace))
        return sorted(feasible,key=lambda x:(x['cost'],x['finish'],x['actions'],x['roots']))
    opportunities=[]
    for k,g in goals.items():
        opportunities.append(dict(contract=k,purpose=g[0],beneficiary=g[1],proposer=g[2],
            stop_rule=g[3],recipient=g[-1],alternatives=schedule([k])))
    if len(goals)>5: raise ValueError('existing five-case portfolio bound')
    portfolio=schedule(list(goals)) if goals else []
    # If all goals cannot coexist, expose feasible subsets, not a chosen priority.
    partial=[]
    if not portfolio and len(goals)>1:
        for n in range(1,len(goals)):
            for keys in combinations(goals,n):
                alternatives=schedule(keys)
                if alternatives:
                    partial.append(dict(goals=[list(k) for k in keys],alternatives=alternatives))
    def unique(rows):
        return list({signature(x):x for x in rows}.values())
    return dict(status='candidate' if any(o['alternatives'] for o in opportunities) else 'unresolved',
        opportunities=opportunities,portfolio=portfolio,partial_portfolios=partial,rejected=unique(rejected),
        route_gaps=unique(gaps),
        catalog_count=len(moves),variant_count=len(variants),
        limitation='synthetic conditional candidates only; no observed benefit, actual consent or transfer asserted')
