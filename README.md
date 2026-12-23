# Folder Activity Heat

Subtly tint active folders with your theme's accent color in Obsidian's file explorer and Notebook Navigator, based on real recent activity.

In a growing vault, dozens of archive and reference folders sit next to the few folders you actually work in every day. Folder Activity Heat adds a very gentle, heat-scaled tint of your own Obsidian accent color behind active folders—strongest where you spend the most focused time, fading softly down to completely transparent for quiet folders.

## Features

- **Matches your color setup automatically:** uses Obsidian's `--color-accent` via `color-mix()`, so it adapts instantly to your accent color, theme, and light or dark mode. You can also pick a custom color in settings.
- **Works with both folder trees:** supports Obsidian's built-in **File Explorer** and the **Notebook Navigator** plugin out of the box (without patching either and while respecting Notebook Navigator's manual folder colors, hover states, and selection styling).
- **Thoughtful activity scoring (not just latest `mtime`):**
  - **Active days with time decay:** counts distinct active days over a rolling window (default 45 days) with an exponential half-life (default 14 days). One-off bulk imports on a single day are damped instead of dominating your tree.
  - **Daily editing depth:** multiple edits on an active day add sublinearly so busy work sessions count more without exploding.
  - **Breadth & iterative work:** rewards folders with multiple notes revised across days over single automated log files or one-time drops.
  - **Live reading & editing:** tracks notes you open and edit in Obsidian (throttled per file) so your own focus updates in real time.
  - **Optional local Git history:** if your vault is a Git repository, recent commits are read automatically with rename detection (`-M`), ignoring deletions and archive moves so archiving notes does not inflate archive folders. Vaults without Git fall back cleanly to modified/created dates plus live activity.
- **Hierarchy-aware scaling:** top-level folders are capped as gentle signposts (default 55% of maximum intensity) so the actual hotspot folders nested inside stand out most clearly.
- **Configurable exclusions & live diagnostics:** exclude automated log, transcript, or template folders and filename patterns, and inspect the exact top-20 ranking with live color swatches right in the settings tab.
- **English and German interface** (follows Obsidian's language setting).

## Requirements

- Obsidian desktop app (`1.8.7` or newer).
- Optional: local `git` installation if your vault is a Git repository (works without Git too).

## Installation

Once listed in the community directory, open **Settings → Community plugins → Browse**, search for **Folder Activity Heat**, install and enable it.

Manual installation: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/manuelniehues/folder-activity-heat/releases/latest) into `<vault>/.obsidian/plugins/folder-activity-heat/` and enable the plugin.

## Settings

| Setting | Default | Effect |
|---|---|---|
| Enable folder tinting | On | Turn the background tint on or off (also available as a command). |
| Color source | Accent color | Follow `--color-accent` automatically, or choose a custom color. |
| Maximum intensity (%) | 8% | Peak opacity for the most active working folder (2%–25%). |
| Top-level folder damping (%) | 55% | Cap for root-level folders so nested hotspots stand out clearly. |
| Minimum visibility (%) | 1.2% | Folders below this opacity stay completely transparent. |
| Time window (days) | 45 | Rolling lookback window for activity scoring. |
| Half-life (days) | 14 | Days after which older activity weighs half as much. |
| Use local Git history | On | Read local Git commits (read-only) if `.git` exists in the vault. |
| Count opened notes | On | Gently include notes you open and read in Obsidian. |
| Excluded folders | *(empty)* | Folder paths (one per line) to ignore completely. |
| Excluded filename patterns | *(empty)* | Case-insensitive filename substrings (one per line) to ignore. |

## Commands

- **Folder Activity Heat: Recalculate folder activity** – refresh scores immediately.
- **Folder Activity Heat: Toggle folder tinting** – quickly turn tinting on or off.

## Privacy and local access

Folder Activity Heat makes **no network requests**, collects no analytics, and sends nothing outside your computer.

- Settings and a compact folder-score cache are stored in `.obsidian/plugins/folder-activity-heat/data.json` (updated only when settings or visible scores change, to keep Obsidian Sync history minimal). Per-device live activity events are stored locally in Obsidian's vault-scoped `localStorage` and are never synced.
- When **Use local Git history** is enabled and a `.git` folder exists in your vault, the plugin runs read-only `git log` commands against your vault directory. It never writes to or modifies your Git repository.

## License

MIT, see [LICENSE](LICENSE).
