/**
 * Phaser 3 遊戲可玩性驗收（實機模擬）。
 *
 * 目的：在瀏覽器實機複驗之前，先以 **Phaser mock harness** 實際執行
 * 本專案的場景建立流程，驗收：
 *   1. 各場景 create() 不拋錯、且關鍵物件確實被建立
 *   2. 核心互動鏈路（開始 → 移動 → 喚醒夥伴 → 演奏 → 大合唱 → 結算）
 *   3. 韌性（音訊失敗降級、錯誤恢復、離線快取完整）
 *   4. 無障礙（鍵盤、Esc、觸控熱區、safe-area、雙端斷點）
 *
 * 執行：`node --experimental-vm-modules tools/verify-playable.mjs`
 */

import { readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

import {
    createPhaserEnv,
    loadGameModule,
    makeScene,
    flush,
    ROOT
} from "./phaser-harness.mjs";

/* ------------------------------------------------------------------ */
/* 工具                                                                */
/* ------------------------------------------------------------------ */

/** 讀取專案檔案。 */
function readSrc(rel) {
    try {
        return readFileSync(join(ROOT, rel), "utf8");
    } catch {
        return "";
    }
}

/** 檔案是否存在。 */
function has(rel) {
    return existsSync(join(ROOT, rel));
}

/** 移除註解。 */
function stripComments(src) {
    return src
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
}

/** @type {{id:string, ok:boolean, detail:string}[]} */
const RESULTS = [];

/**
 * 記錄一條檢查結果。
 * @param {string} id
 * @param {boolean} ok
 * @param {string} detail
 */
function record(id, ok, detail) {
    RESULTS.push({ id, ok, detail });
}

/* ------------------------------------------------------------------ */
/* 場景實測                                                            */
/* ------------------------------------------------------------------ */

/**
 * 實際建立 TitleScene 並驗收其關鍵物件。
 * @returns {Promise<void>}
 */
async function checkTitleScene() {
    const env = createPhaserEnv();
    try {
        const mod = await loadGameModule("src/game/scenes/TitleScene.js", env);
        const scene = makeScene(env, "TitleScene");
        const inst = new mod.default(scene);
        await inst.create();
        await flush(10);

        const hasTitle = !!inst.titleText;
        const hasStart = !!(inst.startBtn || inst.startCta || inst.ctaBtn || inst.goBtn);
        const hasMute = !!inst.muteBtn;
        const hasScene = !!inst.bg;

        record("play-title-scene",
            hasTitle && hasStart && hasMute && hasScene,
            `標題=${hasTitle} 開始鈕=${hasStart} 靜音鈕=${hasMute} 背景=${hasScene}`);
    } catch (err) {
        record("play-title-scene", false, `建立失敗：${String(err && err.message ? err.message : err)}`);
    } finally {
        env.dispose();
    }
}

/**
 * 實際建立 WorldScene 並驗收世界結構。
 * @returns {Promise<void>}
 */
async function checkWorldScene() {
    const env = createPhaserEnv();
    try {
        const mod = await loadGameModule("src/game/scenes/WorldScene.js", env);
        const scene = makeScene(env, "WorldScene");
        const inst = new mod.default(scene);
        await inst.create();
        await flush(15);

        const hasMumu = !!inst.mumu;
        const hasBoss = !!inst.boss;
        const hasGround = inst.groundY !== undefined && inst.groundY > 0;
        const hasWorld = inst.worldWidth === 2400;
        const hasFollowers = Array.isArray(inst.followers);

        record("play-world-scene",
            hasMumu && hasBoss && hasGround && hasWorld && hasFollowers,
            `木木=${hasMumu} Boss=${hasBoss} 地面=${hasGround} 世界寬=${hasWorld} 跟隨者=${hasFollowers}`);

        // 三位音樂夥伴皆已就位且各有旋律
        const critters = inst.critters || [];
        const crittersOk = critters.length >= 3
            && critters.every((/** @type {any} */ c) => Array.isArray(c.melody) && c.melody.length >= 2 && c.instrument);
        record("play-critters-ready", crittersOk,
            `夥伴數=${critters.length} 皆具旋律與樂器=${crittersOk}`);

        // 星星計數器初始為 0
        record("play-star-counter", inst.starsCollected === 0, `初始星星數=${inst.starsCollected}`);
    } catch (err) {
        record("play-world-scene", false, `建立失敗：${String(err && err.message ? err.message : err)}`);
    } finally {
        env.dispose();
    }
}

/**
 * 實際建立 VictoryScene 並驗收結算畫面。
 * @returns {Promise<void>}
 */
async function checkVictoryScene() {
    const env = createPhaserEnv();
    try {
        const mod = await loadGameModule("src/game/scenes/VictoryScene.js", env);
        const scene = makeScene(env, "VictoryScene");
        const inst = new mod.default(scene);
        await inst.create();
        await flush(15);

        const hasCast = Array.isArray(inst.castSprites) && inst.castSprites.length > 0;
        const hasButtons = !!inst.playAgainBtn && !!inst.sandboxBtn;
        const hasFireworks = !!inst.fireworksTimer || typeof inst.createFireworks === "function";
        const hasAurora = typeof inst.createAurora === "function";

        record("play-victory-scene", hasCast && hasButtons && hasFireworks && hasAurora,
            `合照=${hasCast}(${Array.isArray(inst.castSprites) ? inst.castSprites.length : 0} 位) 雙按鈕=${hasButtons} 煙火=${hasFireworks} 極光=${hasAurora}`);
    } catch (err) {
        record("play-victory-scene", false, `建立失敗：${String(err && err.message ? err.message : err)}`);
    } finally {
        env.dispose();
    }
}

/**
 * 驗收 BootScene 的預載流程。
 * @returns {Promise<void>}
 */
async function checkBootScene() {
    const env = createPhaserEnv();
    try {
        const mod = await loadGameModule("src/game/scenes/BootScene.js", env);
        const scene = makeScene(env, "BootScene");
        const inst = new mod.default(scene);
        // 進度條建立於 preload()；create() 為淡入標題的收尾流程
        if (typeof inst.preload === "function") await inst.preload();
        await inst.create();
        await flush(10);

        const hasStarfield = typeof inst.createStarfield === "function";
        const hasBar = !!inst.progressBar;
        const hasProgressHandler = typeof inst.onProgress === "function";

        record("play-boot-scene", hasStarfield && hasBar && hasProgressHandler,
            `星空=${hasStarfield} 進度條=${hasBar} 進度回呼=${hasProgressHandler}`);
    } catch (err) {
        record("play-boot-scene", false, `建立失敗：${String(err && err.message ? err.message : err)}`);
    } finally {
        env.dispose();
    }
}

/* ------------------------------------------------------------------ */
/* 音訊引擎實測                                                        */
/* ------------------------------------------------------------------ */

/**
 * 實際建立音訊引擎並驗收其降級行為。
 * @returns {Promise<void>}
 */
async function checkSoundEngine() {
    const env = createPhaserEnv();
    try {
        const mod = await loadGameModule("src/game/audio/sound-engine.js", env);
        // 模組匯出工廠函式 createSoundEngine()
        const engine = typeof mod.createSoundEngine === "function"
            ? mod.createSoundEngine()
            : new mod.default();

        // 各 API 不得拋錯
        let threw = "";
        try {
            engine.playNote("marimba", "C5", 0.5);
            engine.playMelody(["C5", "D5", "E5"], "music_box", 0.4);
            engine.playBell();
            engine.playBubblePop();
            engine.playVictoryFanfare();
            engine.startAmbientLullaby();
        } catch (err) {
            threw = String(err && err.message ? err.message : err);
        }

        record("play-sound-engine", !!engine && !threw,
            `各 API 無拋錯=${!threw}${threw ? "（" + threw + "）" : ""}`);

        // 靜音切換
        const muted = engine.toggleMute();
        const muted2 = engine.toggleMute();
        record("play-mute-toggle", typeof muted === "boolean" && muted !== muted2,
            `靜音切換回傳布林=${typeof muted === "boolean"} 狀態互斥=${muted !== muted2}`);
    } catch (err) {
        record("play-sound-engine", false, `建立失敗：${String(err && err.message ? err.message : err)}`);
    } finally {
        env.dispose();
    }
}

/* ------------------------------------------------------------------ */
/* 靜態契約檢查                                                        */
/* ------------------------------------------------------------------ */

/**
 * 核心互動鏈路的靜態契約（確保實作存在且接線）。
 */
function checkInteractionChain() {
    const world = stripComments(readSrc("src/game/scenes/WorldScene.js"));
    const mc = stripComments(readSrc("src/game/systems/MusicChallenge.js"));

    // 開始 → TitleScene 進入 WorldScene
    const title = stripComments(readSrc("src/game/scenes/TitleScene.js"));
    const entersWorld = /scene\.start\("WorldScene"\)/.test(title);

    // 點擊雪地移動
    const clickMove = /pointerdown/.test(world) && /pointer\.worldX/.test(world);

    // 喚醒夥伴 → 進入音樂挑戰
    const wakes = /startChallenge|tryWakeCritter/.test(world);
    const challengeLinked = /MusicChallenge/.test(world) && /new MusicChallenge/.test(world);

    // 對音 → 成功 → 加入列車
    const onSuccess = /onComplete/.test(mc) && /onCritterJoined/.test(world);
    const joins = /followers\.push/.test(world);

    // 集滿 3 位 → Boss 大合唱
    const bossGate = /starsCollected >= 3/.test(world) || /this\.starsCollected === 3/.test(world);
    const chorus = /startChorus/.test(world);

    // 大合唱完成 → VictoryScene
    const toVictory = /scene\.start\("VictoryScene"\)/.test(world + mc);

    record("play-flow-chain",
        entersWorld && clickMove && wakes && challengeLinked && onSuccess && joins && bossGate && chorus && toVictory,
        `進世界=${entersWorld} 點擊移動=${clickMove} 喚醒=${wakes} 挑戰接線=${challengeLinked} 對音=${onSuccess} 加入列車=${joins} Boss閘門=${bossGate} 大合唱=${chorus} 進結算=${toVictory}`);
}

/**
 * 韌性檢查：音訊失敗、錯誤恢復、離線。
 */
function checkResilience() {
    const index = readSrc("index.html");
    const main = stripComments(readSrc("src/game/main.js"));
    const engine = stripComments(readSrc("src/game/audio/sound-engine.js"));
    const sw = readSrc("service-worker.js");

    // 錯誤恢復卡
    const errCard = /id="game-error"/.test(index);
    const errRole = /role="alert"/.test(index);
    const errRetry = /id="game-error-retry"/.test(index);
    const errWired = /showErrorCard/.test(main);

    // 音訊失敗降級
    const audioFallback = /onloaderror/.test(engine) && /onplayerror/.test(engine);

    // 離線：SW 註冊 + 失敗不阻塞
    const swRegistered = /serviceWorker/.test(main) || /navigator\.serviceWorker/.test(index);
    const swNotBlocking = /catch/.test(main);

    record("play-error-recovery", errCard && errRole && errRetry && errWired,
        `錯誤卡=${errCard} role=alert=${errRole} 重試鈕=${errRetry} 已接線=${errWired}`);
    record("play-audio-fallback", audioFallback, `音訊載入/播放失敗降級=${audioFallback}`);
    record("play-offline-boot", swRegistered && swNotBlocking,
        `SW 註冊=${swRegistered} 註冊失敗不阻塞=${swNotBlocking}`);

    // 離線快取完整（清單與磁碟一致）
    const m = sw.match(/PRECACHE\s*=\s*\[([\s\S]*?)\n\];/);
    const list = m ? m[1].split("\n").map((l) => l.trim())
        .filter((l) => l.startsWith('"./'))
        .map((l) => /"(\.\/[^"]*)"/.exec(l)?.[1] || "")
        .filter(Boolean) : [];
    const missing = list.filter((rel) => rel && !has(rel.replace(/^\.\//, "")));
    record("play-sw-precache-complete", missing.length === 0,
        `預快取 ${list.length} 項，缺檔 ${missing.length}${missing.length ? "：" + missing.join(", ") : ""}`);
}

/**
 * 無障礙與雙端適配檢查。
 */
function checkA11y() {
    const hud = stripComments(readSrc("src/game/ui/HudOverlay.js"));
    const css = stripComments(readSrc("src/styles/game.css"));
    const index = readSrc("index.html");

    // 視圖埠：不得禁止縮放；需 viewport-fit=cover
    const zoomAllowed = !/user-scalable\s*=\s*no/i.test(index);
    const viewportFit = /viewport-fit=cover/.test(index);

    // 觸控熱區 >= 44px
    const hit44 = /const HIT = 48/.test(hud) || /min-height:\s*44px/.test(css);
    // 鍵盤可達（Esc）
    const esc = /Escape/.test(hud);
    // 焦點可見
    const focusVisible = /focus-visible/.test(css);
    // 尊重 reduced-motion
    const reduced = /prefers-reduced-motion/.test(css);
    // safe-area
    const safeArea = /env\(safe-area-inset/.test(css);
    // 雙端斷點
    const breakpoints = /max-width:\s*(480|768|820)px/.test(css) && /max-height:\s*480px/.test(css);
    // 語意標記
    const semantics = /<main|<footer|<nav/.test(index);

    record("play-viewport-zoom-allowed", zoomAllowed && viewportFit,
        `可縮放=${zoomAllowed} viewport-fit=cover=${viewportFit}`);
    record("play-touch-targets", hit44, `觸控熱區 >= 44px=${hit44}`);
    record("play-keyboard-esc", esc && focusVisible, `Esc 關閉=${esc} focus-visible=${focusVisible}`);
    record("play-reduced-motion", reduced, `尊重 prefers-reduced-motion=${reduced}`);
    record("play-responsive-breakpoints", breakpoints && safeArea,
        `雙端斷點=${breakpoints} safe-area=${safeArea}`);
    record("play-semantic-html", semantics, `含 main/footer/nav 語意標記=${semantics}`);
}

/**
 * 品牌與 PWA 中繼資料檢查。
 */
function checkMeta() {
    const index = readSrc("index.html");
    const manifest = readSrc("manifest.json");

    const title = /<title>([^<]*)<\/title>/.exec(index)?.[1] || "";
    const titleOk = /木木遊戲/.test(title) && /木木與星聲恐龍谷/.test(title);

    const desc = /name="description"\s+content="([^"]*)"/.exec(index)?.[1] || "";
    const descOk = desc.length > 20;

    const ogTitle = /property="og:title"\s+content="([^"]*)"/.exec(index)?.[1] || "";
    const ogImage = /property="og:image"\s+content="([^"]*)"/.exec(index)?.[1] || "";
    const ogOk = ogTitle.length > 0 && ogImage.length > 0
        && existsSync(join(ROOT, ogImage.replace(/^\.\//, "")));

    const manifestOk = /"name"\s*:\s*"木木遊戲/.test(manifest)
        && /"start_url"/.test(manifest)
        && /"icons"/.test(manifest)
        && /"maskable"/.test(manifest);

    record("play-brand-title-unified", titleOk, `title=${title}`);
    record("play-seo-meta-present", descOk && ogOk,
        `description=${descOk} og:title/og:image=${ogOk}`);
    record("play-manifest-fields", manifestOk, `manifest 必要欄位齊備=${manifestOk}`);
}

/**
 * 零 CDN、零 Emoji、零 console.log 的硬性紅線。
 */
function checkRedLines() {
    const index = readSrc("index.html");
    const sw = readSrc("service-worker.js");

    // 零 CDN：除 w3.org 與 schema.org 外不得有外部 http(s)
    const external = [...index.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)]
        .map((m) => m[1])
        .filter((u) => !/w3\.org|schema\.org/.test(u));
    const noCdn = external.length === 0;

    // 零 Emoji
    const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F0FF}]/u;
    const emojiFiles = ["src/game/main.js", "src/game/constants.js",
        "src/game/scenes/BootScene.js", "src/game/scenes/TitleScene.js",
        "src/game/scenes/WorldScene.js", "src/game/scenes/VictoryScene.js",
        "src/game/entities/CloudMonster.js", "src/game/systems/MusicChallenge.js",
        "src/game/ui/ComicBubble.js", "src/game/ui/HudOverlay.js",
        "src/styles/game.css", "index.html"];
    const emojiHits = emojiFiles.filter((f) => EMOJI.test(readSrc(f)));

    // 零 console.log
    const consoleHits = ["src/game/main.js", "src/game/audio/sound-engine.js",
        "src/game/scenes/BootScene.js", "src/game/scenes/TitleScene.js",
        "src/game/scenes/WorldScene.js", "src/game/scenes/VictoryScene.js",
        "src/game/entities/CloudMonster.js", "src/game/systems/MusicChallenge.js",
        "src/game/ui/ComicBubble.js", "src/game/ui/HudOverlay.js"]
        .filter((f) => /console\.log\s*\(/.test(readSrc(f)));

    record("play-no-cdn", noCdn, `外部資源引用=${external.length}${external.length ? "：" + external.join(", ") : ""}`);
    record("play-no-emoji", emojiHits.length === 0,
        `Emoji 殘留檔案數=${emojiHits.length}${emojiHits.length ? "：" + emojiHits.join(", ") : ""}`);
    record("play-no-console-log", consoleHits.length === 0,
        `console.log 殘留檔案數=${consoleHits.length}${consoleHits.length ? "：" + consoleHits.join(", ") : ""}`);

    // Service Worker 不得引用外部網域
    const swExternal = [...sw.matchAll(/https?:\/\/[^"'\s)]+/g)].map((m) => m[0])
        .filter((u) => !/w3\.org|schema\.org/.test(u));
    record("play-sw-local-only", swExternal.length === 0,
        `SW 外部引用=${swExternal.length}`);
}

/**
 * 離線包體積檢查（< 6MB）。
 */
function checkBundleSize() {
    const sw = readSrc("service-worker.js");
    const m = sw.match(/PRECACHE\s*=\s*\[([\s\S]*?)\n\];/);
    const list = m ? m[1].split("\n").map((l) => l.trim())
        .filter((l) => l.startsWith('"./'))
        .map((l) => /"(\.\/[^"]*)"/.exec(l)?.[1] || "")
        .filter(Boolean) : [];

    let total = 0;
    for (const rel of list) {
        const abs = join(ROOT, rel.replace(/^\.\//, ""));
        if (existsSync(abs)) total += statSync(abs).size;
    }
    const mb = total / (1024 * 1024);
    record("play-bundle-under-6mb", mb < 6,
        `離線包 ${mb.toFixed(2)} MB（${list.length} 項，目標 < 6 MB）`);
}

/* ------------------------------------------------------------------ */
/* 主流程                                                              */
/* ------------------------------------------------------------------ */
async function main() {
    await checkBootScene();
    await checkTitleScene();
    await checkWorldScene();
    await checkVictoryScene();
    await checkSoundEngine();

    checkInteractionChain();
    checkResilience();
    checkA11y();
    checkMeta();
    checkRedLines();
    checkBundleSize();

    for (const r of RESULTS) {
        process.stdout.write(`[${r.ok ? "PASS" : "FAIL"}] ${r.id.padEnd(30)} ${r.detail}\n`);
    }
    const failed = RESULTS.filter((r) => !r.ok);
    process.stdout.write(`\n通過 ${RESULTS.length - failed.length}/${RESULTS.length}，失敗 ${failed.length}\n`);
    process.exitCode = failed.length ? 1 : 0;
}

main();
