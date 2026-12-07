/**
 * G3：`CloudMonster` —— 可重用的程序化雲朵怪角色。
 *
 * 組成（全部以 Phaser Graphics 程序化繪製，零外部貼圖）：
 * - 7 團柔和漸層立體雲球
 * - 會眨眼的大眼睛
 * - 腮紅
 * - 肚子裡發光跳動的 `prop-star`
 *
 * 動畫：
 * - `idle`    柔和上下浮動 + 緩慢呼吸縮放
 * - `hiccup`  打嗝並噴出星星光點
 * - `giggle`  爆笑抖動（身體 + 星星）
 * - `burpStar` 吐出北極星（`prop-star` 由肚子飛出並放大發光）
 */

import { COLOR } from "../constants.js";

/** 雲團的相對偏移與半徑（7 團）。 */
const PUFFS = [
    { x: -0.42, y: 0.06, r: 0.30 },
    { x: -0.20, y: -0.12, r: 0.34 },
    { x: 0.04, y: -0.18, r: 0.38 },
    { x: 0.28, y: -0.10, r: 0.33 },
    { x: 0.45, y: 0.08, r: 0.28 },
    { x: -0.06, y: 0.14, r: 0.32 },
    { x: 0.16, y: 0.16, r: 0.30 }
];

export default class CloudMonster extends Phaser.GameObjects.Container {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} x
     * @param {number} y
     * @param {{ scale?: number, withStar?: boolean }} [opts]
     */
    constructor(scene, x, y, opts = {}) {
        super(scene, x, y);

        this.baseScale = opts.scale ?? 1;
        this.setScale(this.baseScale);

        /** @type {string} 目前動畫狀態 */
        this.state = "idle";
        /** @type {any} */
        this._blinkTimer = null;
        /** @type {any} */
        this._idleTween = null;

        // ── 身體：7 團雲球（最先加入，位於最底層）──
        /** @type {any} */
        this.bodyGfx = scene.add.graphics();
        this.drawBody();
        this.add(this.bodyGfx);

        // ── 肚子裡發光的星星（疊在雲球之上，才看得見）──
        if (opts.withStar !== false) {
            /** @type {any} */
            this.starGlow = scene.add.circle(0, 20, 20, COLOR.WARM, 0.35);
            this.starGlow.setName("cloud-star-glow");
            this.add(this.starGlow);

            /** @type {any} */
            this.star = scene.add.image(0, 20, "star");
            this.star.setName("cloud-star");
            this.star.setScale(0.24);
            this.star.setAlpha(0.92);
            this.add(this.star);
        }

        // ── 眼睛（會眨眼）──
        /** @type {any} */
        this.leftEye = scene.add.circle(-15, -8, 11, 0xffffff, 1);
        this.leftEye.setStrokeStyle(2.5, 0x2a3352, 0.9);
        /** @type {any} */
        this.leftPupil = scene.add.circle(-15, -8, 5.4, 0x2a3352, 1);
        /** @type {any} */
        this.rightEye = scene.add.circle(15, -8, 11, 0xffffff, 1);
        this.rightEye.setStrokeStyle(2.5, 0x2a3352, 0.9);
        /** @type {any} */
        this.rightPupil = scene.add.circle(15, -8, 5.4, 0x2a3352, 1);

        // 眼睛高光
        const glintL = scene.add.circle(-18, -11, 2.2, 0xffffff, 0.95);
        const glintR = scene.add.circle(12, -11, 2.2, 0xffffff, 0.95);

        // ── 腮紅 ──
        const blushL = scene.add.circle(-26, 4, 7, 0xff9a9a, 0.42);
        const blushR = scene.add.circle(26, 4, 7, 0xff9a9a, 0.42);

        // ── 嘴巴（動畫時變化）──
        /** @type {any} */
        this.mouth = scene.add.arc(0, 8, 8, 0, Math.PI, false, 0x8a4a52);
        this.mouth.setName("cloud-mouth");
        /** @type {any} */
        this.mouthLine = scene.add.arc(0, 8, 8, Math.PI, 0, false, 0x2a3352, 0);
        this.mouthLine.setName("cloud-mouth-line");

        this.add([this.leftEye, this.rightEye, this.leftPupil, this.rightPupil,
            glintL, glintR, blushL, blushR, this.mouth, this.mouthLine]);

        // 深度排序：雲怪在角色後方
        this.setDepth(5);

        scene.add.existing(this);

        this.startIdle();
        this.startBlink();
    }

    /**
     * 繪製 7 團雲球（柔和漸層立體感）。
     * @returns {void}
     */
    drawBody() {
        const g = this.bodyGfx;
        const R = 52;
        g.clear();

        // 後層（較暗）—— 建立體積感
        for (const p of PUFFS) {
            g.fillStyle(0xbcd4ef, 1);
            g.fillCircle(p.x * R * 1.05, p.y * R * 1.05 + 5, p.r * R * 1.02);
        }

        // 前層（主體）
        for (const p of PUFFS) {
            g.fillStyle(0xf2f8ff, 1);
            g.fillCircle(p.x * R, p.y * R, p.r * R);
        }

        // 頂部高光
        g.fillStyle(0xffffff, 0.85);
        g.fillCircle(-6, -R * 0.42, R * 0.24);
        g.fillCircle(10, -R * 0.34, R * 0.14);

        // 底部柔和陰影
        g.fillStyle(0x9fbde0, 0.5);
        g.fillCircle(0, R * 0.3, R * 0.42);
    }

    /**
     * 開始閃爍星星（肚子裡的星）。
     * @returns {void}
     */
    startIdle() {
        this.stopIdle();
        if (!this.star) return;
        this._idleTween = this.scene.tweens.add({
            targets: [this.star, this.starGlow],
            scaleY: { from: 1, to: 1.16 },
            scaleX: { from: 1, to: 0.9 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 停止 idle 動畫。
     * @returns {void}
     */
    stopIdle() {
        if (this._idleTween) {
            this._idleTween.remove();
            this._idleTween = null;
        }
    }

    /**
     * 開始眨眼。
     * @returns {void}
     */
    startBlink() {
        if (this._blinkTimer) this._blinkTimer.remove();
        this._blinkTimer = this.scene.time.addEvent({
            delay: Phaser.Math.Between(2200, 4600),
            loop: true,
            callback: () => this.blink()
        });
    }

    /**
     * 眨一次眼。
     * @returns {void}
     */
    blink() {
        if (!this.active) return;
        const targets = [this.leftEye, this.rightEye, this.leftPupil, this.rightPupil];
        this.scene.tweens.add({
            targets,
            scaleY: { from: 1, to: 0.12 },
            duration: 90,
            yoyo: true,
            ease: "Quad.easeIn"
        });
    }

    /**
     * 飄浮動畫（idle）。
     * @returns {void}
     */
    float() {
        this.scene.tweens.add({
            targets: this,
            y: this.y - 12,
            duration: 1700,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 打嗝：身體向前一縮，噴出星星光點。
     * @returns {void}
     */
    hiccup() {
        if (!this.active) return;
        this.state = "hiccup";
        const sound = this.scene.registry.get("sound");
        if (sound) sound.playNote("music_box", "C6", 0.7);

        // 身體擠壓
        this.scene.tweens.add({
            targets: this,
            scaleX: { from: this.baseScale * 1.12, to: this.baseScale * 0.88 },
            scaleY: { from: this.baseScale * 0.9, to: this.baseScale * 1.12 },
            duration: 130,
            yoyo: true,
            ease: "Quad.easeOut"
        });

        // 噴出星星光點
        for (let i = 0; i < 6; i++) {
            const spark = this.scene.add.circle(this.x, this.y - 6, Phaser.Math.FloatBetween(2, 4.5), COLOR.STAR, 0.95);
            spark.setDepth(6);
            const angle = Phaser.Math.FloatBetween(-Math.PI * 0.9, -Math.PI * 0.1);
            const dist = Phaser.Math.Between(50, 110);
            this.scene.tweens.add({
                targets: spark,
                x: this.x + Math.cos(angle) * dist,
                y: this.y - 6 + Math.sin(angle) * dist,
                alpha: 0,
                scale: 0.2,
                duration: 620,
                ease: "Cubic.easeOut",
                onComplete: () => spark.destroy()
            });
        }

        this.scene.time.delayedCall(620, () => {
            if (this.active) this.state = "idle";
        });
    }

    /**
     * 爆笑抖動。
     * @returns {void}
     */
    giggle() {
        if (!this.active) return;
        this.state = "giggle";
        const sound = this.scene.registry.get("sound");
        if (sound) {
            sound.playNote("music_box", "A5", 0.85);
            sound.playNote("music_box", "C6", 0.85);
        }

        // 張大嘴巴
        this.mouth.setFillStyle(0x8a4a52, 1);
        this.scene.tweens.add({
            targets: this.mouth,
            scaleY: { from: 1, to: 1.8 },
            duration: 160,
            yoyo: true,
            ease: "Quad.easeOut"
        });

        // 左右抖動
        const originX = this.x;
        this.scene.tweens.add({
            targets: this,
            x: { from: originX - 9, to: originX + 9 },
            duration: 78,
            yoyo: true,
            repeat: 7,
            ease: "Sine.easeInOut",
            onComplete: () => {
                if (this.active) this.x = originX;
            }
        });
    }

    /**
     * 吐出北極星（巨大旋轉發光）。
     *
     * @param {(star:any)=>void} [onEmit] 吐出後的回呼（讓場景接住星星）
     * @returns {void}
     */
    burpStar(onEmit) {
        if (!this.active) return;
        this.state = "burpStar";
        const sound = this.scene.registry.get("sound");
        if (sound) sound.playNote("harp", "C6", 0.9);

        const star = this.scene.add.image(this.x, this.y, "star");
        star.setDepth(20);
        star.setScale(0.3);

        // 發光
        const glow = this.scene.add.circle(this.x, this.y, 46, COLOR.WARM, 0.5);
        glow.setDepth(19);

        this.scene.tweens.add({
            targets: star,
            y: this.y - 210,
            scale: 1.5,
            duration: 900,
            ease: "Cubic.easeOut",
            onComplete: () => {
                if (typeof onEmit === "function") onEmit(star);
            }
        });

        this.scene.tweens.add({
            targets: star,
            angle: 360,
            duration: 1400,
            repeat: -1,
            ease: "Linear"
        });

        this.scene.tweens.add({
            targets: glow,
            y: this.y - 210,
            scale: 1.6,
            alpha: 0,
            duration: 900,
            ease: "Cubic.easeOut",
            onComplete: () => glow.destroy()
        });

        // 嘴部張開
        this.mouth.setFillStyle(0x8a4a52, 1);
        this.scene.tweens.add({
            targets: this.mouth,
            scaleY: { from: 1, to: 1.6 },
            duration: 180,
            yoyo: true,
            ease: "Quad.easeOut"
        });
    }

    /**
     * 場景離開時清理計時器。
     * @param {any} [fromScene]
     * @returns {void}
     */
    destroy(fromScene) {
        if (this._blinkTimer) {
            this._blinkTimer.remove();
            this._blinkTimer = null;
        }
        this.stopIdle();
        super.destroy(fromScene);
    }
}
