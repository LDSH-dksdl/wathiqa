/* Exact zero-dependency ES module port of innovation/timing/model.py & complements.py.
 * Illustrative calculations with explicit arrival times; no field estimates. */

export const SCENARIOS = Object.freeze([[0, 0], [10, 5], [20, 10]]);
export const ORIGINAL_BUDGET = 30;

export function generatePlans(budget = ORIGINAL_BUDGET) {
  if (!Number.isInteger(budget) || budget < 0 || budget > 30) {
    throw new RangeError('الميزانية يجب أن تكون عددًا صحيحًا بين 0 و30 وفق عقد النموذج الأصلي.');
  }
  const out = [];
  const walk = (prefix, rem) => {
    if (prefix.length === 4) {
      out.push(prefix.slice());
      return;
    }
    const t = prefix.length;
    const maxU = t === 3 ? 1 : 7;
    for (let u = 0; u < maxU; u++) {
      for (let v = 0; v < 5; v++) {
        const c = 2 * u + 3 * v;
        if (c <= 12 && c <= rem) {
          prefix.push([u, v]);
          walk(prefix, rem - c);
          prefix.pop();
        }
      }
    }
  };
  walk([], budget);
  return out;
}

export function evaluatePlan(plan, scenario, corrected = true) {
  const [d, r] = scenario;
  let k = 40;
  let a = 25;
  let pendingU = [0, 0];
  let pendingV = [0];
  const rows = [];
  let total = 0;
  let cost = 0;
  for (const [u, v] of plan) {
    if (corrected) {
      k = Math.floor((k * (100 - d)) / 100) + pendingU.shift();
      a = Math.floor((a * (100 - r)) / 100) + pendingV.shift();
      pendingU.push(u);
      pendingV.push(v);
    } else {
      k = Math.floor((k * (100 - d)) / 100) + pendingU[pendingU.length - 1];
      a = Math.floor((a * (100 - r)) / 100) + v;
      pendingU = [u];
    }
    const y = Math.min(k, a);
    rows.push([k, a, y]);
    total += y;
    cost += 2 * u + 3 * v;
  }
  return { total, cost, rows };
}

export function selectBest(allPlans, scenarios, robust = false, corrected = true) {
  let bestPlan = null;
  let bestScore = -Infinity;
  let bestNegCost = -Infinity;
  for (const plan of allPlans) {
    let score = robust ? Infinity : 0;
    for (const s of scenarios) {
      const v = evaluatePlan(plan, s, corrected).total;
      score = robust ? Math.min(score, v) : score + v;
    }
    let cost = 0;
    for (const [u, v] of plan) cost += 2 * u + 3 * v;
    const negCost = -cost;
    if (
      bestPlan === null ||
      score > bestScore ||
      (score === bestScore && negCost > bestNegCost)
    ) {
      bestPlan = plan;
      bestScore = score;
      bestNegCost = negCost;
    }
  }
  const totals = SCENARIOS.map(s => evaluatePlan(bestPlan, s, corrected).total);
  const perScenario = SCENARIOS.map(s => evaluatePlan(bestPlan, s, corrected));
  return {
    plan: bestPlan,
    totals,
    cost: -bestNegCost,
    perScenario,
    planCount: allPlans.length,
    corrected,
    robust,
  };
}

export function allocation(budget, training = 2, access = 3, mandatory = 4) {
  if (
    !Number.isInteger(budget) || budget < 0 ||
    !Number.isInteger(training) || training < 0 ||
    !Number.isInteger(access) || access < 0 ||
    !Number.isInteger(mandatory) || mandatory < 0 || mandatory > 40
  ) {
    return { status: 'invalid', reason: 'المدخلات يجب أن تكون أعدادًا صحيحة غير سالبة (والإلزامي 0–40).' };
  }
  let best = null;
  for (let x = 0; x <= 10; x++) {
    for (let y = mandatory; y <= 40; y++) {
      for (let z = 0; z <= 30; z++) {
        const cost = training * x + access * y + (training + access) * z;
        if (cost > budget) continue;
        const count = x + y + z;
        const negCost = -cost;
        if (
          best === null ||
          count > best.count ||
          (count === best.count && negCost > best.negCost)
        ) {
          best = { count, negCost, x, y, z };
        }
      }
    }
  }
  if (!best) {
    return {
      status: 'unresolved',
      reason: `الميزانية (${budget}) لا تكفي للحد الإلزامي (${mandatory} × ${access} = ${mandatory * access}).`,
    };
  }
  return {
    status: 'candidate',
    count: best.count,
    cost: -best.negCost,
    x: best.x,
    y: best.y,
    z: best.z,
  };
}

export function support(u, s, efficiency = 1, periods = 5) {
  if (
    !Number.isFinite(u) || u < 0 ||
    !Number.isFinite(s) || s < 0 ||
    !Number.isFinite(efficiency) || efficiency < 0 ||
    !Number.isInteger(periods) || periods < 1 || periods > 12
  ) {
    return { status: 'invalid', reason: 'قيم التدريب والدعم والكفاءة يجب أن تكون غير سالبة، والفترات عددًا صحيحًا بين 1 و12.' };
  }
  let k = 20;
  let total = 0;
  const rows = [];
  for (let t = 0; t < periods; t++) {
    const U = t < 3 ? u : 0;
    const S = t < 3 ? s : 0;
    const reached = Math.min(50, k + S);
    total += reached;
    rows.push({ period: t + 1, kStart: k, U, S, reached });
    k = Math.floor((90 * k) / 100) + Math.trunc(efficiency * U);
  }
  return { status: 'candidate', total, finalK: k, rows };
}
