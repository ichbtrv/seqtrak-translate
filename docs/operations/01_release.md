# Releasing

Releases are cut by [release-please](https://github.com/googleapis/release-please) from the conventional commits on `main`. Nobody edits the version by hand.

## How a release happens

1. Every push to `main` runs [`release.yml`](../../.github/workflows/release.yml). release-please opens or updates a PR titled `chore(main): release X.Y.Z` that bumps `version` in `package.json`, updates [`.release-please-manifest.json`](../../.release-please-manifest.json) and writes `CHANGELOG.md`.
2. Merge that PR when you want to ship. release-please tags `vX.Y.Z` and publishes a GitHub release with the changelog.
3. The `dmg` job then builds the app on a macOS runner and attaches `seqtrak-translate-X.Y.Z-arm64.dmg` to the release.

The first release is 0.1.0 (`initial-version`); without it release-please starts at 1.0.0. While the version is below 1.0, `feat` bumps the minor version and `fix` the patch; a breaking change (`!`) bumps the minor version too (`bump-minor-pre-major` in [`release-please-config.json`](../../release-please-config.json)). `docs`, `chore`, `ci` and `test` commits don't trigger a release on their own.

## One-time setup

- Repository **Settings → Actions → General → Workflow permissions**: tick **Allow GitHub Actions to create and approve pull requests**, or release-please can't open its PR.

## Constraints & traps

- **The DMG is arm64 only and unsigned.** `macos-latest` runners are Apple silicon, and there's no Developer ID yet, so the job sets `CSC_IDENTITY_AUTO_DISCOVERY=false`. TODO(maintainer): add signing and notarization secrets, and an x64 or universal build if Intel Macs matter.
- **macOS runner minutes cost more** on private repositories. The DMG job runs only when a release is created, not on every push.
- **The commit type decides the version.** A user-visible change committed as `chore` or `refactor` won't produce a release; use `feat` or `fix`.
- **CI** ([`ci.yml`](../../.github/workflows/ci.yml)) runs typecheck, lint, tests and the build on every PR and on `main`.
