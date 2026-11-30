#!/usr/bin/env node
/**
 * 離線語音轉檔工具 — 以本機 `piper`（rhasspy/piper）產生預錄語音。
 *
 * 用途：
 * - 把 `content/narrative.zh-TW.json` 中的高頻短句（鼓勵語、章節開場白）
 *   轉成離線 `.m4a`，取代機械感的 Web Speech TTS。
 * - 轉檔目標：96kHz／mono／AAC 96kbps（語音清晰且體積小）。
 *
 * 執行：
 * ```
 * node tools/gen-voice-clips.mjs            # dry-run，只列出將轉換的句子
 * node tools/gen-voice-clips.mjs --run      # 實際轉檔
 * ```
 *
 * 必要環境變數：
 * - `PIPER_BIN`     piper 執行檔路徑（預設 `piper`）
 * - `PIPER_MODEL`   .onnx 模型路徑（例：`zh_CN-huayan-medium.onnx`）
 * - `FFMPEG_BIN`    ffmpeg 執行檔路徑（預設 `ffmpeg`）
 *
 * 輸出：
 * - `assets/audio/voice/<clipId>.m4a`
 * - `content/voice-clips.json`（索引）
 *
 * 硬性限制：語音總體積不得超過 1.5 MB，超出即中止並回報。
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "assets", "audio", "voice");
const INDEX_PATH = join(ROOT, "content", "voice-clips.json");
const NARRATIVE_PATH = join(ROOT, "content", "narrative.zh-TW.json");

/** 語音總體積上限（1.5 MB）。 */
const MAX_TOTAL_BYTES = 1.5 * 1024 * 1024;

/**
 * 需要預錄的高頻短句（鼓勵語 + 過場用語）。
 *
 * 刻意保持短小：長句的 TTS 延遲會讓孩子等得不耐煩。
 * @type {Record<string, string>}
 */
const CORE_CLIPS = {
    "cheer.great": "太棒了！",
    "cheer.again": "再聽一次！",
    "cheer.star": "你找到星星了！",
    "cheer.well": "做得很好！",
    "cheer.try": "再試一次！",
    "cheer.yes": "答對了！",
    "cheer.hello": "你好呀！",
    "cheer.bye": "再見！"
};

/**
 * 檢查外部工具是否存在。
 * @param {string} bin
 * @returns {boolean}
 */
function hasBin(bin) {
    const res = spawnSync(bin, ["--help"], { stdio: "ignore" });
    return !res.error;
}

/**
 * 收集要轉錄的句子（核心短句 ＋ 章節開場白）。
 * @returns {Array<{ id: string, text: string }>}
 */
function collectClips() {
    const clips = Object.entries(CORE_CLIPS).map(([id, text]) => ({ id, text }));

    // 章節開場白：從 narrative 的章節資料取出首句
    if (existsSync(NARRATIVE_PATH)) {
        try {
            const narrative = JSON.parse(readFileSync(NARRATIVE_PATH, "utf8"));
            const chapters = narrative.chapters || narrative.chapter || [];
            const list = Array.isArray(chapters) ? chapters : Object.values(chapters);
            list.forEach((ch, i) => {
                const title = typeof ch === "string" ? ch : ch?.title?.["zh-TW"] || ch?.title || "";
                const body = typeof ch === "string" ? "" : ch?.body?.["zh-TW"] || ch?.body || "";
                const text = String(body || title || "")
                    .split(/[\n。！？]/)[0]
                    .trim();
                if (text) clips.push({ id: `chapter.${i + 1}.open`, text });
            });
        } catch {
            // narrative 讀取失敗不影響核心短句
        }
    }
    return clips;
}

/**
 * 以 piper 產生 wav，再用 ffmpeg 轉 m4a。
 * @param {string} text
 * @param {string} outPath
 * @returns {boolean} 是否成功
 */
function synthClip(text, outPath) {
    const piperBin = process.env.PIPER_BIN || "piper";
    const ffmpegBin = process.env.FFMPEG_BIN || "ffmpeg";
    const model = process.env.PIPER_MODEL || "";
    if (!model || !existsSync(model)) return false;

    const wavPath = outPath.replace(/\.m4a$/, ".wav");
    const piper = spawnSync(
        piperBin,
        ["--model", model, "--output_file", wavPath],
        { input: text, encoding: "utf8", stdio: ["pipe", "ignore", "pipe"] }
    );
    if (piper.status !== 0 || !existsSync(wavPath)) return false;

    const ffmpeg = spawnSync(
        ffmpegBin,
        ["-y", "-loglevel", "error", "-i", wavPath, "-ac", "1", "-ar", "96000",
            "-b:a", "96k", "-c:a", "aac", outPath],
        { stdio: "ignore" }
    );
    // 清理中間 wav（只保留最終 m4a）
    try {
        if (existsSync(wavPath)) writeFileSync(wavPath, "");
    } catch {
        // 清理失敗不影響流程
    }
    return ffmpeg.status === 0 && existsSync(outPath);
}

/**
 * 掃描輸出目錄的總體積。
 * @returns {number} 位元組
 */
function totalBytes() {
    if (!existsSync(OUT_DIR)) return 0;
    return readdirSync(OUT_DIR)
        .filter((f) => f.endsWith(".m4a"))
        .reduce((sum, f) => sum + statSync(join(OUT_DIR, f)).size, 0);
}

/**
 * 主流程。
 * @returns {void}
 */
function main() {
    const run = process.argv.includes("--run");
    const clips = collectClips();

    if (!run) {
        process.stdout.write(`[dry-run] 將轉換 ${clips.length} 個語音片段：\n`);
        clips.forEach((c) => process.stdout.write(`  ${c.id}\t${c.text}\n`));
        process.stdout.write(
            "\n加 --run 參數以實際轉檔（需 PIPER_MODEL 與 piper／ffmpeg 可用）。\n"
        );
        return;
    }

    if (!hasBin(process.env.PIPER_BIN || "piper")) {
        process.stderr.write("[FAIL] 找不到 piper（請設定 PIPER_BIN 環境變數）。\n");
        process.exit(1);
    }
    if (!hasBin(process.env.FFMPEG_BIN || "ffmpeg")) {
        process.stderr.write("[FAIL] 找不到 ffmpeg（請設定 FFMPEG_BIN 環境變數）。\n");
        process.exit(1);
    }

    mkdirSync(OUT_DIR, { recursive: true });

    const index = {};
    let ok = 0;
    let fail = 0;
    for (const clip of clips) {
        const outPath = join(OUT_DIR, `${clip.id}.m4a`);
        if (synthClip(clip.text, outPath)) {
            index[clip.id] = `./assets/audio/voice/${clip.id}.m4a`;
            ok += 1;
        } else {
            fail += 1;
        }
        const bytes = totalBytes();
        if (bytes > MAX_TOTAL_BYTES) {
            process.stderr.write(
                `[FAIL] 語音總體積 ${(bytes / 1024 / 1024).toFixed(2)} MB 超過 1.5 MB 上限，已中止。\n`
            );
            process.exit(1);
        }
    }

    const payload = {
        _meta: {
            note: "預錄語音索引（離線 .m4a）。鍵為 clipId，值為相對於 assets/audio/voice/ 的檔名。",
            generatedBy: "tools/gen-voice-clips.mjs",
            engine: "rhasspy/piper",
            format: "m4a",
            sampleRate: 96000,
            channels: 1,
            maxTotalBytes: MAX_TOTAL_BYTES
        },
        clips: index
    };
    writeFileSync(INDEX_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

    process.stdout.write(
        `[PASS] 語音轉檔完成：成功 ${ok} 個／失敗 ${fail} 個，總體積 ${(totalBytes() / 1024).toFixed(0)} KB。\n`
    );
}

main();
