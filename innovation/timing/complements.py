"""Illustrative independent allocation and support examples, not field estimates."""
def allocation(budget, training=2, access=3, mandatory=4):
    best = None
    for x in range(11):
        for y in range(mandatory, 41):
            for z in range(31):
                cost = training*x + access*y + (training+access)*z
                if cost > budget:
                    continue
                candidate = (x+y+z, -cost, x, y, z)
                if best is None or candidate[:2] > best[:2]:
                    best = candidate
    return None if best is None else (best[0], -best[1], *best[2:])

def support(u, s, efficiency=1, periods=5):
    k, total = 20, 0
    for t in range(periods):
        U, S = (u, s) if t < 3 else (0, 0)
        total += min(50, k+S)
        k = 90*k//100 + int(efficiency*U)
    return total, k

if __name__ == "__main__":
    assert [allocation(b)[0] for b in (20,30,50,160)] == [8,13,20,54]
    assert allocation(30,access=1)[0] == 30
    assert [support(0,20,periods=t)[0] for t in (3,4,5)] == [114,128,140]
    assert [support(5,10,periods=t)[0] for t in (3,4,5)] == [98,125,149]
    assert support(5,10,0)[0] == 110
    assert support(5,10,0.5)[0] == 128
    print("Allocation and support examples passed")
