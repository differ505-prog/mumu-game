/**
 * 音訊單元測試（Node 環境 + Mock AudioContext）。
 *
 * 驗證：
 * 1. 槽位排隊對拍進場（queued → active 於下一小節）
 * 2. Solo / Mute 邏輯
 * 3. Shuffle 聲部平衡（必含 beat / bass / melody）
 * 4. BPM 邊界值夾緊
 *
 * 執行：`node tools/test-band-audio.mjs`
 */

let passed = 0;
let failed = 0;

/**
 * 斷言。
 * @param {boolean} cond
 * @param {string} label
 * @returns {void}
 */
function assert(cond, label) {
    if (cond) {
        passed++;
        process.stdout.write("  [PASS] " + label + "\n");
    } else {
        failed++;
        process.stdout.write("  [FAIL] " + label + "\n");
    }
}

/**
 * Mock AudioContext（僅實作本專案使用到的 API）。
 */
class MockAudioContext {
    constructor() {
        this.currentTime = 0;
        this.sampleRate = 44100;
        this.destination = { name: "destination" };
        this.state = "running";
    }
    createGain() {
        return {
            gain: {
                value: 1,
                setValueAtTime() {},
                linearRampToValueAtTime() {},
                exponentialRampToValueAtTime() {},
                setTargetAtTime() {}
            },
            connect() {},
            disconnect() {}
        };
    }
    createBiquadFilter() {
        return { type: "", frequency: { value: 0, exponentialRampToValueAtTime() {} }, gain: { value: 0 }, Q: { value: 0 }, connect() {}, disconnect() {} };
    }
    createDynamicsCompressor() {
        return { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connect() {}, disconnect() {} };
    }
    createOscillator() {
        return { type: "", frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
    createBufferSource() {
        return { buffer: null, loop: false, connect() {}, start() {}, stop() {} };
    }
    createBuffer(channels, length) {
        const data = new Float32Array(length);
        return { getChannelData: () => data, length };
    }
    async decodeAudioData() {
        return this.createBuffer(1, 1024);
    }
    async resume() {
        this.state = "running";
    }
}

const { createBandMixer } = await import("../src/band/audio/band-mixer.js");
const { DINOS, getDefaultUnlockedIds } = await import("../src/band/data/dinos.js");

process.stdout.write("\n=== 木木合奏團 — 音訊單元測試 ===\n\n");

// ── 1. 槽位排隊對拍進場 ──
process.stdout.write("[1] 槽位排隊對拍進場\n");
{
    const mixer = createBandMixer({ audioCtx: new MockAudioContext() });
    assert(mixer.assignSlot(0, "mumu-marimba"), "assignSlot 接受合法恐龍 id");
    assert(mixer.getSlotsState()[0].status === "active", "未播放時直接為 active");

    mixer.start();
    assert(mixer.isPlaying(), "start() 後處於播放狀態");

    mixer.assignSlot(1, "mumu-drum");
    assert(mixer.getSlotsState()[1].status === "queued", "播放中新增的槽位為 queued");
    assert(mixer.getSlotsState()[0].status === "active", "既有槽位維持 active");

    // 等待跨過一個小節（4 步），queued → active
    await new Promise((r) => setTimeout(r, 1600));
    assert(mixer.getSlotsState()[1].status === "active", "下一小節後 queued 轉為 active");
    mixer.destroy();
}

// ── 2. Solo / Mute 邏輯 ──
process.stdout.write("\n[2] Solo / Mute 邏輯\n");
{
    const mixer = createBandMixer({ audioCtx: new MockAudioContext() });
    mixer.assignSlot(0, "mumu-marimba");
    mixer.assignSlot(1, "mumu-drum");
    mixer.assignSlot(2, "pocket-bass");

    assert(mixer.toggleMuteSlot(0) === true, "toggleMuteSlot 回傳 true（已靜音）");
    assert(mixer.getSlotsState()[0].muted === true, "槽位 0 進入靜音");
    assert(mixer.toggleMuteSlot(0) === false, "toggleMuteSlot 回傳 false（已取消靜音）");

    assert(mixer.toggleSoloSlot(1) === true, "toggleSoloSlot 開啟 Solo");
    assert(mixer.toggleSoloSlot(1) === false, "toggleSoloSlot 關閉 Solo");
    assert(mixer.toggleSoloSlot(2) === true, "可切換 Solo 到其他槽位");
    mixer.destroy();
}

// ── 3. Shuffle 聲部平衡 ──
process.stdout.write("\n[3] Shuffle 聲部平衡\n");
{
    const mixer = createBandMixer({ audioCtx: new MockAudioContext() });
    const unlocked = DINOS.map((d) => d.id);
    for (let round = 0; round < 20; round++) {
        mixer.shuffleBand(unlocked);
        const state = mixer.getSlotsState();
        const roles = new Set();
        let count = 0;
        for (const s of state) {
            if (s.dinoId) {
                count++;
                roles.add(DINOS.find((d) => d.id === s.dinoId).role);
            }
        }
        if (count < 4 || count > 5) {
            assert(false, "round " + round + " 樂手數量為 " + count + "（應為 4–5）");
            break;
        }
        if (!roles.has("beat") || !roles.has("bass") || !roles.has("melody")) {
            assert(false, "round " + round + " 缺少必要聲部：" + Array.from(roles).join(","));
            break;
        }
        if (round === 19) {
            assert(true, "20 輪 Shuffle 皆為 4–5 隻且含 beat/bass/melody");
        }
    }
    mixer.destroy();
}

// ── 4. BPM 邊界夾緊 ──
process.stdout.write("\n[4] BPM 邊界值夾緊\n");
{
    const mixer = createBandMixer({ audioCtx: new MockAudioContext() });
    assert(mixer.setBpm(10) === 75, "低於下限 → 夾至 75");
    assert(mixer.setBpm(999) === 110, "高於上限 → 夾至 110");
    assert(mixer.setBpm(92) === 92, "合法值原樣保留");
    assert(mixer.setBpm(Number.NaN) === 92, "非法值維持原值");
    mixer.destroy();
}

// ── 5. 資料完整性回歸 ──
process.stdout.write("\n[5] 資料完整性回歸\n");
{
    assert(DINOS.length === 24, "24 隻恐龍");
    assert(getDefaultUnlockedIds().length === 3, "3 隻預設解鎖");
    assert(DINOS.every((d) => d.pattern.length === 16), "所有 pattern 長度為 16");
    const roles = new Set(DINOS.map((d) => d.role));
    assert(roles.size === 5, "覆蓋 5 種聲部");
}

process.stdout.write("\n=== 結果：" + passed + " passed / " + failed + " failed ===\n");
if (failed > 0) process.exit(1);
