import type { HelpFeedbackLink, RuntimeBoundaryEntry, SourceLicenseMetadata } from "./types";

export const HELP_FEEDBACK_LINKS: readonly HelpFeedbackLink[] = [
  { id: "documentation", labelKey: "help.documentation", action: "open-documentation", availability: "requires-controller", descriptionKey: "help.documentation.description" },
  { id: "diagnostics", labelKey: "help.diagnostics", action: "export-diagnostics", availability: "requires-controller", descriptionKey: "help.diagnostics.description" },
  { id: "logs", labelKey: "help.logs", action: "open-logs", availability: "requires-controller", descriptionKey: "help.logs.description" },
  { id: "feedback", labelKey: "help.feedback", action: "send-feedback", availability: "requires-controller", descriptionKey: "help.feedback.description" },
];

export const SOURCE_LICENSES: readonly SourceLicenseMetadata[] = [
  {
    feature: "design-system-mature",
    sourceProject: "HCode first-party design system",
    sourceFiles: [],
    targetFiles: ["src/features/design-system-mature/*", "src/styles/mature-accessibility.css"],
    license: "Not-applicable",
    noticeRequired: false,
    reviewStatus: "recorded",
  },
];

export const RUNTIME_BOUNDARIES: readonly RuntimeBoundaryEntry[] = [
  {
    capability: "Theme, locale, density, and accessibility presentation",
    permittedRuntime: "renderer-ui",
    prohibitedDependencies: ["AionCore", "Go bindings", "external Provider SDK", "duplicate agent execution chain"],
    verification: "This package imports only TypeScript types and local message/metadata modules.",
  },
  {
    capability: "Help, diagnostics, logs, and feedback actions",
    permittedRuntime: "hcode-app-server-v2",
    prohibitedDependencies: ["AionCore", "Go bindings", "external Provider SDK", "direct network submission"],
    verification: "Consumers must connect actions through an existing HCode controller; this package performs no I/O.",
  },
  {
    capability: "Window scale, focus, keyboard, and reduced-motion behavior",
    permittedRuntime: "renderer-ui",
    prohibitedDependencies: ["AionCore", "Go bindings", "external Provider SDK", "external runtime bridge"],
    verification: "Behavior is implemented with CSS media queries and semantic class contracts.",
  },
];
