---
name: hcode-webview-debug
description: Diagnose HarmonyOS WebView issues including runJavaScript failures, HTML injection, bridge/message timing, lifecycle ordering, escaping problems, permissions, blank pages, and mixed ArkTS/HTML debugging workflows.
---

# HCode WebView Debug

## Workflow

1. Identify WebView ownership: page/component, controller, loaded URL or HTML string, bridge functions, and lifecycle hooks.
2. Load `references/webview-debugging.md` for injection timing, escaping, bridge, and lifecycle checks.
3. Separate root causes into content loading, JavaScript injection, bridge messaging, permissions/networking, or lifecycle cleanup.
4. Prefer deterministic fixes: wait for load completion, escape injected data, type bridge messages, and clean up controller state.
5. If patching, include a short manual or hvigor verification path.

## Fix Rules

- Do not concatenate unescaped user or JSON content into JavaScript snippets.
- Do not call injection before the WebView has loaded the target document.
- Keep bridge payloads typed and serializable.
- Avoid broad permission changes unless the failure proves a missing permission.

## References

- `references/webview-debugging.md`: HCode WebView failure checklist.
