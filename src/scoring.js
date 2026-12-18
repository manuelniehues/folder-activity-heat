// Folder Activity Heat – activity collection and scoring engine.
import fs from "fs";
import path from "path";
import { execFile } from "child_process";

export const DEFAULT_SETTINGS = {
  enabled: true,
  colorMode: "accent",
  customColor: "#7c6ff6",
  maxOpacity: 8,
  topLevelFactor: 55,
  minVisibleOpacity: 1.2,
  windowDays: 45,
  halfLifeDays: 14,
  gamma: 0.6,
  useGitHistory: true,
  trackOpens: true,
  excludedFolders: [],
  excludedFilePatterns: [],
};

export function toLocalDayKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getAncestorFolders(filePath) {
  const parts = filePath.split("/");
  if (parts.length < 2) return [];
  const res = [];
  for (let i = 1; i < parts.length; i++) {
    res.push(parts.slice(0, i).join("/"));
  }
  return res;
}

export function isExcludedPath(filePath, settings) {
  if (!filePath || filePath.startsWith(".")) return true;
  for (const prefix of settings.excludedFolders || []) {
    const clean = prefix.trim().replace(/^\/+|\/+$/g, "");
    if (!clean) continue;
    if (filePath === clean || filePath.startsWith(clean + "/")) return true;
  }
  const base = (filePath.split("/").pop() || "").toLowerCase();
  for (const pat of settings.excludedFilePatterns || []) {
    const clean = pat.trim().toLowerCase();
    if (!clean) continue;
    if (base.includes(clean)) return true;
  }
  return false;
}

function findGitBinary() {
  const candidates =
    process.platform === "win32"
      ? ["git.exe", "git"]
      : ["/opt/homebrew/bin/git", "/usr/bin/git", "/usr/local/bin/git", "git"];
  for (const c of candidates) {
    if (!c.includes("/") || fs.existsSync(c)) return c;
  }
  return "git";
}

export async function collectGitActivity(basePath, windowDays, settings) {
  if (!basePath || !settings.useGitHistory) return null;
  if (!fs.existsSync(path.join(basePath, ".git"))) return null;

  const gitBin = findGitBinary();
  const args = [
    "-C",
    basePath,
    "-c",
    "core.quotepath=false",
    "log",
    `--since=${windowDays} days ago`,
    "--format=COMMIT %ct",
    "--name-status",
    "-M",
  ];

  const stdout = await new Promise((resolve) => {
    execFile(gitBin, args, { maxBuffer: 16 * 1024 * 1024, timeout: 10000 }, (err, out) => {
      if (err) resolve(null);
      else resolve(out || "");
    });
  });

  if (stdout === null) return null;

  const folderDayCommits = new Map();
  const folderFileDays = new Map();
  const folderFileIterative = new Map();
  const dayLatestTs = new Map();

  let curTs = 0;
  let curDay = "";
  let seenFoldersInCommit = new Set();

  for (const line of stdout.split(/\r?\n/)) {
    if (line.startsWith("COMMIT ")) {
      curTs = parseInt(line.slice(7), 10) || 0;
      curDay = toLocalDayKey(curTs * 1000);
      if (curTs > (dayLatestTs.get(curDay) || 0)) dayLatestTs.set(curDay, curTs);
      seenFoldersInCommit = new Set();
      continue;
    }
    if (!line || !curDay) continue;
    const tabIdx = line.indexOf("\t");
    if (tabIdx === -1) continue;

    const status = line.slice(0, tabIdx);
    if (status.startsWith("D") || status.startsWith("R")) continue;

    const filePath = line.slice(tabIdx + 1).trim();
    if (!filePath.endsWith(".md") || !filePath.includes("/")) continue;
    if (isExcludedPath(filePath, settings)) continue;

    for (const anc of getAncestorFolders(filePath)) {
      let fMap = folderFileDays.get(anc);
      if (!fMap) {
        fMap = new Map();
        folderFileDays.set(anc, fMap);
      }
      let dSet = fMap.get(filePath);
      if (!dSet) {
        dSet = new Set();
        fMap.set(filePath, dSet);
      }
      dSet.add(curDay);

      if (!seenFoldersInCommit.has(anc)) {
        seenFoldersInCommit.add(anc);
        let cMap = folderDayCommits.get(anc);
        if (!cMap) {
          cMap = new Map();
          folderDayCommits.set(anc, cMap);
        }
        cMap.set(curDay, (cMap.get(curDay) || 0) + 1);
      }
    }
  }

  return { folderDayCommits, folderFileDays, folderFileIterative, dayLatestTs };
}

export function collectMtimeActivity(markdownFiles, windowDays, settings) {
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoffSec = nowSec - windowDays * 86400;
  const folderDayCommits = new Map();
  const folderFileDays = new Map();
  const folderFileIterative = new Map();
  const dayLatestTs = new Map();

  for (const file of markdownFiles) {
    const filePath = file.path;
    if (!filePath.includes("/") || isExcludedPath(filePath, settings)) continue;
    const mtimeSec = Math.floor((file.stat.mtime || 0) / 1000);
    const ctimeSec = Math.floor((file.stat.ctime || 0) / 1000);
    if (mtimeSec < cutoffSec) continue;

    const dayKey = toLocalDayKey(mtimeSec * 1000);
    if (mtimeSec > (dayLatestTs.get(dayKey) || 0)) dayLatestTs.set(dayKey, mtimeSec);

    // Without Git, detect iteratively revised notes when mtime is at least 1 hour after ctime
    const wasRevised = ctimeSec > 0 && mtimeSec - ctimeSec > 3600;

    for (const anc of getAncestorFolders(filePath)) {
      let fMap = folderFileDays.get(anc);
      if (!fMap) {
        fMap = new Map();
        folderFileDays.set(anc, fMap);
      }
      let dSet = fMap.get(filePath);
      if (!dSet) {
        dSet = new Set();
        fMap.set(filePath, dSet);
      }
      dSet.add(dayKey);

      if (wasRevised) {
        let iSet = folderFileIterative.get(anc);
        if (!iSet) {
          iSet = new Set();
          folderFileIterative.set(anc, iSet);
        }
        iSet.add(filePath);
      }

      let cMap = folderDayCommits.get(anc);
      if (!cMap) {
        cMap = new Map();
        folderDayCommits.set(anc, cMap);
      }
      if (!cMap.has(dayKey)) cMap.set(dayKey, 1);
    }
  }

  return { folderDayCommits, folderFileDays, folderFileIterative, dayLatestTs };
}

export function mergeLiveEvents(baseData, liveEvents, windowDays, settings) {
  const cutoffKey = toLocalDayKey(Date.now() - windowDays * 86400 * 1000);
  const { folderDayCommits, folderFileDays, dayLatestTs } = baseData;

  const liveFolderDayWrite = new Map();
  const liveFolderDayRead = new Map();

  for (const [dayKey, filesObj] of Object.entries(liveEvents || {})) {
    if (dayKey < cutoffKey || !filesObj) continue;
    for (const [filePath, ev] of Object.entries(filesObj)) {
      if (!filePath.includes("/") || isExcludedPath(filePath, settings)) continue;
      const ts = ev.ts || Math.floor(Date.parse(dayKey + "T12:00:00") / 1000);
      if (ts > (dayLatestTs.get(dayKey) || 0)) dayLatestTs.set(dayKey, ts);

      for (const anc of getAncestorFolders(filePath)) {
        let fMap = folderFileDays.get(anc);
        if (!fMap) {
          fMap = new Map();
          folderFileDays.set(anc, fMap);
        }
        let dSet = fMap.get(filePath);
        if (!dSet) {
          dSet = new Set();
          fMap.set(filePath, dSet);
        }
        dSet.add(dayKey);

        if (ev.w > 0) {
          let wm = liveFolderDayWrite.get(anc);
          if (!wm) {
            wm = new Map();
            liveFolderDayWrite.set(anc, wm);
          }
          wm.set(dayKey, (wm.get(dayKey) || 0) + ev.w);
        }
        if (ev.r > 0 && settings.trackOpens) {
          let rm = liveFolderDayRead.get(anc);
          if (!rm) {
            rm = new Map();
            liveFolderDayRead.set(anc, rm);
          }
          rm.set(dayKey, (rm.get(dayKey) || 0) + ev.r);
        }
      }
    }
  }

  const allFolders = new Set([
    ...folderDayCommits.keys(),
    ...liveFolderDayWrite.keys(),
    ...liveFolderDayRead.keys(),
  ]);

  for (const anc of allFolders) {
    let cMap = folderDayCommits.get(anc);
    if (!cMap) {
      cMap = new Map();
      folderDayCommits.set(anc, cMap);
    }
    const wm = liveFolderDayWrite.get(anc);
    const rm = liveFolderDayRead.get(anc);
    const allDays = new Set([
      ...cMap.keys(),
      ...(wm ? wm.keys() : []),
      ...(rm ? rm.keys() : []),
    ]);
    for (const d of allDays) {
      const gitCnt = cMap.get(d) || 0;
      const liveW = wm ? wm.get(d) || 0 : 0;
      const liveR = rm ? rm.get(d) || 0 : 0;
      const combined = Math.max(gitCnt, liveW) + 0.45 * Math.min(liveR, 4);
      if (combined > 0) cMap.set(d, combined);
    }
  }
}

export function computeFolderScores(existingFolders, data, settings) {
  const halfLife = Math.max(3, Number(settings.halfLifeDays) || 14);
  const maxOpacity = Math.max(2, Math.min(40, Number(settings.maxOpacity) || 8));
  const rawTop = settings.topLevelFactor === undefined ? 55 : Number(settings.topLevelFactor);
  const topLevelFactor = Math.max(0, Math.min(100, Number.isFinite(rawTop) ? rawTop : 55)) / 100;
  const minVisible = Math.max(0.4, Number(settings.minVisibleOpacity) || 1.2);
  const gamma = Math.max(0.3, Math.min(1.5, Number(settings.gamma) || 0.6));

  const nowSec = Math.floor(Date.now() / 1000);
  const { folderDayCommits, folderFileDays, folderFileIterative, dayLatestTs } = data;
  const ln2 = Math.LN2;

  const rawMap = new Map();
  const metaMap = new Map();

  for (const folderPath of existingFolders) {
    if (isExcludedPath(folderPath, settings)) continue;
    const byDay = folderDayCommits.get(folderPath);
    if (!byDay || byDay.size === 0) continue;

    let dayScore = 0;
    for (const [dayKey, cnt] of byDay.entries()) {
      const ts = dayLatestTs.get(dayKey) || nowSec;
      const ageDays = Math.max(0, (nowSec - ts) / 86400);
      const decay = Math.exp((-ln2 * ageDays) / halfLife);
      const dailyDepth = 1.0 + 0.5 * Math.log2(Math.max(1, cnt));
      dayScore += decay * dailyDepth;
    }

    const fileMap = folderFileDays.get(folderPath) || new Map();
    const iterSet = folderFileIterative ? folderFileIterative.get(folderPath) : null;
    let effFiles = 0;
    for (const [fp, fDays] of fileMap.entries()) {
      let latestFileTs = 0;
      for (const d of fDays) {
        const t = dayLatestTs.get(d) || 0;
        if (t > latestFileTs) latestFileTs = t;
      }
      const ageF = Math.max(0, (nowSec - latestFileTs) / 86400);
      const fDecay = Math.exp((-ln2 * ageF) / (halfLife * 1.5));
      let iterMult;
      if (fDays.size > 1) {
        iterMult = 1.0 + 0.35 * Math.log2(fDays.size);
      } else if (iterSet && iterSet.has(fp)) {
        iterMult = 0.9;
      } else {
        iterMult = 0.45;
      }
      effFiles += fDecay * iterMult;
    }

    const breadth = Math.log2(1.0 + effFiles);
    const contMult = 1.0 - Math.exp(-0.75 * byDay.size);
    const rawScore = dayScore * breadth * contMult;

    if (rawScore > 0.05) {
      rawMap.set(folderPath, rawScore);
      metaMap.set(folderPath, {
        days: byDay.size,
        files: fileMap.size,
        depth: folderPath.split("/").length,
      });
    }
  }

  let maxL1 = 0;
  let maxL2Plus = 0;
  for (const [folderPath, score] of rawMap.entries()) {
    const depth = metaMap.get(folderPath).depth;
    if (depth === 1) {
      if (score > maxL1) maxL1 = score;
    } else if (score > maxL2Plus) {
      maxL2Plus = score;
    }
  }
  if (maxL1 <= 0) maxL1 = 1;
  // If a vault has only top-level folders, let them use the full scale cleanly
  const hasNested = maxL2Plus > 0;
  if (maxL2Plus <= 0) maxL2Plus = 1;

  const entries = [];
  for (const [folderPath, score] of rawMap.entries()) {
    const meta = metaMap.get(folderPath);
    let alpha;
    if (meta.depth === 1) {
      const norm = Math.min(1, score / maxL1);
      const cap = hasNested ? topLevelFactor : 1;
      alpha = maxOpacity * cap * Math.pow(norm, gamma);
    } else {
      const norm = Math.min(1, score / maxL2Plus);
      alpha = maxOpacity * Math.pow(norm, gamma);
    }
    const rounded = Math.round(alpha * 10) / 10;
    if (rounded >= minVisible) {
      entries.push({
        path: folderPath,
        alpha: rounded,
        raw: Math.round(score * 100) / 100,
        days: meta.days,
        files: meta.files,
        depth: meta.depth,
      });
    }
  }

  entries.sort((a, b) => b.alpha - a.alpha || b.raw - a.raw || a.path.localeCompare(b.path));
  return entries;
}
