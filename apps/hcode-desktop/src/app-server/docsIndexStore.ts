const storageKey = "hcode.desktop.openHarmonyDocsIndexPath.v1";
let cachedIndexJson: string | null = null;

type DocsIndexShape = {
  documents: unknown[];
  sourceCommit: string | null;
  sourceRepository: string;
};

function parseDocsIndex(raw: string): DocsIndexShape {
  const parsed = JSON.parse(raw) as Partial<DocsIndexShape>;
  if (typeof parsed.sourceRepository !== "string" || !Array.isArray(parsed.documents)) {
    throw new Error("所选文件不是有效的 HCode OpenHarmony docs index");
  }
  return {
    documents: parsed.documents,
    sourceCommit: typeof parsed.sourceCommit === "string" ? parsed.sourceCommit : null,
    sourceRepository: parsed.sourceRepository,
  };
}

export function readDocsIndexPath() {
  return window.localStorage.getItem(storageKey)?.trim() || null;
}

export function requireDocsIndexJson() {
  if (!cachedIndexJson) {
    throw new Error("尚未导入 OpenHarmony docs index，请先在文档页生成或导入真实索引");
  }
  return cachedIndexJson;
}

export function cacheDocsIndexJson(raw: string, path: string) {
  const parsed = parseDocsIndex(raw);
  cachedIndexJson = raw;
  window.localStorage.setItem(storageKey, path);
  return parsed;
}

export async function loadDocsIndexJson(
  readFile: (path: string) => Promise<{ dataBase64: string }>,
) {
  const path = readDocsIndexPath();
  if (!path) return null;
  try {
    const response = await readFile(path);
    const raw = decodeBase64Text(response.dataBase64);
    parseDocsIndex(raw);
    cachedIndexJson = raw;
    return raw;
  } catch {
    cachedIndexJson = null;
    return null;
  }
}

export function decodeBase64Text(value: string) {
  const bytes = Uint8Array.from(window.atob(value), (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
