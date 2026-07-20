# Docs Runtime Mature

Mount `DocsRuntimePanel` with the desktop app-server request function. The module owns no application root, store, service, Electron bridge, or network client.

| Requirement | Runtime behavior |
| --- | --- |
| DOC-019 | Loads registered sources with `hcodeDocs/source/list`. |
| DOC-020 | Registers real local directories with `hcodeDocs/source/register`. |
| DOC-021 | Displays identifier, notice, and source URL license metadata. |
| DOC-022 | Runs source-scoped incremental updates with `hcodeDocs/index/update`. |
| DOC-023 | Displays version, source/document counts, and bytes from `hcodeDocs/index/status`. |
| DOC-024 | Searches only through `hcodeDocs/local/search`. |
| DOC-025 | Displays source-relative path, line, column, score, and summary. |
| DOC-026 | Preserves explicit `unavailable` reasons and never creates fallback results. |
| DOC-027 | Provides `/`, arrow, Enter, and Escape keyboard behavior plus responsive layouts and live status. |
| DOC-028 | Rejects URL-like source roots and unsafe result paths before host navigation. |

The legacy `indexJson` API remains a server compatibility surface. This UI intentionally has no field for pasted indexes and never claims to clone, synchronize, or search remote content.
