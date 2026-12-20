# Changelog

All notable changes to this project are documented here. Format based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows
[SemVer](https://semver.org/).



## [0.1.2] - 2026-12-20

### Changed

- Publish from GitHub Actions with npm trusted publishing and provenance. No code changes.

## [0.1.1] - 2026-12-20

### Changed

- No code changes. Re-published after an npm registry error left the first publish in an unclear state.

## [0.1.0] - 2026-12-20

### Added

- Auto-discovery of MCP configs for Claude Desktop, Claude Code, Cursor and VS Code, plus explicit paths.
- Rules MCP001–MCP010 (secrets, insecure HTTP, missing auth, unpinned packages, auto-confirm flags, shell execution, broad filesystem paths, typosquats, duplicates, summary).
- Text, JSON and SARIF 2.1.0 reporters.
- `--fail-on <low|medium|high>` for CI gating.
