import { RefreshCw, ShieldCheck } from "lucide-react";
import { useState } from "react";

import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";

export function ProviderRuntimeRestartCard({ runtime }: { runtime: AppServerRuntimeController }) {
  const [state, setState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const managed = runtime.connection.desktopRuntime?.appServerManaged ?? false;

  async function restart() {
    const bridge = window.hcodeDesktop?.restartRuntime;
    if (!bridge) {
      setState("当前运行方式不支持从客户端重启 Runtime，请完全退出 HCode 后重新打开。");
      return;
    }

    setBusy(true);
    setState("正在重启 app-server，使最新 Provider Key 生效…");
    try {
      const response = await bridge();
      if (!response.restarted) {
        setState("Runtime 未由 HCode Desktop 管理，请完全退出 HCode 后重新打开。");
        return;
      }
      setState("Runtime 已重启。连接恢复后，新任务会使用设置页中最新保存的 Provider Key。");
    } catch (error) {
      setState(error instanceof Error ? error.message : "Runtime 重启失败，请完全退出 HCode 后重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div>
          <h2>Provider Runtime</h2>
          <p>API Key 只在 Runtime 启动时注入。保存或更换 Key 后重启 app-server，避免旧进程继续发送过期凭据。</p>
        </div>
        <button type="button" disabled={busy || !managed} onClick={() => void restart()}>
          <RefreshCw aria-hidden="true" size={13} />
          {busy ? "正在重启" : "重启 Runtime"}
        </button>
      </header>
      <div className="settings-data-row">
        <div>
          <strong><ShieldCheck aria-hidden="true" size={13} /> 当前运行方式</strong>
          <p>{managed ? "HCode Desktop 托管 app-server，可一键应用最新密钥。" : "外部 app-server，需要手动重启对应进程。"}</p>
        </div>
        <span>{runtime.connection.status}</span>
      </div>
      {state ? <p className={state.includes("失败") || state.includes("不支持") ? "settings-error-note" : "integration-note"}>{state}</p> : null}
    </section>
  );
}
