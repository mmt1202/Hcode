export type HCodeDeepLinkTarget =
  | { type: "thread"; threadId: string }
  | { type: "settings"; pageId: string | null }
  | { type: "workspace"; cwd: string | null; view: string | null }
  | { type: "unknown"; url: string };

function linkParts(parsed: URL) {
  return [parsed.hostname, ...parsed.pathname.split("/")]
    .map((part) => decodeURIComponent(part).trim())
    .filter(Boolean);
}

export function parseHCodeDeepLink(link: string): HCodeDeepLinkTarget | null {
  try {
    const parsed = new URL(link);
    if (parsed.protocol !== "hcode:") {
      return null;
    }

    const parts = linkParts(parsed);
    const resource = parts[0] ?? "";
    const queryThreadId = parsed.searchParams.get("threadId")
      ?? parsed.searchParams.get("thread")
      ?? parsed.searchParams.get("id");
    if (resource === "thread" || queryThreadId) {
      const threadId = queryThreadId ?? parts[1] ?? null;
      return threadId ? { threadId, type: "thread" } : { type: "unknown", url: link };
    }

    if (resource === "settings" || resource === "preferences") {
      return {
        pageId: parsed.searchParams.get("page") ?? parts[1] ?? null,
        type: "settings",
      };
    }

    if (resource === "workspace" || resource === "view") {
      return {
        cwd: parsed.searchParams.get("cwd") ?? parsed.searchParams.get("workspace") ?? null,
        type: "workspace",
        view: parsed.searchParams.get("view") ?? (resource === "view" ? parts[1] ?? null : parts[1] ?? null),
      };
    }

    if (resource) {
      return {
        cwd: parsed.searchParams.get("cwd") ?? null,
        type: "workspace",
        view: resource,
      };
    }

    return { type: "unknown", url: link };
  } catch {
    return null;
  }
}
