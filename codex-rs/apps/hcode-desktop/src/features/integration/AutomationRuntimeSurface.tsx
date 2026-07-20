import { AutomationRuntimePanel } from '@/features/automation-runtime-mature';
import { useFeatureRuntime } from './runtimeRequest';

export function AutomationRuntimeSurface() {
  const { request } = useFeatureRuntime();
  return <AutomationRuntimePanel request={(method, params) => request(method, params)} />;
}
