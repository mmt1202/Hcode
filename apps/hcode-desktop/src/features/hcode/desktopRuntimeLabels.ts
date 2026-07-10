import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

type DesktopRuntime = AppServerRuntimeController["connection"]["desktopRuntime"];
type RuntimeCommandSource = NonNullable<DesktopRuntime>["runtimeCommandSource"];

export function appServerModeLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  return desktopRuntime.appServerManaged ? "内置 app-server" : "外部 app-server";
}

export function rendererModeLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  return desktopRuntime.rendererMode === "packaged-file" ? "桌面包渲染器" : "内部调试渲染器";
}

export function runtimeCommandSourceLabel(source: RuntimeCommandSource) {
  if (source === "env") return "环境变量指定";
  if (source === "packaged") return "内置 runtime";
  if (source === "development") return "开发 runtime";
  return "PATH 解析";
}

export function runtimeBinaryLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  if (!desktopRuntime.appServerManaged) return "使用外部 app-server";
  if (desktopRuntime.runtimeManifest && !desktopRuntime.runtimeExists) {
    return "runtime 清单存在，但二进制缺失";
  }
  return desktopRuntime.runtimeExists ? "runtime 已就绪" : "runtime 缺失";
}

export function desktopPackageLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  return desktopRuntime.isPackaged ? "已安装桌面端" : "未打包桌面壳";
}

export function protocolRegistrationLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面协议未返回";
  return `${desktopRuntime.protocol} · ${desktopRuntime.protocolRegistered ? "已注册" : "未注册"}`;
}

export function runtimeManifestLabel(desktopRuntime: DesktopRuntime) {
  const manifest = desktopRuntime?.runtimeManifest;
  if (!manifest) return "manifest 未读取";
  return `${manifest.profile} · ${manifest.platform}/${manifest.arch} · ${manifest.binaries.length} binaries`;
}

function runtimePackCommand(desktopRuntime: NonNullable<DesktopRuntime>) {
  const { platform, runtimePlatformDir } = desktopRuntime;
  if (platform === "win32") {
    if (runtimePlatformDir === "win32-arm64") return "pnpm --filter @hcode/desktop desktop:dist:win:arm64";
    if (runtimePlatformDir === "win32-x64") return "pnpm --filter @hcode/desktop desktop:dist:win:x64";
    return "pnpm --filter @hcode/desktop desktop:dist:win";
  }
  if (platform === "darwin") {
    if (runtimePlatformDir === "darwin-arm64") return "pnpm --filter @hcode/desktop desktop:dist:mac:arm64";
    if (runtimePlatformDir === "darwin-x64") return "pnpm --filter @hcode/desktop desktop:dist:mac:x64";
    return "pnpm --filter @hcode/desktop desktop:dist:mac";
  }
  if (platform === "linux") {
    if (runtimePlatformDir === "linux-arm64") return "pnpm --filter @hcode/desktop desktop:dist:linux:arm64";
    if (runtimePlatformDir === "linux-x64") return "pnpm --filter @hcode/desktop desktop:dist:linux:x64";
    return "pnpm --filter @hcode/desktop desktop:dist:linux";
  }
  return "pnpm --filter @hcode/desktop desktop:dist";
}

export function runtimeInstallHint(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime || !desktopRuntime.appServerManaged) return null;
  if (desktopRuntime.runtimeExists) return null;
  const command = runtimePackCommand(desktopRuntime);
  return {
    command,
    expectedRuntimePath: desktopRuntime.expectedRuntimePath,
    manifestPath: desktopRuntime.runtimeManifestPath,
    platformDir: desktopRuntime.runtimePlatformDir,
  };
}

export function desktopRuntimeSummary(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  return `${appServerModeLabel(desktopRuntime)} · ${runtimeCommandSourceLabel(desktopRuntime.runtimeCommandSource)} · ${runtimeBinaryLabel(desktopRuntime)}`;
}

export function appServerProcessLabel(desktopRuntime: DesktopRuntime) {
  if (!desktopRuntime) return "桌面壳未返回";
  return desktopRuntime.appServerProcessId ? String(desktopRuntime.appServerProcessId) : "外部进程";
}

export function booleanStatusLabel(value: boolean) {
  return value ? "是" : "否";
}
