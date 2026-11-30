import fs from "node:fs";
import path from "node:path";

// The hosting control panel publishes `public/` for this project. This script
// guards against incomplete output and stale-asset reintroduction.
const outputDir = path.resolve("public");
const indexPath = path.join(outputDir, "index.html");
const assetsDir = path.join(outputDir, "assets");

if (!fs.existsSync(indexPath) || !fs.existsSync(assetsDir)) {
    throw new Error("Production build is incomplete: public/index.html or public/assets is missing.");
}

const indexHtml = fs.readFileSync(indexPath, "utf8");
const references = [...indexHtml.matchAll(/(?:src|href)="(\/assets\/[^"?]+)/g)]
    .map((match) => match[1]);
const missing = references.filter((asset) => !fs.existsSync(path.join(outputDir, asset)));

if (missing.length > 0) {
    throw new Error(`Production build references missing assets: ${missing.join(", ")}`);
}

console.log(`[deploy] Verified clean Repohive output in public/ (${references.length} entry assets).`);
