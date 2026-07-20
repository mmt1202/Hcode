# HCode Desktop release contract

The release scripts do not build, sign, notarize, upload, install, or claim an update succeeded. They fail closed when an expected runtime, artifact, credential boundary, notice, or target mapping is absent.

Required real-environment acceptance:

- Windows x64/arm64: build each target, sign with a CI-provided certificate, install NSIS, unpack ZIP, upgrade, uninstall with/without data deletion, and launch on target hardware.
- macOS x64/arm64: build on macOS, sign, notarize, staple, mount DMG, unpack ZIP, and launch on each target architecture.
- Linux x64/arm64: build and install/launch AppImage, DEB, and RPM on matching distributions/architectures.
- Update manifests: only publish a generated manifest and its referenced, signed artifact after checksum verification and channel approval. Keep the prior stable manifest/artifact to make rollback possible.

`channels.json` defines promotion names only. It neither grants approval nor performs distribution.

Preflight confirms only that declared inputs are present and structurally valid. Credential references are not signature proof. Update manifests require checksum-bound signature evidence for the exact Windows or macOS artifact; Linux publication requires an independently verified detached-signature evidence path and is not inferred from package creation. A rollback-plan file is an inert checklist bound to retained manifest and artifact hashes. It is not release-owner approval, does not move a channel pointer, and does not prove target-host health or user-data compatibility.
