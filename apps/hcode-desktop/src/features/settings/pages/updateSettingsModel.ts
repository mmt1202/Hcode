import type { UpdateStatus } from "../../update/useUpdater";

export type UpdateStageId = "check" | "download" | "verify" | "install";

export type UpdateStage = {
  id: UpdateStageId;
  label: string;
  state: "waiting" | "active" | "complete" | "error";
};

export function validUpdateManifestUrl(value: string) {
  if (!value.trim()) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function updateProgressPercent(status: UpdateStatus) {
  if (status.kind !== "downloading" || status.total <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((status.received / status.total) * 100)));
}

export function updateStages(status: UpdateStatus): UpdateStage[] {
  const order: UpdateStageId[] = ["check", "download", "verify", "install"];
  const labels: Record<UpdateStageId, string> = { check: "检查", download: "下载", verify: "校验", install: "安装" };
  const active: UpdateStageId | null = status.kind === "checking"
    ? "check"
    : status.kind === "downloading"
      ? "download"
      : status.kind === "verifying"
        ? "verify"
        : status.kind === "installing"
          ? "install"
          : null;
  const completedThrough = status.kind === "upToDate" || status.kind === "available"
    ? 0
    : status.kind === "downloading"
      ? 0
      : status.kind === "verifying"
        ? 1
        : status.kind === "downloaded"
          ? 2
          : status.kind === "installing" || status.kind === "done"
            ? 2
            : -1;
  return order.map((id, index) => ({
    id,
    label: labels[id],
    state: status.kind === "error"
      ? (index === Math.max(0, completedThrough + 1) ? "error" : index <= completedThrough ? "complete" : "waiting")
      : id === active
        ? "active"
        : index <= completedThrough || status.kind === "done"
          ? "complete"
          : "waiting",
  }));
}

export function formatArtifactSize(size: number | null | undefined) {
  if (!size || size <= 0) return "未返回";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KiB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MiB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GiB`;
}
