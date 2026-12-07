/**
 * 「流星抓拍」主動節奏小挑戰。
 *
 * 匯出：`export default class StarCatchMiniGame`
 * 建構子 `(scene, bandMixer, callbacks)`；公開方法：
 * `triggerShower(beatsCount?)`、`handleTap()`、`isActive()`、`destroy()`。
 *
 * 判定：
 * - 誤差 `<= 110ms`：Perfect（+15 星塵、連擊 +1、孵化加速 6 秒）
 * - 誤差 `<= 220ms`：Good（+8 星塵、連擊 +1、孵化加速 3 秒）
 * - 漏接：溫柔化成雪花飄散，**完全不懲罰**。
 */

import { ROLE_COLORS } from "../data/config.js";
import { t } from "../i18n/i18n.js";

/** Perfect 判定窗（毫秒）。 */
const PERFECT_MS = 110;
/** Good 判定窗（毫秒）。 */
const GOOD_MS = 220;
/** Perfect 星塵獎勵。 */
const PERFECT_REWARD = 15;
/** Good 星塵獎勵。 */
const GOOD_REWARD = 8;
/** Perfect 孵化加速秒數。 */
const PERFECT_HATCH = 6;
/** Good 孵化加速秒數。 */
const GOOD_HATCH = 3;
/** 一次流星雨的流星數。 */
const SHOWER_COUNT = 8;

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
        this.hintText = null;

        /** @type {any} */
        this.unsubBeat = null;
        /** @type {any} */
        this.unsubNote = null;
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
        const travel = Math.max(420, beatMs * 1.5);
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
        this.scene.time.delayedCall((count + 3) * beatMs + 1200, () => {
            this.finish();
        });
    }

    /**
     * 建立視覺元素（星環 + 提示文字）。
     * @returns {void}
     */
    buildVisuals() {
        if (this.ringGfx) return;
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        this.ringGfx = this.scene.add.graphics().setDepth(50);
        this.ringGfx.lineStyle(4, ROLE_COLORS.sparkle, 0.85);
        this.ringGfx.strokeCircle(w / 2, h * 0.32, 72);
        this.ringGfx.lineStyle(2, ROLE_COLORS.sparkle, 0.35);
        this.ringGfx.strokeCircle(w / 2, h * 0.32, 88);

        this.hintText = this.scene.add
            .text(w / 2, h * 0.32 + 116, t("starCatch.hint"), {
                font: "700 18px " + '"PingFang TC", system-ui, sans-serif',
                color: "#e8f1fb",
                stroke: "#0c1c3e",
                strokeThickness: 4
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(51)
            .setAlpha(0.92);
    }

    /**
     * 產生一顆流星。
     * @param {number} targetMs 對齊的拍點（毫秒）
     * @param {number} index
     * @param {number} [travelMs]
     * @returns {void}
     */
    spawnMeteor(targetMs, index, travelMs) {
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const ringX = w / 2;
        const ringY = h * 0.32;
        const offset = (index - SHOWER_COUNT / 2) * 18;
        const startX = ringX + offset * 2.4;
        const startY = -40;

        const star = this.scene.add.star(startX, startY, 5, 4, 7, 0xfff3b0, 1).setDepth(52);
        this.meteors.push({ star, targetMs, caught: false });

        const bpm = this.mixer && typeof this.mixer.getBpm === "function" ? this.mixer.getBpm() : 90;
        const beatMs = 60000 / bpm;
        const travel = Number.isFinite(travelMs) ? Math.max(220, travelMs) : Math.max(420, beatMs * 1.5);

        this.scene.tweens.add({
            targets: star,
            x: ringX + offset,
            y: ringY,
            duration: travel,
            ease: "Sine.easeIn",
            onComplete: () => {
                if (!this.destroyed && star.active) {
                    this.scene.tweens.add({
                        targets: star,
                        alpha: 0,
                        y: ringY + 26,
                        duration: 420,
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
     * 玩家抓星（Space 或點擊）。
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

        best.caught = true;
        const perfect = bestDelta <= PERFECT_MS;
        this.combo += 1;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;

        const reward = perfect ? PERFECT_REWARD : GOOD_REWARD;
        const hatchBoost = perfect ? PERFECT_HATCH : GOOD_HATCH;
        const color = perfect ? 0xffd166 : 0xbae6fd;

        this.burst(best.star.x, best.star.y, color, perfect ? 14 : 8);

        const result = {
            rating: perfect ? "perfect" : "good",
            reward,
            hatchBoost,
            combo: this.combo,
            deltaMs: Math.round(bestDelta)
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
     * 迸出星爆粒子。
     * @param {number} x
     * @param {number} y
     * @param {number} color
     * @param {number} count
     * @returns {void}
     */
    burst(x, y, color, count) {
        if (!this.scene) return;
        for (let i = 0; i < count; i++) {
            const angle = Phaser.Math.Between(0, 359);
            const dist = Phaser.Math.Between(18, 52);
            const dot = this.scene.add.circle(x, y, Phaser.Math.FloatBetween(2, 4), color, 0.95).setDepth(53);
            this.scene.tweens.add({
                targets: dot,
                x: x + Math.cos(Phaser.Math.DegToRad(angle)) * dist,
                y: y + Math.sin(Phaser.Math.DegToRad(angle)) * dist,
                alpha: 0,
                duration: Phaser.Math.Between(320, 620),
                ease: "Cubic.easeOut",
                onComplete: () => {
                    if (dot.active) dot.destroy();
                }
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
        if (this.ringGfx) {
            this.ringGfx.destroy();
            this.ringGfx = null;
        }
        if (this.hintText) {
            this.hintText.destroy();
            this.hintText = null;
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
        if (this.unsubBeat) this.unsubBeat();
        if (this.unsubNote) this.unsubNote();
        this.unsubBeat = null;
        this.unsubNote = null;
    }
}
