import type {
  SchedulerCapabilities,
  SchedulerCapabilityAvailability,
  SchedulerCapabilityName,
  SchedulerCenterController,
} from './types';

const DEFAULT_UNAVAILABLE_REASON = '当前 Runtime 尚未提供此能力';

export function unavailableSchedulerCapabilities(
  reason = DEFAULT_UNAVAILABLE_REASON,
): SchedulerCapabilities {
  const unavailable: SchedulerCapabilityAvailability = { available: false, reason };
  return {
    list: unavailable,
    create: unavailable,
    update: unavailable,
    remove: unavailable,
    toggle: unavailable,
    runNow: unavailable,
    history: unavailable,
    logs: unavailable,
    retry: unavailable,
  };
}

export function schedulerCapabilityReason(
  capabilities: SchedulerCapabilities,
  capability: SchedulerCapabilityName,
): string | undefined {
  const availability = capabilities[capability];
  return availability.available
    ? undefined
    : availability.reason ?? DEFAULT_UNAVAILABLE_REASON;
}

export class SchedulerCapabilityError extends Error {
  readonly capability: SchedulerCapabilityName;

  constructor(capability: SchedulerCapabilityName, reason?: string) {
    super(reason ?? DEFAULT_UNAVAILABLE_REASON);
    this.name = 'SchedulerCapabilityError';
    this.capability = capability;
  }
}

export function requireSchedulerOperation<K extends keyof SchedulerCenterController>(
  controller: SchedulerCenterController,
  capabilities: SchedulerCapabilities,
  capability: SchedulerCapabilityName,
  operation: K,
): NonNullable<SchedulerCenterController[K]> {
  const availability = capabilities[capability];
  const method = controller[operation];
  if (!availability.available || typeof method !== 'function') {
    throw new SchedulerCapabilityError(capability, availability.reason);
  }
  return method as NonNullable<SchedulerCenterController[K]>;
}

