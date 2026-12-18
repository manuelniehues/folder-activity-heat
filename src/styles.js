// Folder Activity Heat – applies per-folder CSS custom properties to File Explorer and Notebook Navigator.

export const BODY_CLASS = "folder-activity-heat-enabled";
const FOLDER_SELECTOR = ".nav-folder-title[data-path], .nn-navitem.nn-folder[data-path]";
const DATA_APPLIED_ATTR = "data-fah-alpha";

function sanitizeColor(value) {
  if (typeof value !== "string") return "#7c6ff6";
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  return "#7c6ff6";
}

export class FolderStyleManager {
  constructor() {
    this.alphaByPath = new Map();
    this.enabled = true;
    this.observer = null;
    this.rafId = null;
  }

  start() {
    if (this.observer) return;
    const root = document.body;
    if (!root) return;

    this.observer = new MutationObserver((mutations) => {
      if (!this.enabled || this.alphaByPath.size === 0) return;
      for (const m of mutations) {
        if (m.type === "childList" && m.addedNodes.length > 0) {
          this.scheduleApply();
          return;
        }
        if (m.type === "attributes" && m.attributeName === "data-path") {
          this.scheduleApply();
          return;
        }
      }
    });

    this.observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-path"],
    });
  }

  scheduleApply() {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.applyToDom();
    });
  }

  update(entries, settings) {
    this.enabled = Boolean(settings.enabled);

    if (this.enabled) {
      document.body.classList.add(BODY_CLASS);
    } else {
      document.body.classList.remove(BODY_CLASS);
    }

    if (settings.colorMode === "custom") {
      document.body.setCssProps({ "--fah-base-color": sanitizeColor(settings.customColor) });
    } else {
      document.body.setCssProps({ "--fah-base-color": "" });
    }

    this.alphaByPath.clear();
    if (this.enabled && Array.isArray(entries)) {
      for (const e of entries) {
        if (e && e.path && e.alpha > 0) {
          this.alphaByPath.set(e.path, e.alpha);
        }
      }
    }

    this.applyToDom();
  }

  applyToDom() {
    const nodes = document.querySelectorAll(FOLDER_SELECTOR);
    for (const el of nodes) {
      const folderPath = el.getAttribute("data-path");
      const alpha = this.enabled && folderPath ? this.alphaByPath.get(folderPath) : undefined;
      if (alpha !== undefined) {
        const val = `${alpha}%`;
        if (el.getAttribute(DATA_APPLIED_ATTR) !== val) {
          el.setCssProps({ "--fah-alpha": val });
          el.setAttribute(DATA_APPLIED_ATTR, val);
        }
      } else if (el.hasAttribute(DATA_APPLIED_ATTR)) {
        el.setCssProps({ "--fah-alpha": "" });
        el.removeAttribute(DATA_APPLIED_ATTR);
      }
    }
  }

  destroy() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.enabled = false;
    this.alphaByPath.clear();
    document.body.classList.remove(BODY_CLASS);
    document.body.setCssProps({ "--fah-base-color": "" });
    this.applyToDom();
  }
}
