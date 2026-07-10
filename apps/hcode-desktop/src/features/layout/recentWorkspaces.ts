const recentWorkspaceStorageKey = "hcode.desktop.recentWorkspace";
const recentWorkspacesStorageKey = "hcode.desktop.recentWorkspaces";

function normalizeWorkspaceList(values: string[]) {
  const unique: string[] = [];
  for (const value of values) {
    const normalized = value.trim();
    if (!normalized) {
      continue;
    }
    const existingIndex = unique.indexOf(normalized);
    if (existingIndex !== -1) {
      unique.splice(existingIndex, 1);
    }
    unique.unshift(normalized);
  }
  return unique.slice(0, 8);
}

export function readRecentWorkspace() {
  try {
    return window.localStorage.getItem(recentWorkspaceStorageKey)?.trim() || null;
  } catch {
    return null;
  }
}

export function readRecentWorkspaces() {
  try {
    const raw = window.localStorage.getItem(recentWorkspacesStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return normalizeWorkspaceList(parsed.filter((value): value is string => typeof value === "string"));
      }
    }
  } catch {
    // Ignore storage parse issues and fall back to the single-workspace key.
  }

  const singleWorkspace = readRecentWorkspace();
  return singleWorkspace ? [singleWorkspace] : [];
}

export function storeRecentWorkspace(cwd: string) {
  try {
    window.localStorage.setItem(recentWorkspaceStorageKey, cwd);
    const nextWorkspaces = normalizeWorkspaceList([cwd, ...readRecentWorkspaces()]);
    window.localStorage.setItem(recentWorkspacesStorageKey, JSON.stringify(nextWorkspaces));
  } catch {
    // The selected workspace remains active for the current desktop session.
  }
}
