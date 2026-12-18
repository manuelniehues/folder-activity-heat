// Builds main.js into dist/ and copies styles.css and manifest.json (the three release files).
//   npm run build                         build only
//   npm run build -- --install <vault>    also copy into <vault>/.obsidian/plugins/folder-activity-heat/
import { build } from "esbuild";
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [path.join(root, "src/main.js")],
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "es2022",
  external: ["obsidian", "electron"],
  legalComments: "none",
  logLevel: "warning",
  outfile: path.join(dist, "main.js"),
});

for (const f of ["styles.css", "manifest.json"]) {
  fs.copyFileSync(path.join(root, f), path.join(dist, f));
}
console.log(`Build ok: dist/main.js ${fs.statSync(path.join(dist, "main.js")).size} bytes`);

const i = process.argv.indexOf("--install");
if (i > 0 && process.argv[i + 1]) {
  const dest = path.join(process.argv[i + 1], ".obsidian", "plugins", "folder-activity-heat");
  fs.mkdirSync(dest, { recursive: true });
  for (const f of ["main.js", "styles.css", "manifest.json"]) {
    fs.copyFileSync(path.join(dist, f), path.join(dest, f));
  }
  console.log(`Installed to ${dest}`);
}
