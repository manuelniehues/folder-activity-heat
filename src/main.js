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

const LOCAL_EVENTS_KEY = "folder-activity-heat:live-events";
const LOCAL_META_KEY = "folder-activity-heat:meta";
const CACHE_SYNC_MIN_INTERVAL_MS = 6 * 60 * 60 * 1000;
const MAX_LIVE_FILES_PER_DAY = 150;
const WRITE_BURST_WINDOW_MS = 5000;
const WRITE_BURST_LIMIT = 25;

function serializeVisualSignature(entries) {
  return (entries || []).map((e) => `${e.path}:${e.alpha}`).join("|");
}

export default class FolderActivityHeatPlugin extends Plugin {
  async onload() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.liveEvents = {};
    this.cachedEntries = [];
    this.lastUpdatedAt = 0;
    this.lastSource = "cache";
    this.recentThrottle = new Map();
    this.writeBurstWindowStart = 0;
    this.writeBurstPaths = new Set();
    this.writeBurstTripped = false;
    this.localSaveTimer = null;
    this.settingsSaveTimer = null;
    this.recomputeTimer = null;
    this.isComputing = false;
    this.recomputeQueued = false;
    this.recomputeQueuedForceSync = false;
    this.lastSavedSyncJson = "";
    this.lastSyncedVisualSig = "";
    this.lastCacheSyncMs = 0;
    this.needsLegacyCleanup = false;
    this.styleManager = new FolderStyleManager();

    await this.loadPluginData();

    this.addSettingTab(new FolderActivityHeatSettingTab(this.app, this));

    this.addCommand({
      id: "recompute-folder-activity",
      name: t("cmd.recompute"),
      callback: async () => {
        await this.recompute(true);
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
      }),
    );

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.styleManager.scheduleApply();
      }),
    );

    this.app.workspace.onLayoutReady(() => {
      // Register vault listeners only after initial vault load, otherwise Obsidian
      // fires "create" for every existing file in the vault on startup.
      this.registerEvent(
        this.app.vault.on("modify", (file) => {
          if (file instanceof TFile && file.extension === "md") {
            this.recordLiveEvent(file.path, "write");
          }
        }),
      );

      this.registerEvent(
        this.app.vault.on("create", (file) => {
          if (file instanceof TFile && file.extension === "md") {
            this.recordLiveEvent(file.path, "write");
          }
        }),
      );

      this.registerEvent(
        this.app.vault.on("rename", (file) => {
          if (file instanceof TFolder) this.scheduleRecompute(2000);
        }),
      );

      this.registerEvent(
        this.app.vault.on("delete", (file) => {
          if (file instanceof TFolder) this.scheduleRecompute(2000);
        }),
      );

      this.syncVisuals();
      void this.recompute(this.needsLegacyCleanup);
    });

    this.registerInterval(
      window.setInterval(
        () => {
          void this.recompute(false);
        },
        15 * 60 * 1000,
      ),
    );
  }

  onunload() {
    if (this.localSaveTimer) {
      window.clearTimeout(this.localSaveTimer);
      this.localSaveTimer = null;
      this.saveLocalState();
    }
    if (this.settingsSaveTimer) {
      window.clearTimeout(this.settingsSaveTimer);
      this.settingsSaveTimer = null;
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
    this.cachedEntries = Array.isArray(raw.cachedEntries) ? raw.cachedEntries : [];
    this.lastSyncedVisualSig = serializeVisualSignature(this.cachedEntries);

    const hasLegacyFields =
      Object.prototype.hasOwnProperty.call(raw, "liveEvents") ||
      Object.prototype.hasOwnProperty.call(raw, "lastUpdatedAt") ||
      Object.prototype.hasOwnProperty.call(raw, "lastSource");
    this.needsLegacyCleanup = hasLegacyFields;

    // Load per-device live events & metadata from vault-scoped localStorage (never synced).
    const storedEvents = this.app.loadLocalStorage(LOCAL_EVENTS_KEY);
    if (storedEvents && typeof storedEvents === "object") {
      this.liveEvents = storedEvents;
    } else if (raw.liveEvents && typeof raw.liveEvents === "object") {
      // One-time migration from v1.0.0 data.json: drop days polluted by startup create bursts.
      const migrated = {};
      for (const [dayKey, filesObj] of Object.entries(raw.liveEvents)) {
        if (
          filesObj &&
          typeof filesObj === "object" &&
          Object.keys(filesObj).length <= MAX_LIVE_FILES_PER_DAY
        ) {
          migrated[dayKey] = filesObj;
        }
      }
      this.liveEvents = migrated;
    } else {
      this.liveEvents = {};
    }

    const storedMeta = this.app.loadLocalStorage(LOCAL_META_KEY);
    if (storedMeta && typeof storedMeta === "object") {
      this.lastUpdatedAt = typeof storedMeta.lastUpdatedAt === "number" ? storedMeta.lastUpdatedAt : 0;
      this.lastSource = typeof storedMeta.lastSource === "string" ? storedMeta.lastSource : "cache";
      this.lastCacheSyncMs = typeof storedMeta.lastCacheSyncMs === "number" ? storedMeta.lastCacheSyncMs : 0;
    } else {
      this.lastUpdatedAt = typeof raw.lastUpdatedAt === "number" ? raw.lastUpdatedAt : 0;
      this.lastSource = typeof raw.lastSource === "string" ? raw.lastSource : "cache";
    }

    this.pruneLiveEvents();
    if (!hasLegacyFields) {
      this.lastSavedSyncJson = JSON.stringify({
        settings: this.settings,
        cachedEntries: this.cachedEntries,
      });
    }
  }

  saveLocalState() {
    this.pruneLiveEvents();
    this.app.saveLocalStorage(LOCAL_EVENTS_KEY, this.liveEvents);
    this.app.saveLocalStorage(LOCAL_META_KEY, {
      lastUpdatedAt: this.lastUpdatedAt,
      lastSource: this.lastSource,
      lastCacheSyncMs: this.lastCacheSyncMs,
    });
  }

  async savePluginData() {
    const payload = {
      settings: this.settings,
      cachedEntries: this.cachedEntries,
    };
    const serialized = JSON.stringify(payload);
    if (serialized === this.lastSavedSyncJson) return;

    await this.saveData(payload);
    this.lastSavedSyncJson = serialized;
    this.lastSyncedVisualSig = serializeVisualSignature(this.cachedEntries);
    this.lastCacheSyncMs = Date.now();
    this.needsLegacyCleanup = false;
    this.saveLocalState();
  }

  async saveCacheIfNeeded(forceSync = false) {
    this.saveLocalState();
    if (forceSync || this.needsLegacyCleanup) {
      await this.savePluginData();
      return;
    }
    const newSig = serializeVisualSignature(this.cachedEntries);
    if (newSig === this.lastSyncedVisualSig) return;
    if (Date.now() - this.lastCacheSyncMs < CACHE_SYNC_MIN_INTERVAL_MS) return;
    await this.savePluginData();
  }

  syncVisuals() {
    this.styleManager.update(this.cachedEntries, this.settings);
  }

  scheduleLocalSave() {
    if (this.localSaveTimer) window.clearTimeout(this.localSaveTimer);
    this.localSaveTimer = window.setTimeout(() => {
      this.localSaveTimer = null;
      this.saveLocalState();
    }, 5000);
  }

  scheduleSettingsSave() {
    if (this.settingsSaveTimer) window.clearTimeout(this.settingsSaveTimer);
    this.settingsSaveTimer = window.setTimeout(() => {
      this.settingsSaveTimer = null;
      void this.savePluginData();
    }, 800);
  }

  scheduleRecompute(delayMs = 4000) {
    if (this.recomputeTimer) window.clearTimeout(this.recomputeTimer);
    this.recomputeTimer = window.setTimeout(() => {
      this.recomputeTimer = null;
      void this.recompute(false);
    }, delayMs);
  }

  recordLiveEvent(filePath, kind) {
    if (!filePath || !filePath.includes("/") || isExcludedPath(filePath, this.settings)) return;

    const nowMs = Date.now();

    // Guard against mass write bursts (e.g. git checkout, sync batch, bulk import).
    if (kind === "write") {
      if (nowMs - this.writeBurstWindowStart > WRITE_BURST_WINDOW_MS) {
        this.writeBurstWindowStart = nowMs;
        this.writeBurstPaths.clear();
        this.writeBurstTripped = false;
      }
      this.writeBurstPaths.add(filePath);
      if (this.writeBurstPaths.size > WRITE_BURST_LIMIT) {
        if (!this.writeBurstTripped) {
          this.writeBurstTripped = true;
          this.scheduleRecompute(8000);
        }
        return;
      }
    }

    const throttleKey = `${kind}:${filePath}`;
    const minGapMs = kind === "read" ? 15 * 60 * 1000 : 10 * 60 * 1000;
    if (nowMs - (this.recentThrottle.get(throttleKey) || 0) < minGapMs) return;
    this.recentThrottle.set(throttleKey, nowMs);

    const dayKey = toLocalDayKey(nowMs);
    if (!this.liveEvents[dayKey]) this.liveEvents[dayKey] = {};
    const dayBucket = this.liveEvents[dayKey];
    if (!dayBucket[filePath] && Object.keys(dayBucket).length >= MAX_LIVE_FILES_PER_DAY) {
      return;
    }
    const entry = dayBucket[filePath] || { w: 0, r: 0, ts: 0 };
    if (kind === "write") entry.w += 1;
    else entry.r += 1;
    entry.ts = Math.floor(nowMs / 1000);
    dayBucket[filePath] = entry;

    this.scheduleLocalSave();
    this.scheduleRecompute(5000);
  }

  pruneLiveEvents() {
    const cutoffMs = Date.now() - (this.settings.windowDays + 2) * 86400 * 1000;
    const cutoffKey = toLocalDayKey(cutoffMs);
    for (const dayKey of Object.keys(this.liveEvents)) {
      if (dayKey < cutoffKey) {
        delete this.liveEvents[dayKey];
        continue;
      }
      const bucket = this.liveEvents[dayKey];
      if (!bucket || typeof bucket !== "object") {
        delete this.liveEvents[dayKey];
        continue;
      }
      const keys = Object.keys(bucket);
      if (keys.length > MAX_LIVE_FILES_PER_DAY) {
        keys.sort((a, b) => (bucket[b]?.ts || 0) - (bucket[a]?.ts || 0));
        for (const k of keys.slice(MAX_LIVE_FILES_PER_DAY)) {
          delete bucket[k];
        }
      }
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

  async recompute(forceSync = false) {
    if (this.isComputing) {
      this.recomputeQueued = true;
      if (forceSync) this.recomputeQueuedForceSync = true;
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
      await this.saveCacheIfNeeded(forceSync);
    } finally {
      this.isComputing = false;
      if (this.recomputeQueued) {
        const queuedForce = this.recomputeQueuedForceSync;
        this.recomputeQueued = false;
        this.recomputeQueuedForceSync = false;
        void this.recompute(queuedForce);
      }
    }
  }
}
