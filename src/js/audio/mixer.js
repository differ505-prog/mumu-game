/**
 * 四軌混音器 — music / sfx / voice / ambience，外加 master。
 *
 * B2：master 鏈路加入**母帶動態壓縮**（DynamicsCompressorNode）
 * 與**軟限幅**（WaveShaper soft-clip curve），目標約 -16 LUFS，
 * 避免多軌同時發聲時疊加破音（clipping）。
 */

/**
 * @typedef {"music"|"sfx"|"voice"|"ambience"} Bus
 */

/**
 * @typedef {Object} Volumes
 * @property {number} music
 * @property {number} sfx
 * @property {number} voice
 * @property {number} ambience
 * @property {number} master
 */

/** @type {AudioContext | null} */
let ctx = null;

/** @type {Partial<Record<Bus, GainNode>>} */
const buses = {};

/** @type {GainNode | null} */
let masterGain = null;

/** @type {DynamicsCompressorNode | null} */
let compressor = null;

/** @type {WaveShaperNode | null} */
let limiter = null;

/** @type {Volumes} */
let volumes = { music: 0.6, sfx: 0.8, voice: 1.0, ambience: 0.4, master: 0.9 };

/**
 * 建立軟限幅用的 tanh 曲線（soft clip）。
 *
 * 以 `Math.tanh` 將 [-1, 1] 映射至 [-1, 1] 的飽和曲線，
 * 超出的峰值被柔和壓縮而非硬切（hard clip），大幅降低尖峰刺耳感。
 *
 * @param {number} amount 限幅強度（0~1，數值越小越早進入飽和）
 * @returns {Float32Array} 曲線取樣值
 */
function buildSoftClipCurve(amount = 0.85) {
    const n = 1024;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    const k = 1 / Math.max(0.05, amount);
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i += 1) {
        const x = (i * 2) / (n - 1) - 1;
        curve[i] = Math.tanh(k * x) / norm;
    }
    return curve;
}

/**
 * 取得音訊 context（僅在使用者互動後建立，避免瀏覽器自動播放限制）。
 * @param {string} [_locale]
 */
export function ensureAudio(_locale = "zh-TW") {
    if (!ctx) {
        const Ctor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
        masterGain = ctx.createGain();
    }
    masterGain.gain.value = volumes.master;

    // B2：母帶鏈路 —— master gain → 動態壓縮 → 軟限幅 → destination
    //
    // 壓縮參數（依 task.md B2 規範）：
    //   threshold = -18 dB, knee = 12, ratio = 4, attack = 0.005, release = 0.18
    if (!compressor) {
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 12;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.18;
    }
    if (!limiter) {
        limiter = ctx.createWaveShaper();
        limiter.curve = /** @type {any} */ (buildSoftClipCurve(0.85));
        limiter.oversample = "2x";
    }

    masterGain.connect(compressor);
    compressor.connect(limiter);
    limiter.connect(ctx.destination);

    for (const name of ["music", "sfx", "voice", "ambience"]) {
        const g = ctx.createGain();
        g.gain.value = volumes[name];
        g.connect(masterGain);
        buses[name] = g;
    }

    if (ctx.state === "suspended") {
        ctx.resume();
    }
    return ctx;
}

/**
 * 取得音訊 context（不建立）。
 * @returns {AudioContext | null}
 */
export function context() {
    return ctx;
}

/**
 * 取得某軌的 gain node。
 * @param {Bus} name
 */
export function bus(name) {
    return buses[name] || null;
}

/**
 * 設定音量。
 * @param {Partial<Volumes>} v
 */
export function setVolumes(v) {
    volumes = { ...volumes, ...v };
    if (masterGain) masterGain.gain.value = volumes.master;
    for (const name of ["music", "sfx", "voice", "ambience"]) {
        const g = buses[name];
        if (g) g.gain.value = volumes[name];
    }
}

/**
 * 取得目前音量。
 * @returns {Volumes}
 */
export function getVolumes() {
    return { ...volumes };
}

/**
 * 側鏈 ducking：音樂在語音播放時暫時衰減。
 *
 * B2：改用 `setTargetAtTime`（時間常數 0.08）做指數逼近，
 * 取代原本的線性 ramp —— 指數曲線在起點與終點的導數皆為 0，
 * 可徹底消除音量瞬間跳變造成的喀噠聲（click noise）。
 *
 * @param {number} ms 衰減持續毫秒
 * @param {number} db 衰減量（負值）
 */
export function duckMusic(ms = 600, db = -12) {
    const g = buses.music;
    if (!g || !ctx) return;
    const now = ctx.currentTime;
    const target = volumes.music * Math.pow(10, db / 20);
    const timeConstant = 0.08;
    g.gain.cancelScheduledValues(now);
    // 平滑衰減到目標音量
    g.gain.setTargetAtTime(target, now, timeConstant);
    // 時間常數同樣以 setTargetAtTime 平滑回復（避免回到原音量時產生喀噠）
    g.gain.setTargetAtTime(volumes.music, now + ms / 1000, timeConstant);
}

/**
 * B2：master duck（整體輸出暫時衰減）。
 *
 * 語音播報或付費牆彈出時使用，可同時壓低所有軌道的總輸出，
 * 避免單一聲源過於突出。
 *
 * @param {boolean} active 是否啟動 duck
 * @param {number} db 衰減量（負值，預設 -9 dB）
 * @returns {void}
 */
export function setMasterDuck(active, db = -9) {
    if (!masterGain || !ctx) return;
    const now = ctx.currentTime;
    const target = active
        ? volumes.master * Math.pow(10, db / 20)
        : volumes.master;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, 0.08);
}

/**
 * B2：取得母帶動態壓縮節點（供視覺化或測試檢查）。
 * @returns {DynamicsCompressorNode | null}
 */
export function masterCompressor() {
    return compressor;
}

/**
 * B2：取得母帶軟限幅節點（供視覺化或測試檢查）。
 * @returns {WaveShaperNode | null}
 */
export function masterLimiter() {
    return limiter;
}
