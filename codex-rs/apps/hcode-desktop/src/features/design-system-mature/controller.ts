import { MESSAGE_CATALOGS } from "./copy";
import { HELP_FEEDBACK_LINKS, RUNTIME_BOUNDARIES, SOURCE_LICENSES } from "./metadata";
import type { DesignSystemController, DesignSystemPreferences, MatureBreakpoint, MessageKey } from "./types";

const COMPACT_MAX_WIDTH = 760;
const COZY_MAX_WIDTH = 1120;

export const DEFAULT_DESIGN_SYSTEM_PREFERENCES: Readonly<DesignSystemPreferences> = {
  theme: "system",
  locale: "zh-CN",
  fontScale: 1,
  reduceMotion: "system",
};

function normalizePreferences(preferences: DesignSystemPreferences): DesignSystemPreferences {
  return {
    ...preferences,
    fontScale: Math.min(1.5, Math.max(0.85, preferences.fontScale)),
  };
}

export function createDesignSystemController(
  initialPreferences: DesignSystemPreferences = DEFAULT_DESIGN_SYSTEM_PREFERENCES,
): DesignSystemController {
  let preferences = normalizePreferences(initialPreferences);

  return {
    getPreferences: () => preferences,
    setPreferences(next) {
      preferences = normalizePreferences(next);
    },
    resolveBreakpoint(viewportWidth): MatureBreakpoint {
      if (viewportWidth <= COMPACT_MAX_WIDTH) return "compact";
      if (viewportWidth <= COZY_MAX_WIDTH) return "cozy";
      return "wide";
    },
    formatMessage(key: MessageKey) {
      return MESSAGE_CATALOGS[preferences.locale][key];
    },
    getHelpFeedbackLinks: () => HELP_FEEDBACK_LINKS,
    getSourceLicenses: () => SOURCE_LICENSES,
    getRuntimeBoundaries: () => RUNTIME_BOUNDARIES,
  };
}
