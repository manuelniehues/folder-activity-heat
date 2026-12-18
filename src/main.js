// Folder Activity Heat – main plugin entry point.
import { FileSystemAdapter, Notice, Plugin, TFile, TFolder } from "obsidian";
import { t } from "./i18n.js";
import {
  DEFAULT_SETTINGS,
  collectGitActivity,
  collectMtimeActivity,
  computeFolderScores,
  isExcludedPath,
  mergeLiveEvents,
  toLocalDayKey,
} from "./scoring.js";
import { FolderActivityHeatSettingTab } from "./settings.js";
import { FolderStyleManager } from "./styles.js";

export default class FolderActivityHeatPlugin extends Plugin {
  async onload() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.liveEvents = {};
    this.cachedEntries = [];
    this.lastUpdatedAt = 0;
    this.lastSource = "cache";
    this.recentThrottle = new Map();
    this.saveTimer = null;
    this.recomputeTimer = null;
    this.isComputing = false;
    this.recomputeQueued = false;
    this.styleManager = new FolderStyleManager();

    await this.loadPluginData();

    this.addSettingTab(new FolderActivityHeatSettingTab(this.app, this));

    this.addCommand({
      id: "recompute-folder-activity",
      name: t("cmd.recompute"),
      callback: async () => {
        await this.recompute();
        new Notice(t("notice.recomputed"));
      },
    });

    this.addCommand({
      id: "toggle-folder-activity",
      name: t("cmd.toggle"),
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        this.syncVisuals();
        await this.savePluginData();
        new Notice(t(this.settings.enabled ? "notice.enabled" : "notice.disabled"));
      },
    });

    this.styleManager.start();
    this.syncVisuals();

    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (!this.settings.trackOpens) return;
        if (file instanceof TFile && file.extension === "md") {
          this.recordLiveEvent(file.path, "read");
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile && file.extension === "md") {
          this.recordLiveEvent(file.path, "write");
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file instanceof TFile && file.extension === "md") {
          this.recordLiveEvent(file.path, "write");
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("rename", (file) => {
        if (file instanceof TFolder) this.scheduleRecompute(2000);
      })
    );

    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file instanceof TFolder) this.scheduleRecompute(2000);
      })
    );

    this.app.workspace.onLayoutReady(() => {
      this.syncVisuals();
      void this.recompute();
    });

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.styleManager.scheduleApply();
      })
    );

    this.registerInterval(
      window.setInterval(() => {
        void this.recompute();
      }, 15 * 60 * 1000)
    );
  }

  onunload() {
    if (this.saveTimer) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
      void this.savePluginData();
    }
    if (this.recomputeTimer) {
      window.clearTimeout(this.recomputeTimer);
      this.recomputeTimer = null;
    }
    this.styleManager.destroy();
  }

  async loadPluginData() {
    const raw = (await this.loadData()) || {};
    this.settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
    if (!Array.isArray(this.settings.excludedFolders)) this.settings.excludedFolders = [];
    if (!Array.isArray(this.settings.excludedFilePatterns)) this.settings.excludedFilePatterns = [];
    this.liveEvents = raw.liveEvents && typeof raw.liveEvents === "object" ? raw.liveEvents : {};
    this.cachedEntries = Array.isArray(raw.cachedEntries) ? raw.cachedEntries : [];
    this.lastUpdatedAt = typeof raw.lastUpdatedAt === "number" ? raw.lastUpdatedAt : 0;
    this.lastSource = typeof raw.lastSource === "string" ? raw.lastSource : "cache";
  }

  async savePluginData() {
    this.pruneLiveEvents();
    await this.saveData({
      settings: this.settings,
      liveEvents: this.liveEvents,
      cachedEntries: this.cachedEntries,
      lastUpdatedAt: this.lastUpdatedAt,
      lastSource: this.lastSource,
    });
  }

  syncVisuals() {
    this.styleManager.update(this.cachedEntries, this.settings);
  }

  scheduleSave() {
    if (this.saveTimer) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.savePluginData();
    }, 5000);
  }

  scheduleRecompute(delayMs = 4000) {
    if (this.recomputeTimer) window.clearTimeout(this.recomputeTimer);
    this.recomputeTimer = window.setTimeout(() => {
      this.recomputeTimer = null;
      void this.recompute();
    }, delayMs);
  }

  recordLiveEvent(filePath, kind) {
    if (!filePath || !filePath.includes("/") || isExcludedPath(filePath, this.settings)) return;

    const nowMs = Date.now();
    const throttleKey = `${kind}:${filePath}`;
    const minGapMs = kind === "read" ? 15 * 60 * 1000 : 10 * 60 * 1000;
    if (nowMs - (this.recentThrottle.get(throttleKey) || 0) < minGapMs) return;
    this.recentThrottle.set(throttleKey, nowMs);

    const dayKey = toLocalDayKey(nowMs);
    if (!this.liveEvents[dayKey]) this.liveEvents[dayKey] = {};
    const entry = this.liveEvents[dayKey][filePath] || { w: 0, r: 0, ts: 0 };
    if (kind === "write") entry.w += 1;
    else entry.r += 1;
    entry.ts = Math.floor(nowMs / 1000);
    this.liveEvents[dayKey][filePath] = entry;

    this.scheduleSave();
    this.scheduleRecompute(5000);
  }

  pruneLiveEvents() {
    const cutoffMs = Date.now() - (this.settings.windowDays + 2) * 86400 * 1000;
    const cutoffKey = toLocalDayKey(cutoffMs);
    for (const dayKey of Object.keys(this.liveEvents)) {
      if (dayKey < cutoffKey) delete this.liveEvents[dayKey];
    }
  }

  getExistingFolders() {
    const folders = new Set();
    for (const f of this.app.vault.getAllLoadedFiles()) {
      if (f instanceof TFolder && f.path && f.path !== "/" && !f.path.startsWith(".")) {
        folders.add(f.path);
      }
    }
    return folders;
  }

  async recompute() {
    if (this.isComputing) {
      this.recomputeQueued = true;
      return;
    }
    this.isComputing = true;

    try {
      const existingFolders = this.getExistingFolders();
      const windowDays = Math.max(7, Number(this.settings.windowDays) || 45);
      const adapter = this.app.vault.adapter;
      const basePath = adapter instanceof FileSystemAdapter ? adapter.getBasePath() : null;

      let data = await collectGitActivity(basePath, windowDays, this.settings);
      let source = "git+live";

      if (!data) {
        data = collectMtimeActivity(this.app.vault.getMarkdownFiles(), windowDays, this.settings);
        source = "mtime+live";
      }

      mergeLiveEvents(data, this.liveEvents, windowDays, this.settings);
      const entries = computeFolderScores(existingFolders, data, this.settings);

      this.cachedEntries = entries;
      this.lastUpdatedAt = Date.now();
      this.lastSource = source;

      this.syncVisuals();
      await this.savePluginData();
    } finally {
      this.isComputing = false;
      if (this.recomputeQueued) {
        this.recomputeQueued = false;
        void this.recompute();
      }
    }
  }
}
