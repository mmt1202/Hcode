# WebView Debugging

## Failure Categories

### Load And Content

Symptoms:

- blank page.
- local HTML not found.
- remote page fails only on device.

Check resource path, network permission, certificate/proxy assumptions, and whether the page is loaded before injection.

### JavaScript Injection

Symptoms:

- `runJavaScript` returns empty or throws.
- injected values break script syntax.
- behavior differs for quotes, backslashes, or Unicode content.

Fix by serializing values with JSON, waiting for load completion, and keeping injection snippets small and deterministic.

### Bridge Messaging

Symptoms:

- native side never receives messages.
- payload shape differs across pages.
- callback fires after component disappeared.

Fix by defining typed payload interfaces, validating message type, and cleaning up callbacks/controller state with lifecycle.

### Lifecycle

Symptoms:

- controller used before binding.
- page reloads unexpectedly after navigation.
- stale async result mutates current page.

Fix by aligning controller setup with component lifecycle and route ownership.

## Patch Rules

- Escape injected data with serialization rather than manual string replacement.
- Keep WebView permissions minimal.
- Do not hide timing bugs with arbitrary sleeps unless the platform API requires a documented delay.
