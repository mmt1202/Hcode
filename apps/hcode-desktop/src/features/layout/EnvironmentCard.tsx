import { GitBranch, ShieldCheck, SquareTerminal } from "lucide-react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function EnvironmentCard({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;

  return (
    <section className="environment-card" aria-label="环境信息">
      <span>
        <SquareTerminal size={14} /> {thread?.cwd ?? runtime.connection.codexHome ?? "未连接"}
      </span>
      <span>
        <GitBranch size={14} /> {thread?.modelProvider ?? runtime.config?.config.model_provider ?? "provider unknown"}
      </span>
      <span>
        <ShieldCheck size={14} /> {runtime.connection.status}
      </span>
    </section>
  );
}
