import { useEffect, useMemo, useState } from "react";
import type { HcodeProviderProfile } from "../../generated/app-server/v2/HcodeProviderProfile";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import { desktopRuntimeSummary } from "../hcode/desktopRuntimeLabels";
import { WindowControls } from "../layout/WindowControls";
import { HCodeBrandMark } from "../layout/HCodeBrandMark";

function providerSecretRef(provider: HcodeProviderProfile) {
  return `secret::hcode::${provider.id}`;
}

function quoteList(values: string[]) {
  return `[${values.map((value) => `"${value}"`).join(", ")}]`;
}

function buildProviderToml(provider: HcodeProviderProfile) {
  const lines = [
    "[[providers]]",
    `id = "${provider.id}"`,
    `name = "${provider.name}"`,
    `kind = "${provider.kind}"`,
    `base_url = "${provider.baseUrl ?? ""}"`,
    `default_model = "${provider.defaultModel ?? ""}"`,
    provider.kind === "local" ? "" : `secret_ref = "${providerSecretRef(provider)}"`,
    provider.capabilities.length ? `capabilities = ${quoteList(provider.capabilities)}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

function updateTomlValue(configToml: string, key: string, value: string) {
  const line = `${key} = "${value}"`;
  const pattern = new RegExp(`^${key}\\s*=\\s*".*"$`, "m");
  if (pattern.test(configToml)) {
    return configToml.replace(pattern, line);
  }
  return `${configToml.trimEnd()}\n${line}\n`;
}

export function ProviderOnboarding({
  onContinue,
  runtime,
}: {
  onContinue: (workspacePath: string | null) => void;
  runtime: AppServerRuntimeController;
}) {
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const providers = runtime.providerDefaults?.data ?? [];
  const fallbackProvider = providers[0] ?? null;
  const [selectedProviderId, setSelectedProviderId] = useState(fallbackProvider?.id ?? "");
  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === selectedProviderId) ?? fallbackProvider,
    [fallbackProvider, providers, selectedProviderId],
  );
  const startupChecks = [
    {
      label: "app-server",
      status: runtime.connection.status === "connected" ? "真实连接" : runtime.connection.status,
      ok: runtime.connection.status === "connected",
    },
    {
      label: "HCode CLI runtime",
      status: runtime.connection.desktopRuntime
        ? `${desktopRuntimeSummary(runtime.connection.desktopRuntime)} · ${runtime.connection.desktopRuntime.runtimeCommand}`
        : runtime.connection.userAgent ?? "未完成 app-server 握手",
      ok: Boolean(runtime.connection.userAgent),
    },
    {
      label: "Desktop shell",
      status: runtime.connection.desktopRuntime
        ? desktopRuntimeSummary(runtime.connection.desktopRuntime)
        : "未检测到 Electron preload bridge",
      ok: Boolean(runtime.connection.desktopRuntime),
    },
    {
      label: "Provider presets",
      status: providers.length > 0 ? `${providers.length} 个厂商配置` : runtime.errors["hcodeProvider/defaults/list"] ?? "未返回 provider presets",
      ok: providers.length > 0,
    },
    {
      label: "MCP / Skills / Plugins",
      status: runtime.mcpServers || runtime.skills || runtime.plugins ? "读取真实配置" : "未返回扩展配置",
      ok: Boolean(runtime.mcpServers || runtime.skills || runtime.plugins),
    },
    {
      label: "成本与 token 统计",
      status: runtime.selectedThread ? "真实 thread usage" : "进入工作区后由 app-server 返回",
      ok: Boolean(runtime.selectedThread),
    },
    {
      label: "机器人接入",
      status: runtime.botStatus
        ? `${botStats.readyPlatforms}/${botStats.totalPlatforms} 就绪 · ${botStats.configuredCredentials}/${botStats.totalPlatforms} 凭据`
        : runtime.botConfig?.exists
          ? `${runtime.botConfig.connectionCount} 个连接配置`
          : "可在设置中心配置",
      ok: runtime.botStatus ? botStats.configuredCredentials > 0 : Boolean(runtime.botConfig?.exists),
    },
  ];
  const [configToml, setConfigToml] = useState(selectedProvider ? buildProviderToml(selectedProvider) : "");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(selectedProvider?.baseUrl ?? "");
  const [defaultModel, setDefaultModel] = useState(selectedProvider?.defaultModel ?? "");
  const [workspacePath, setWorkspacePath] = useState(
    runtime.connection.workspaceRoot
      ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
      ?? "",
  );
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (selectedProvider) {
      setConfigToml(buildProviderToml(selectedProvider));
      setBaseUrl(selectedProvider.baseUrl ?? "");
      setDefaultModel(selectedProvider.defaultModel ?? "");
    }
  }, [selectedProvider]);

  useEffect(() => {
    setWorkspacePath(
      runtime.connection.workspaceRoot
        ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
        ?? "",
    );
  }, [runtime.connection.workspaceRoot, runtime.hcodeSettings?.toolchainWorkspaceRoot]);

  async function chooseWorkspace() {
    const picked = await window.hcodeDesktop?.selectWorkspaceDirectory?.();
    if (!picked) {
      return;
    }
    setWorkspacePath(picked);
  }

  async function saveAndContinue() {
    setStatus("正在保存 provider 配置和本机加密 API Key...");
    try {
      if (!selectedProvider) {
        setStatus("请选择模型服务商");
        return;
      }

      if (selectedProvider.kind !== "local") {
        if (!apiKey.trim()) {
          setStatus("API Key 不能为空");
          return;
        }
        await runtime.saveSecretValue({
          key: selectedProvider.id,
          namespace: "hcode",
          value: apiKey.trim(),
        });
      }

      const response = await runtime.saveProviderConfig(configToml);
      if (!response.valid) {
        setStatus(`配置未通过校验：${response.issues.length} 个问题`);
        return;
      }

      await runtime.writeConfigValue({
        expectedVersion: null,
        filePath: null,
        keyPath: "model_provider",
        mergeStrategy: "replace",
        value: `hcode:${selectedProvider.id}`,
      });
      if (defaultModel.trim()) {
        await runtime.writeConfigValue({
          expectedVersion: null,
          filePath: null,
          keyPath: "model",
          mergeStrategy: "replace",
          value: defaultModel.trim(),
        });
      }

      setStatus(`已保存 ${response.providerCount} 个 provider，并进入 ${workspacePath.trim() || "当前工作区"}`);
      onContinue(workspacePath.trim() || null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "保存失败");
    }
  }

  return (
    <section className="onboarding-window" aria-label="HCode 首次模型接入">
      <header className="app-titlebar">
        <WindowControls />
        <div className="app-title">HCode 首次接入</div>
        <div className="titlebar-status">
          <span>使用你自己的模型 Key</span>
        </div>
      </header>
      <div className="onboarding-shell">
        <aside className="onboarding-side">
          <HCodeBrandMark className="onboarding-brand-mark" decorative />
          <img alt="HCode 机器人" className="onboarding-robot" src="./hcode-robot.png" />
          <h1>HCode</h1>
          <p>
            首次启动只需要选择模型厂商并填写自己的 API Key。后续所有会话都通过 HCode
            自己的配置和 app-server 连接真实 HCode CLI 能力。
          </p>
          <ol>
            <li>选择模型 Provider</li>
            <li>填写 API Key 与 Base URL</li>
            <li>连接本地 app-server 与工作区</li>
            <li>进入 HCode 桌面客户端</li>
          </ol>
          <p className="onboarding-footnote">
            HCode 使用厂商 API Key 接入模型，核心入口是用户自己的模型 Key 和本地/远程 Provider 配置。
          </p>
        </aside>
        <main className="onboarding-main">
          <header className="settings-page-header-inline">
            <div>
              <h2>接入你的模型服务商</h2>
              <p>内置常用厂商配置；用户选择厂商、填写 Key、保存后开始会话。</p>
            </div>
            <button type="button" onClick={runtime.refresh}>刷新</button>
          </header>
          <div className="onboarding-provider-grid">
            {providers.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className={`onboarding-provider-card${selectedProviderId === provider.id ? " active" : ""}`}
                onClick={() => setSelectedProviderId(provider.id)}
              >
                <strong>{provider.name}</strong>
                <span>{provider.kind}</span>
                <small>{provider.baseUrl ?? "local provider"}</small>
              </button>
            ))}
          </div>
          {providers.length === 0 ? (
            <p className="integration-note">
              当前 app-server 没有返回 provider defaults；请检查 <code>hcodeProvider/defaults/list</code>。
            </p>
          ) : null}
          <section className="settings-field-group startup-checks">
            <header className="settings-card-header">
              <div>
                <h2>启动前检查</h2>
                <p>这些状态只读取真实 app-server runtime，不用静态演示数据填充。</p>
              </div>
              <button type="button" onClick={runtime.refresh}>重新检查</button>
            </header>
            <div className="settings-data-list">
              {startupChecks.map((check) => (
                <article className="settings-data-row" key={check.label}>
                  <div>
                    <strong>{check.label}</strong>
                    <p>{check.status}</p>
                  </div>
                  <span>{check.ok ? "可用" : "未就绪"}</span>
                </article>
              ))}
            </div>
          </section>
          <section className="settings-field-group provider-config-editor">
            <header className="settings-card-header">
              <div>
                <h2>Provider 配置</h2>
                <p>保存后进入 HCode 桌面客户端；后续可在设置中心继续维护厂商、模型、Key 和工作区。</p>
              </div>
              <button type="button" onClick={() => void saveAndContinue()} disabled={!configToml.trim()}>
                保存并进入 HCode
              </button>
            </header>
            <div className="settings-inline-form">
              <label>
                <span>工作区</span>
                <input
                  placeholder="首次进入后要操作的项目目录"
                  value={workspacePath}
                  onChange={(event) => setWorkspacePath(event.target.value)}
                />
              </label>
              <label>
                <span>接入方式</span>
                <input value={selectedProvider ? `hcode:${selectedProvider.id}` : "未选择 provider"} readOnly />
              </label>
            </div>
            <div className="settings-inline-form">
              <label>
                <span>Base URL</span>
                <input
                  placeholder="https://api.example.com/v1"
                  value={baseUrl}
                  onChange={(event) => {
                    const value = event.target.value;
                    setBaseUrl(value);
                    setConfigToml((previous) => updateTomlValue(previous, "base_url", value));
                  }}
                />
              </label>
              <label>
                <span>默认模型</span>
                <input
                  placeholder="provider default model"
                  value={defaultModel}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDefaultModel(value);
                    setConfigToml((previous) => updateTomlValue(previous, "default_model", value));
                  }}
                />
              </label>
            </div>
            <div className="settings-button-row">
              <button type="button" onClick={() => void chooseWorkspace()}>选择工作区</button>
              {selectedProvider ? <span className="settings-state-pill">{selectedProvider.defaultModel ?? selectedProvider.kind}</span> : null}
            </div>
            <div className="settings-inline-form single">
              <label>
                <span>API Key</span>
                <input
                  autoComplete="off"
                  type="password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                />
              </label>
            </div>
            <textarea
              aria-label="首次接入 provider TOML"
              className="settings-toml-editor"
              value={configToml}
              onChange={(event) => setConfigToml(event.target.value)}
            />
            {status ? <p className="integration-note">{status}</p> : null}
            <p className="integration-note">
              当前首次接入不会走 Codex 账号登录；HCode 直接保存 provider 配置与本机 secret，随后通过真实 app-server 和桌面工作区开始使用。
            </p>
          </section>
        </main>
      </div>
    </section>
  );
}
