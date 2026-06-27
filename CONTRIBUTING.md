# Contributing to slackmd

Thanks for your interest in improving slackmd!

## Development setup

```bash
git clone git@github.com:heumsi/slackmd.git
cd slackmd
npm install

npm test          # run the vitest suite
npm run typecheck # strict TypeScript check
npm run build     # compile to dist/ (tsup)
```

Please include tests for any new behavior. The fixture snapshot tests under
`test/fixtures/` are the end-to-end safety net — update them intentionally
(`vitest -u`) only when an output change is expected.

## Commit convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/).
The commit type drives the generated changelog (`cliff.toml`) and the release
version bump, so it matters.

```
<type>(optional scope): <description>
```

Common types:

| Type | Use for | Release effect |
|---|---|---|
| `feat` | A new feature | minor bump |
| `fix` | A bug fix | patch bump |
| `perf` | A performance improvement | patch bump |
| `docs` | Documentation only | none |
| `test` | Tests only | none |
| `refactor` | Code change that neither fixes a bug nor adds a feature | none |
| `ci` / `build` | CI or build tooling | none |
| `chore` | Maintenance | none |

A `!` after the type/scope or a `BREAKING CHANGE:` footer marks a breaking
change (major bump).

## Release

Releases are **fully automated** by
[`.github/workflows/publish.yaml`](.github/workflows/publish.yaml), which runs
when a `v*` tag is pushed. The workflow generates the changelog, creates a
GitHub Release, and publishes to npm (with provenance).

**One-time prerequisite:** an `NPM_TOKEN` repository secret with publish rights
to `@heumsi/slackmd` (`gh secret set NPM_TOKEN`).

To cut a release:

1. Make sure `main` is up to date and CI is green.
2. Pick the next version (SemVer) from the Conventional Commits since the last
   tag: any `feat` → **minor**, only `fix`/`perf` → **patch**, a breaking
   change → **major**.
3. Tag and push:
   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

The workflow then aligns `package.json` to the tag, builds and tests, publishes
to npm, updates `CHANGELOG.md` on `main`, and creates the GitHub Release. You do
**not** need to bump `package.json` or edit the changelog by hand.
