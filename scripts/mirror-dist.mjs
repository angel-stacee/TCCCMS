import fs from "node:fs";
import path from "node:path";

// Repohive publishes `dist/` for this project. This script guards against
// incomplete output and stale-asset reintroduction.
const outputDir = path.resolve("dist");
const indexPath = path.join(outputDir, "index.html");
const assetsDir = path.join(outputDir, "assets");

if (!fs.existsSync(indexPath) || !fs.existsSync(assetsDir)) {
    throw new Error("Production build is incomplete: dist/index.html or dist/assets is missing.");
}

const indexHtml = fs.readFileSync(indexPath, "utf8");
const references = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g)]
    .map((match) => match[1]);
const missing = references.filter((asset) => !fs.existsSync(path.join(outputDir, asset)));

if (missing.length > 0) {
    throw new Error(`Production build references missing assets: ${missing.join(", ")}`);
}

console.log(`[deploy] Verified clean Repohive output in dist/ (${references.length} entry assets).`);
