import { RATE_CARD, TRAFFIC_TEMPLATES } from './rateCard.js';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const getTemplate = (id) =>
  TRAFFIC_TEMPLATES.find((template) => template.id === id) || TRAFFIC_TEMPLATES[0];

export const hourLabel = (hour) => `${String(hour).padStart(2, '0')}:00`;

/** Capacity available at the mandatory 70% target utilisation. */
export const effectiveCapacity = (capacityRps) => capacityRps * RATE_CARD.targetUtilization;

/** Mandatory formula: max(1, ceil(RPS / (capacity × 0.70))). */
export const requiredForRps = (rps, capacityRps) => {
  const effective = effectiveCapacity(capacityRps);
  return Math.max(RATE_CARD.minimumInstances, Math.ceil(rps / effective - 1e-9));
};

/** Turn a template and a peak value into a 24-hour RPS curve. */
export function buildTrafficCurve(templateId, peakRps) {
  const template = getTemplate(templateId);
  return template.hourlyFactors.map((factor) => round2(Math.max(0.01, peakRps * factor)));
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

const NUMBER_RULES = {
  users: { label: 'Users', min: 1, max: 1000000, integer: true },
  peakRps: { label: 'Peak traffic (req/s)', min: 1, max: 100000, integer: false },
  storageGB: { label: 'Storage (GB)', min: 0, max: 10000000, integer: false },
  dataOutGB: { label: 'Data transfer out (GB)', min: 0, max: 10000000, integer: false },
};

/**
 * Validate an API or form payload.
 * Returns { ok, errors, value } where `value` is a clean workload object.
 */
export function validateWorkload(input) {
  const errors = {};
  const source = input && typeof input === 'object' ? input : {};
  const value = {};

  const rawName = typeof source.name === 'string' ? source.name.trim() : '';
  if (rawName.length > 80) errors.name = 'Name must be 80 characters or fewer.';
  value.name = rawName.slice(0, 80) || 'Untitled workload';

  for (const [field, rule] of Object.entries(NUMBER_RULES)) {
    const raw = source[field];
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(num)) {
      errors[field] = `${rule.label} must be a number.`;
      continue;
    }
    if (num < rule.min || num > rule.max) {
      errors[field] = `${rule.label} must be between ${rule.min} and ${rule.max}.`;
      continue;
    }
    if (rule.integer && !Number.isInteger(num)) {
      errors[field] = `${rule.label} must be a whole number.`;
      continue;
    }
    value[field] = num;
  }

  for (const [field, label] of [
    ['osControl', 'OS-level control requirement'],
    ['campusData', 'Campus data requirement'],
  ]) {
    if (typeof source[field] !== 'boolean') {
      errors[field] = `${label} must be true or false.`;
    } else {
      value[field] = source[field];
    }
  }

  const pattern = source.trafficPattern ?? 'business';
  if (!TRAFFIC_TEMPLATES.some((template) => template.id === pattern)) {
    errors.trafficPattern = 'Choose a valid traffic pattern template.';
  } else {
    value.trafficPattern = pattern;
  }

  return { ok: Object.keys(errors).length === 0, errors, value };
}

/* ------------------------------------------------------------------ */
/* Recommendation rules                                                */
/* ------------------------------------------------------------------ */

export function recommendModels(workload) {
  const { users, peakRps, osControl, campusData } = workload;
  const serviceFactors = [];
  const deploymentFactors = [];
  let serviceKey;
  let serviceReason;

  if (osControl) {
    serviceKey = 'iaas';
    serviceReason =
      'You need OS-level control, so the operating system and runtime must stay in your hands. IaaS gives you that control.';
    serviceFactors.push({ label: 'OS-level control required', detail: 'IaaS gives full control of the operating system and runtime.', matched: true });
  } else {
    serviceFactors.push({ label: 'OS-level control not required', detail: 'You do not need to manage the operating system yourself.', matched: false });
    if (users <= RATE_CARD.saas.maxSelfServiceUsers && peakRps <= RATE_CARD.saas.peakRpsThreshold) {
      serviceKey = 'saas';
      serviceReason = `The workload is small (${users} users, ${peakRps} req/s peak). A ready-made SaaS application covers it with the least management effort.`;
      serviceFactors.push({ label: 'Small, standard workload', detail: 'Users are 1–25 and peak traffic is 100 req/s or less, so SaaS is enough.', matched: true });
    } else {
      serviceKey = 'paas';
      serviceReason =
        'You need a custom application but not OS-level control. PaaS lets you deploy code while the provider manages the servers and runtime.';
      serviceFactors.push({ label: 'Custom app, managed platform', detail: 'Users exceed 25 or peak traffic exceeds 100 req/s, so the app needs PaaS.', matched: true });
    }
  }

  let deploymentKey;
  let deploymentReason;
  if (campusData && osControl) {
    deploymentKey = 'private';
    deploymentReason =
      'Campus data must stay on campus and you need OS-level control. A private cloud keeps both the data and the stack under campus governance.';
    deploymentFactors.push({ label: 'Campus data + OS control', detail: 'Private cloud keeps data and infrastructure on campus.', matched: true });
  } else if (campusData) {
    deploymentKey = 'hybrid';
    deploymentReason =
      'Campus data must remain on campus, but the application can run on a managed platform. Hybrid cloud keeps sensitive data local and uses the public cloud for the app.';
    deploymentFactors.push({ label: 'Campus data, managed app', detail: 'Hybrid cloud keeps sensitive data local while the app runs on cloud infrastructure.', matched: true });
  } else {
    deploymentKey = 'public';
    deploymentReason =
      'There is no campus data restriction, so a public cloud gives the fastest path to capacity with the least operational overhead.';
    deploymentFactors.push({ label: 'No campus data restriction', detail: 'Public cloud is the simplest and most scalable fit.', matched: true });
  }

  deploymentFactors.push({
    label: 'Consortium membership not collected',
    detail: 'Community cloud is valid for shared campus consortia. This form has no membership input, so it is not selected automatically.',
    matched: false,
  });

  const serviceLabel = { iaas: 'IaaS', paas: 'PaaS', saas: 'SaaS' }[serviceKey];
  const deploymentLabel = { public: 'Public Cloud', private: 'Private Cloud', hybrid: 'Hybrid Cloud', community: 'Community Cloud' };
  const optionByService = { iaas: 'ondemand-iaas', paas: 'paas', saas: 'saas' };

  return {
    serviceKey,
    serviceModel: serviceLabel,
    serviceName: { iaas: 'Infrastructure as a Service', paas: 'Platform as a Service', saas: 'Software as a Service' }[serviceKey],
    serviceReason,
    deploymentKey,
    deploymentModel: deploymentLabel[deploymentKey],
    deploymentReason,
    recommendedOptionId: optionByService[serviceKey],
    serviceFactors,
    deploymentFactors,
    matrix: {
      service: [
        {
          key: 'iaas',
          label: 'IaaS',
          name: 'Infrastructure as a Service',
          selected: serviceKey === 'iaas',
          summary: 'You rent virtual machines, storage and networking. You manage the OS, runtime and app.',
          bestFor: 'Custom stacks, legacy software and full OS control.',
          youManage: 'OS, runtime, data and application',
          providerManages: 'Servers, storage, networking and data centre',
          verdict: serviceKey === 'iaas'
            ? 'Selected because OS-level control is required.'
            : 'Not selected because OS-level control is not required and a managed option fits better.',
        },
        {
          key: 'paas',
          label: 'PaaS',
          name: 'Platform as a Service',
          selected: serviceKey === 'paas',
          summary: 'You deploy code; the provider runs the servers, OS and runtime.',
          bestFor: 'Custom apps built by a small team without server administration.',
          youManage: 'Application code, data and configuration',
          providerManages: 'Servers, OS, runtime, scaling and patching',
          verdict: serviceKey === 'paas'
            ? 'Selected because the app is custom but OS-level control is not required.'
            : serviceKey === 'iaas'
              ? 'Not selected because you need OS-level control.'
              : 'Not selected because the workload is small enough for SaaS.',
        },
        {
          key: 'saas',
          label: 'SaaS',
          name: 'Software as a Service',
          selected: serviceKey === 'saas',
          summary: 'You use finished software. The provider manages everything except your data and users.',
          bestFor: 'Standard workloads with up to 25 users and 100 req/s peak.',
          youManage: 'Users, data and settings',
          providerManages: 'The entire application and infrastructure',
          verdict: serviceKey === 'saas'
            ? 'Selected because the workload is small and can use ready-made software.'
            : 'Not selected because the workload needs a custom app or OS-level control.',
        },
      ],
      deployment: [
        {
          key: 'public',
          label: 'Public Cloud',
          selected: deploymentKey === 'public',
          available: true,
          summary: 'Shared provider infrastructure, open to any organisation.',
          bestFor: 'No data-residency restriction and fast scale.',
          verdict: deploymentKey === 'public' ? 'Selected because there is no campus data restriction.' : 'Not selected because campus data must stay on campus.',
        },
        {
          key: 'private',
          label: 'Private Cloud',
          selected: deploymentKey === 'private',
          available: true,
          summary: 'Dedicated infrastructure operated for one organisation.',
          bestFor: 'Sensitive data plus OS-level governance.',
          verdict: deploymentKey === 'private' ? 'Selected because campus data and OS-level control are both required.' : 'Not selected because both campus data and OS-level control are not required together.',
        },
        {
          key: 'hybrid',
          label: 'Hybrid Cloud',
          selected: deploymentKey === 'hybrid',
          available: true,
          summary: 'A mix of on-campus infrastructure and public cloud.',
          bestFor: 'Data that must stay local, with an app that can scale in the cloud.',
          verdict: deploymentKey === 'hybrid' ? 'Selected because campus data stays local while the app runs on a managed platform.' : 'Not selected because the campus data condition does not match.',
        },
        {
          key: 'community',
          label: 'Community Cloud',
          selected: false,
          available: false,
          summary: 'Shared infrastructure for organisations with common needs, such as universities.',
          bestFor: 'Campus consortia that agree to share costs and controls.',
          verdict: 'Explained but not auto-selected: the workload form does not ask about consortium membership.',
        },
      ],
    },
  };
}

/* ------------------------------------------------------------------ */
/* Monthly cost engine (five options)                                  */
/* ------------------------------------------------------------------ */

const sum = (values) => values.reduce((total, value) => total + value, 0);

function commonCharges(workload) {
  const storage = round2(workload.storageGB * RATE_CARD.ancillary.storagePerGbMonthInr);
  const transfer = round2(workload.dataOutGB * RATE_CARD.ancillary.dataTransferOutPerGbInr);
  return { storage, transfer, total: round2(storage + transfer) };
}

function pickCheapest(candidates) {
  return candidates.reduce((best, candidate) => (candidate.compute < best.compute - 1e-9 ? candidate : best));
}

/** Choose the cheapest single VM size for on-demand use across the whole 24-hour curve. */
function buildOnDemand(curve, common) {
  const candidates = RATE_CARD.iaas.map((vm) => {
    const dailyRequired = curve.map((rps) => requiredForRps(rps, vm.capacityRps));
    const dailyInstanceHours = sum(dailyRequired);
    return {
      vm,
      dailyRequired,
      instanceHoursMonth: dailyInstanceHours * RATE_CARD.daysPerMonth,
      peakInstances: Math.max(...dailyRequired),
      compute: dailyInstanceHours * vm.hourlyInr * RATE_CARD.daysPerMonth,
    };
  });
  const best = pickCheapest(candidates);
  return {
    id: 'ondemand-iaas',
    serviceKey: 'iaas',
    name: 'On-demand IaaS',
    shortName: 'On-demand',
    tagline: 'Pay only for the instance-hours you use. No long commitment.',
    icon: 'server',
    compute: round2(best.compute),
    storage: common.storage,
    transfer: common.transfer,
    total: round2(best.compute + common.total),
    vm: { ...best.vm },
    peakInstances: best.peakInstances,
    instanceHoursMonth: best.instanceHoursMonth,
    notes: [
      `Cheapest single VM size: ${best.vm.name} (${best.vm.vcpu} vCPU, ${best.vm.ramGb} GB RAM, ${best.vm.hourlyInr}/hour).`,
      'Required instance-hours are summed across the 24-hour curve and multiplied by 30 days.',
    ],
  };
}

/** Reserved IaaS: peak requirement, all 720 hours, 40% discount, cheapest VM size. */
function buildReserved(workload, common) {
  const discount = 1 - RATE_CARD.reservedIaas.discountRate;
  const candidates = RATE_CARD.iaas.map((vm) => {
    const reservedInstances = requiredForRps(workload.peakRps, vm.capacityRps);
    return {
      vm,
      reservedInstances,
      compute:
        reservedInstances *
        RATE_CARD.reservedIaas.billedHoursPerMonth *
        vm.hourlyInr *
        discount,
    };
  });
  const best = pickCheapest(candidates);
  return {
    id: 'reserved-iaas',
    serviceKey: 'iaas',
    name: 'Reserved IaaS',
    shortName: 'Reserved',
    tagline: 'Reserve for the full month at peak size and save 40%.',
    icon: 'shield',
    compute: round2(best.compute),
    storage: common.storage,
    transfer: common.transfer,
    total: round2(best.compute + common.total),
    vm: { ...best.vm },
    peakInstances: best.reservedInstances,
    reservedInstances: best.reservedInstances,
    billedHoursMonth: RATE_CARD.reservedIaas.billedHoursPerMonth,
    notes: [
      `Cheapest reserved VM size: ${best.vm.name} × ${best.reservedInstances} at 60% of ${best.vm.hourlyInr}/hour.`,
      'Billed for all 720 hours, whether the instances are busy or not.',
    ],
  };
}

/** PaaS ideal compute: required instances at 70% target use × ₹6/hour × 30 days. */
function buildPaas(curve, common) {
  const dailyRequired = curve.map((rps) => requiredForRps(rps, RATE_CARD.paas.capacityRps));
  const dailyInstanceHours = sum(dailyRequired);
  const compute = dailyInstanceHours * RATE_CARD.paas.hourlyInr * RATE_CARD.daysPerMonth;
  return {
    id: 'paas',
    serviceKey: 'paas',
    name: 'PaaS',
    shortName: 'PaaS',
    tagline: 'Managed platform. You ship code, ABES Cloud runs the servers.',
    icon: 'layers',
    compute: round2(compute),
    storage: common.storage,
    transfer: common.transfer,
    total: round2(compute + common.total),
    hourlyInr: RATE_CARD.paas.hourlyInr,
    capacityRps: RATE_CARD.paas.capacityRps,
    peakInstances: Math.max(...dailyRequired),
    instanceHoursMonth: dailyInstanceHours * RATE_CARD.daysPerMonth,
    notes: [
      `₹${RATE_CARD.paas.hourlyInr}/instance/hour with ${effectiveCapacity(RATE_CARD.paas.capacityRps)} req/s effective capacity per instance.`,
      'Monthly compute uses the ideal required hours at 70% target use, not a delay simulation.',
    ],
  };
}

/** SaaS: ₹150 per user per month, unlimited capacity. */
function buildSaas(workload, common) {
  const compute = workload.users * RATE_CARD.saas.inrPerUserMonth;
  return {
    id: 'saas',
    serviceKey: 'saas',
    name: 'SaaS',
    shortName: 'SaaS',
    tagline: 'Ready-made software. Pay per user, with unlimited capacity.',
    icon: 'app',
    compute: round2(compute),
    storage: common.storage,
    transfer: common.transfer,
    total: round2(compute + common.total),
    perUserInr: RATE_CARD.saas.inrPerUserMonth,
    peakInstances: null,
    unlimitedCapacity: true,
    notes: [
      `₹${RATE_CARD.saas.inrPerUserMonth} per user per month × ${workload.users} users.`,
      'Capacity is unlimited, so traffic does not change the compute price.',
    ],
  };
}

/** On-premise: peak Large servers, amortised over 36 months, plus upkeep. */
function buildOnPremise(workload, common) {
  const onPrem = RATE_CARD.onPremise;
  const servers = Math.max(
    RATE_CARD.minimumInstances,
    Math.ceil(workload.peakRps / effectiveCapacity(onPrem.serverCapacityRps) - 1e-9),
  );
  const amortisedPerServer = onPrem.serverCapexInr / onPrem.amortizationMonths;
  const monthlyPerServer = amortisedPerServer + onPrem.upkeepPerServerMonthInr;
  const compute = servers * monthlyPerServer;
  return {
    id: 'onpremise',
    serviceKey: 'onprem',
    name: 'On-premise',
    shortName: 'On-premise',
    tagline: 'Own the hardware. One-time capex, then monthly power and upkeep.',
    icon: 'building',
    compute: round2(compute),
    storage: common.storage,
    transfer: common.transfer,
    total: round2(compute + common.total),
    servers,
    capexUpfront: servers * onPrem.serverCapexInr,
    monthlyPerServer: round2(monthlyPerServer),
    amortisedPerServer: round2(amortisedPerServer),
    upkeepPerServer: onPrem.upkeepPerServerMonthInr,
    peakInstances: requiredForRps(workload.peakRps, onPrem.serverCapacityRps),
    notes: [
      `${servers} × Large-class server${servers > 1 ? 's' : ''} (400 req/s each, 280 req/s at 70% target use).`,
      `₹${onPrem.serverCapexInr.toLocaleString('en-IN')} per server amortised over 36 months (₹${round2(amortisedPerServer).toLocaleString('en-IN')}/month) + ₹${onPrem.upkeepPerServerMonthInr.toLocaleString('en-IN')} upkeep.`,
    ],
  };
}

function buildCostOptions(workload, curve, common) {
  return [
    buildOnDemand(curve, common),
    buildReserved(workload, common),
    buildPaas(curve, common),
    buildSaas(workload, common),
    buildOnPremise(workload, common),
  ];
}

/* ------------------------------------------------------------------ */
/* Mixed reserved + on-demand optimisation                             */
/* ------------------------------------------------------------------ */

function optimiseMixed(workload, curve, common, onDemandOption) {
  let best = null;
  for (const vm of RATE_CARD.iaas) {
    const effective = effectiveCapacity(vm.capacityRps);
    const peakReserved = requiredForRps(workload.peakRps, vm.capacityRps);
    for (let reserved = 0; reserved <= peakReserved; reserved += 1) {
      const extraPerHour = curve.map((rps) => {
        const remaining = rps - reserved * effective;
        return remaining > 0 ? Math.ceil(remaining / effective - 1e-9) : 0;
      });
      const reservedMonthly = reserved * vm.hourlyInr * (1 - RATE_CARD.reservedIaas.discountRate) * RATE_CARD.hoursPerMonth;
      const onDemandMonthly = sum(extraPerHour) * vm.hourlyInr * RATE_CARD.daysPerMonth;
      const compute = reservedMonthly + onDemandMonthly;
      if (!best || compute < best.monthlyCompute - 1e-9) {
        best = {
          vm: { ...vm },
          reservedInstances: reserved,
          peakOnDemandInstances: Math.max(...extraPerHour),
          reservedMonthly,
          onDemandMonthly,
          monthlyCompute: compute,
        };
      }
    }
  }
  const monthlyCompute = round2(best.monthlyCompute);
  return {
    ...best,
    reservedMonthly: round2(best.reservedMonthly),
    onDemandMonthly: round2(best.onDemandMonthly),
    monthlyCompute,
    monthlyTotal: round2(monthlyCompute + common.total),
    savingVsOnDemand: round2(onDemandOption.compute - monthlyCompute),
  };
}

/* ------------------------------------------------------------------ */
/* On-premise break-even (cumulative cash, 60 months)                  */
/* ------------------------------------------------------------------ */

function buildBreakEven(workload, options, common, onPremiseOption) {
  const cloudOptions = options.filter((option) => option.id !== 'onpremise');
  const cheapestCloud = cloudOptions.reduce((best, option) => (option.total < best.total - 1e-9 ? option : best));
  const onPrem = RATE_CARD.onPremise;
  const servers = onPremiseOption.servers;
  const capex = servers * onPrem.serverCapexInr;
  const cashMonthly = servers * onPrem.upkeepPerServerMonthInr + common.total;
  const series = [];
  let breakEvenMonth = null;

  for (let month = 1; month <= 60; month += 1) {
    const cloudCumulative = month * cheapestCloud.total;
    const onPremCumulative = capex + month * cashMonthly;
    series.push({
      month,
      cloudCumulative: round2(cloudCumulative),
      onPremCumulative: round2(onPremCumulative),
    });
    if (breakEvenMonth === null && cloudCumulative >= onPremCumulative) breakEvenMonth = month;
  }

  return {
    within60Months: breakEvenMonth !== null,
    month: breakEvenMonth,
    years: breakEvenMonth ? round2(breakEvenMonth / 12) : null,
    cloudOptionId: cheapestCloud.id,
    cloudOptionName: cheapestCloud.name,
    cloudMonthly: cheapestCloud.total,
    onPremCapex: capex,
    onPremCashMonthly: round2(cashMonthly),
    month60: {
      cloudCumulative: series[59].cloudCumulative,
      onPremCumulative: series[59].onPremCumulative,
    },
    series,
  };
}

/* ------------------------------------------------------------------ */
/* 24-hour elastic scaling simulator                                   */
/* ------------------------------------------------------------------ */

/**
 * Reactive auto-scaling with the mandatory one-hour scale-up delay.
 * Hour 0 starts at the midnight requirement. Scale-down is immediate.
 * A scale-up requested at hour h becomes active at hour h + 1.
 */
export function simulateElasticity(curve, options) {
  const {
    capacityRps,
    hourlyInr,
    maxNewInstancesPerHour = Infinity,
    key = 'iaas',
    label = 'Elastic IaaS',
  } = options;

  const required = curve.map((rps) => requiredForRps(rps, capacityRps));
  const fixedInstances = Math.max(...required);
  const actual = new Array(curve.length).fill(RATE_CARD.minimumInstances);
  const arrivals = new Array(curve.length).fill(0);
  const requestedNextHour = new Array(curve.length).fill(0);

  actual[0] = required[0];

  for (let hour = 1; hour < curve.length; hour += 1) {
    const available = actual[hour - 1] + arrivals[hour];
    actual[hour] = Math.max(RATE_CARD.minimumInstances, Math.min(available, required[hour]));
    const deficit = required[hour] - actual[hour];
    if (deficit > 0 && hour + 1 < curve.length) {
      const request = Math.min(deficit, maxNewInstancesPerHour);
      requestedNextHour[hour] = request;
      arrivals[hour + 1] += request;
    }
  }

  const rows = curve.map((rps, hour) => {
    const breach = actual[hour] < required[hour];
    return {
      hour,
      label: hourLabel(hour),
      rps: round2(rps),
      required: required[hour],
      fixed: fixedInstances,
      actual: actual[hour],
      arriving: arrivals[hour],
      requestedNextHour: requestedNextHour[hour],
      deficit: Math.max(0, required[hour] - actual[hour]),
      breach,
      status: breach ? 'breach' : 'ok',
      hourlyCost: round2(actual[hour] * hourlyInr),
      fixedHourlyCost: round2(fixedInstances * hourlyInr),
      idealHourlyCost: round2(required[hour] * hourlyInr),
    };
  });

  const fixedInstanceHours = fixedInstances * curve.length;
  const idealInstanceHours = sum(required);
  const elasticInstanceHours = sum(actual);
  const fixedDailyCost = fixedInstanceHours * hourlyInr;
  const elasticDailyCost = elasticInstanceHours * hourlyInr;
  const idealDailyCost = idealInstanceHours * hourlyInr;
  const days = RATE_CARD.daysPerMonth;

  return {
    key,
    label,
    capacityRps,
    effectiveCapacityRps: effectiveCapacity(capacityRps),
    hourlyInr,
    maxNewInstancesPerHour: Number.isFinite(maxNewInstancesPerHour) ? maxNewInstancesPerHour : null,
    required,
    actual,
    fixedInstances,
    peakRequired: fixedInstances,
    rows,
    breachHours: rows.filter((row) => row.breach).map((row) => row.hour),
    slaBreachHours: rows.filter((row) => row.breach).length,
    totalDeficitHours: rows.reduce((total, row) => total + row.deficit, 0),
    maxDeficit: Math.max(...rows.map((row) => row.deficit)),
    fixedInstanceHours,
    elasticInstanceHours,
    idealInstanceHours,
    fixedDailyCost: round2(fixedDailyCost),
    elasticDailyCost: round2(elasticDailyCost),
    idealDailyCost: round2(idealDailyCost),
    fixedMonthlyCost: round2(fixedDailyCost * days),
    elasticMonthlyCost: round2(elasticDailyCost * days),
    idealMonthlyCost: round2(idealDailyCost * days),
    delayedSavingsMonthly: round2((fixedDailyCost - elasticDailyCost) * days),
    idealSavingsMonthly: round2((fixedDailyCost - idealDailyCost) * days),
    wastePct: round2(((fixedInstanceHours - idealInstanceHours) / fixedInstanceHours) * 100),
  };
}

/* ------------------------------------------------------------------ */
/* Full workload estimate                                              */
/* ------------------------------------------------------------------ */

export class WorkloadValidationError extends Error {
  constructor(errors) {
    super('Workload validation failed.');
    this.name = 'WorkloadValidationError';
    this.errors = errors;
  }
}

/**
 * Run the complete CloudWise rule engine for one workload.
 * The returned object is the single shape used by the API and every page.
 */
export function estimateWorkload(input) {
  const check = validateWorkload(input);
  if (!check.ok) throw new WorkloadValidationError(check.errors);
  const workload = check.value;

  const template = getTemplate(workload.trafficPattern);
  const curve = buildTrafficCurve(workload.trafficPattern, workload.peakRps);
  const common = commonCharges(workload);
  const options = buildCostOptions(workload, curve, common);
  const recommendation = recommendModels(workload);

  const onDemand = options.find((option) => option.id === 'ondemand-iaas');
  const onPremise = options.find((option) => option.id === 'onpremise');
  const recommendedOption =
    options.find((option) => option.id === recommendation.recommendedOptionId) || onDemand;

  const smallVm = RATE_CARD.iaas[0];
  const iaasSimulation = simulateElasticity(curve, {
    capacityRps: smallVm.capacityRps,
    hourlyInr: smallVm.hourlyInr,
    key: 'iaas',
    label: 'IaaS · Small VM auto-scaling',
  });
  const paasSimulation = simulateElasticity(curve, {
    capacityRps: RATE_CARD.paas.capacityRps,
    hourlyInr: RATE_CARD.paas.hourlyInr,
    maxNewInstancesPerHour: RATE_CARD.paas.maxNewInstancesPerHour,
    key: 'paas',
    label: 'PaaS · one new instance per hour',
  });

  const mixed = optimiseMixed(workload, curve, common, onDemand);
  const breakEven = buildBreakEven(workload, options, common, onPremise);
  const lowest = [...options].sort((a, b) => a.total - b.total)[0];
  const highest = [...options].sort((a, b) => b.total - a.total)[0];

  recommendation.monthlyCost = recommendedOption.total;
  recommendation.monthlyOptionId = recommendedOption.id;
  recommendation.monthlyOptionName = recommendedOption.name;
  recommendation.requiredInstancesPeak = iaasSimulation.peakRequired;
  recommendation.recommendedVm = onDemand.vm;

  return {
    meta: {
      engine: 'CloudWise deterministic rules',
      version: '1.0.0',
      rateCardVersion: RATE_CARD.rateCardVersion,
      generatedAt: new Date().toISOString(),
    },
    workload,
    traffic: {
      templateId: template.id,
      templateName: template.name,
      templateDescription: template.description,
      peakRps: workload.peakRps,
      factors: template.hourlyFactors,
      hourlyRps: curve,
      hourly: curve.map((rps, hour) => ({ hour, label: hourLabel(hour), rps })),
    },
    recommendation,
    metrics: {
      monthlyCost: recommendedOption.total,
      recommendedOptionId: recommendedOption.id,
      recommendedOptionName: recommendedOption.name,
      peakRps: workload.peakRps,
      requiredInstancesPeak: iaasSimulation.peakRequired,
      requiredInstancesVm: smallVm,
      recommendedPlanPeakInstances: onDemand.peakInstances,
      recommendedPlanVmName: onDemand.vm.name,
      elasticitySavingsMonthly: iaasSimulation.delayedSavingsMonthly,
      idealSavingsMonthly: iaasSimulation.idealSavingsMonthly,
      slaBreachHours: iaasSimulation.slaBreachHours,
      paasSlaBreachHours: paasSimulation.slaBreachHours,
      fixedMonthlyCompute: iaasSimulation.fixedMonthlyCost,
      elasticMonthlyCompute: iaasSimulation.elasticMonthlyCost,
      idealMonthlyCompute: iaasSimulation.idealMonthlyCost,
      wastePct: iaasSimulation.wastePct,
      storageMonthly: common.storage,
      transferMonthly: common.transfer,
      commonMonthly: common.total,
      lowestOptionId: lowest.id,
      lowestOptionName: lowest.name,
      lowestMonthlyTotal: lowest.total,
      highestOptionName: highest.name,
      highestMonthlyTotal: highest.total,
      monthlySpread: round2(highest.total - lowest.total),
    },
    costs: {
      common,
      options,
      recommendedOptionId: recommendedOption.id,
      lowestOptionId: lowest.id,
      rateCardVersion: RATE_CARD.rateCardVersion,
    },
    elasticity: {
      unit: { ...smallVm },
      vm: { ...smallVm },
      iaas: iaasSimulation,
      paas: paasSimulation,
      policy: {
        targetUtilization: RATE_CARD.targetUtilization,
        minimumInstances: RATE_CARD.minimumInstances,
        scaleUpDelayHours: RATE_CARD.scaleUpDelayHours,
        startAtMidnightRequirement: true,
        scaleDown: 'immediate',
        paasMaxNewInstancesPerHour: RATE_CARD.paas.maxNewInstancesPerHour,
      },
    },
    mixed: { ...mixed, common: common.total },
    breakEven,
  };
}

