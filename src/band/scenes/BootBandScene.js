/**
 * `BootBandScene` —— 星空載入畫面。
 *
 * 預載 3 張生態背景（christmas / valley / ice-age），顯示暖金星空進度條，
 * 載完平順淡入 `StageScene`。
 */

import { THEMES } from "../data/config.js";
import { t } from "../i18n/i18n.js";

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

        this.add
            .text(cx, cy - 84, t("app.title"), {
                font: "700 30px " + '"PingFang TC", "Noto Sans TC", system-ui, sans-serif',
                color: "#fdfaf2",
                align: "center"
            })
            .setOrigin(0.5)
            .setAlpha(0.96);

        this.add
            .text(cx, cy - 44, t("app.loading"), {
                font: "400 16px " + '"PingFang TC", "Noto Sans TC", system-ui, sans-serif',
                color: "#a9c4ea"
            })
            .setOrigin(0.5)
            .setName("boot-hint");

        const barW = Math.min(420, Math.max(180, this.scale.width - 96));
        const barH = 16;

        this.add.rectangle(cx, cy + 34, barW + 8, barH + 8, 0xffffff, 0.08).setStrokeStyle(2, 0xf1c40f, 0.5).setOrigin(0.5);

        /** @type {any} */
        this.progressBar = this.add.rectangle(cx - barW / 2, cy + 34, 1, barH, 0xf1c40f).setOrigin(0, 0.5);
        this.add.rectangle(cx, cy + 34, barW + 8, barH + 8, 0xf1c40f, 0.14).setOrigin(0.5);

        this.add
            .text(cx, cy + 74, "0%", {
                font: "700 14px " + '"PingFang TC", "Noto Sans TC", system-ui, sans-serif',
                color: "#fdfaf2"
            })
            .setOrigin(0.5)
            .setName("boot-percent");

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
        const percent = this.children.getByName("boot-percent");
        if (percent) percent.setText(Math.round(value * 100) + "%");
        const hint = this.children.getByName("boot-hint");
        if (hint && value >= 1) hint.setText(t("app.ready"));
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
