import assert from 'node:assert/strict';
import {
  estimateWorkload,
  validateWorkload,
  requiredForRps,
  simulateElasticity,
  buildTrafficCurve,
} from '../shared/engine.js';
import { RATE_CARD, TRAFFIC_TEMPLATES, DEFAULT_WORKLOAD } from '../shared/rateCard.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const sum = (list) => list.reduce((total, value) => total + value, 0);
const close = (a, b, tolerance = 0.02) => assert.ok(Math.abs(a - b) <= tolerance, `${a} should be close to ${b}`);

const smallWorkload = {
  name: 'Small SaaS team',
  users: 12,
  peakRps: 60,
  storageGB: 100,
  dataOutGB: 200,
  osControl: false,
  campusData: false,
  trafficPattern: 'flat',
};

const campusWorkload = {
  name: 'Campus ERP',
  users: 800,
  peakRps: 320,
  storageGB: 250,
  dataOutGB: 400,
  osControl: true,
  campusData: true,
  trafficPattern: 'business',
};

const hybridWorkload = {
  name: 'Hybrid portal',
  users: 800,
  peakRps: 320,
  storageGB: 250,
  dataOutGB: 400,
  osControl: false,
  campusData: true,
  trafficPattern: 'business',
};

console.log('\nCloudWise engine checks');

check('rate card uses 24 hours, 30 days and 720 hours per month', () => {
  assert.equal(RATE_CARD.hoursPerDay, 24);
  assert.equal(RATE_CARD.daysPerMonth, 30);
  assert.equal(RATE_CARD.hoursPerMonth, 720);
  assert.equal(RATE_CARD.targetUtilization, 0.7);
  assert.equal(RATE_CARD.scaleUpDelayHours, 1);
});

check('validation rejects missing and impossible fields', () => {
  const bad = validateWorkload({ users: 0, peakRps: -5, storageGB: 'abc', dataOutGB: 10, osControl: 'yes', campusData: false, trafficPattern: 'nope' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.users);
  assert.ok(bad.errors.peakRps);
  assert.ok(bad.errors.storageGB);
  assert.ok(bad.errors.osControl);
  assert.ok(bad.errors.trafficPattern);
  const good = validateWorkload(DEFAULT_WORKLOAD);
  assert.equal(good.ok, true);
  assert.equal(good.value.name, 'Campus ERP Portal');
});

check('all traffic templates have 24 points, peak at 1.0 and scale to the peak RPS', () => {
  for (const template of TRAFFIC_TEMPLATES) {
    assert.equal(template.hourlyFactors.length, 24, template.id);
    close(Math.max(...template.hourlyFactors), 1, 1e-9);
    const curve = buildTrafficCurve(template.id, 320);
    assert.equal(curve.length, 24);
    close(Math.max(...curve), 320);
  }
});

check('small standard workload gets SaaS + Public', () => {
  const result = estimateWorkload(smallWorkload);
  assert.equal(result.recommendation.serviceModel, 'SaaS');
  assert.equal(result.recommendation.deploymentModel, 'Public Cloud');
  assert.equal(result.recommendation.recommendedOptionId, 'saas');
  assert.equal(result.metrics.monthlyCost, 3000);
});

check('OS control + campus data gets IaaS + Private', () => {
  const result = estimateWorkload(campusWorkload);
  assert.equal(result.recommendation.serviceModel, 'IaaS');
  assert.equal(result.recommendation.deploymentModel, 'Private Cloud');
  assert.equal(result.recommendation.recommendedOptionId, 'ondemand-iaas');
  assert.equal(result.recommendation.monthlyCost, result.costs.options.find((o) => o.id === 'ondemand-iaas').total);
});

check('no OS control + campus data gets PaaS + Hybrid', () => {
  const result = estimateWorkload(hybridWorkload);
  assert.equal(result.recommendation.serviceModel, 'PaaS');
  assert.equal(result.recommendation.deploymentModel, 'Hybrid Cloud');
  assert.equal(result.recommendation.recommendedOptionId, 'paas');
});

check('community cloud is explained but never auto-selected', () => {
  const result = estimateWorkload(hybridWorkload);
  const community = result.recommendation.matrix.deployment.find((item) => item.key === 'community');
  assert.equal(community.selected, false);
  assert.equal(community.available, false);
  assert.match(community.verdict, /not auto-selected/i);
});

check('flat small workload costs match the rate card exactly', () => {
  const result = estimateWorkload(smallWorkload);
  const option = (id) => result.costs.options.find((item) => item.id === id);
  assert.equal(result.costs.common.total, 1200); // 100 GB × ₹2 + 200 GB × ₹5
  assert.equal(option('saas').compute, 1800); // 12 users × ₹150
  assert.equal(option('paas').compute, 4320); // 1 instance × 24h × ₹6 × 30
  assert.equal(option('ondemand-iaas').compute, 2880); // Small VM × 24h × ₹4 × 30
  assert.equal(option('reserved-iaas').compute, 1728); // 1 × 720 × ₹4 × 0.60
  assert.equal(option('reserved-iaas').total, 2928);
  assert.equal(option('saas').total, 3000);
  close(option('onpremise').compute, 9666.67);
  close(option('onpremise').total, 10866.67);
  assert.equal(option('onpremise').servers, 1);
  assert.equal(option('onpremise').capexUpfront, 240000);
});

check('on-demand IaaS picks the cheapest single VM size and sums required hours', () => {
  for (const workload of [smallWorkload, campusWorkload, hybridWorkload]) {
    const result = estimateWorkload(workload);
    const onDemand = result.costs.options.find((o) => o.id === 'ondemand-iaas');
    const curve = result.traffic.hourlyRps;
    const vm = onDemand.vm;
    const expected = sum(curve.map((rps) => requiredForRps(rps, vm.capacityRps))) * vm.hourlyInr * 30;
    close(onDemand.compute, expected);
    // Confirm no other VM size is cheaper for this curve.
    for (const candidate of RATE_CARD.iaas) {
      const candidateCost = sum(curve.map((rps) => requiredForRps(rps, candidate.capacityRps))) * candidate.hourlyInr * 30;
      assert.ok(onDemand.compute <= candidateCost + 0.02, `${vm.id} should be cheapest`);
    }
  }
});

check('reserved, PaaS, SaaS and on-premise follow the mandatory formulas', () => {
  const result = estimateWorkload(campusWorkload);
  const byId = (id) => result.costs.options.find((o) => o.id === id);
  const curve = result.traffic.hourlyRps;
  const common = result.costs.common.total;

  const reserved = byId('reserved-iaas');
  const reservedExpected = requiredForRps(campusWorkload.peakRps, reserved.vm.capacityRps) * 720 * reserved.vm.hourlyInr * 0.6;
  close(reserved.compute, reservedExpected);
  close(reserved.total, reservedExpected + common);

  const paas = byId('paas');
  const paasExpected = sum(curve.map((rps) => requiredForRps(rps, 150))) * 6 * 30;
  close(paas.compute, paasExpected);
  close(paas.total, paasExpected + common);

  const saas = byId('saas');
  close(saas.compute, 800 * 150);
  close(saas.total, 800 * 150 + common);

  const onprem = byId('onpremise');
  const servers = Math.max(1, Math.ceil(320 / (400 * 0.7)));
  assert.equal(onprem.servers, servers);
  close(onprem.compute, servers * (240000 / 36 + 3000));
  close(onprem.total, onprem.compute + common);
  assert.equal(onprem.capexUpfront, servers * 240000);
});

check('every option includes storage and transfer just once', () => {
  const result = estimateWorkload(campusWorkload);
  const { storage, transfer, total } = result.costs.common;
  assert.equal(storage, 500);
  assert.equal(transfer, 2000);
  assert.equal(total, 2500);
  for (const option of result.costs.options) {
    assert.equal(option.storage, storage);
    assert.equal(option.transfer, transfer);
    close(option.total, option.compute + storage + transfer);
  }
});

check('IaaS elasticity starts at midnight requirement and is always within or below requirement', () => {
  for (const template of TRAFFIC_TEMPLATES) {
    const result = estimateWorkload({ ...campusWorkload, peakRps: 640, trafficPattern: template.id });
    const sim = result.elasticity.iaas;
    assert.equal(sim.actual[0], sim.required[0]);
    assert.equal(sim.fixedInstances, Math.max(...sim.required));
    for (let hour = 0; hour < 24; hour += 1) {
      assert.ok(sim.actual[hour] <= sim.required[hour], `hour ${hour} cannot exceed requirement`);
      assert.ok(sim.actual[hour] >= 1);
      assert.equal(sim.rows[hour].breach, sim.actual[hour] < sim.required[hour]);
    }
  }
});

check('a one-hour delay causes a breach at every IaaS demand increase after midnight', () => {
  let sawBreach = false;
  for (const template of TRAFFIC_TEMPLATES) {
    const result = estimateWorkload({ ...hybridWorkload, peakRps: 900, trafficPattern: template.id });
    const sim = result.elasticity.iaas;
    for (let hour = 1; hour < 24; hour += 1) {
      if (sim.required[hour] > sim.required[hour - 1]) {
        assert.ok(sim.actual[hour] < sim.required[hour], `${template.id} hour ${hour} should lag by one hour`);
        sawBreach = true;
      }
    }
    assert.equal(sim.slaBreachHours, sim.rows.filter((row) => row.breach).length);
  }
  assert.ok(sawBreach);
});

check('IaaS scale-up is requested in one hour and arrives in the next hour', () => {
  const curve = buildTrafficCurve('business', 900);
  const sim = simulateElasticity(curve, { capacityRps: 100, hourlyInr: 4 });
  for (let hour = 0; hour < 23; hour += 1) {
    assert.equal(sim.rows[hour + 1].arriving, sim.rows[hour].requestedNextHour);
  }
  const spikeHour = sim.rows.find((row) => row.requestedNextHour > 1);
  assert.ok(spikeHour, 'IaaS should be able to request several instances together');
});

check('PaaS requests at most one new instance per hour', () => {
  for (const template of TRAFFIC_TEMPLATES) {
    const result = estimateWorkload({ ...hybridWorkload, peakRps: 900, trafficPattern: template.id });
    const sim = result.elasticity.paas;
    assert.equal(sim.actual[0], sim.required[0]);
    for (let hour = 0; hour < 24; hour += 1) {
      assert.ok(sim.rows[hour].requestedNextHour <= 1);
      if (hour > 0) assert.ok(sim.actual[hour] <= sim.actual[hour - 1] + 1);
    }
  }
});

check('fixed vs elastic costs, savings, waste and breach hours agree', () => {
  const result = estimateWorkload({ ...hybridWorkload, peakRps: 640, trafficPattern: 'spike' });
  const sim = result.elasticity.iaas;
  close(sim.fixedMonthlyCost, sim.fixedInstances * 24 * 4 * 30);
  close(sim.elasticMonthlyCost, sum(sim.actual) * 4 * 30);
  close(sim.idealMonthlyCost, sum(sim.required) * 4 * 30);
  close(sim.delayedSavingsMonthly, sim.fixedMonthlyCost - sim.elasticMonthlyCost);
  close(sim.idealSavingsMonthly, sim.fixedMonthlyCost - sim.idealMonthlyCost);
  close(sim.wastePct, ((sim.fixedInstances * 24 - sum(sim.required)) / (sim.fixedInstances * 24)) * 100);
  assert.equal(sim.slaBreachHours, sim.rows.filter((row) => row.breach).length);
  assert.ok(sim.delayedSavingsMonthly >= sim.idealSavingsMonthly, 'underservice can only inflate apparent savings');
  assert.equal(result.metrics.requiredInstancesPeak, sim.fixedInstances);
});

check('mixed reserved + on-demand is never more expensive than pure on-demand', () => {
  for (const workload of [smallWorkload, campusWorkload, hybridWorkload, { ...campusWorkload, peakRps: 2000 }]) {
    const result = estimateWorkload(workload);
    const onDemand = result.costs.options.find((option) => option.id === 'ondemand-iaas');
    assert.ok(result.mixed.monthlyCompute <= onDemand.compute + 0.02);
    assert.ok(result.mixed.reservedInstances >= 0);
    assert.ok(result.mixed.monthlyTotal >= result.mixed.monthlyCompute);
    close(result.mixed.savingVsOnDemand, onDemand.compute - result.mixed.monthlyCompute);
  }
});

check('break-even tracks 60 months of cumulative cash and reports the first crossing when it exists', () => {
  for (const workload of [
    smallWorkload,
    campusWorkload,
    { ...campusWorkload, users: 40000, peakRps: 20000, storageGB: 20000, dataOutGB: 15000 },
  ]) {
    const result = estimateWorkload(workload);
    const be = result.breakEven;
    assert.equal(be.series.length, 60);
    const cloudAt60 = be.cloudMonthly * 60;
    const onPremAt60 = be.onPremCapex + be.onPremCashMonthly * 60;
    close(be.month60.cloudCumulative, cloudAt60, 0.1);
    close(be.month60.onPremCumulative, onPremAt60, 0.1);
    if (be.within60Months) {
      assert.ok(be.month >= 1 && be.month <= 60);
      assert.ok(be.cloudMonthly * be.month >= be.onPremCapex + be.onPremCashMonthly * be.month - 0.05);
      if (be.month > 1) {
        assert.ok(be.cloudMonthly * (be.month - 1) < be.onPremCapex + be.onPremCashMonthly * (be.month - 1) + 0.05);
      }
    } else {
      assert.equal(be.month, null);
      assert.ok(be.month60.cloudCumulative < be.month60.onPremCumulative);
    }
  }
  // With the 40% reserved discount, on-premise cash spend does not catch up inside 60 months.
  assert.equal(estimateWorkload(campusWorkload).breakEven.within60Months, false);
});

console.log(`\n${passed} checks passed.\n`);
