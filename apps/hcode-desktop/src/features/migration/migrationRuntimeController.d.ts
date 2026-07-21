import "./migrationRuntimeController";

declare module "./migrationRuntimeController" {
  interface MigrationBuildFeedbackParams {
    [key: string]: unknown;
  }
}
