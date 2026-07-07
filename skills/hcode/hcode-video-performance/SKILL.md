---
name: hcode-video-performance
description: Diagnose HarmonyOS video, swiper, feed playback, first-frame delay, surface reuse, preloading, lifecycle pause/resume, memory, and smooth-scrolling performance problems in ArkTS/ArkUI apps.
---

# HCode Video Performance

## Workflow

1. Identify the playback surface, list/swiper container, data source, preloading strategy, and lifecycle hooks.
2. Load `references/video-performance.md` for first-frame, pooling, lifecycle, and scrolling checks.
3. Classify the problem as startup, scrolling, memory, decoder/surface reuse, network/cache, or lifecycle cleanup.
4. Prefer bounded resource strategies: small preload windows, explicit pause/release, and stable item keys.
5. Propose measurements or logs needed to prove the improvement before broad refactors.

## Fix Rules

- Do not create unbounded player/controller instances in list item builders.
- Keep active playback count bounded.
- Release or pause playback on disappearance and route changes.
- Avoid large UI refactors when a resource lifecycle fix is sufficient.

## References

- `references/video-performance.md`: HCode video performance checklist.
