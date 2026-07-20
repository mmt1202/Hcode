export type OnboardingStepId =
  | 'welcome'
  | 'provider'
  | 'secret'
  | 'models'
  | 'project'
  | 'complete';

export type OnboardingCapabilityId =
  | 'providerConfiguration'
  | 'secretReferences'
  | 'modelDetection'
  | 'projectPicker'
  | 'completion';

export interface OnboardingCapability {
  available: boolean;
  reason?: string;
}

export interface OnboardingProvider {
  id: string;
  name: string;
  description: string;
  protocols: string[];
  defaultProtocol?: string;
  defaultBaseUrl?: string;
  recommended?: boolean;
  badge?: string;
}

export interface ProviderConfiguration {
  providerId: string;
  protocol: string;
  baseUrl?: string;
}

export interface SecretRequirement {
  id: string;
  label: string;
  description?: string;
  namespace: string;
  key: string;
  suggestedEnvVar?: string;
  required: boolean;
}

export interface SecretReference {
  requirementId: string;
  namespace: string;
  key: string;
  envVar: string;
}

export interface OnboardingModel {
  id: string;
  model: string;
  displayName: string;
  description?: string;
  providerId?: string;
  contextWindow?: number;
  supportsReasoning?: boolean;
  unavailableReason?: string;
}

export interface OnboardingProject {
  path: string;
  name: string;
  kind?: string;
  branch?: string;
}

export interface OnboardingSnapshot {
  capabilities: Record<OnboardingCapabilityId, OnboardingCapability>;
  providers: OnboardingProvider[];
  provider?: ProviderConfiguration;
  secretRequirements: SecretRequirement[];
  secretReferences: SecretReference[];
  models: OnboardingModel[];
  selectedModelId?: string;
  project?: OnboardingProject;
  resumeAt?: Exclude<OnboardingStepId, 'welcome' | 'complete'>;
  completed: boolean;
}

export interface OnboardingMatureController {
  load(): Promise<OnboardingSnapshot>;
  saveProvider?(configuration: ProviderConfiguration): Promise<OnboardingSnapshot>;
  saveSecretReferences?(references: SecretReference[]): Promise<OnboardingSnapshot>;
  detectModels?(): Promise<OnboardingSnapshot>;
  selectModel?(modelId: string): Promise<OnboardingSnapshot>;
  chooseProject?(): Promise<OnboardingSnapshot>;
  complete?(): Promise<OnboardingSnapshot>;
}

export interface OnboardingMatureProps {
  controller: OnboardingMatureController;
  onComplete?: (snapshot: OnboardingSnapshot) => void;
  onCancel?: () => void;
  initialStep?: OnboardingStepId;
}

export interface OnboardingStepProps {
  snapshot: OnboardingSnapshot;
  busy: boolean;
  error: string | null;
  onError: (message: string | null) => void;
  onSnapshot: (snapshot: OnboardingSnapshot) => void;
}

