export type ComposerSubmissionRoute =
  | { kind: 'start' }
  | { kind: 'steer'; turnId: string };

export function routeComposerSubmission(activeTurnId: string | null): ComposerSubmissionRoute {
  return activeTurnId ? { kind: 'steer', turnId: activeTurnId } : { kind: 'start' };
}
