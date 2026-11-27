// Copies Monaco's prebuilt AMD bundle into public/ so the editor is served from
// the app's own origin. No CDN request is made and editor contents never leave the page.
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const pkgDir = path.join(process.cwd(), "node_modules", "monaco-editor");
const { version } = JSON.parse(readFileSync(path.join(pkgDir, "package.json"), "utf8"));
const source = path.join(pkgDir, "min", "vs");
const publicDir = path.join(process.cwd(), "public", "monaco");
const marker = path.join(publicDir, "VERSION");

if (!existsSync(source)) {
  console.error(`[copy-monaco] ${source} not found`);
  process.exit(1);
}
if (existsSync(marker) && readFileSync(marker, "utf8").trim() === version) {
  console.log(`[copy-monaco] monaco-editor ${version} already present`);
} else {
  rmSync(publicDir, { recursive: true, force: true });
  cpSync(source, path.join(publicDir, "vs"), { recursive: true });
  writeFileSync(marker, version + "\n");
  console.log(`[copy-monaco] copied monaco-editor ${version} to public/monaco/vs`);
}
