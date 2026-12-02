/**
 * G1：`BootScene` —— 星空載入進度條。
 *
 * 目標：
 * - 預載全部場景與精靈貼圖，繪製深藍星空與暖金發光進度條。
 * - **零白屏**：即使所有貼圖載入失敗，仍以程序化星空正常進入標題畫面。
 * - 載完平滑淡入 `TitleScene`。
 */

import { COLOR, SCENE_ART, SPRITES, font } from "../constants.js";

/** 預載的場景背景 key。 */
const SCENE_KEYS = ["christmas", "valley", "ice-age"];

/** 預載的精靈 key。 */
const SPRITE_KEYS = Object.keys(SPRITES);

export default class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: "BootScene" });
    }

    /**
     * @returns {void}
     */
    preload() {
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;

        // ── 深藍星空背景（程序化，零外部素材）──
        this.cameras.main.setBackgroundColor(COLOR.NIGHT);
        this.createStarfield();

        // ── 標題字 ──
        this.add
            .text(cx, cy - 92, "木木與星聲恐龍谷", {
                font: font(34),
                color: "#fdfaf2",
                align: "center"
            })
            .setOrigin(0.5)
            .setAlpha(0.94);

        this.add
            .text(cx, cy - 48, "正在喚醒星星…", {
                font: font(16),
                color: "#a9c4ea"
            })
            .setOrigin(0.5)
            .setName("boot-hint");

        // ── 暖金發光進度條 ──
        const barW = Math.min(420, this.scale.width - 96);
        const barH = 16;

        this.add
            .rectangle(cx, cy + 34, barW + 8, barH + 8, 0xffffff, 0.1)
            .setStrokeStyle(2, 0xf1c40f, 0.55)
            .setOrigin(0.5);

        /** @type {any} */
        this.progressBar = this.add
            .rectangle(cx - barW / 2, cy + 34, 0, barH, COLOR.WARM)
            .setOrigin(0, 0.5);

        // 進度條外框光暈
        this.add
            .rectangle(cx, cy + 34, barW + 8, barH + 8, 0xf1c40f, 0.16)
            .setOrigin(0.5);

        this.add
            .text(cx, cy + 74, "0%", {
                font: font(14),
                color: "#fdfaf2"
            })
            .setOrigin(0.5)
            .setName("boot-percent");

        // ── 預載所有素材 ──
        for (const key of SCENE_KEYS) {
            this.load.image(key, SCENE_ART[key]);
        }
        for (const key of SPRITE_KEYS) {
            this.load.image(key, SPRITES[key]);
        }

        this.load.on("progress", (/** @type {number} */ value) => {
            this.onProgress(value);
        });

        this.load.on("loaderror", (/** @type {any} */ file) => {
            // 單一素材失敗不阻塞整體流程（記錄於 registry 供診斷）
            const registry = this.registry.get("boot-errors") || [];
            registry.push(String(file?.key || "unknown"));
            this.registry.set("boot-errors", registry);
        });
    }

    /**
     * 建立程序化星空（深藍底 + 閃爍星點）。
     * @returns {void}
     */
    createStarfield() {
        const w = this.scale.width;
        const h = this.scale.height;
        // 底部夜色漸層
        this.add
            .rectangle(w / 2, h * 0.72, w, h * 0.56, COLOR.SKY, 0.5)
            .setOrigin(0.5);
        // 星點
        const count = 70;
        for (let i = 0; i < count; i++) {
            const x = Phaser.Math.Between(0, Math.floor(w));
            const y = Phaser.Math.Between(0, Math.floor(h * 0.72));
            const size = Phaser.Math.FloatBetween(1, 3);
            const star = this.add.circle(x, y, size, 0xffffff, Phaser.Math.FloatBetween(0.28, 0.92));
            // 閃爍
            this.tweens.add({
                targets: star,
                alpha: { from: star.alpha, to: star.alpha * 0.28 },
                duration: Phaser.Math.Between(900, 2400),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 1600),
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 更新進度條。
     * @param {number} value 0–1
     * @returns {void}
     */
    onProgress(value) {
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;
        const barW = Math.min(420, this.scale.width - 96);

        this.progressBar.width = Math.max(1, barW * value);
        this.progressBar.setPosition(cx - barW / 2, cy + 34);

        const percent = this.children.getByName("boot-percent");
        if (percent) percent.setText(`${Math.round(value * 100)}%`);

        const hint = this.children.getByName("boot-hint");
        if (hint && value >= 1) hint.setText("星星亮起來了！");
    }

    /**
     * @returns {void}
     */
    create() {
        // 平滑淡入標題畫面
        this.cameras.main.fadeOut(320, 5, 12, 30);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("TitleScene");
        });
    }
}
