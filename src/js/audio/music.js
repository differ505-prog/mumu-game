/**
 * 音樂與環境音播放。
 *
 * 兩條獨立軌道：music（HTMLAudioElement → mixer 的 music 軌）與 ambience（→ ambience 軌）。
 * 兩者皆支援 loopStart／loopEnd 區段循環與淡入淡出。
 */

import { bus, context } from "./mixer.js";
import { renderSceneMusic, SCENE_MUSIC } from "./scene-music.js";

/** @type {any} */
let musicMap = { music: {}, chapters: {}, ambience: {} };

/** @type {HTMLAudioElement | null} */
let musicEl = null;

/** @type {HTMLAudioElement | null} */
let ambienceEl = null;

/** @type {any} */
let musicSource = null;

/** @type {string} */
let currentId = "";

/** 程序化音樂緩衝區快取（同一場景只渲染一次）。 @type {Map<string, AudioBuffer>} */
const sceneBuffers = new Map();

/** B3：melody 層緩衝區快取。 @type {Map<string, AudioBuffer>} */
const melodyBuffers = new Map();

/** @type {AudioBufferSourceNode | null} */
let sceneSource = null;

/** @type {GainNode | null} */
let sceneGain = null;

/** B3：melody 層播放節點。 @type {AudioBufferSourceNode | null} */
let melodySource = null;

/** B3：melody 層音量節點。 @type {GainNode | null} */
let melodyGain = null;

/** 目前播放中的程序化場景。 @type {string} */
let currentSceneId = "";

/**
 * B3：目前配樂強度（0 = 僅 base，1 = base + melody 淡入）。
 * @type {number}
 */
let musicIntensity = 0;

/**
 * 載入音樂定義。
 * @param {any} data
 */
export function setMusicMap(data) {
    musicMap = data || { music: {}, chapters: {}, ambience: {} };
}

/**
 * 取得曲目定義。
 * @param {string} id
 */
function lookup(id) {
    return musicMap.music?.[id]
        || Object.values(musicMap.chapters || {}).find((/** @type {any} */ m) => m.id === id)
        || musicMap.ambience?.[id]
        || null;
}

/**
 * 取得音訊節點，轉成 gain。
 * @param {string} file
 * @param {number} gainDb
 * @param {"music"|"ambience"} track
 */
function buildSource(file, gainDb, track) {
    const ctx = context();
    if (!ctx) return null;

    const el = new Audio(file);
    el.crossOrigin = "anonymous";
    el.loop = true;

    const src = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    gain.gain.value = Math.pow(10, gainDb / 20);
    src.connect(gain);
    const dest = bus(track);
    if (dest) gain.connect(dest);

    return { el, src, gain };
}

/**
 * 播放音樂。
 * @param {string} id
 */
export function playMusic(id) {
    // 場景鍵改走程序化軌道，讓呼叫端不必分辨兩套機制
    if (SCENE_MUSIC[id]) {
        playSceneMusic(id);
        return;
    }

    const def = lookup(id);
    if (!def) return;
    if (currentId === id && musicEl && !musicEl.paused) return;

    stopMusic(200);

    const built = buildSource(def.file, def.gainDb ?? -14, "music");
    if (!built) return;

    musicEl = built.el;
    musicSource = built;
    currentId = id;

    // 區段循環：loopStart 至 loopEnd
    const start = def.loopStart || 0;
    const end = def.loopEnd || def.durationSec || 0;

    musicEl.addEventListener("timeupdate", () => {
        if (end && musicEl && musicEl.currentTime >= end) {
            musicEl.currentTime = start;
        }
    });

    musicEl.play().catch(() => {
        // 自動播放政策阻擋時靜默忽略；使用者互動後會重試
    });
}

/**
 * 停止音樂（淡出）。
 * @param {number} fadeMs
 */
export function stopMusic(fadeMs = 400) {
    stopSceneMusic(fadeMs);
    if (!musicEl || !musicSource) return;
    const el = musicEl;
    const src = musicSource;
    musicEl = null;
    musicSource = null;
    currentId = "";

    const ctx = context();
    if (!ctx) {
        el.pause();
        return;
    }
    const now = ctx.currentTime;
    src.gain.gain.cancelScheduledValues(now);
    src.gain.gain.setValueAtTime(src.gain.gain.value, now);
    src.gain.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
    setTimeout(() => {
        try {
            el.pause();
            src.src.disconnect();
        } catch {
            // 已斷線時忽略
        }
    }, fadeMs + 40);
}

/**
 * 判斷某場景是否有程序化音樂。
 * @param {string} sceneId
 * @returns {boolean}
 */
export function hasSceneMusic(sceneId) {
    return Boolean(SCENE_MUSIC[sceneId]);
}

/**
 * 播放程序化場景音樂。
 *
 * 規範：同一場景只渲染一次（快取）；不得與檔案音樂同時播放；
 * 節點停止時必須 disconnect()，避免記憶體洩漏。
 *
 * @param {string} sceneId
 * @param {{ gainDb?:number, seconds?:number }} [opts]
 * @returns {boolean} 是否成功啟動
 */
export function playSceneMusic(sceneId, opts = {}) {
    if (!SCENE_MUSIC[sceneId]) return false;
    if (currentSceneId === sceneId && sceneSource) return true;

    const ctx = context();
    if (!ctx) return false;

    stopSceneMusic(700);
    stopMusic(700);

    const seconds = opts.seconds ?? 24;
    let buffer = sceneBuffers.get(sceneId);
    if (!buffer) {
        buffer = renderSceneMusic(ctx, sceneId, seconds, { layer: "base" });
        if (!buffer) return false;
        sceneBuffers.set(sceneId, buffer);
    }

    const dest = bus("music");
    if (!dest) return false;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    const gainDb = opts.gainDb ?? -15;
    gain.gain.value = Math.pow(10, gainDb / 20);

    src.connect(gain);
    gain.connect(dest);

    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gain.gain.value, now + 1.2);

    src.start(0);

    sceneSource = src;
    sceneGain = gain;
    currentSceneId = sceneId;

    // B3：依目前強度決定是否立刻掛上 melody 層
    if (musicIntensity > 0) startMelodyLayer(sceneId, seconds, musicIntensity);

    return true;
}

/**
 * B3：啟動 melody 層（高八度主旋律），以目標強度淡入。
 *
 * @param {string} sceneId 場景 id
 * @param {number} seconds 緩衝區長度
 * @param {number} target 目標強度 0~1
 * @returns {void}
 */
function startMelodyLayer(sceneId, seconds, target) {
    const ctx = context();
    const dest = bus("music");
    if (!ctx || !dest) return;

    let buffer = melodyBuffers.get(sceneId);
    if (!buffer) {
        buffer = renderSceneMusic(ctx, sceneId, seconds, { layer: "melody" });
        if (!buffer) return;
        melodyBuffers.set(sceneId, buffer);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    // 以 0 起淡入到目標音量，避免突兀
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, target * 0.55), now + 1.6);

    src.connect(gain);
    gain.connect(dest);
    src.start(0);

    melodySource = src;
    melodyGain = gain;
}

/**
 * B3：停止 melody 層（淡出）。
 * @param {number} fadeMs
 * @returns {void}
 */
function stopMelodyLayer(fadeMs = 800) {
    if (!melodySource || !melodyGain) return;
    const src = melodySource;
    const gain = melodyGain;
    melodySource = null;
    melodyGain = null;

    const ctx = context();
    if (!ctx) {
        try {
            src.stop();
        } catch {
            // 已停止時忽略
        }
        return;
    }

    const now = ctx.currentTime;
    try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
    } catch {
        // 節點可能已被斷線
    }
    setTimeout(() => {
        try {
            src.stop();
            src.disconnect();
            gain.disconnect();
        } catch {
            // 已斷線時忽略
        }
    }, fadeMs + 40);
}

/**
 * B3：設定配樂強度（自適應雙層配樂）。
 *
 * - `0` → 僅 base 層（溫暖 Pad 鋪底），melody 層淡出
 * - `1` → base + melody 層（高八度主旋律），melody 層淡入
 * - 中間值 → melody 層部分淡入（連對 1 題時的過渡狀態）
 *
 * 玩家在同一關連對 2 題以上時呼叫 `setMusicIntensity(1)`，
 * 讓孩子在答對時聽到明顯更明亮熱鬧的配樂。
 *
 * @param {number} level 強度 0~1
 * @returns {void}
 */
export function setMusicIntensity(level) {
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    if (Math.abs(clamped - musicIntensity) < 0.01) return;
    musicIntensity = clamped;

    const ctx = context();
    if (!ctx || !currentSceneId) return;

    if (clamped <= 0) {
        stopMelodyLayer(900);
        return;
    }

    if (melodySource && melodyGain) {
        // 已在播放 → 直接調整音量做平滑淡入／淡出
        const now = ctx.currentTime;
        try {
            melodyGain.gain.cancelScheduledValues(now);
            melodyGain.gain.setValueAtTime(melodyGain.gain.value, now);
            melodyGain.gain.linearRampToValueAtTime(Math.max(0.0001, clamped * 0.55), now + 0.9);
        } catch {
            // 節點可能已被斷線
        }
        return;
    }

    startMelodyLayer(currentSceneId, 24, clamped);
}

/**
 * 取得目前配樂強度。
 * @returns {number} 0~1
 */
export function getMusicIntensity() {
    return musicIntensity;
}

/**
 * 停止程序化場景音樂（淡出）。
 * @param {number} fadeMs
 */
export function stopSceneMusic(fadeMs = 800) {
    stopMelodyLayer(fadeMs);
    if (!sceneSource || !sceneGain) return;

    const src = sceneSource;
    const gain = sceneGain;
    sceneSource = null;
    sceneGain = null;
    currentSceneId = "";

    const ctx = context();
    if (!ctx) {
        try {
            src.stop();
        } catch {
            // 已停止時忽略
        }
        return;
    }

    const now = ctx.currentTime;
    try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
    } catch {
        // 節點可能已被斷線
    }
    setTimeout(() => {
        try {
            src.stop();
            src.disconnect();
            gain.disconnect();
        } catch {
            // 已斷線時忽略
        }
    }, fadeMs + 40);
}

/**
 * 播放環境音。
 * @param {string} id
 */
export function playAmbience(id) {
    const def = lookup(id);
    if (!def) return;
    if (ambienceEl && !ambienceEl.paused) return;

    const built = buildSource(def.file, def.gainDb ?? -26, "ambience");
    if (!built) return;

    ambienceEl = built.el;

    const end = def.loopEnd || def.durationSec || 0;
    const start = def.loopStart || 0;
    ambienceEl.addEventListener("timeupdate", () => {
        if (end && ambienceEl && ambienceEl.currentTime >= end) {
            ambienceEl.currentTime = start;
        }
    });

    ambienceEl.play().catch(() => { });
}

/**
 * 停止環境音。
 */
export function stopAmbience() {
    if (ambienceEl) {
        ambienceEl.pause();
        ambienceEl = null;
    }
}

/**
 * 依章節主題取得曲目 id。
 * @param {string} theme
 * @returns {string}
 */
export function musicForTheme(theme) {
    const found = Object.values(musicMap.chapters || {}).find((/** @type {any} */ m) => m.theme === theme);
    return found?.id || "daily";
}

/**
 * 依章節主題取得曲目 id（別名，便於呼叫端使用）。
 * @param {string} theme
 * @returns {string}
 */
export function trackForTheme(theme) {
    return musicForTheme(theme);
}
