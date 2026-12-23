# Changelog

## 1.0.1

- Fixed a startup bug where `vault.on("create")` was registered before `workspace.onLayoutReady()`, causing Obsidian to record every existing Markdown file as a new write event on startup and skewing folder scores.
- Moved per-device live activity events and local update metadata out of `data.json` into Obsidian's vault-scoped `localStorage` so they are never synced.
- Reduced `data.json` writes to actual settings changes or visible score updates (at most once every 6 hours during automatic recomputes) to keep Obsidian Sync version history minimal.
- Added a write-burst guard (>25 files within 5 seconds) and a daily cap (150 files/day) for live events, plus automatic one-time cleanup when migrating from 1.0.0.

## 1.0.0

- Initial release.
- Subtly tints active folders in both Obsidian's native file explorer and Notebook Navigator using your current accent color (or an optional custom color).
- Scores folder activity by recency-weighted active days, daily editing depth, breadth of iteratively worked notes, and live note opens/edits.
- Automatically reads local Git history (ignoring deletions and renames/archiving) when your vault is a Git repository, with a smart modified/created-date fallback for vaults without Git.
- Separate top-level damping so root folders act as quiet signposts while nested hotspots stand out clearly.
- Configurable exclusions for automated folders and filename patterns, plus a live top-20 diagnostics table in settings.
- English and German interface.
