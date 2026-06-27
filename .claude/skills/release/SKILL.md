---
name: release
description: Create a new release by calculating the next version from conventional commits and pushing a git tag
---

Create a new release following the project's release process defined in [CONTRIBUTING.md](../../../CONTRIBUTING.md).

The release is automated by [.github/workflows/publish.yaml](../../../.github/workflows/publish.yaml), which triggers on a pushed `v*` tag and handles changelog, GitHub Release, and npm publish.

## Steps

1. Read `CONTRIBUTING.md` and follow its **Release** section.
2. Verify `main` is up to date and CI is green (e.g. `git status`, `gh run list --branch main --limit 1`).
3. Determine the next version (SemVer) from the Conventional Commits since the latest tag: any `feat` → minor, only `fix`/`perf` → patch, a breaking change (`!` / `BREAKING CHANGE`) → major.
4. **Ask the user to confirm the version** before creating and pushing the tag.
5. Create and push the tag:
   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
   Then report that the publish workflow will take over (version alignment, build/test, npm publish with provenance, CHANGELOG, GitHub Release), and link the run.
