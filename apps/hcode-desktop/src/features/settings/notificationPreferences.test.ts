import { describe, expect, it } from "vitest";
import {
  isNotificationQuietTime,
  normalizeNotificationPreferences,
  notificationDecision,
  notificationPreferenceDefaults,
} from "./notificationPreferences";

describe("notification preferences", () => {
  it("normalizes invalid times and missing event values", () => {
    const normalized = normalizeNotificationPreferences({
      quietHours: { enabled: true, start: "29:00", end: "07:30" },
      events: { taskCompleted: false },
    });

    expect(normalized.quietHours.start).toBe("22:00");
    expect(normalized.quietHours.end).toBe("07:30");
    expect(normalized.events.taskCompleted).toBe(false);
    expect(normalized.events.taskFailed).toBe(true);
  });

  it("handles quiet hours that cross midnight", () => {
    const preferences = {
      ...notificationPreferenceDefaults,
      quietHours: { enabled: true, start: "22:00", end: "08:00" },
    };

    expect(isNotificationQuietTime(preferences, new Date(2026, 0, 1, 23, 0))).toBe(true);
    expect(isNotificationQuietTime(preferences, new Date(2026, 0, 2, 7, 59))).toBe(true);
    expect(isNotificationQuietTime(preferences, new Date(2026, 0, 2, 12, 0))).toBe(false);
  });

  it("suppresses disabled events and foreground notifications", () => {
    expect(notificationDecision({
      ...notificationPreferenceDefaults,
      events: { ...notificationPreferenceDefaults.events, taskCompleted: false },
    }, "taskCompleted", { appFocused: false }).reason).toBe("event-disabled");

    expect(notificationDecision(notificationPreferenceDefaults, "taskCompleted", { appFocused: true }).reason).toBe("focused");
  });

  it("allows enabled events outside quiet hours", () => {
    expect(notificationDecision(notificationPreferenceDefaults, "taskFailed", {
      appFocused: false,
      now: new Date(2026, 0, 2, 12, 0),
    })).toEqual({ allowed: true, reason: "allowed" });
  });
});
