/**
 * `BootBandScene` —— 星空載入畫面。
 *
 * 預載 3 張生態背景（christmas / valley / ice-age），顯示暖金星空進度條，
 * 載完平順淡入 `StageScene`。
 */

import { THEMES } from "../data/config.js";

export default class BootBandScene extends Phaser.Scene {
    constructor() {
        super({ key: "BootBandScene" });
    }

    /**
     * @returns {void}
     */
    preload() {
        const cx = this.scale.width / 2;
        const cy = this.scale.height / 2;

        this.cameras.main.setBackgroundColor(0x0c1c3e);
        this.createStarfield();

        // 零文字載入畫面：發光蛋脈衝動畫
        const eggGlow = this.add.circle(cx, cy - 40, 54, 0xfff3b0, 0.16);
        const egg = this.add.ellipse(cx, cy - 40, 56, 70, 0xfff0c2).setStrokeStyle(3, 0x2d1e15, 0.9);
        this.add.ellipse(cx - 9, cy - 54, 12, 18, 0xffffff, 0.7);
        this.tweens.add({
            targets: [egg, eggGlow],
            scaleX: { from: 0.94, to: 1.06 },
            scaleY: { from: 1.06, to: 0.94 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
        this.tweens.add({
            targets: eggGlow,
            alpha: { from: 0.1, to: 0.32 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        const barW = Math.min(420, Math.max(180, this.scale.width - 96));
        const barH = 16;

        this.add.rectangle(cx, cy + 34, barW + 8, barH + 8, 0xffffff, 0.08).setStrokeStyle(2, 0xf1c40f, 0.5).setOrigin(0.5);

        /** @type {any} */
        this.progressBar = this.add.rectangle(cx - barW / 2, cy + 34, 1, barH, 0xf1c40f).setOrigin(0, 0.5);
        this.add.rectangle(cx, cy + 34, barW + 8, barH + 8, 0xf1c40f, 0.14).setOrigin(0.5);

        // 進度星點列（取代百分比文字）
        /** @type {any[]} */
        this.progressStars = [];
        const starCount = 9;
        for (let i = 0; i < starCount; i++) {
            const star = this.add.star(cx - ((starCount - 1) * 18) / 2 + i * 18, cy + 74, 5, 3, 7, 0xfff3b0, 0.28);
            this.progressStars.push(star);
        }

        for (const theme of Object.values(THEMES)) {
            this.load.image("theme:" + theme.id, theme.background);
        }

        this.load.on("progress", (/** @type {number} */ value) => this.onProgress(value));
        this.load.on("loaderror", () => {
            // 單張背景失敗不阻塞（改以程序化星空進場）
        });
    }

    /**
     * 程序化星空。
     * @returns {void}
     */
    createStarfield() {
        const w = this.scale.width;
        const h = this.scale.height;
        const count = Math.min(90, Math.floor((w * h) / 9000));
        for (let i = 0; i < count; i++) {
            const x = Phaser.Math.Between(0, Math.floor(w));
            const y = Phaser.Math.Between(0, Math.floor(h * 0.75));
            const size = Phaser.Math.FloatBetween(1, 3);
            const star = this.add.circle(x, y, size, 0xffffff, Phaser.Math.FloatBetween(0.25, 0.9));
            this.tweens.add({
                targets: star,
                alpha: { from: star.alpha, to: star.alpha * 0.25 },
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
        const barW = Math.min(420, Math.max(180, this.scale.width - 96));
        this.progressBar.width = Math.max(1, barW * value);
        this.progressBar.setPosition(cx - barW / 2, cy + 34);
        const stars = this.progressStars || [];
        const lit = Math.round(value * stars.length);
        for (let i = 0; i < stars.length; i++) stars[i].setFillStyle(0xfff3b0, i < lit ? 1 : 0.28);
    }

    /**
     * @returns {void}
     */
    create() {
        this.cameras.main.fadeOut(320, 5, 12, 30);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("StageScene");
        });
    }
}
