import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { UpdateArtifact, UpdateCheckResult } from "../settings/desktopSettings";

export type UpdateProgress = {
  phase: "downloading" | "verifying" | "downloaded" | "installing" | "done" | "error";
  received?: number;
  total?: number;
  path?: string;
  error?: string;
};

export type UpdateStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "notConfigured" }
  | { kind: "upToDate"; current: string }
  | { kind: "available"; info: UpdateCheckResult }
  | { kind: "downloading"; received: number; total: number; info: UpdateCheckResult }
  | { kind: "verifying"; info: UpdateCheckResult }
  | { kind: "downloaded"; info: UpdateCheckResult; path: string }
  | { kind: "installing"; info?: UpdateCheckResult; path: string }
  | { kind: "done" }
  | { kind: "error"; message: string };

export type Updater = {
  status: UpdateStatus;
  check: (input?: { channel?: string; manifestUrl?: string }) => Promise<UpdateCheckResult | null>;
  download: (info?: UpdateCheckResult) => Promise<boolean>;
  install: () => Promise<boolean>;
  reset: () => void;
};

const UpdaterContext = createContext<Updater | null>(null);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function useUpdaterInternal(): Updater {
  const [status, setStatus] = useState<UpdateStatus>({ kind: "idle" });
  const statusRef = useRef<UpdateStatus>(status);
  const activeInfoRef = useRef<UpdateCheckResult | null>(null);
  const downloadedPathRef = useRef("");
  statusRef.current = status;

  useEffect(() => {
    return window.hcodeDesktop?.onUpdateProgress?.((progress) => {
      const info = activeInfoRef.current;
      if (progress.phase === "downloading" && info) {
        setStatus({ kind: "downloading", received: progress.received ?? 0, total: progress.total ?? info.artifact?.size ?? 0, info });
      } else if (progress.phase === "verifying" && info) {
        setStatus({ kind: "verifying", info });
      } else if (progress.phase === "downloaded" && info && progress.path) {
        downloadedPathRef.current = progress.path;
        setStatus({ kind: "downloaded", info, path: progress.path });
      } else if (progress.phase === "installing") {
        setStatus({ kind: "installing", info: info ?? undefined, path: downloadedPathRef.current });
      } else if (progress.phase === "done") {
        setStatus({ kind: "done" });
      } else if (progress.phase === "error") {
        setStatus({ kind: "error", message: progress.error ?? "Update failed" });
      }
    }) ?? (() => undefined);
  }, []);

  const check = useCallback(async (input: { channel?: string; manifestUrl?: string } = {}) => {
    setStatus({ kind: "checking" });
    try {
      const result = await window.hcodeDesktop?.updateCheck?.(input);
      if (!result) throw new Error("Desktop update bridge is unavailable");
      activeInfoRef.current = result;
      downloadedPathRef.current = "";
      if (result.status === "not-configured") setStatus({ kind: "notConfigured" });
      else if (result.status === "current") setStatus({ kind: "upToDate", current: result.currentVersion });
      else setStatus({ kind: "available", info: result });
      return result;
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
      return null;
    }
  }, []);

  const download = useCallback(async (provided?: UpdateCheckResult) => {
    const current = statusRef.current;
    const info = provided ?? ("info" in current ? current.info : activeInfoRef.current);
    const artifact: UpdateArtifact | null = info?.artifact ?? null;
    if (!info || !artifact) {
      setStatus({ kind: "error", message: "The update manifest does not contain a downloadable artifact" });
      return false;
    }
    activeInfoRef.current = info;
    setStatus({ kind: "downloading", received: 0, total: artifact.size ?? 0, info });
    try {
      const result = await window.hcodeDesktop?.updateDownload?.(artifact);
      if (!result?.downloaded || !result.path) throw new Error("Update download did not return a verified file");
      downloadedPathRef.current = result.path;
      setStatus({ kind: "downloaded", info, path: result.path });
      return true;
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
      return false;
    }
  }, []);

  const install = useCallback(async () => {
    const current = statusRef.current;
    const path = downloadedPathRef.current || (current.kind === "downloaded" ? current.path : "");
    if (!path) {
      setStatus({ kind: "error", message: "Download and verify an update before installing" });
      return false;
    }
    const info = "info" in current ? current.info : activeInfoRef.current ?? undefined;
    setStatus({ kind: "installing", info, path });
    try {
      const result = await window.hcodeDesktop?.updateInstall?.(path);
      if (!result?.launched) throw new Error("The update installer was not launched");
      setStatus({ kind: "done" });
      return true;
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
      return false;
    }
  }, []);

  const reset = useCallback(() => {
    activeInfoRef.current = null;
    downloadedPathRef.current = "";
    setStatus({ kind: "idle" });
  }, []);

  return useMemo(() => ({ status, check, download, install, reset }), [check, download, install, reset, status]);
}

export function UpdaterProvider({ children }: { children: ReactNode }) {
  const updater = useUpdaterInternal();
  return <UpdaterContext.Provider value={updater}>{children}</UpdaterContext.Provider>;
}

export function useUpdater(): Updater {
  const updater = useContext(UpdaterContext);
  if (!updater) throw new Error("useUpdater must be used within UpdaterProvider");
  return updater;
}
