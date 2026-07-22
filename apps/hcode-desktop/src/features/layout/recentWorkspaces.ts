const recentWorkspaceStorageKey = "hcode.desktop.recentWorkspace";
const recentWorkspacesStorageKey = "hcode.desktop.recentWorkspaces";
const hiddenWorkspacesStorageKey = "hcode.desktop.hiddenWorkspaces";
const projectAliasesStorageKey = "hcode.desktop.projectAliases";

function normalizeWorkspaceKey(value: string) {
  const normalized = value.trim().replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-z]:\//i.test(normalized) ? normalized.toLowerCase() : normalized;
}

function normalizeWorkspaceList(values: string[]) {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const normalized = value.trim();
    if (!normalized) continue;
    const key = normalizeWorkspaceKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(normalized);
  }
  return unique.slice(0, 8);
}

function readHiddenWorkspaceKeys() {
  try {
    const raw = window.localStorage.getItem(hiddenWorkspacesStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string").map(normalizeWorkspaceKey).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function writeHiddenWorkspaceKeys(keys: string[]) {
  window.localStorage.setItem(hiddenWorkspacesStorageKey, JSON.stringify([...new Set(keys.map(normalizeWorkspaceKey).filter(Boolean))]));
}

function readProjectAliases() {
  try {
    const raw = window.localStorage.getItem(projectAliasesStorageKey);
    if (!raw) return {} as Record<string, string>;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {} as Record<string, string>;
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1].trim()))
        .map(([key, value]) => [normalizeWorkspaceKey(key), value.trim().slice(0, 80)]),
    );
  } catch {
    return {} as Record<string, string>;
  }
}

export function projectFolderName(cwd: string) {
  return cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd;
}

export function projectDisplayName(cwd: string) {
  return readProjectAliases()[normalizeWorkspaceKey(cwd)] || projectFolderName(cwd);
}

export function storeProjectDisplayName(cwd: string, displayName: string) {
  try {
    const key = normalizeWorkspaceKey(cwd);
    const aliases = readProjectAliases();
    const normalizedName = displayName.trim().slice(0, 80);
    if (!normalizedName || normalizedName === projectFolderName(cwd)) delete aliases[key];
    else aliases[key] = normalizedName;
    window.localStorage.setItem(projectAliasesStorageKey, JSON.stringify(aliases));
  } catch {
    // A display alias is optional; the folder name remains the fallback.
  }
}

export function isWorkspaceHidden(cwd: string) {
  return readHiddenWorkspaceKeys().includes(normalizeWorkspaceKey(cwd));
}

export function restoreWorkspaceToSidebar(cwd: string) {
  try {
    const key = normalizeWorkspaceKey(cwd);
    writeHiddenWorkspaceKeys(readHiddenWorkspaceKeys().filter((candidate) => candidate !== key));
  } catch {
    // The workspace can still be opened for this session.
  }
}

export function removeRecentWorkspace(cwd: string) {
  try {
    const key = normalizeWorkspaceKey(cwd);
    const nextWorkspaces = readRecentWorkspaces().filter((candidate) => normalizeWorkspaceKey(candidate) !== key);
    window.localStorage.setItem(recentWorkspacesStorageKey, JSON.stringify(nextWorkspaces));
    const current = window.localStorage.getItem(recentWorkspaceStorageKey);
    if (current && normalizeWorkspaceKey(current) === key) window.localStorage.removeItem(recentWorkspaceStorageKey);
    writeHiddenWorkspaceKeys([...readHiddenWorkspaceKeys(), key]);
  } catch {
    // Removing a sidebar record must never affect the project on disk.
  }
}

export function readRecentWorkspace() {
  try {
    const cwd = window.localStorage.getItem(recentWorkspaceStorageKey)?.trim() || null;
    return cwd && !isWorkspaceHidden(cwd) ? cwd : null;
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
        return normalizeWorkspaceList(parsed.filter((value): value is string => typeof value === "string"))
          .filter((cwd) => !isWorkspaceHidden(cwd));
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
    restoreWorkspaceToSidebar(cwd);
    window.localStorage.setItem(recentWorkspaceStorageKey, cwd);
    const nextWorkspaces = normalizeWorkspaceList([cwd, ...readRecentWorkspaces()]);
    window.localStorage.setItem(recentWorkspacesStorageKey, JSON.stringify(nextWorkspaces));
  } catch {
    // The selected workspace remains active for the current desktop session.
  }
}
