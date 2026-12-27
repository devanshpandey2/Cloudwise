/**
 * CloudWise · fictional ABES Cloud rate card and shared system parameters.
 * Every estimate, chart, table and API response reads from this single file.
 * All prices are in Indian rupees (INR) and are educational simulations only.
 */

export const RATE_CARD = {
  provider: 'ABES Cloud',
  rateCardVersion: '2026.1',
  currency: 'INR',
  hoursPerDay: 24,
  daysPerMonth: 30,
  hoursPerMonth: 720,
  targetUtilization: 0.7,
  minimumInstances: 1,
  scaleUpDelayHours: 1,

  iaas: [
    {
      id: 'small',
      name: 'Small',
      vcpu: 2,
      ramGb: 4,
      capacityRps: 100,
      hourlyInr: 4,
    },
    {
      id: 'medium',
      name: 'Medium',
      vcpu: 4,
      ramGb: 8,
      capacityRps: 200,
      hourlyInr: 8,
    },
    {
      id: 'large',
      name: 'Large',
      vcpu: 8,
      ramGb: 16,
      capacityRps: 400,
      hourlyInr: 16,
    },
  ],

  reservedIaas: {
    discountRate: 0.4,
    billedHoursPerMonth: 720,
    note: 'Reserved capacity gets a 40% discount and is billed for all 720 hours, based on the peak requirement.',
  },

  paas: {
    hourlyInr: 6,
    capacityRps: 150,
    maxNewInstancesPerHour: 1,
  },

  saas: {
    inrPerUserMonth: 150,
    maxSelfServiceUsers: 25,
    peakRpsThreshold: 100,
  },

  onPremise: {
    serverCapexInr: 240000,
    amortizationMonths: 36,
    upkeepPerServerMonthInr: 3000,
    serverCapacityRps: 400,
    note: 'Each server uses Large-class capacity (400 req/s, 280 req/s at 70% target use).',
  },

  ancillary: {
    storagePerGbMonthInr: 2,
    dataTransferOutPerGbInr: 5,
  },

  assumptions: [
    'One month is 30 days, or 720 hours. The 24-hour traffic curve repeats every day.',
    'Every option includes storage (₹2 per GB-month) and outbound data transfer (₹5 per GB).',
    'Target utilisation is 70%. Required instances = max(1, ceil(RPS ÷ (capacity × 0.70))).',
    'Reserved IaaS is billed for all 720 hours at the peak requirement and gets a 40% discount.',
    'On-premise uses one-time server cost amortised over 36 months, plus monthly power and upkeep.',
    'Prices exclude GST, support plans, SLA credits and replacement hardware. On-premise break-even excludes replacement costs.',
  ],
};

export const TRAFFIC_TEMPLATES = [
  {
    id: 'business',
    name: 'Business hours',
    short: 'Business',
    description: 'Quiet at night, steady through the working day, with a lunch-time dip.',
    hourlyFactors: [
      0.06, 0.05, 0.05, 0.05, 0.07, 0.12, 0.22, 0.42, 0.68, 0.88, 0.97, 1.0,
      0.95, 0.9, 0.93, 0.96, 0.9, 0.78, 0.58, 0.36, 0.24, 0.16, 0.1, 0.07,
    ],
  },
  {
    id: 'ecommerce',
    name: 'E-commerce evening',
    short: 'E-commerce',
    description: 'Slow mornings, a long afternoon build-up and a sharp evening shopping peak.',
    hourlyFactors: [
      0.12, 0.08, 0.06, 0.05, 0.06, 0.1, 0.2, 0.36, 0.54, 0.68, 0.76, 0.82,
      0.86, 0.84, 0.8, 0.82, 0.86, 0.9, 0.96, 1.0, 0.94, 0.8, 0.56, 0.32,
    ],
  },
  {
    id: 'spike',
    name: 'Event spike',
    short: 'Event spike',
    description: 'A steady day interrupted by one sharp, short traffic spike.',
    hourlyFactors: [
      0.08, 0.06, 0.06, 0.05, 0.06, 0.09, 0.18, 0.34, 0.5, 0.62, 0.68, 0.7,
      0.66, 0.64, 0.68, 0.74, 0.82, 0.9, 1.0, 0.45, 0.3, 0.22, 0.16, 0.1,
    ],
  },
  {
    id: 'campus',
    name: 'Campus day',
    short: 'Campus day',
    description: 'Low overnight use, a morning class rush, and a second study peak after lunch.',
    hourlyFactors: [
      0.05, 0.04, 0.04, 0.04, 0.06, 0.1, 0.2, 0.42, 0.74, 0.94, 1.0, 0.98,
      0.9, 0.86, 0.92, 0.96, 0.9, 0.76, 0.56, 0.38, 0.26, 0.16, 0.1, 0.06,
    ],
  },
  {
    id: 'flat',
    name: 'Flat load',
    short: 'Flat',
    description: 'A predictable service that stays close to its peak all day.',
    hourlyFactors: [
      0.82, 0.78, 0.76, 0.76, 0.8, 0.86, 0.92, 0.97, 1.0, 0.98, 0.96, 0.94,
      0.92, 0.93, 0.95, 0.96, 0.94, 0.91, 0.88, 0.86, 0.85, 0.84, 0.83, 0.82,
    ],
  },
];

export const DEFAULT_WORKLOAD = {
  name: 'Campus ERP Portal',
  users: 800,
  peakRps: 320,
  storageGB: 250,
  dataOutGB: 400,
  osControl: false,
  campusData: true,
  trafficPattern: 'business',
};
