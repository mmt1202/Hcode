export type MatureTheme = "dark" | "light" | "system";

export type MatureLocale = "zh-CN" | "en";

export type MatureBreakpoint = "compact" | "cozy" | "wide";

export interface DesignSystemPreferences {
  theme: MatureTheme;
  locale: MatureLocale;
  fontScale: number;
  reduceMotion: boolean | "system";
}

export interface HelpFeedbackLink {
  id: "documentation" | "diagnostics" | "logs" | "feedback";
  labelKey: MessageKey;
  action: "open-documentation" | "export-diagnostics" | "open-logs" | "send-feedback";
  availability: "available" | "requires-controller";
  descriptionKey: MessageKey;
}

export interface SourceLicenseMetadata {
  feature: string;
  sourceProject: string;
  sourceFiles: readonly string[];
  targetFiles: readonly string[];
  license: "Apache-2.0" | "MIT" | "Proprietary" | "Not-applicable";
  noticeRequired: boolean;
  reviewStatus: "recorded" | "pending-review";
}

export interface RuntimeBoundaryEntry {
  capability: string;
  permittedRuntime: "hcode-app-server-v2" | "electron-shell" | "renderer-ui";
  prohibitedDependencies: readonly string[];
  verification: string;
}

export type MessageKey =
  | "help.documentation"
  | "help.diagnostics"
  | "help.logs"
  | "help.feedback"
  | "help.documentation.description"
  | "help.diagnostics.description"
  | "help.logs.description"
  | "help.feedback.description"
  | "accessibility.skipToContent"
  | "accessibility.openInspector"
  | "accessibility.closeInspector";

export type MessageCatalog = Readonly<Record<MessageKey, string>>;

export interface DesignSystemController {
  getPreferences(): DesignSystemPreferences;
  setPreferences(next: DesignSystemPreferences): void;
  resolveBreakpoint(viewportWidth: number): MatureBreakpoint;
  formatMessage(key: MessageKey): string;
  getHelpFeedbackLinks(): readonly HelpFeedbackLink[];
  getSourceLicenses(): readonly SourceLicenseMetadata[];
  getRuntimeBoundaries(): readonly RuntimeBoundaryEntry[];
}
