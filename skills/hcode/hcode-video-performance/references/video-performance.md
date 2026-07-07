# Video Performance

## Failure Categories

### First Frame Delay

Check network fetch, decoder warmup, surface creation, poster image, and whether preload is bounded.

Useful fixes:

- show a lightweight poster while preparing.
- preload only adjacent items.
- avoid creating the player at the last moment in a heavy list builder.

### Scrolling Jank

Check list/swiper item keys, player/controller allocation in builders, and active playback count.

Useful fixes:

- reuse controllers where the project pattern supports it.
- keep only current and near-future items active.
- pause off-screen playback promptly.

### Memory Growth

Check unreleased players, retained surfaces, cached thumbnails, and route lifecycle cleanup.

Useful fixes:

- release or pause in disappearance hooks.
- bound caches and preload windows.
- avoid retaining large media buffers in component state.

### Lifecycle Bugs

Check route changes, app backgrounding, swiper index changes, and async preparation completion.

Useful fixes:

- centralize active item selection.
- pause on background/disappear.
- guard async callbacks against stale item identity.

## Patch Rules

- Keep resource ownership explicit.
- Prefer measurable lifecycle/resource fixes over broad UI rewrites.
- State which logs or profiler evidence would prove the improvement.
