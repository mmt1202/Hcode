export type NotificationEventId =
  | "taskCompleted"
  | "taskFailed"
  | "approvalRequired"
  | "inputRequired"
  | "goalUpdated"
  | "longTaskUpdated"
  | "integrationIssue"
  | "updateAvailable";

export type NotificationPreferences = {
  version: 1;
  enabled: boolean;
  systemNotifications: boolean;
  notifyWhenFocused: boolean;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
  };
  events: Record<NotificationEventId, boolean>;
};

export type NotificationDecision = {
  allowed: boolean;
  reason: "allowed" | "disabled" | "event-disabled" | "focused" | "quiet-hours";
};

const storageKey = "hcode.desktop.notificationPreferences.v1";
const changeEvent = "hcode:notification-preferences";

export const notificationPreferenceDefaults: NotificationPreferences = {
  version: 1,
  enabled: true,
  systemNotifications: true,
  notifyWhenFocused: false,
  quietHours: {
    enabled: false,
    start: "22:00",
    end: "08:00",
  },
  events: {
    taskCompleted: true,
    taskFailed: true,
    approvalRequired: true,
    inputRequired: true,
    goalUpdated: true,
    longTaskUpdated: true,
    integrationIssue: true,
    updateAvailable: true,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeNotificationTime(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())) return fallback;
  return value.trim();
}

export function normalizeNotificationPreferences(value: unknown): NotificationPreferences {
  const root = isRecord(value) ? value : {};
  const quietHours = isRecord(root.quietHours) ? root.quietHours : {};
  const events = isRecord(root.events) ? root.events : {};
  return {
    version: 1,
    enabled: booleanValue(root.enabled, notificationPreferenceDefaults.enabled),
    systemNotifications: booleanValue(root.systemNotifications, notificationPreferenceDefaults.systemNotifications),
    notifyWhenFocused: booleanValue(root.notifyWhenFocused, notificationPreferenceDefaults.notifyWhenFocused),
    quietHours: {
      enabled: booleanValue(quietHours.enabled, notificationPreferenceDefaults.quietHours.enabled),
      start: normalizeNotificationTime(quietHours.start, notificationPreferenceDefaults.quietHours.start),
      end: normalizeNotificationTime(quietHours.end, notificationPreferenceDefaults.quietHours.end),
    },
    events: {
      taskCompleted: booleanValue(events.taskCompleted, true),
      taskFailed: booleanValue(events.taskFailed, true),
      approvalRequired: booleanValue(events.approvalRequired, true),
      inputRequired: booleanValue(events.inputRequired, true),
      goalUpdated: booleanValue(events.goalUpdated, true),
      longTaskUpdated: booleanValue(events.longTaskUpdated, true),
      integrationIssue: booleanValue(events.integrationIssue, true),
      updateAvailable: booleanValue(events.updateAvailable, true),
    },
  };
}

export function readNotificationPreferences(): NotificationPreferences {
  if (typeof window === "undefined") return structuredClone(notificationPreferenceDefaults);
  try {
    const value = window.localStorage.getItem(storageKey);
    return value ? normalizeNotificationPreferences(JSON.parse(value)) : structuredClone(notificationPreferenceDefaults);
  } catch {
    return structuredClone(notificationPreferenceDefaults);
  }
}

export function writeNotificationPreferences(preferences: NotificationPreferences): NotificationPreferences {
  const normalized = normalizeNotificationPreferences(preferences);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(storageKey, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: normalized }));
  }
  return normalized;
}

export function onNotificationPreferencesChanged(listener: (preferences: NotificationPreferences) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handleCustom = (event: Event) => listener(normalizeNotificationPreferences((event as CustomEvent<unknown>).detail));
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey) listener(readNotificationPreferences());
  };
  window.addEventListener(changeEvent, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(changeEvent, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

function minutesFromTime(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function isNotificationQuietTime(preferences: NotificationPreferences, date: Date): boolean {
  if (!preferences.quietHours.enabled) return false;
  const start = minutesFromTime(preferences.quietHours.start);
  const end = minutesFromTime(preferences.quietHours.end);
  const current = date.getHours() * 60 + date.getMinutes();
  if (start === end) return true;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

export function notificationDecision(
  preferences: NotificationPreferences,
  event: NotificationEventId,
  options: { appFocused: boolean; now?: Date },
): NotificationDecision {
  if (!preferences.enabled || !preferences.systemNotifications) return { allowed: false, reason: "disabled" };
  if (!preferences.events[event]) return { allowed: false, reason: "event-disabled" };
  if (options.appFocused && !preferences.notifyWhenFocused) return { allowed: false, reason: "focused" };
  if (isNotificationQuietTime(preferences, options.now ?? new Date())) return { allowed: false, reason: "quiet-hours" };
  return { allowed: true, reason: "allowed" };
}

export async function sendHCodeNotification(
  event: NotificationEventId,
  options: { body?: string; title?: string },
  preferences = readNotificationPreferences(),
): Promise<{ shown: boolean; supported: boolean; reason: NotificationDecision["reason"] }> {
  const decision = notificationDecision(preferences, event, {
    appFocused: typeof document !== "undefined" ? document.hasFocus() : false,
  });
  if (!decision.allowed || !window.hcodeDesktop?.notify) {
    return { shown: false, supported: Boolean(window.hcodeDesktop?.notify), reason: decision.reason };
  }
  const result = await window.hcodeDesktop.notify(options);
  return { ...result, reason: "allowed" };
}
