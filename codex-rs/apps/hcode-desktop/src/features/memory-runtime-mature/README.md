# Memory Runtime Mature

Mount `MemoryRuntimePanel` with the existing app-server request function plus the selected
`workspaceRoot` and optional `projectId`. The feature does not import app state or services, so the
integration layer remains responsible for wiring the real transport.

The controller calls only `hcodeMemory/save`, `get`, `search`, `delete`, `archive`, `export`, and
`import`. Missing methods produce an exact `unavailable` error. Saving is available only from the
explicit create form. Import performs local format, scope, size, count, and redaction checks before
showing a second confirmation; export repeats sanitization before passing data to `onExport` or a
browser JSON download. The UI never reads conversations or project files.

Keyboard controls: `/` focuses search, `N` opens explicit creation, arrow keys move through the
focused list, and `Escape` closes the active confirmation/editor or delegates to `onClose`.
