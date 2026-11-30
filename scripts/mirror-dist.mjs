import fs from "node:fs";
import path from "node:path";

// Vite now builds directly into `public/`, the Repohive document root. This
// script remains in the build pipeline as a guard against accidental output
// regressions and stale-asset reintroduction.
const publicDir = path.resolve("public");
const indexPath = path.join(publicDir, "index.html");
const assetsDir = path.join(publicDir, "assets");

if (!fs.existsSync(indexPath) || !fs.existsSync(assetsDir)) {
    throw new Error("Production build is incomplete: public/index.html or public/assets is missing.");
}

const indexHtml = fs.readFileSync(indexPath, "utf8");
const references = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g)]
    .map((match) => match[1]);
const missing = references.filter((asset) => !fs.existsSync(path.join(publicDir, asset)));

if (missing.length > 0) {
    throw new Error(`Production build references missing assets: ${missing.join(", ")}`);
}

console.log(`[deploy] Verified clean Repohive output in public/ (${references.length} entry assets).`);
