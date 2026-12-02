/**
 * G4：`ComicBubble` —— 圓潤奶油白漫畫泡泡。
 *
 * 特性：
 * - 奶油白圓角膠囊 + 深棕文字 + 暖金描邊（繪本漫畫感）。
 * - 每句 ≤ 10 字（由呼叫端負責），自動依文字長度調整寬度。
 * - 尾端小圓角指向說話者。
 * - 支援點擊快速跳過（`skip()` → 立即完成淡出）。
 * - 依賴 `scene.add.container`，可自由設定深度與跟隨目標。
 */

import { COLOR, font } from "../constants.js";

export default class ComicBubble extends Phaser.GameObjects.Container {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} x
     * @param {number} y
     * @param {string} text 泡泡文字（≤ 10 字）
     * @param {{ speaker?: "mumu"|"triceratops"|"cloud"|"narrator", tail?: "left"|"right"|"bottom" }} [opts]
     */
    constructor(scene, x, y, text, opts = {}) {
        super(scene, x, y);

        this.tailSide = opts.tail || "bottom";
        this.speaker = opts.speaker || "narrator";
        /** @type {string} */
        this.fullText = String(text || "");
        /** @type {boolean} */
        this._resolved = false;
        /** @type {any} */
        this._onComplete = null;
        /** @type {any} */
        this._resolvePromise = null;

        // ── 文字 ──
        /** @type {any} */
        this.label = scene.add.text(0, 0, this.fullText, {
            font: font(20),
            color: "#3a2a18",
            align: "center",
            wordWrap: { width: 320, useAdvancedWrap: true }
        });
        this.label.setOrigin(0.5, 0.5);
        this.label.setName("comic-bubble-text");

        const padX = 22;
        const padY = 14;
        const w = Math.max(96, this.label.width + padX * 2);
        const h = Math.max(52, this.label.height + padY * 2);

        // ── 泡泡本體（圓角矩形 + 尾端）──
        /** @type {any} */
        this.body = scene.add.graphics();
        this.drawBody(w, h);

        this.add([this.body, this.label]);
        this.setSize(w, h);
        this.setDepth(60);

        // 點擊跳過（泡泡本體與文字都可點）
        this.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains
        );
        this.on("pointerdown", () => this.skip());

        scene.add.existing(this);

        // 淡入
        this.setAlpha(0);
        this.setScale(0.86);
        scene.tweens.add({
            targets: this,
            alpha: 1,
            scale: 1,
            duration: 240,
            ease: "Back.easeOut"
        });
    }

    /**
     * 繪製圓潤奶油白泡泡與尾端。
     * @param {number} w
     * @param {number} h
     * @returns {void}
     */
    drawBody(w, h) {
        const g = this.body;
        const r = Math.min(26, h / 2);
        g.clear();

        // 陰影層
        g.fillStyle(0x1b2440, 0.16);
        g.fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, r);

        // 尾端（先畫，避免被本體覆蓋）
        g.fillStyle(0xfdf6e6, 1);
        if (this.tailSide === "left") {
            g.fillTriangle(-w / 2 + 6, h / 2 - 12, -w / 2 - 16, h / 2 + 14, -w / 2 + 22, h / 2 - 2);
        } else if (this.tailSide === "right") {
            g.fillTriangle(w / 2 - 6, h / 2 - 12, w / 2 + 16, h / 2 + 14, w / 2 - 22, h / 2 - 2);
        } else {
            g.fillTriangle(-11, h / 2 - 2, 11, h / 2 - 2, 0, h / 2 + 17);
        }

        // 本體
        g.fillStyle(0xfdf6e6, 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
        g.lineStyle(3, COLOR.WARM, 0.92);
        g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    }

    /**
     * 等待泡泡結束（淡出完成或被跳過）。
     * @returns {Promise<void>}
     */
    wait() {
        if (this._resolvePromise) return this._resolvePromise;
        this._resolvePromise = new Promise((resolve) => {
            this._onComplete = () => resolve(undefined);
        });
        return this._resolvePromise;
    }

    /**
     * 淡出結束（動畫自然完成）。
     * @returns {void}
     */
    finish() {
        if (this._resolved) return;
        this._resolved = true;
        this.scene.tweens.add({
            targets: this,
            alpha: 0,
            scale: 0.9,
            duration: 200,
            ease: "Quad.easeIn",
            onComplete: () => {
                if (typeof this._onComplete === "function") this._onComplete();
                this.destroy();
            }
        });
    }

    /**
     * 立即跳過（點擊）。
     * @returns {void}
     */
    skip() {
        if (this._resolved) return;
        this._resolved = true;
        this.scene.tweens.add({
            targets: this,
            alpha: 0,
            duration: 110,
            ease: "Quad.easeIn",
            onComplete: () => {
                if (typeof this._onComplete === "function") this._onComplete();
                this.destroy();
            }
        });
    }

    /**
     * 讓泡泡跟隨某個目標（說話者）。
     * @param {any} target
     * @param {number} [offsetY]
     * @returns {void}
     */
    follow(target, offsetY = -96) {
        if (!target) return;
        this.scene.tweens.add({
            targets: this,
            x: target.x,
            y: target.y + offsetY,
            duration: 220,
            ease: "Sine.easeOut"
        });
    }
}
