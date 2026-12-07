/**
 * 木木的桌角恐龍合奏團 — 應用程式進入點。
 *
 * 職責：
 * - 建立全域 `bandApp` 單例（串接 `saveManager`、`i18n`、`bandMixer`、UI 面板）。
 * - 綁定全域 `error` 與 `unhandledrejection`，顯示友善恢復卡（絕不留白屏）。
 * - 支援 `setBarMode(boolean)` 切換全視窗 / 260px 底部窄條模式。
 */

import { initI18n, setLocale, getLocale, onLocaleChange } from "./i18n/i18n.js";
import { loadSave, writeSave } from "./state/save-manager.js";
import { STAGE_SLOTS } from "./data/config.js";
import { getDefaultUnlockedIds, getDinoById } from "./data/dinos.js";
import { BOOST_COST, BOOST_SECONDS } from "./systems/recipe-lure.js";
import { createBandMixer } from "./audio/band-mixer.js";
import { createAudioContext } from "./audio/audio-context.js";
import BootBandScene from "./scenes/BootBandScene.js";
import StageScene from "./scenes/StageScene.js";
import { createBandDock } from "./ui/BandDock.js";
import { createEnvironmentPanel } from "./ui/EnvironmentPanel.js";
import { createCodexModal } from "./ui/CodexModal.js";
import { createPomodoroWidget } from "./ui/PomodoroWidget.js";
import { createAchievementToast } from "./ui/AchievementToast.js";
import { createGameplayWiring } from "./systems/gameplay-wiring.js";
import { createAchievementTracker } from "./systems/achievement-tracker.js";
import { createSteamBridge } from "./platform/steam-bridge.js";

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

    const app = {
        save,
        mixer,
        audioCtx,
        /** @type {any} */
        game: null,
        /** @type {any} */
        dock: null,
        /** @type {any} */
        envPanel: null,
        /** @type {any} */
        codex: null,
        /** @type {any} */
        pomo: null,
        /** @type {any} */
        toasts: null,
        /** @type {any} */
        tracker: null,
        /** @type {any} */
        steam: null,
        barMode: save.barMode === true
    };

    // Steam 橋接層（純瀏覽器模式自動降級為不可用）
    app.steam = createSteamBridge();

    // 成就追蹤器：透過 saveManager 介面橋接至 app.save / app.persist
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
        (achievement) => {
            if (app.toasts && typeof app.toasts.show === "function") {
                app.toasts.show(achievement);
            }
        }
    );

    /**
     * 記錄一項成就統計（安全包裝，失敗不影響遊戲）。
     * @param {string} key
     * @param {number} [amount]
     * @returns {void}
     */
    app.track = (key, amount) => {
        try {
            if (app.tracker) app.tracker.add(key, amount);
        } catch {
            // 統計失敗靜默忽略
        }
    };

    /**
     * 持久化存檔（合併目前狀態）。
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
     * 同步席位到舞台，並把樂團配置寫回存檔（確保重整後 100% 保留）。
     * @returns {void}
     */
    app.syncSlots = () => {
        const stage = app.getStage();
        if (!stage || !app.mixer) return;
        stage.syncSlots(app.mixer.getSlotsState());
        // 把席位配置寫回存檔
        if (app.save) {
            const ids = app.mixer.getSlotsState().map((s) => s.dinoId || null);
            app.save.slots = ids.slice(0, STAGE_SLOTS);
            while (app.save.slots.length < STAGE_SLOTS) app.save.slots.push(null);
            app.persist();
        }
    };

    /**
     * 啟動時還原存檔狀態到 mixer（席位、預設樂團、環境音量）。
     * @returns {void}
     */
    app.restoreFromSave = () => {
        if (!app.mixer || !app.save) return;
        const state = app.save;

        // 套用環境音量（fire / snow / rain）
        try {
            const ambience = app.mixer.getAmbience();
            if (ambience && typeof ambience.setChannelVolume === "function" && state.volumes) {
                ambience.setChannelVolume("fire", state.volumes.fire);
                ambience.setChannelVolume("snow", state.volumes.snow);
                ambience.setChannelVolume("rain", state.volumes.rain);
            }
        } catch {
            // 音量還原失敗不影響樂團
        }

        // 還原席位
        const slots = Array.isArray(state.slots) ? state.slots : [];
        const unlocked = new Set(Array.isArray(state.unlockedDinos) ? state.unlockedDinos : []);
        let restored = 0;
        for (let i = 0; i < STAGE_SLOTS; i++) {
            const id = slots[i];
            if (typeof id === "string" && unlocked.has(id)) {
                app.mixer.assignSlot(i, id);
                restored += 1;
            }
        }

        // 首次進入且席位全空 → 自動預載 3 隻預設解鎖恐龍（beat / bass / melody）
        if (restored === 0) {
            const defaults = getDefaultUnlockedIds();
            const pick = (role) => defaults.find((id) => {
                const dino = getDinoById(id);
                return dino && dino.role === role;
            });
            const preload = [pick("beat"), pick("bass"), pick("melody")].filter(Boolean);
            for (let i = 0; i < preload.length; i++) {
                app.mixer.assignSlot(i, preload[i]);
            }
        }
    };

    /**
     * 撒星粉加速孵蛋（花費 60 星塵，縮短 30 秒引誘等待）。
     * @returns {boolean} 是否成功扣除並加速
     */
    app.spendStardustToBoost = () => {
        try {
            if (!app.save) return false;
            if ((app.save.stardust || 0) < BOOST_COST) return false;
            app.save.stardust -= BOOST_COST;
            const lure = app.wiring && typeof app.wiring.getLure === "function" ? app.wiring.getLure() : null;
            if (lure && typeof lure.boostProgress === "function") {
                lure.boostProgress(BOOST_SECONDS);
            }
            app.persist();
            if (app.pomo && typeof app.pomo.render === "function") app.pomo.render();
            return true;
        } catch {
            return false;
        }
    };

    /**
     * 召喚流星抓拍小挑戰。
     * @returns {void}
     */
    app.summonMeteorShower = () => {
        try {
            if (app.wiring && typeof app.wiring.startStarCatch === "function") {
                app.wiring.startStarCatch();
            }
        } catch {
            // 召喚失敗靜默忽略
        }
    };

    /**
     * 套用匯入的合奏快照。
     * @param {any} snapshot
     * @returns {void}
     */
    app.applyBandSnapshot = (snapshot) => {
        if (!snapshot) return;
        if (app.save) {
            app.save.theme = snapshot.theme;
            app.save.weather = snapshot.weather;
            app.save.prop = snapshot.prop;
            app.save.bpm = snapshot.bpm;
        }
        if (app.mixer) {
            app.mixer.setBpm(snapshot.bpm);
            for (let i = 0; i < snapshot.slots.length; i++) {
                if (snapshot.slots[i]) app.mixer.assignSlot(i, snapshot.slots[i]);
                else app.mixer.clearSlot(i);
            }
        }
        const stage = app.getStage();
        if (stage) {
            stage.setTheme(snapshot.theme);
            stage.setWeather(snapshot.weather);
            stage.setProp(snapshot.prop);
        }
        app.syncSlots();
        app.persist();
    };

    /**
     * 將恐龍送上舞台（填補第一個空位）。
     * @param {string} dinoId
     * @returns {void}
     */
    app.sendDinoToStage = (dinoId) => {
        if (!app.mixer) return;
        const state = app.mixer.getSlotsState();
        let index = state.findIndex((s) => !s.dinoId);
        if (index < 0) index = 0;
        app.mixer.assignSlot(index, dinoId);
        app.syncSlots();
    };

    /**
     * 試聽獨奏（暫時 solo 該恐龍所在席位）。
     * @param {string} dinoId
     * @returns {void}
     */
    app.soloDino = (dinoId) => {
        if (!app.mixer) return;
        const state = app.mixer.getSlotsState();
        const index = state.findIndex((s) => s.dinoId === dinoId);
        if (index < 0) {
            app.sendDinoToStage(dinoId);
            return;
        }
        app.mixer.toggleSoloSlot(index);
        if (app.tracker) app.tracker.add("soloCount", 1);
        app.syncSlots();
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
     * 切換語系。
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
        if (app.envPanel) app.envPanel.render();
        if (app.codex) app.codex.render();
        if (app.pomo) app.pomo.render();
    });

    return app;
}

/**
 * 啟動應用程式。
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

    /**
     * 綁定遊戲循環事件（節拍視覺、食譜引誘、流星抓拍）。
     * @returns {void}
     */
    const wireGameplay = () => {
        try {
            app.wiring = createGameplayWiring(app);
            app.wiring.attach();
        } catch {
            // 玩法接線失敗不影響基礎合奏功能
        }
    };

    // UI 面板（延後到 DOM ready 後建立）
    const buildUi = () => {
        try {
            app.dock = createBandDock(uiRoot, app);
            app.envPanel = createEnvironmentPanel(uiRoot, app);
            app.codex = createCodexModal(uiRoot, app);
            app.pomo = createPomodoroWidget(uiRoot, app);
            app.toasts = createAchievementToast(uiRoot, app);
        } catch {
            // UI 建立失敗不影響遊戲核心（Phaser 舞台仍可玩）
        }
        app.setBarMode(app.barMode);
        wireGameplay();
        // 舞台就緒後還原存檔（席位 / 預設樂團 / 環境音量）
        app.restoreFromSave();
        app.syncSlots();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", buildUi, { once: true });
    } else {
        buildUi();
    }

    // 首次互動解鎖音訊
    const unlockOnce = () => {
        app.mixer.unlock().catch(() => {
            // 解鎖失敗 → 靜默降級
        });
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    app.game.events.once("ready", () => hideErrorCard());
    app.game.events.on("error", () => showErrorCard("遊戲遇到問題，請重新整理再試一次。"));

    // 全域錯誤 → 友善恢復卡
    window.addEventListener("error", () => {
        showErrorCard("發生未預期的問題，請重新整理再試一次。");
    });
    window.addEventListener("unhandledrejection", () => {
        showErrorCard("發生未預期的問題，請重新整理再試一次。");
    });
}

bootstrap();
