// Folder Activity Heat – settings tab with live controls and top-20 diagnostics preview.
import { Notice, PluginSettingTab, Setting } from "obsidian";
import { getLang, t } from "./i18n.js";

export class FolderActivityHeatSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.previewEl = null;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("p", {
      text: t("settings.intro"),
      cls: "setting-item-description",
    });

    const refreshLive = async () => {
      await this.plugin.recompute(true);
      this.renderPreview();
    };

    new Setting(containerEl).setName(t("settings.appearanceHeading")).setHeading();

    new Setting(containerEl)
      .setName(t("settings.enabled"))
      .setDesc(t("settings.enabledDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.enabled).onChange(async (val) => {
          this.plugin.settings.enabled = val;
          this.plugin.syncVisuals();
          await this.plugin.savePluginData();
        }),
      );

    new Setting(containerEl)
      .setName(t("settings.colorMode"))
      .setDesc(t("settings.colorModeDesc"))
      .addDropdown((dd) =>
        dd
          .addOption("accent", t("settings.colorModeAccent"))
          .addOption("custom", t("settings.colorModeCustom"))
          .setValue(this.plugin.settings.colorMode || "accent")
          .onChange(async (val) => {
            this.plugin.settings.colorMode = val;
            this.plugin.syncVisuals();
            await this.plugin.savePluginData();
            this.display();
          }),
      );

    if (this.plugin.settings.colorMode === "custom") {
      new Setting(containerEl)
        .setName(t("settings.customColor"))
        .setDesc(t("settings.customColorDesc"))
        .addColorPicker((picker) =>
          picker.setValue(this.plugin.settings.customColor || "#7c6ff6").onChange(async (val) => {
            this.plugin.settings.customColor = val;
            this.plugin.syncVisuals();
            await this.plugin.savePluginData();
          }),
        );
    }

    const maxOpSetting = new Setting(containerEl)
      .setName(t("settings.maxOpacity"))
      .setDesc(t("settings.maxOpacityDesc", { val: this.plugin.settings.maxOpacity }))
      .addSlider((slider) =>
        slider
          .setLimits(2, 25, 1)
          .setValue(this.plugin.settings.maxOpacity)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.maxOpacity = val;
            maxOpSetting.setDesc(t("settings.maxOpacityDesc", { val }));
            await refreshLive();
          }),
      );

    const topFactorSetting = new Setting(containerEl)
      .setName(t("settings.topLevelFactor"))
      .setDesc(t("settings.topLevelFactorDesc", { val: this.plugin.settings.topLevelFactor }))
      .addSlider((slider) =>
        slider
          .setLimits(0, 100, 5)
          .setValue(this.plugin.settings.topLevelFactor)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.topLevelFactor = val;
            topFactorSetting.setDesc(t("settings.topLevelFactorDesc", { val }));
            await refreshLive();
          }),
      );

    const minVisSetting = new Setting(containerEl)
      .setName(t("settings.minVisibleOpacity"))
      .setDesc(t("settings.minVisibleOpacityDesc", { val: this.plugin.settings.minVisibleOpacity }))
      .addSlider((slider) =>
        slider
          .setLimits(0.4, 5, 0.1)
          .setValue(this.plugin.settings.minVisibleOpacity)
          .setDynamicTooltip()
          .onChange(async (val) => {
            const rounded = Math.round(val * 10) / 10;
            this.plugin.settings.minVisibleOpacity = rounded;
            minVisSetting.setDesc(t("settings.minVisibleOpacityDesc", { val: rounded }));
            await refreshLive();
          }),
      );

    new Setting(containerEl).setName(t("settings.scoringHeading")).setHeading();

    const windowSetting = new Setting(containerEl)
      .setName(t("settings.windowDays"))
      .setDesc(t("settings.windowDaysDesc", { val: this.plugin.settings.windowDays }))
      .addSlider((slider) =>
        slider
          .setLimits(14, 90, 5)
          .setValue(this.plugin.settings.windowDays)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.windowDays = val;
            windowSetting.setDesc(t("settings.windowDaysDesc", { val }));
            await refreshLive();
          }),
      );

    const halfLifeSetting = new Setting(containerEl)
      .setName(t("settings.halfLifeDays"))
      .setDesc(t("settings.halfLifeDaysDesc", { val: this.plugin.settings.halfLifeDays }))
      .addSlider((slider) =>
        slider
          .setLimits(5, 30, 1)
          .setValue(this.plugin.settings.halfLifeDays)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.halfLifeDays = val;
            halfLifeSetting.setDesc(t("settings.halfLifeDaysDesc", { val }));
            await refreshLive();
          }),
      );

    new Setting(containerEl)
      .setName(t("settings.useGitHistory"))
      .setDesc(t("settings.useGitHistoryDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.useGitHistory).onChange(async (val) => {
          this.plugin.settings.useGitHistory = val;
          await refreshLive();
        }),
      );

    new Setting(containerEl)
      .setName(t("settings.trackOpens"))
      .setDesc(t("settings.trackOpensDesc"))
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.trackOpens).onChange(async (val) => {
          this.plugin.settings.trackOpens = val;
          await refreshLive();
        }),
      );

    new Setting(containerEl).setName(t("settings.exclusionsHeading")).setHeading();

    new Setting(containerEl)
      .setName(t("settings.excludedFolders"))
      .setDesc(t("settings.excludedFoldersDesc"))
      .addTextArea((ta) => {
        ta.inputEl.addClass("fah-textarea");
        ta.setPlaceholder(t("settings.excludedFoldersPlaceholder"))
          .setValue((this.plugin.settings.excludedFolders || []).join("\n"))
          .onChange((val) => {
            this.plugin.settings.excludedFolders = val
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            this.plugin.scheduleSettingsSave();
          });
      });

    new Setting(containerEl)
      .setName(t("settings.excludedFilePatterns"))
      .setDesc(t("settings.excludedFilePatternsDesc"))
      .addTextArea((ta) => {
        ta.inputEl.addClass("fah-textarea");
        ta.setPlaceholder(t("settings.excludedFilePatternsPlaceholder"))
          .setValue((this.plugin.settings.excludedFilePatterns || []).join("\n"))
          .onChange((val) => {
            this.plugin.settings.excludedFilePatterns = val
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            this.plugin.scheduleSettingsSave();
          });
      });

    new Setting(containerEl)
      .setName(t("settings.recompute"))
      .setDesc(t("settings.recomputeDesc"))
      .addButton((btn) =>
        btn
          .setButtonText(t("settings.recomputeBtn"))
          .setCta()
          .onClick(async () => {
            await refreshLive();
            new Notice(t("notice.recomputed"));
          }),
      );

    this.previewEl = containerEl.createDiv();
    this.renderPreview();
  }

  renderPreview() {
    if (!this.previewEl) return;
    this.previewEl.empty();

    new Setting(this.previewEl).setName(t("settings.previewHeading")).setHeading();

    const locale = getLang() === "de" ? "de-DE" : undefined;
    const updated = this.plugin.lastUpdatedAt
      ? new Date(this.plugin.lastUpdatedAt).toLocaleString(locale)
      : t("settings.previewNever");
    const sourceLabel =
      this.plugin.lastSource === "git+live"
        ? t("source.git+live")
        : this.plugin.lastSource === "mtime+live"
          ? t("source.mtime+live")
          : t("source.cache");

    this.previewEl.createEl("div", {
      text: t("settings.previewMeta", {
        source: sourceLabel,
        updated,
        count: this.plugin.cachedEntries.length,
      }),
      cls: "fah-preview-meta",
    });

    const top = this.plugin.cachedEntries.slice(0, 20);
    if (top.length === 0) {
      this.previewEl.createEl("p", { text: t("settings.previewEmpty") });
      return;
    }

    const table = this.previewEl.createEl("table", { cls: "fah-preview-table" });
    const thead = table.createEl("thead");
    const hr = thead.createEl("tr");
    hr.createEl("th", { text: t("settings.colFolder") });
    hr.createEl("th", { text: t("settings.colLevel") });
    hr.createEl("th", { text: t("settings.colTint") });
    hr.createEl("th", { text: t("settings.colStrength") });
    hr.createEl("th", { text: t("settings.colDays") });
    hr.createEl("th", { text: t("settings.colFiles") });

    const tbody = table.createEl("tbody");
    for (const item of top) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: item.path });
      tr.createEl("td", { text: `L${item.depth}` });
      const swatchTd = tr.createEl("td");
      const swatch = swatchTd.createEl("span", { cls: "fah-preview-swatch" });
      swatch.setCssProps({ "--fah-swatch-alpha": `${item.alpha}%` });
      tr.createEl("td", { text: `${item.alpha.toFixed(1)}%` });
      tr.createEl("td", { text: String(item.days) });
      tr.createEl("td", { text: String(item.files) });
    }
  }
}
