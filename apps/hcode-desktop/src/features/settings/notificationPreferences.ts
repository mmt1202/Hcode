export type NotificationEventId =
  | "taskCompleted"
  | "taskFailed"
  | "approvalRequired"
  | "inputRequired"
  | "goalUpdated"
  | "longTaskUpdated"
  | "integrationIssue"
  | "updateAvailable";

export type NotificationPreferenceScope = "user" | "local";
export type NotificationReadScope = NotificationPreferenceScope | "effective";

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

const legacyStorageKey = "hcode.desktop.notificationPreferences.v1";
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

function storageKey(scope: NotificationPreferenceScope) {
  return `hcode.desktop.notificationPreferences.${scope}.v1`;
}

function cloneDefaults() {
  return structuredClone(notificationPreferenceDefaults);
}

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

function readStoredNotificationPreferences(scope: NotificationPreferenceScope): NotificationPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(storageKey(scope));
    if (value) return normalizeNotificationPreferences(JSON.parse(value));
    if (scope === "user") {
      const legacy = window.localStorage.getItem(legacyStorageKey);
      if (legacy) return normalizeNotificationPreferences(JSON.parse(legacy));
    }
    return null;
  } catch {
    return null;
  }
}

export function hasNotificationPreferenceOverride(scope: NotificationPreferenceScope): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(storageKey(scope)) !== null;
  } catch {
    return false;
  }
}

export function readNotificationPreferences(scope: NotificationReadScope = "effective"): NotificationPreferences {
  if (scope === "local") return readStoredNotificationPreferences("local") ?? readStoredNotificationPreferences("user") ?? cloneDefaults();
  if (scope === "user") return readStoredNotificationPreferences("user") ?? cloneDefaults();
  return readStoredNotificationPreferences("local") ?? readStoredNotificationPreferences("user") ?? cloneDefaults();
}

export function writeNotificationPreferences(
  preferences: NotificationPreferences,
  scope: NotificationPreferenceScope = "user",
): NotificationPreferences {
  const normalized = normalizeNotificationPreferences(preferences);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(storageKey(scope), JSON.stringify(normalized));
    if (scope === "user") window.localStorage.removeItem(legacyStorageKey);
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: { preferences: normalized, scope } }));
  }
  return normalized;
}

export function clearNotificationPreferenceOverride(scope: NotificationPreferenceScope): NotificationPreferences {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(storageKey(scope));
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: { preferences: readNotificationPreferences(), scope } }));
  }
  return readNotificationPreferences(scope);
}

export function onNotificationPreferencesChanged(listener: (preferences: NotificationPreferences) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handleCustom = () => listener(readNotificationPreferences());
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey("user") || event.key === storageKey("local") || event.key === legacyStorageKey) {
      listener(readNotificationPreferences());
    }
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
