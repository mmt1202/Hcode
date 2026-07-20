const storageKey = "hcode.desktop.skillExtraRoots.v1";

function normalizeRoots(roots: string[]) {
  return Array.from(new Set(roots.map((root) => root.trim()).filter(Boolean)));
}

export function readUserSkillRoots() {
  try {
    const value = window.localStorage.getItem(storageKey);
    return value ? normalizeRoots(JSON.parse(value) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveUserSkillRoots(roots: string[]) {
  const normalized = normalizeRoots(roots);
  window.localStorage.setItem(storageKey, JSON.stringify(normalized));
  return normalized;
}

export function effectiveSkillRoots(hcodeSkillsRoot: string | null | undefined, userRoots: string[]) {
  return normalizeRoots([hcodeSkillsRoot ?? "", ...userRoots]);
}
