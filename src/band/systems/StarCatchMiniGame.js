/**
 * 「學齡前寬鬆接大星星」主動節奏小挑戰（100% 零文字提示）。
 *
 * 匯出：`export default class StarCatchMiniGame`
 * 建構子 `(scene, bandMixer, callbacks)`；公開方法：
 * `triggerShower(beatsCount?)`、`handleTap()`、`isActive()`、`destroy()`。
 *
 * 學齡前友善設計：
 * - 無文字提示，僅以脈動暖金發光大星環引導。
 * - 每顆流星皆有 >= 100×100px 直接點擊熱區（也可按 Space / 手把 A 接星）。
 * - 超寬鬆判定窗：`PERFECT_MS = 260`、`GOOD_MS = 500`，漏接零懲罰。
 */

import { ROLE_COLORS } from "../data/config.js";

/** Perfect 判定窗（毫秒，學齡前友善）。 */
export const PERFECT_MS = 260;
/** Good 判定窗（毫秒，學齡前超寬鬆 >= 500ms）。 */
export const GOOD_MS = 500;
/** Perfect 星塵獎勵。 */
const PERFECT_REWARD = 15;
/** Good 星塵獎勵。 */
const GOOD_REWARD = 8;
/** Perfect 孵化加速秒數。 */
const PERFECT_HATCH = 8;
/** Good 孵化加速秒數。 */
const GOOD_HATCH = 5;
/** 一次流星雨的流星數。 */
const SHOWER_COUNT = 8;
/** 學齡前大流星點擊熱區尺寸（>= 100px）。 */
const STAR_HIT_SIZE = 104;

export default class StarCatchMiniGame {
    /**
     * @param {any} scene
     * @param {any} bandMixer
     * @param {{ onReward?: (info: any) => void, onMiss?: (info: any) => void, onEnd?: (info: any) => void }} [callbacks]
     */
    constructor(scene, bandMixer, callbacks) {
        this.scene = scene;
        this.mixer = bandMixer;
        this.callbacks = callbacks || {};
        this.active = false;
        this.combo = 0;
        this.bestCombo = 0;
        this.destroyed = false;

        /** @type {any[]} */
        this.meteors = [];
        /** @type {any} */
        this.ringGfx = null;
        /** @type {any} */
        this.ringTween = null;
    }

    /**
     * 取得目前音訊時間（毫秒）。
     * @returns {number}
     */
    nowMs() {
        const ctx = this.mixer && this.mixer.audioCtx ? this.mixer.audioCtx : null;
        if (ctx && typeof ctx.currentTime === "number") return ctx.currentTime * 1000;
        return Date.now();
    }

    /**
     * 播放接星閃耀音效。
     * @param {number} combo
     * @returns {void}
     */
    playStarDing(combo) {
        const app = typeof window !== "undefined" ? window.bandApp : null;
        if (app && app.toySfx && typeof app.toySfx.starDing === "function") {
            app.toySfx.starDing(combo);
        }
    }

    /**
     * 觸發一次流星雨。
     * @param {number} [beatsCount]
     * @returns {void}
     */
    triggerShower(beatsCount) {
        if (this.destroyed || !this.scene) return;
        const count = Number.isFinite(beatsCount) ? Math.max(1, Math.min(16, Math.round(beatsCount))) : SHOWER_COUNT;
        this.active = true;
        this.combo = 0;
        this.buildVisuals();

        const bpm = this.mixer && typeof this.mixer.getBpm === "function" ? this.mixer.getBpm() : 90;
        const beatMs = 60000 / bpm;
        const travel = Math.max(520, beatMs * 1.8);
        const startMs = this.nowMs();

        for (let i = 0; i < count; i++) {
            const targetMs = startMs + (i + 3) * beatMs;
            const spawnDelay = Math.max(0, targetMs - travel - this.nowMs());
            this.scene.time.delayedCall(spawnDelay, () => {
                if (this.destroyed || !this.active) return;
                this.spawnMeteor(targetMs, i, travel);
            });
        }

        // 結束回收
        this.scene.time.delayedCall((count + 3) * beatMs + 1400, () => {
            this.finish();
        });
    }

    /**
     * 建立純視覺脈動發光星環（零文字）。
     * @returns {void}
     */
    buildVisuals() {
        if (this.ringGfx) return;
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const cx = w / 2;
        const cy = h * 0.34;
        this.ringGfx = this.scene.add.graphics().setPosition(cx, cy).setDepth(50).setScrollFactor(0);
        this.ringGfx.fillStyle(0xffd166, 0.12);
        this.ringGfx.fillCircle(0, 0, 82);
        this.ringGfx.lineStyle(5, ROLE_COLORS.sparkle, 0.9);
        this.ringGfx.strokeCircle(0, 0, 78);
        this.ringGfx.lineStyle(3, 0xffd166, 0.7);
        this.ringGfx.strokeCircle(0, 0, 96);

        this.ringTween = this.scene.tweens.add({
            targets: this.ringGfx,
            scaleX: { from: 0.95, to: 1.08 },
            scaleY: { from: 0.95, to: 1.08 },
            duration: 520,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 產生一顆超大可點擊流星。
     * @param {number} targetMs 對齊的拍點（毫秒）
     * @param {number} index
     * @param {number} [travelMs]
     * @returns {void}
     */
    spawnMeteor(targetMs, index, travelMs) {
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const ringX = w / 2;
        const ringY = h * 0.34;
        const offset = (index - SHOWER_COUNT / 2) * 24;
        const startX = ringX + offset * 2.1;
        const startY = -48;

        const star = this.scene.add.star(startX, startY, 5, 11, 22, 0xffd166, 1).setDepth(52);
        star.setStrokeStyle(3, 0x2d1e15, 1);
        star.setInteractive(
            new Phaser.Geom.Circle(0, 0, STAR_HIT_SIZE / 2),
            Phaser.Geom.Circle.Contains
        );

        const entry = { star, targetMs, caught: false };
        this.meteors.push(entry);

        // 小孩直接點大流星即可接住（零挫折！）
        star.on("pointerdown", () => {
            if (!entry.caught) this.catchMeteor(entry, Math.abs(this.nowMs() - entry.targetMs));
        });

        const bpm = this.mixer && typeof this.mixer.getBpm === "function" ? this.mixer.getBpm() : 90;
        const beatMs = 60000 / bpm;
        const travel = Number.isFinite(travelMs) ? Math.max(320, travelMs) : Math.max(520, beatMs * 1.8);

        this.scene.tweens.add({
            targets: star,
            x: ringX + offset,
            y: ringY,
            angle: 180,
            duration: travel,
            ease: "Sine.easeIn",
            onComplete: () => {
                if (!this.destroyed && star.active && !entry.caught) {
                    this.scene.tweens.add({
                        targets: star,
                        alpha: 0,
                        y: ringY + 34,
                        duration: 460,
                        ease: "Sine.easeOut",
                        onComplete: () => {
                            if (star.active) star.destroy();
                        }
                    });
                }
            }
        });
    }

    /**
     * 執行接住一顆流星的慶祝回饋。
     * @param {any} entry
     * @param {number} deltaMs
     * @returns {any}
     */
    catchMeteor(entry, deltaMs) {
        if (!entry || entry.caught || this.destroyed) return null;
        entry.caught = true;
        const perfect = deltaMs <= PERFECT_MS;
        this.combo += 1;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;

        const reward = perfect ? PERFECT_REWARD : GOOD_REWARD;
        const hatchBoost = perfect ? PERFECT_HATCH : GOOD_HATCH;
        const palette = [0xffd166, 0xff7b72, 0x4ade80, 0x38bdf8, 0xc084fc];
        const color = palette[this.combo % palette.length];

        if (entry.star && entry.star.active) {
            this.burst(entry.star.x, entry.star.y, color, perfect ? 18 : 12);
            this.flyCometToEgg(entry.star.x, entry.star.y, color);
            entry.star.destroy();
        }
        this.playStarDing(this.combo);

        const result = {
            rating: perfect ? "perfect" : "good",
            reward,
            hatchBoost,
            combo: this.combo,
            deltaMs: Math.round(deltaMs)
        };
        if (typeof this.callbacks.onReward === "function") {
            try {
                this.callbacks.onReward(result);
            } catch {
                // 忽略
            }
        }
        return result;
    }

    /**
     * 玩家抓星（Space／點擊空白／手把 A）。
     * @returns {any} 判定結果
     */
    handleTap() {
        if (this.destroyed || !this.active) return null;
        const tapMs = this.nowMs();

        /** @type {any|null} */
        let best = null;
        let bestDelta = Infinity;
        for (const meteor of this.meteors) {
            if (meteor.caught) continue;
            const delta = Math.abs(tapMs - meteor.targetMs);
            if (delta < bestDelta) {
                bestDelta = delta;
                best = meteor;
            }
        }
        if (!best || bestDelta > GOOD_MS) {
            return null;
        }
        return this.catchMeteor(best, bestDelta);
    }

    /**
     * 迸出彩虹星爆粒子。
     * @param {number} x
     * @param {number} y
     * @param {number} color
     * @param {number} count
     * @returns {void}
     */
    burst(x, y, color, count) {
        if (!this.scene) return;
        const rainbow = [color, 0xffd166, 0xfff3b0, 0x38bdf8, 0xc084fc];
        for (let i = 0; i < count; i++) {
            const angle = Phaser.Math.Between(0, 359);
            const dist = Phaser.Math.Between(24, 68);
            const dot = this.scene.add
                .circle(x, y, Phaser.Math.FloatBetween(3, 6), rainbow[i % rainbow.length], 0.95)
                .setDepth(53);
            this.scene.tweens.add({
                targets: dot,
                x: x + Math.cos(Phaser.Math.DegToRad(angle)) * dist,
                y: y + Math.sin(Phaser.Math.DegToRad(angle)) * dist,
                alpha: 0,
                duration: Phaser.Math.Between(360, 680),
                ease: "Cubic.easeOut",
                onComplete: () => {
                    if (dot.active) dot.destroy();
                }
            });
        }
    }

    /**
     * 金色彗星飛向蛋泡泡，把「接星」和「孵蛋」連成一條線索。
     * @param {number} fromX
     * @param {number} fromY
     * @param {number} color
     * @returns {void}
     */
    flyCometToEgg(fromX, fromY, color) {
        if (!this.scene) return;
        const app = typeof window !== "undefined" ? window.bandApp : null;
        const stage = app && typeof app.getStage === "function" ? app.getStage() : null;
        const target = stage && typeof stage.getBubblePosition === "function" ? stage.getBubblePosition() : null;
        if (!target) return;
        for (let i = 0; i < 4; i++) {
            const dot = this.scene.add
                .circle(fromX, fromY, 5 - i, [0xffd166, color, 0xfff3b0, 0xffb703][i % 4], 0.95)
                .setDepth(54);
            this.scene.tweens.add({
                targets: dot,
                x: target.x,
                y: target.y - 78,
                alpha: 0,
                duration: 520 + i * 90,
                ease: "Sine.easeIn",
                onComplete: () => {
                    if (dot.active) dot.destroy();
                }
            });
        }
        if (stage && stage.bubbleView && typeof stage.bubbleView.wobble === "function") {
            this.scene.time.delayedCall(600, () => {
                if (!this.destroyed && stage.bubbleView) stage.bubbleView.wobble();
            });
        }
    }

    /**
     * 結束本輪。
     * @returns {void}
     */
    finish() {
        if (this.destroyed) return;
        this.active = false;
        for (const meteor of this.meteors) {
            if (meteor.star && meteor.star.active) meteor.star.destroy();
        }
        this.meteors.length = 0;
        if (this.ringTween) {
            this.ringTween.stop();
            this.ringTween = null;
        }
        if (this.ringGfx) {
            this.ringGfx.destroy();
            this.ringGfx = null;
        }
        if (typeof this.callbacks.onEnd === "function") {
            try {
                this.callbacks.onEnd({ bestCombo: this.bestCombo });
            } catch {
                // 忽略
            }
        }
    }

    /** @returns {boolean} */
    isActive() {
        return this.active === true;
    }

    /**
     * @returns {void}
     */
    destroy() {
        this.destroyed = true;
        this.finish();
    }
}
