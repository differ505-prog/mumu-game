/**
 * 木木恐龍玩具音樂屋（Mumu's Dino Music Toybox）— 學齡前零文字應用程式進入點。
 *
 * 職責：
 * - 建立全域 `bandApp` 單例（串接 `saveManager`、`i18n`、`bandMixer`、`toySfx`、`gamepadCursor`）。
 * - 掛載零文字學齡前介面：`ToyDock`、`WorldToysBar`、`ParentGate`（長按 3 秒鎖）、`StickerBookModal`。
 * - 首次啟動自動放上 3 隻新手恐龍（含 1 隻站中央金色聚光燈位），首次點擊即解鎖音訊並開奏。
 * - 全域錯誤與 `unhandledrejection` 顯示友善恢復卡，絕不留白屏。
 */

import { initI18n, setLocale, getLocale, onLocaleChange } from "./i18n/i18n.js";
import { createDefaultSave, loadSave, writeSave } from "./state/save-manager.js";
import { createBandMixer } from "./audio/band-mixer.js";
import { createAudioContext } from "./audio/audio-context.js";
import { createToySfx } from "./audio/toy-sfx.js";
import BootBandScene from "./scenes/BootBandScene.js";
import StageScene from "./scenes/StageScene.js";
import { createToyDock } from "./ui/ToyDock.js";
import { createWorldToysBar } from "./ui/WorldToysBar.js";
import { createParentGate } from "./ui/ParentGate.js";
import { createStickerBookModal } from "./ui/StickerBookModal.js";
import { createGameplayWiring } from "./systems/gameplay-wiring.js";
import { createAchievementTracker } from "./systems/achievement-tracker.js";
import { createGamepadCursor } from "./systems/gamepad-cursor.js";
import { createSteamBridge } from "./platform/steam-bridge.js";
import { getDinoById } from "./data/dinos.js";
import { STAGE_SLOTS } from "./data/config.js";

/**
 * 顯示錯誤恢復卡。
 * @param {string} message
 * @returns {void}
 */
function showErrorCard(message) {
    const card = document.getElementById("game-error");
    const text = document.getElementById("game-error-text");
    const retry = document.getElementById("game-error-retry");
    if (text && message) text.textContent = message;
    if (card) card.hidden = false;
    if (retry && !retry.dataset.bound) {
        retry.dataset.bound = "1";
        retry.addEventListener("click", () => window.location.reload());
    }
}

/**
 * 隱藏錯誤恢復卡。
 * @returns {void}
 */
function hideErrorCard() {
    const card = document.getElementById("game-error");
    if (card) card.hidden = true;
}

/**
 * 建立 `bandApp` 單例。
 * @returns {any}
 */
function createBandApp() {
    const save = loadSave();
    initI18n(save.locale);

    const audioCtx = createAudioContext();
    const mixer = createBandMixer({
        audioCtx,
        bpm: save.bpm,
        masterVolume: save.volumes.master,
        musicVolume: save.volumes.music
    });
    const toySfx = createToySfx(audioCtx, null);

    const app = {
        save,
        mixer,
        toySfx,
        audioCtx,
        /** @type {any} */
        game: null,
        /** @type {any} */
        dock: null,
        /** @type {any} */
        worldToys: null,
        /** @type {any} */
        parentGate: null,
        /** @type {any} */
        stickerBook: null,
        /** @type {any} */
        gamepad: null,
        /** @type {any} */
        wiring: null,
        /** @type {any} */
        tracker: null,
        /** @type {any} */
        steam: null,
        barMode: save.barMode === true
    };

    // Steam 橋接層（純瀏覽器模式自動靜默降級）
    app.steam = createSteamBridge();

    // 成就追蹤器（背景寫入存檔與 Steamworks，不在學齡前主畫面彈文字條）
    app.tracker = createAchievementTracker(
        {
            get state() {
                return app.save;
            },
            persist: () => {
                app.persist();
            }
        },
        app.steam,
        () => {}
    );

    /**
     * 記錄成就統計。
     * @param {string} key
     * @param {number} [amount]
     * @returns {void}
     */
    app.track = (key, amount) => {
        try {
            if (app.tracker) app.tracker.add(key, amount);
        } catch {
            // 忽略
        }
    };

    /**
     * 持久化存檔。
     * @returns {void}
     */
    app.persist = () => {
        app.save = writeSave(app.save);
    };

    /**
     * 取得舞台場景。
     * @returns {any|null}
     */
    app.getStage = () => {
        if (!app.game) return null;
        const stage = app.game.scene.getScene("StageScene");
        return stage && stage.scene ? stage : null;
    };

    /**
     * 同步席位到舞台並寫回存檔。
     * @returns {void}
     */
    app.syncSlots = () => {
        if (!app.mixer) return;
        const slotsState = app.mixer.getSlotsState();
        if (app.save) {
            app.save.slots = slotsState.map((s) => s.dinoId || null);
            app.persist();
        }
        const stage = app.getStage();
        if (stage && typeof stage.syncSlots === "function") {
            stage.syncSlots(slotsState);
        }
    };

    /**
     * 啟動還原存檔（若全空則擺上 3 隻新手恐龍，含中央聚光燈位 Slot 2）。
     * @returns {void}
     */
    app.restoreFromSave = () => {
        if (!app.save || !app.mixer) return;
        const slots = Array.isArray(app.save.slots) ? app.save.slots : [];
        const hasAny = slots.some((id) => typeof id === "string" && getDinoById(id));

        if (hasAny) {
            for (let i = 0; i < STAGE_SLOTS; i++) {
                const id = slots[i];
                if (typeof id === "string" && getDinoById(id)) {
                    app.mixer.assignSlot(i, id);
                } else {
                    app.mixer.clearSlot(i);
                }
            }
        } else {
            // 首次啟動：2 隻不同聲部恐龍在 Slot 0/1，刻意留空中央聚光位 Slot 2 給引導小手
            const unlocked = Array.isArray(app.save.unlockedDinos) ? app.save.unlockedDinos : [];
            const beat = unlocked.find((id) => getDinoById(id)?.role === "beat") || unlocked[0];
            const bass = unlocked.find((id) => getDinoById(id)?.role === "bass" && id !== beat) || unlocked[1];
            if (beat) app.mixer.assignSlot(0, beat);
            if (bass) app.mixer.assignSlot(1, bass);
        }

        const v = app.save.volumes || {};
        if (typeof app.mixer.setMasterVolume === "function") app.mixer.setMasterVolume(v.master ?? 0.8);
        if (typeof app.mixer.setMusicVolume === "function") app.mixer.setMusicVolume(v.music ?? 0.85);
        const amb = typeof app.mixer.getAmbience === "function" ? app.mixer.getAmbience() : null;
        if (amb && typeof amb.setChannelVolume === "function") {
            amb.setChannelVolume("fire", v.fire ?? 0.45);
            amb.setChannelVolume("snow", v.snow ?? 0.35);
            amb.setChannelVolume("rain", v.rain ?? 0.25);
        }
    };

    /**
     * 召喚大流星雨（學齡前寬鬆接星）。
     * @returns {void}
     */
    app.summonMeteorShower = () => {
        try {
            if (app.wiring && typeof app.wiring.startStarCatch === "function") {
                app.wiring.startStarCatch();
            }
        } catch {
            // 忽略
        }
    };

    /**
     * 將恐龍送上舞台（優先補進空席或中央聚光燈）。
     * @param {string} dinoId
     * @returns {void}
     */
    app.sendDinoToStage = (dinoId) => {
        if (!app.mixer) return;
        const state = app.mixer.getSlotsState();
        let index = state.findIndex((s) => !s.dinoId);
        if (index < 0) index = 2;
        app.mixer.assignSlot(index, dinoId);
        app.syncSlots();
    };

    /**
     * 重設全部遊戲進度（由家長專區二次確認呼叫）。
     * @returns {void}
     */
    app.resetProgress = () => {
        const fresh = createDefaultSave();
        fresh.locale = getLocale();
        app.save = writeSave(fresh);
        for (let i = 0; i < STAGE_SLOTS; i++) app.mixer.clearSlot(i);
        app.restoreFromSave();
        const stage = app.getStage();
        if (stage) {
            stage.setTheme(app.save.theme);
            stage.setWeather(app.save.weather);
            stage.setProp(app.save.prop);
        }
        app.syncSlots();
        try {
            if (typeof localStorage !== "undefined") localStorage.removeItem("mumu_toybox_onboarded_v1");
            if (stage && typeof stage.showOnboardingHand === "function") stage.showOnboardingHand();
        } catch {
            // 忽略
        }
        if (app.dock) app.dock.render();
        if (app.worldToys) app.worldToys.render();
        if (app.stickerBook) app.stickerBook.render();
    };

    /**
     * 切換底部窄條模式。
     * @param {boolean} enabled
     * @returns {void}
     */
    app.setBarMode = (enabled) => {
        app.barMode = enabled === true;
        document.body.classList.toggle("bar-mode", app.barMode);
        app.save.barMode = app.barMode;
        const stage = app.game ? app.game.scene.getScene("StageScene") : null;
        if (stage && typeof stage.setBarMode === "function") stage.setBarMode(app.barMode);
        app.persist();
        if (window.mumuDesktop && typeof window.mumuDesktop.setBarMode === "function") {
            window.mumuDesktop.setBarMode(app.barMode);
        }
    };

    /**
     * 從貼紙冊重看已解鎖的派對安可秀。
     * @param {number} count 6 / 12 / 18 / 24
     * @returns {void}
     */
    app.replayMilestone = (count) => {
        const stage = app.getStage();
        if (!stage || typeof stage.replayMilestone !== "function") return;
        stage.replayMilestone(count);
    };

    /**
     * 切換語系（僅影響家長專區與 aria-label）。
     * @param {string} locale
     * @returns {void}
     */
    app.changeLocale = (locale) => {
        if (!setLocale(locale)) return;
        app.save.locale = getLocale();
        app.persist();
    };

    onLocaleChange(() => {
        if (app.dock) app.dock.render();
        if (app.worldToys) app.worldToys.render();
        if (app.parentGate) app.parentGate.render();
        if (app.stickerBook) app.stickerBook.render();
    });

    return app;
}

/**
 * 啟動學齡前恐龍音樂玩具屋。
 * @returns {void}
 */
function bootstrap() {
    const host = document.getElementById("band-game-host");
    const uiRoot = document.getElementById("band-ui-root");
    if (!host || !uiRoot) {
        showErrorCard("找不到遊戲畫面容器，請重新整理。");
        return;
    }
    if (typeof Phaser === "undefined") {
        showErrorCard("遊戲引擎載入失敗，請重新整理再試一次。");
        return;
    }

    document.body.classList.add("band-app");

    /** @type {any} */
    const app = createBandApp();
    window.bandApp = app;

    try {
        app.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: "band-game-host",
            backgroundColor: "#0c1c3e",
            transparent: true,
            scale: {
                mode: Phaser.Scale.RESIZE,
                autoCenter: Phaser.Scale.CENTER_BOTH,
                width: "100%",
                height: "100%"
            },
            render: { antialias: true, roundPixels: false, powerPreference: "high-performance" },
            banner: false,
            audio: { noAudio: true },
            scene: [BootBandScene, StageScene]
        });
    } catch {
        showErrorCard("遊戲啟動時發生問題，請重新整理再試一次。");
        return;
    }

    const wireGameplay = () => {
        try {
            app.wiring = createGameplayWiring(app);
            app.wiring.attach();
        } catch {
            // 玩法接線失敗不影響基礎合奏
        }
    };

    const buildUi = () => {
        try {
            app.onDockModeChange = (mode) => {
                const stage = app.getStage();
                if (stage && typeof stage.setHatTargetMode === "function") {
                    stage.setHatTargetMode(mode === "hats");
                }
            };
            app.dock = createToyDock(uiRoot, app);
            app.worldToys = createWorldToysBar(uiRoot, app);
            app.worldBar = app.worldToys;
            app.parentGate = createParentGate(uiRoot, app);
            app.stickerBook = createStickerBookModal(uiRoot, app);
            app.gamepad = createGamepadCursor({
                onA: () => {
                    // A 鍵模擬點擊（由 gamepad-cursor 派發），此處補上彈跳音效
                    app.toySfx.boing();
                },
                onX: () => {
                    const unlocked = app.save && Array.isArray(app.save.unlockedDinos) ? app.save.unlockedDinos : [];
                    app.mixer.shuffleBand(unlocked);
                    if (!app.mixer.isPlaying()) app.mixer.start();
                    app.syncSlots();
                    if (app.dock) app.dock.render();
                    app.toySfx.boing();
                },
                onY: () => app.summonMeteorShower()
            });
            app.gamepad.start();
        } catch {
            // UI 建立失敗不影響舞台
        }
        app.setBarMode(app.barMode);
        wireGameplay();
        app.restoreFromSave();
        app.syncSlots();

        // 首次進場 3 秒無字引導小手（之後不再打擾）
        try {
            const onboarded = typeof localStorage !== "undefined" && localStorage.getItem("mumu_toybox_onboarded_v1") === "1";
            const stage = app.getStage();
            if (!onboarded && stage && typeof stage.showOnboardingHand === "function") {
                stage.showOnboardingHand();
                const dismiss = () => {
                    if (app.getStage()) app.getStage().dismissOnboardingHand();
                    window.removeEventListener("pointerdown", dismiss);
                    window.removeEventListener("keydown", dismiss);
                };
                window.addEventListener("pointerdown", dismiss, { once: true });
                window.addEventListener("keydown", dismiss, { once: true });
            }
        } catch {
            // 引導失敗不影響遊戲
        }
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", buildUi, { once: true });
    } else {
        buildUi();
    }

    // 首次互動解鎖音訊並立即開奏（4 歲小孩一碰畫面就有音樂！延遲重繪托盤避免 pointerdown 吞掉首次 click）
    const unlockOnce = () => {
        app.mixer.unlock().catch(() => {});
        // Cold Open 正在播 → 先解鎖音訊但不開奏，等 onDone 再啟動合奏，避免兩段配樂撞車
        const stage = typeof app.getStage === "function" ? app.getStage() : null;
        if (stage && stage.coldOpen) return;
        if (!app.mixer.isPlaying()) {
            app.mixer.start();
            setTimeout(() => {
                if (app.dock) app.dock.render();
            }, 0);
        }
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    app.game.events.once("ready", () => hideErrorCard());
    app.game.events.on("error", () => showErrorCard("遊戲遇到問題，請重新整理再試一次。"));

    window.addEventListener("error", () => {
        showErrorCard("發生未預期的問題，請重新整理再試一次。");
    });
    window.addEventListener("unhandledrejection", () => {
        showErrorCard("發生未預期的問題，請重新整理再試一次。");
    });
}

bootstrap();
