// Folder Activity Heat – translations. English is the default, German follows Obsidian's interface language.
import * as obsidian from "obsidian";

const EN = {
  "cmd.recompute": "Recalculate folder activity",
  "cmd.toggle": "Toggle folder tinting",

  "notice.recomputed": "Folder activity recalculated.",
  "notice.enabled": "Folder activity tinting enabled.",
  "notice.disabled": "Folder activity tinting disabled.",

  "settings.intro":
    "Subtly tints active folders in the file explorer and Notebook Navigator using your accent color. Intensity reflects active days (with time decay), daily editing depth, breadth of iteratively worked notes, and your own reading and editing activity.",
  "settings.appearanceHeading": "Appearance",
  "settings.enabled": "Enable folder tinting",
  "settings.enabledDesc": "Turn the subtle background tint in the folder tree on or off.",
  "settings.colorMode": "Color source",
  "settings.colorModeDesc": "Follow your current theme accent color automatically or pick a custom color.",
  "settings.colorModeAccent": "Accent color",
  "settings.colorModeCustom": "Custom color",
  "settings.customColor": "Custom color",
  "settings.customColorDesc": "Used when color source is set to custom color.",
  "settings.maxOpacity": "Maximum intensity (%)",
  "settings.maxOpacityDesc": "Opacity for the most active working folder (default: 8%, current: {val}%).",
  "settings.topLevelFactor": "Top-level folder damping (%)",
  "settings.topLevelFactorDesc":
    "Caps root-level folders as subtle signposts so nested hotspots stand out more clearly (current: {val}%).",
  "settings.minVisibleOpacity": "Minimum visibility (%)",
  "settings.minVisibleOpacityDesc":
    "Folders below this opacity remain completely transparent (default: 1.2%, current: {val}%).",

  "settings.scoringHeading": "Activity scoring",
  "settings.windowDays": "Time window (days)",
  "settings.windowDaysDesc": "How far back folder activity is considered (default: 45 days, current: {val} days).",
  "settings.halfLifeDays": "Half-life (days)",
  "settings.halfLifeDaysDesc":
    "Days after which older activity counts half as much (default: 14 days, current: {val} days).",
  "settings.useGitHistory": "Use local Git history",
  "settings.useGitHistoryDesc":
    "If your vault is a Git repository, read recent commits (ignoring deletions and renames/archiving) for more accurate scoring.",
  "settings.trackOpens": "Count opened notes",
  "settings.trackOpensDesc": "Include notes you open and read in Obsidian (weighted more gently than edits).",

  "settings.exclusionsHeading": "Exclusions",
  "settings.excludedFolders": "Excluded folders",
  "settings.excludedFoldersDesc":
    "One folder path per line. Useful for automated log, chat transcript, or archive folders.",
  "settings.excludedFoldersPlaceholder": "Templates\nLogs/Automated",
  "settings.excludedFilePatterns": "Excluded filename patterns",
  "settings.excludedFilePatternsDesc":
    "One term per line (case-insensitive). Files whose name contains any of these terms are ignored.",
  "settings.excludedFilePatternsPlaceholder": "sync-log\nauto-report",

  "settings.recompute": "Recalculate now",
  "settings.recomputeDesc": "Re-evaluate folder activity immediately and apply changed exclusions.",
  "settings.recomputeBtn": "Recalculate",

  "settings.previewHeading": "Current top 20 folders",
  "settings.previewMeta": "Source: {source} · Updated: {updated} · Tinted folders: {count}",
  "settings.previewNever": "never",
  "settings.previewEmpty": "No folders are currently above the visibility threshold.",
  "settings.colFolder": "Folder",
  "settings.colLevel": "Level",
  "settings.colTint": "Tint",
  "settings.colStrength": "Strength",
  "settings.colDays": "Days",
  "settings.colFiles": "Notes",

  "source.git+live": "Git + live activity",
  "source.mtime+live": "Modified dates + live activity",
  "source.cache": "Cached",
};

const DE = {
  "cmd.recompute": "Ordner-Aktivität neu berechnen",
  "cmd.toggle": "Ordner-Hervorhebung umschalten",

  "notice.recomputed": "Ordner-Aktivität neu berechnet.",
  "notice.enabled": "Ordner-Hervorhebung aktiviert.",
  "notice.disabled": "Ordner-Hervorhebung deaktiviert.",

  "settings.intro":
    "Hinterlegt aktive Ordner im Dateiexplorer und in Notebook Navigator dezent mit deiner Akzentfarbe. Die Stärke richtet sich nach aktiven Tagen (mit Zeitverfall), täglicher Bearbeitungstiefe, Arbeitsbreite wiederholt bearbeiteter Notizen und deiner eigenen Nutzung in Obsidian.",
  "settings.appearanceHeading": "Darstellung",
  "settings.enabled": "Ordner-Hervorhebung aktiv",
  "settings.enabledDesc": "Schaltet die dezente Hintergrundfärbung in der Baumansicht ein oder aus.",
  "settings.colorMode": "Farbquelle",
  "settings.colorModeDesc": "Übernimmt automatisch deine aktuelle Akzentfarbe oder nutzt eine eigene Farbe.",
  "settings.colorModeAccent": "Akzentfarbe",
  "settings.colorModeCustom": "Eigene Farbe",
  "settings.customColor": "Eigene Farbe",
  "settings.customColorDesc": "Wird verwendet, wenn als Farbquelle „Eigene Farbe“ gewählt ist.",
  "settings.maxOpacity": "Maximale Intensität (%)",
  "settings.maxOpacityDesc":
    "Deckkraft für den aktivsten Arbeitsordner (Standard: 8 %, aktuell: {val} %).",
  "settings.topLevelFactor": "Hauptbereiche (Ebene 1) dämpfen (%)",
  "settings.topLevelFactorDesc":
    "Begrenzt oberste Ordner als sanfte Wegweiser, damit Schwerpunkte darunter klarer hervortreten (aktuell: {val} %).",
  "settings.minVisibleOpacity": "Mindest-Sichtbarkeit (%)",
  "settings.minVisibleOpacityDesc":
    "Ordner unterhalb dieser Deckkraft bleiben komplett transparent (Standard: 1,2 %, aktuell: {val} %).",

  "settings.scoringHeading": "Aktivitätsbewertung",
  "settings.windowDays": "Zeitfenster (Tage)",
  "settings.windowDaysDesc":
    "Wie weit zurück die Aktivität berücksichtigt wird (Standard: 45 Tage, aktuell: {val} Tage).",
  "settings.halfLifeDays": "Halbwertszeit (Tage)",
  "settings.halfLifeDaysDesc":
    "Tage, nach denen ältere Aktivität nur noch halb so stark zählt (Standard: 14 Tage, aktuell: {val} Tage).",
  "settings.useGitHistory": "Lokale Git-Historie nutzen",
  "settings.useGitHistoryDesc":
    "Liest bei Vaults mit Git-Repository die letzten Commits aus (ohne Löschungen und Archiv-Verschiebungen) für eine genauere Bewertung.",
  "settings.trackOpens": "Geöffnete Notizen mitzählen",
  "settings.trackOpensDesc":
    "Berücksichtigt auch das Öffnen und Lesen von Notizen in Obsidian (sanfter gewichtet als Bearbeitungen).",

  "settings.exclusionsHeading": "Ausschlüsse",
  "settings.excludedFolders": "Ausgeschlossene Ordner",
  "settings.excludedFoldersDesc":
    "Ein Ordnerpfad pro Zeile. Nützlich für automatische Protokoll-, Chat- oder Archivordner.",
  "settings.excludedFoldersPlaceholder": "Vorlagen\nLogs/Automatisch",
  "settings.excludedFilePatterns": "Ausgeschlossene Dateinamen-Muster",
  "settings.excludedFilePatternsDesc":
    "Ein Begriff pro Zeile (Groß-/Kleinschreibung egal). Dateien, deren Name einen Begriff enthält, werden ignoriert.",
  "settings.excludedFilePatternsPlaceholder": "sync-log\nauto-report",

  "settings.recompute": "Jetzt neu berechnen",
  "settings.recomputeDesc": "Aktualisiert die Ordner-Bewertung sofort und übernimmt geänderte Ausschlüsse.",
  "settings.recomputeBtn": "Neu berechnen",

  "settings.previewHeading": "Aktuelle Top-20-Ordner",
  "settings.previewMeta": "Quelle: {source} · Stand: {updated} · Eingefärbte Ordner: {count}",
  "settings.previewNever": "noch nie",
  "settings.previewEmpty": "Derzeit liegt kein Ordner oberhalb der Sichtbarkeitsschwelle.",
  "settings.colFolder": "Ordner",
  "settings.colLevel": "Ebene",
  "settings.colTint": "Farbe",
  "settings.colStrength": "Stärke",
  "settings.colDays": "Tage",
  "settings.colFiles": "Notizen",

  "source.git+live": "Git + Live-Nutzung",
  "source.mtime+live": "Änderungsdatum + Live-Nutzung",
  "source.cache": "Zwischengespeichert",
};

export function getLang() {
  const lang = typeof obsidian.getLanguage === "function" ? obsidian.getLanguage() : "en";
  return typeof lang === "string" && lang.toLowerCase().startsWith("de") ? "de" : "en";
}

export function t(key, vars) {
  const table = getLang() === "de" ? DE : EN;
  let str = table[key] ?? EN[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}
