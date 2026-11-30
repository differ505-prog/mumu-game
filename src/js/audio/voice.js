/**
 * 語音層 — **預錄語音優先**，Web Speech API 為 fallback，附字幕提示。
 *
 * B4 三段式管線：
 * 1. 若 `opts.clipId` 對應到 `content/voice-clips.json` 的離線 `.m4a`
 *    → 透過 `bus("voice")` 播放預錄語音（自然、情緒豐富）
 * 2. 預錄檔不存在／載入失敗 → fallback 到 `window.speechSynthesis`
 * 3. 語音完全不可用 → 交由視覺替代提示接手（`voice:unavailable` 事件）
 *
 * 最小對朗讀（speakMinimalPair）是教育核心：
 * 兩個音必須以等長間隔呈現，讓幼兒能直接比較。
 */

import { duckMusic, context, bus, ensureAudio } from "./mixer.js";
import { emit } from "../core/events.js";

/**
 * 預錄語音索引（由 content/voice-clips.json 注入）。
 * @type {Record<string, string>}
 */
let voiceClips = {};

/**
 * 載入預錄語音索引。
 * @param {any} data
 * @returns {void}
 */
export function setVoiceClips(data) {
    const clips = data?.clips || data || {};
    voiceClips = clips && typeof clips === "object" ? clips : {};
}

/**
 * 取得預錄語音的相對路徑。
 * @param {string} clipId
 * @returns {string | null}
 */
export function getVoiceClip(clipId) {
    if (!clipId) return null;
    const v = voiceClips[clipId];
    return typeof v === "string" && v ? v : null;
}

/**
 * 目前是否有可用的預錄語音。
 * @returns {boolean}
 */
export function hasVoiceClips() {
    return Object.keys(voiceClips).length > 0;
}

/**
 * 播放預錄語音（離線 .m4a）。
 *
 * @param {string} clipId 語音 id
 * @param {string} text 字幕文字（預錄檔失敗時作為 fallback 文字）
 * @param {{ locale?: string, onEnd?: () => void }} [_opts] 額外選項（保留）
 * @returns {Promise<boolean>} 是否成功播放（false 表示應走 fallback）
 */
async function playClip(clipId, text, _opts = {}) {
    const src = getVoiceClip(clipId);
    if (!src) return false;

    const ctx = context() || ensureAudio();
    if (!ctx) return false;
    const dest = bus("voice");
    if (!dest) return false;

    try {
        const res = await fetch(src, { cache: "force-cache" });
        if (!res.ok) return false;
        const bytes = await res.arrayBuffer();
        if (!bytes.byteLength) return false;

        const buffer = await ctx.decodeAudioData(bytes);
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(dest);

        return await new Promise((resolve) => {
            let settled = false;
            const finish = (ok) => {
                if (settled) return;
                settled = true;
                try {
                    node.disconnect();
                } catch {
                    // 已斷線時忽略
                }
                resolve(ok);
            };
            node.onended = () => finish(true);
            // 解碼後若無法播放（瀏覽器拒絕）→ 視為失敗
            node.start();
            // 安全-net：若 onended 未觸發（例如節點被中斷），於時長結束後收尾
            window.setTimeout(() => finish(true), (buffer.duration + 0.4) * 1000);
        });
    } catch {
        // 預錄檔載入／解碼失敗 → 交由 fallback 處理
        return false;
    }
}

/** @type {{ pitch: number, rate: number, voice?: SpeechSynthesisVoice }} */
let voiceProfile = { pitch: 1.0, rate: 0.85 };

/**
 * 語音輸出是否被使用者關閉（視覺輔助模式）。
 * @type {boolean}
 */
let speechEnabled = true;

/**
 * 降級原因。
 * @typedef {"unsupported"|"muted"|"no-voice"|"error"} VoiceDegradeReason
 */

/**
 * 設定語音輸出開關（關閉後改由視覺替代提示接手）。
 * @param {boolean} enabled
 */
export function setSpeechEnabled(enabled) {
    speechEnabled = enabled !== false;
    if (!speechEnabled) {
        stopSpeaking();
    }
}

/**
 * 語音輸出是否開啟。
 * @returns {boolean}
 */
export function speechEnabledNow() {
    return speechEnabled;
}

/**
 * 取得可觀測的語音降級狀態（Step 205／206）。
 *
 * @returns {{ supported: boolean, muted: boolean, hasVoice: boolean, reason: VoiceDegradeReason|null }}
 */
export function getVoiceState() {
    const supported = typeof window !== "undefined" && Boolean(window.speechSynthesis);
    if (!supported) {
        return { supported: false, muted: false, hasVoice: false, reason: "unsupported" };
    }
    if (!speechEnabled) {
        return { supported: true, muted: true, hasVoice: false, reason: "muted" };
    }
    // 語音清單尚未載入（getVoices() 為空）→ 視為尚未就緒但不得誤判為降級
    let voices = [];
    try {
        voices = window.speechSynthesis.getVoices() || [];
    } catch {
        voices = [];
    }
    if (!voices.length) {
        return { supported: true, muted: false, hasVoice: true, reason: null };
    }
    const hasVoice = Boolean(pickVoice("zh-TW"));
    if (!hasVoice) {
        return { supported: true, muted: false, hasVoice: false, reason: "no-voice" };
    }
    return { supported: true, muted: false, hasVoice: true, reason: null };
}

/**
 * 設定語音設定檔。
 * @param {string} locale
 * @param {{ pitch: number, rate: number }} voice
 */
export function setVoiceProfile(locale, voice) {
    voiceProfile = { pitch: voice?.pitch ?? 1, rate: voice?.rate ?? 0.85 };
    const picked = pickVoice(locale);
    if (picked) {
        voiceProfile.voice = picked;
    }
}

/**
 * 挑選可用語音。
 * @param {string} locale
 * @returns {SpeechSynthesisVoice | null}
 */
export function pickVoice(locale) {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const lang = locale === "en-US" ? "en" : "zh";
    const exact = voices.find((v) => v.lang?.toLowerCase().startsWith(lang));
    return exact || voices[0] || null;
}

/**
 * 朗讀文字。
 *
 * B4：若帶有 `opts.clipId` 且對應到有效的預錄語音檔，
 * 會優先播放預錄語音；播放失敗才 fallback 到 Web Speech API。
 *
 * @param {string} text
 * @param {{ locale?: string, pitch?: number, rate?: number, onEnd?: () => void, clipId?: string }} [opts]
 * @returns {void}
 */
export function speak(text, opts = {}) {
    if (!text) return;

    // B4：預錄語音優先
    if (opts.clipId && getVoiceClip(opts.clipId)) {
        showSubtitle(text);
        duckMusic(900, -12);
        playClip(opts.clipId, text, opts).then((played) => {
            if (played) {
                opts.onEnd?.();
                return;
            }
            // 預錄檔失敗 → 無縫 fallback 到 Web Speech
            speakWithSynthesis(text, opts);
        });
        return;
    }

    speakWithSynthesis(text, opts);
}

/**
 * 以 Web Speech API 朗讀（預錄語音的 fallback 路徑）。
 *
 * @param {string} text
 * @param {{ locale?: string, pitch?: number, rate?: number, onEnd?: () => void }} [opts]
 * @returns {void}
 */
function speakWithSynthesis(text, opts = {}) {
    const state = getVoiceState();
    if (!state.supported || state.muted || !state.hasVoice) {
        // 降級：語音不可用／靜音／無語音包 → 交由視覺替代提示接手
        emit({
            type: "voice:unavailable",
            payload: { text, reason: state.reason || "no-voice", locale: opts.locale || "zh-TW" }
        });
        showSubtitle(text);
        opts.onEnd?.();
        return;
    }

    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = opts.locale || "zh-TW";
    utter.pitch = opts.pitch ?? voiceProfile.pitch;
    utter.rate = opts.rate ?? voiceProfile.rate;
    utter.volume = 1;

    const picked = pickVoice(utter.lang);
    if (picked) utter.voice = picked;

    utter.onerror = () => {
        emit({
            type: "voice:unavailable",
            payload: { text, reason: "error", locale: opts.locale || "zh-TW" }
        });
        showSubtitle(text);
        opts.onEnd?.();
    };

    // 朗讀正常結束
    utter.onend = () => {
        opts.onEnd?.();
    };

    // 語音期間壓低背景音樂（側鏈 ducking）
    duckMusic(600, -12);
    showSubtitle(text);
    window.speechSynthesis.speak(utter);
}

/**
 * 朗讀最小對：兩個音以等長間隔呈現。
 *
 * @param {string} locale
 * @param {string[]} pairs 兩個音
 * @param {number} [gapMs] 間隔毫秒（預設 900ms，讓幼兒能聽清差異）
 */
export function speakMinimalPair(locale, pairs, gapMs = 900) {
    if (!pairs || pairs.length < 2) return;
    const [a, b] = pairs;

    // 最小對的視覺替代：兩個音以大字卡片並列，供不識字／無聲環境的幼兒比較
    emit({ type: "voice:pair", payload: { pair: [a, b], locale } });

    speak(a, { locale, rate: voiceProfile.rate * 0.92 });
    setTimeout(() => {
        speak(b, { locale, rate: voiceProfile.rate * 0.92 });
    }, gapMs);
}

/**
 * 顯示字幕。
 * @param {string} text
 */
export function showSubtitle(text) {
    const live = document.getElementById("sr-live");
    if (live) live.textContent = text;
    const bubble = document.getElementById("bubble-content");
    if (bubble) bubble.setAttribute("data-subtitle", text);
}

/**
 * 停止所有語音。
 */
export function stopSpeaking() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
}

/**
 * 語音是否可用。
 * @returns {boolean}
 */
export function voiceAvailable() {
    return Boolean(window.speechSynthesis);
}

/**
 * 語音是否需要視覺替代（不可用／靜音／無語音包）。
 * @returns {boolean}
 */
export function needsVisualFallback() {
    const state = getVoiceState();
    return state.reason !== null;
}

/**
 * 取得目前語音設定。
 * @returns {{ pitch: number, rate: number }}
 */
export function getVoiceProfile() {
    return { pitch: voiceProfile.pitch, rate: voiceProfile.rate };
}

/**
 * 取得音訊 context（供其他模組判斷語音是否已解鎖）。
 */
export function audioReady() {
    return Boolean(context());
}
