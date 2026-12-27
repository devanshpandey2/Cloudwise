import { RATE_CARD } from '../../shared/rateCard.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Build the clickable 3D architecture nodes from a real estimate.
 * Allocated costs are clearly marked as model shares. They are not new rate-card items.
 */
export function buildInfraNodes(estimate) {
  if (!estimate) return [];

  const { workload, metrics, elasticity, costs } = estimate;
  const vm = metrics.recommendedVm || RATE_CARD.iaas[0];
  const instances = metrics.requiredInstancesPeak;
  const capacityPerInstance = vm.capacityRps * RATE_CARD.targetUtilization;
  const cpuUtil = clamp((metrics.peakRps / (instances * vm.capacityRps)) * 100, 4, 98);
  const hourlyBill = instances * vm.hourlyInr;
  const monthHours = RATE_CARD.hoursPerMonth;
  const storageCostPerHour = (workload.storageGB * RATE_CARD.ancillary.storagePerGbMonthInr) / monthHours;
  const dbCpu = clamp(34 + Math.log10(workload.storageGB + 1) * 11, 22, 82);
  const dbCostPerHour = RATE_CARD.iaas[1].hourlyInr;
  const paasHourly =
    metrics.recommendedOptionName === 'PaaS'
      ? elasticity.paas.idealMonthlyCost / monthHours
      : hourlyBill;
  const loadCpu = clamp(32 + cpuUtil * 0.45, 28, 88);

  return [
    {
      id: 'cluster',
      label: 'Compute cluster',
      kind: 'Application instances',
      icon: 'server',
      active: true,
      capacity: `${instances} × ${vm.name} VM · ${vm.vcpu} vCPU each`,
      capacityNote: `${Math.round(capacityPerInstance)} req/s effective per instance at 70% target use`,
      cpuUtil,
      cpuNote: `Peak load: ${metrics.peakRps} req/s`,
      ram: `${instances * vm.ramGb} GB total · ${vm.ramGb} GB each`,
      costPerHour: hourlyBill,
      costNote: `On-demand ${vm.name} VM rate`,
      activeInstances: instances,
      activeNote: 'Scaled automatically as traffic changes',
      network: `${Math.round(metrics.peakRps * 1.18)} req/s in · ${Math.round(metrics.peakRps * 0.42)} req/s out`,
      networkNote: 'Peak ingress and egress estimate',
    },
    {
      id: 'vm',
      label: 'Virtual machine',
      kind: 'IaaS instance',
      icon: 'cpu',
      active: true,
      capacity: `${vm.vcpu} vCPU · ${vm.ramGb} GB RAM · ${vm.capacityRps} req/s`,
      capacityNote: `${Math.round(capacityPerInstance)} req/s usable at 70% target use`,
      cpuUtil,
      cpuNote: 'Single-instance share at peak traffic',
      ram: `${vm.ramGb} GB · ${Math.round((vm.ramGb / 16) * 100)}% of Large class`,
      costPerHour: vm.hourlyInr,
      costNote: 'ABES Cloud on-demand list rate',
      activeInstances: 1,
      activeNote: 'One VM workload unit',
      network: `${Math.round(metrics.peakRps / instances)} req/s average per VM`,
      networkNote: 'Peak traffic shared across active VMs',
    },
    {
      id: 'app',
      label: 'Application layer',
      kind: 'App service instances',
      icon: 'app',
      active: true,
      capacity:
        estimate.recommendation.serviceKey === 'saas'
          ? 'Unlimited SaaS capacity'
          : estimate.recommendation.serviceKey === 'paas'
            ? 'PaaS runtime · managed by ABES Cloud'
            : 'Self-managed runtime on IaaS',
      capacityNote: `${workload.users.toLocaleString('en-IN')} users on the platform`,
      cpuUtil: clamp(cpuUtil * 0.72, 5, 92),
      cpuNote: 'Application-tier share of total load',
      ram: `${Math.max(2, Math.ceil(vm.ramGb * 1.5))} GB working set`,
      costPerHour: paasHourly,
      costNote: 'Allocated share of the recommended compute plan',
      activeInstances: instances,
      activeNote: 'App workers follow the compute scale',
      network: `${Math.round(metrics.peakRps * 0.9)} req/s handled`,
      networkNote: 'After load-balancer distribution',
    },
    {
      id: 'database',
      label: 'Database server',
      kind: 'Managed relational store',
      icon: 'database',
      active: true,
      capacity: `Medium class · ${RATE_CARD.iaas[1].vcpu} vCPU · ${RATE_CARD.iaas[1].ramGb} GB RAM`,
      capacityNote: `Serving ${workload.users.toLocaleString('en-IN')} user profiles and app data`,
      cpuUtil: dbCpu,
      cpuNote: `Based on ${workload.storageGB.toLocaleString('en-IN')} GB stored data`,
      ram: `${RATE_CARD.iaas[1].ramGb} GB · shared buffer pool`,
      costPerHour: dbCostPerHour,
      costNote: 'Allocated Medium VM equivalent',
      activeInstances: 1,
      activeNote: 'Primary server shown',
      network: `${Math.round(metrics.peakRps * 0.34)} queries/s`,
      networkNote: 'Estimated read and write traffic',
    },
    {
      id: 'storage',
      label: 'Cloud storage node',
      kind: 'Object and block storage',
      icon: 'storage',
      active: true,
      capacity: `${workload.storageGB.toLocaleString('en-IN')} GB provisioned`,
      capacityNote: `₹${RATE_CARD.ancillary.storagePerGbMonthInr}/GB-month · ${costs.common.storage.toLocaleString('en-IN')} per month`,
      cpuUtil: 12,
      cpuNote: 'Storage controller overhead',
      ram: '4 GB metadata cache',
      costPerHour: storageCostPerHour,
      costNote: 'Storage line from the monthly bill',
      activeInstances: 1,
      activeNote: 'One logical storage pool',
      network: `${Math.round(workload.dataOutGB / 30).toLocaleString('en-IN')} GB/day out`,
      networkNote: `${workload.dataOutGB.toLocaleString('en-IN')} GB per month outbound`,
    },
    {
      id: 'balancer',
      label: 'Load balancer',
      kind: 'Traffic entry point',
      icon: 'network',
      active: true,
      capacity: `${metrics.peakRps.toLocaleString('en-IN')} req/s peak`,
      capacityNote: 'Distributes requests across healthy instances',
      cpuUtil: loadCpu,
      cpuNote: 'Increases with connection rate',
      ram: '2 GB connection table',
      costPerHour: 0,
      costNote: 'Included in the platform',
      activeInstances: 1,
      activeNote: 'Always-on entry point',
      network: `${Math.round(metrics.peakRps * 1.1).toLocaleString('en-IN')} req/s in`,
      networkNote: 'Includes health-check traffic',
    },
  ];
}
