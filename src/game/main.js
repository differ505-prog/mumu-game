/**
 * G1：Phaser 3 遊戲進入點。
 *
 * 職責：
 * - 建立 `Phaser.Game`（AUTO renderer、RESIZE scale、arcade physics）。
 * - 註冊 `BootScene`、`TitleScene`、`WorldScene`、`VictoryScene`。
 * - **韌性**：Phaser 建立失敗時顯示 `#game-error` 錯誤恢復卡（可重新整理），
 *   絕不留白屏。
 */

import BootScene from "./scenes/BootScene.js";
import TitleScene from "./scenes/TitleScene.js";
import WorldScene from "./scenes/WorldScene.js";
import VictoryScene from "./scenes/VictoryScene.js";
import { createSoundEngine } from "./audio/sound-engine.js";

/**
 * 顯示錯誤恢復卡。
 * @param {string} [message]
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
        retry.addEventListener("click", () => {
            window.location.reload();
        });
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
 * 啟動遊戲。
 * @returns {void}
 */
function bootstrap() {
    const host = document.getElementById("game-canvas-host");
    if (!host) {
        showErrorCard("找不到遊戲畫面容器，請重新整理。");
        return;
    }

    // Phaser 全域不存在（vendor 未載入）→ 友善錯誤
    if (typeof Phaser === "undefined") {
        showErrorCard("遊戲引擎載入失敗，請檢查網路後重新整理。");
        return;
    }

    /** @type {any} */
    let game = null;

    try {
        game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: "game-canvas-host",
            backgroundColor: "#0a1a3c",
            scale: {
                mode: Phaser.Scale.RESIZE,
                autoCenter: Phaser.Scale.CENTER_BOTH,
                width: "100%",
                height: "100%"
            },
            physics: {
                default: "arcade",
                arcade: {
                    gravity: { y: 0 },
                    debug: false
                }
            },
            render: {
                antialias: true,
                roundPixels: false,
                powerPreference: "high-performance"
            },
            // 關閉 Phaser 內建的 console 輸出
            banner: false,
            audio: { noAudio: true },
            scene: [BootScene, TitleScene, WorldScene, VictoryScene]
        });
    } catch {
        showErrorCard("遊戲啟動時發生問題，請重新整理再試一次。");
        return;
    }

    // 建立音訊引擎單例（由各場景自 registry 取得）
    try {
        game.registry.set("sound", createSoundEngine());
    } catch {
        // 音訊引擎建立失敗不影響遊戲（靜默降級）
    }

    // 首次使用者互動時解鎖音訊
    const unlockOnce = () => {
        try {
            const sound = game.registry.get("sound");
            if (sound) sound.unlock();
        } catch {
            // 忽略
        }
    };
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });

    // 遊戲就緒後隱藏錯誤卡
    game.events.once("ready", () => {
        hideErrorCard();
    });

    // Phaser 內部錯誤 → 顯示友善錯誤卡（不直接崩潰整頁）
    game.events.on("error", () => {
        showErrorCard("遊戲遇到問題，請重新整理再試一次。");
    });

    // 離線提示（Service Worker 未就緒）
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("error", () => {
            const notice = document.getElementById("offline-notice");
            if (notice) notice.hidden = false;
        });
    }

    // 暴露給除錯用（僅存於 window，不輸出 console）
    window.__mumuGame = game;
}

bootstrap();
