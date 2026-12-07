/**
 * 產生 4 份語系 JSON（保證 Key 集合完全一致）。
 *
 * 資料來源：`tools/band-locale/data.tsv`（分頁符號分隔：key / zh-TW / zh-CN / en / ja）。
 *
 * 執行：`node tools/gen-band-locales.mjs`
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "src", "band", "i18n", "locales");
const tsvPath = join(root, "tools", "band-locale", "data.tsv");

const LOCALES = ["zh-TW", "zh-CN", "en", "ja"];
const raw = readFileSync(tsvPath, "utf8");

/** @type {Record<string, Record<string, string>>} */
const dicts = { "zh-TW": {}, "zh-CN": {}, en: {}, ja: {} };

let count = 0;
for (const line of raw.split("\n")) {
    const trimmed = line.replace(/\r$/, "");
    if (!trimmed.trim()) continue;
    const cols = trimmed.split("\t");
    if (cols.length !== 5) {
        throw new Error("Bad TSV row (expected 5 cols): " + trimmed.slice(0, 60));
    }
    const [key, ...rest] = cols;
    if (!key || key.trim() !== key) {
        throw new Error("Bad key: " + key);
    }
    for (let i = 0; i < 4; i++) {
        const value = rest[i];
        if (typeof value !== "string" || value.trim() === "") {
            throw new Error("Empty translation for key: " + key + " [" + LOCALES[i] + "]");
        }
        dicts[LOCALES[i]][key] = value;
    }
    count++;
}

mkdirSync(outDir, { recursive: true });
for (const locale of LOCALES) {
    const ordered = Object.fromEntries(Object.entries(dicts[locale]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    const json = JSON.stringify(ordered, null, 2) + "\n";
    writeFileSync(join(outDir, locale + ".json"), json, "utf8");
    // 同步輸出 ESM 模組（供瀏覽器端無 build 工具直接 import）
    writeFileSync(
        join(outDir, locale + ".js"),
        "/* 自動產生，請勿手動編輯；來源：tools/band-locale/data.tsv */\nexport default " + json + ";\n",
        "utf8"
    );
}

process.stdout.write("[OK] locales generated: " + count + " keys x " + LOCALES.length + " locales\n");
