import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { HarmonyInspector as HarmonyInspectorContent } from "../hcode/HarmonyInspector";

export function HarmonyInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  return <HarmonyInspectorContent runtime={runtime} />;
}
