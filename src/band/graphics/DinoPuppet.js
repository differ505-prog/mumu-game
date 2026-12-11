/**
 * 統一繪本風分層恐龍渲染工廠（`DinoPuppet`）。
 *
 * 設計鐵律（`docs/DESIGN_SYSTEM.md` §3）：
 * - 統一粗柔暖棕描邊（`0x2d1e15`、線寬 `3`）＋柔和陰影與高光。
 * - 10 種 `bodyType` 造型 × 5 種專屬樂器配件。
 * - **所有子元件一律使用相對座標 `(0, 0)`**（嚴禁傳入世界座標）。
 * - 自動眨眼、節拍同步 Squash & Stretch、發音時噴出聲部色星光粒子。
 */

import { ROLE_COLORS, INK_COLOR } from "../data/config.js";
import { getHatById } from "../data/hats.js";

/** 眨眼間隔範圍（毫秒）。 */
const BLINK_MIN = 2400;
/** 眨眼間隔上限（毫秒）。 */
const BLINK_MAX = 5000;
/** 聚光燈模式的縮放倍率。 */
const SPOTLIGHT_SCALE = 1.32;

export default class DinoPuppet extends Phaser.GameObjects.Container {
    /**
     * @param {any} scene
     * @param {number} x
     * @param {number} y
     * @param {any} dinoData
     * @param {{ scale?: number, interactive?: boolean }} [options]
     */
    constructor(scene, x, y, dinoData, options) {
        super(scene, x, y);
        this.dino = dinoData || {};
        this.role = this.dino.role || "melody";
        this.roleColor = ROLE_COLORS[this.role] || ROLE_COLORS.melody;
        this.palette = this.dino.palette || { primary: 0x8fd3f4, secondary: 0x4a9d5f, accent: 0xffd166, belly: 0xfffaf0 };
        this.baseScale = options?.scale || 1;
        this.interactive = options?.interactive === true;
        this.mood = "idle";
        this.isDragging = false;
        this.gazeX = 0;
        this.gazeY = 0;
        this.gazeInited = false;
        this.lifted = false;
        this.liftTween = null;
        this.magicAura = false;
        this.magicGfx = null;
        this.magicTween = null;
        /** @type {any} */
        this.feetGfx = null;
        /** @type {any} */
        this.feetTween = null;
        /** @type {any} */
        this.mouthGfx = null;
        /** @type {any} */
        this.eyeWhiteL = null;
        /** @type {any} */
        this.eyeWhiteR = null;

        /** @type {any} */
        this.shadow = null;
        /** @type {any} */
        this.bodyGfx = null;
        /** @type {any} */
        this.headGfx = null;
        /** @type {any} */
        this.eyeL = null;
        /** @type {any} */
        this.eyeR = null;
        /** @type {any} */
        this.cheekL = null;
        /** @type {any} */
        this.cheekR = null;
        /** @type {any} */
        this.instrumentGfx = null;
        /** @type {any} */
        this.glowGfx = null;
        /** @type {any} */
        this.ringGfx = null;
        /** @type {any} */
        this.hatGfx = null;
        /** @type {any} */
        this.spotGfx = null;
        /** @type {string|null} */
        this.hatId = null;
        this.spotlight = false;
        /** @type {any} 帽子瞄準光環 */
        this.hatTargetGfx = null;
        /** @type {any} */
        this.hatTargetTween = null;
        /** @type {any[]} */
        this.particles = [];

        this.build();
        this.scene.add.existing(this);
        this.setScale(this.baseScale);
    }

    /**
     * 建立所有分層元件（相對座標 0,0）。
     * @returns {void}
     */
    build() {
        const scene = this.scene;

        // 柔和陰影
        this.shadow = scene.add.ellipse(0, 46, 62, 14, 0x1b2440, 0.18);

        // 發光底環（queued / playing 狀態使用）
        this.glowGfx = scene.add.graphics();
        this.glowGfx.fillStyle(this.roleColor, 0.12);
        this.glowGfx.fillEllipse(0, 44, 74, 20);
        this.glowGfx.setAlpha(0);

        // 身體層
        this.bodyGfx = scene.add.graphics();
        this.drawBody(this.bodyGfx);

        // 頭部層
        this.headGfx = scene.add.graphics();
        this.drawHead(this.headGfx);

        // 眼睛（白色眼眶＋瞳孔）：長頸龍頭部較高，臉部元件整體上移
        const fy = this.dino.bodyType === "brachio" ? -51 : -34;
        this.faceY = fy;
        this.eyeWhiteL = scene.add.ellipse(-9, fy, 12, 13, 0xffffff, 0.95);
        this.eyeWhiteR = scene.add.ellipse(9, fy, 12, 13, 0xffffff, 0.95);
        this.eyeWhiteL.setOrigin(0.5);
        this.eyeWhiteR.setOrigin(0.5);
        this.eyeL = scene.add.ellipse(-9, fy, 7, 8, 0x2d1e15);
        this.eyeR = scene.add.ellipse(9, fy, 7, 8, 0x2d1e15);
        this.eyeL.setOrigin(0.5);
        this.eyeR.setOrigin(0.5);
        this.eyeHighlights = scene.add.graphics();
        this.eyeHighlights.fillStyle(0xffffff, 0.85);
        this.eyeHighlights.fillCircle(-10, fy - 2, 1.8);
        this.eyeHighlights.fillCircle(8, fy - 2, 1.8);

        // 腮紅
        this.cheekL = scene.add.ellipse(-19, fy + 9, 10, 6, 0xff9f9f, 0.5);
        this.cheekR = scene.add.ellipse(19, fy + 9, 10, 6, 0xff9f9f, 0.5);

        // 樂器配件
        this.instrumentGfx = scene.add.graphics();
        this.drawInstrument(this.instrumentGfx);

        // 聚光燈光束（相對座標 0,0，位於恐龍後方）
        this.spotGfx = scene.add.graphics();
        this.spotGfx.setAlpha(0);

        // 變裝帽層（頭頂上方，相對座標 0,0）
        this.hatGfx = scene.add.graphics();
        this.drawHat();

        // 帽子瞄準光環（頭頂，帽子模式時呼吸發光）
        this.hatTargetGfx = scene.add.graphics();
        this.hatTargetGfx.setPosition(0, -64);
        this.hatTargetGfx.setAlpha(0);

        // 排隊倒數光環
        this.ringGfx = scene.add.graphics();
        this.ringGfx.lineStyle(3, this.roleColor, 0.9);
        this.ringGfx.strokeEllipse(0, 44, 86, 24);
        this.ringGfx.setAlpha(0);

        this.magicGfx = scene.add.graphics();
        this.magicGfx.setAlpha(0);
        this.magicGfx.lineStyle(4, 0xc084fc, 0.9);
        this.magicGfx.strokeEllipse(0, 0, 84, 112);
        this.magicGfx.lineStyle(2, 0xffd166, 0.8);
        this.magicGfx.strokeEllipse(0, 0, 96, 124);

        // 嘴巴（獨奏歡唱時開啟）
        this.mouthGfx = scene.add.ellipse(0, fy + 12, 10, 6, 0x7a2e2e, 0.9);
        this.mouthGfx.setOrigin(0.5);
        this.mouthGfx.setScale(0);

        // 雙腳
        this.feetGfx = scene.add.graphics();
        this.drawFeet(this.feetGfx);

        // 組裝（全部相對座標）
        this.add([this.shadow, this.spotGfx, this.glowGfx, this.bodyGfx, this.headGfx, this.feetGfx, this.eyeWhiteL, this.eyeWhiteR, this.eyeL, this.eyeR, this.eyeHighlights, this.cheekL, this.cheekR, this.mouthGfx, this.instrumentGfx, this.hatGfx, this.hatTargetGfx, this.ringGfx, this.magicGfx]);

        if (this.interactive) {
            this.setSize(72, 88);
            this.setInteractive({ useHandCursor: true });
        }

        this.scheduleBlink();
    }

    /**
     * 繪製一雙小腳。
     * @param {any} g
     * @returns {void}
     */
    drawFeet(g) {
        const p = this.palette;
        g.clear();
        g.lineStyle(3, INK_COLOR, 1);
        g.fillStyle(p.secondary, 1);
        g.fillEllipse(-16, 46, 22, 12);
        g.strokeEllipse(-16, 46, 22, 12);
        g.fillEllipse(16, 46, 22, 12);
        g.strokeEllipse(16, 46, 22, 12);
        g.fillStyle(p.belly, 1);
        g.fillEllipse(-16, 44, 12, 6);
        g.fillEllipse(16, 44, 12, 6);
    }

    /**
     * 依 `bodyType` 繪製身體。
     * @param {any} g
     * @returns {void}
     */
    drawBody(g) {
        const p = this.palette;
        g.lineStyle(3, INK_COLOR, 1);
        g.fillStyle(p.primary, 1);

        const type = this.dino.bodyType || "mumu";
        if (type === "mumu" || type === "penguin" || type === "seal") {
            g.fillRoundedRect(-26, -8, 52, 54, 22);
            g.strokeRoundedRect(-26, -8, 52, 54, 22);
        } else if (type === "triceratops") {
            g.fillEllipse(0, 20, 62, 46);
            g.strokeEllipse(0, 20, 62, 46);
        } else if (type === "stego") {
            g.fillEllipse(0, 18, 58, 42);
            g.strokeEllipse(0, 18, 58, 42);
            // 背板
            g.fillStyle(p.secondary, 1);
            for (let i = 0; i < 5; i++) {
                const px = -22 + i * 11;
                g.fillTriangle(px - 6, -2, px + 6, -2, px, -16);
                g.strokeTriangle(px - 6, -2, px + 6, -2, px, -16);
            }
            g.fillStyle(p.primary, 1);
        } else if (type === "brachio") {
            g.fillRoundedRect(-22, -6, 44, 46, 20);
            g.strokeRoundedRect(-22, -6, 44, 46, 20);
            // 長頸
            g.fillRoundedRect(-11, -52, 22, 52, 11);
            g.strokeRoundedRect(-11, -52, 22, 52, 11);
        } else if (type === "rex") {
            g.fillEllipse(-2, 18, 58, 48);
            g.strokeEllipse(-2, 18, 58, 48);
            // 尾巴
            g.fillTriangle(-24, 10, -48, 26, -22, 34);
            g.strokeTriangle(-24, 10, -48, 26, -22, 34);
        } else if (type === "ptera") {
            g.fillEllipse(0, 12, 44, 44);
            g.strokeEllipse(0, 12, 44, 44);
            // 羽翼
            g.fillStyle(p.secondary, 1);
            g.fillTriangle(-20, 4, -58, -18, -18, 22);
            g.strokeTriangle(-20, 4, -58, -18, -18, 22);
            g.fillTriangle(20, 4, 58, -18, 18, 22);
            g.strokeTriangle(20, 4, 58, -18, 18, 22);
            g.fillStyle(p.primary, 1);
        } else if (type === "mushroom") {
            g.fillRoundedRect(-16, 4, 32, 40, 14);
            g.strokeRoundedRect(-16, 4, 32, 40, 14);
            // 蘑菇傘
            g.fillStyle(p.secondary, 1);
            g.fillEllipse(0, -2, 62, 38);
            g.strokeEllipse(0, -2, 62, 38);
            g.fillStyle(p.accent, 1);
            g.fillCircle(-16, -4, 5);
            g.fillCircle(4, -10, 6);
            g.fillCircle(18, -2, 4);
        } else {
            // cloud
            g.fillCircle(-16, 14, 18);
            g.fillCircle(2, 4, 24);
            g.fillCircle(20, 16, 16);
            g.fillCircle(0, 26, 18);
            g.strokeCircle(0, 16, 22);
            g.fillStyle(p.belly, 1);
        }

        // 肚皮
        g.fillStyle(p.belly, 1);
        g.fillEllipse(0, 26, 30, 26);
        g.lineStyle(3, INK_COLOR, 0.45);
        g.strokeEllipse(0, 26, 30, 26);
    }

    /**
     * 依 `bodyType` 繪製頭部。
     * @param {any} g
     * @returns {void}
     */
    drawHead(g) {
        const p = this.palette;
        const type = this.dino.bodyType || "mumu";
        g.lineStyle(3, INK_COLOR, 1);
        g.fillStyle(p.primary, 1);

        if (type === "brachio") {
            g.fillRoundedRect(-18, -66, 36, 30, 14);
            g.strokeRoundedRect(-18, -66, 36, 30, 14);
        } else if (type === "triceratops") {
            g.fillEllipse(0, -34, 44, 38);
            g.strokeEllipse(0, -34, 44, 38);
            // 頭冠
            g.fillStyle(p.secondary, 1);
            g.fillTriangle(-22, -40, 0, -58, 22, -40);
            g.strokeTriangle(-22, -40, 0, -58, 22, -40);
            g.fillStyle(p.accent, 1);
            g.fillCircle(0, -46, 5);
        } else if (type === "rex") {
            g.fillRoundedRect(-22, -50, 44, 38, 16);
            g.strokeRoundedRect(-22, -50, 44, 38, 16);
            // 吻部
            g.fillTriangle(-20, -40, -44, -34, -20, -26);
            g.strokeTriangle(-20, -40, -44, -34, -20, -26);
        } else if (type === "ptera") {
            g.fillCircle(0, -36, 20);
            g.strokeCircle(0, -36, 20);
            g.fillTriangle(-4, -28, 22, -22, -4, -18);
            g.strokeTriangle(-4, -28, 22, -22, -4, -18);
        } else if (type === "seal") {
            g.fillEllipse(0, -30, 40, 34);
            g.strokeEllipse(0, -30, 40, 34);
        } else if (type === "penguin") {
            g.fillCircle(0, -34, 21);
            g.strokeCircle(0, -34, 21);
            g.fillStyle(p.accent, 1);
            g.fillTriangle(-5, -24, 5, -24, 0, -14);
            g.strokeTriangle(-5, -24, 5, -24, 0, -14);
        } else if (type === "mushroom") {
            g.fillCircle(0, -38, 18);
            g.strokeCircle(0, -38, 18);
        } else if (type === "cloud") {
            g.fillStyle(p.secondary, 0.35);
            g.fillCircle(-14, -34, 15);
            g.fillCircle(6, -38, 19);
            g.fillCircle(18, -30, 12);
            g.fillStyle(p.primary, 1);
            g.fillCircle(-14, -34, 13);
            g.fillCircle(6, -38, 17);
            g.fillCircle(18, -30, 10);
            g.lineStyle(3.2, INK_COLOR, 1);
            g.strokeCircle(-14, -34, 13);
            g.strokeCircle(6, -38, 17);
            g.strokeCircle(18, -30, 10);
        } else {
            g.fillRoundedRect(-20, -52, 40, 38, 18);
            g.strokeRoundedRect(-20, -52, 40, 38, 18);
            // 頭冠羽
            g.fillStyle(p.accent, 1);
            g.fillTriangle(-8, -52, 0, -68, 8, -52);
            g.strokeTriangle(-8, -52, 0, -68, 8, -52);
        }
    }

    /**
     * 繪製專屬樂器配件。
     * @param {any} g
     * @returns {void}
     */
    drawInstrument(g) {
        const p = this.palette;
        const inst = this.dino.instrument || "marimba";
        g.lineStyle(3, INK_COLOR, 1);

        if (inst === "wood-drum") {
            // 木箱鼓
            g.fillStyle(p.secondary, 1);
            g.fillRoundedRect(-26, 8, 52, 30, 8);
            g.strokeRoundedRect(-26, 8, 52, 30, 8);
            g.fillStyle(p.belly, 1);
            g.fillEllipse(0, 8, 52, 14);
            g.strokeEllipse(0, 8, 52, 14);
            g.fillStyle(p.accent, 1);
            g.fillCircle(-18, 22, 3);
            g.fillCircle(0, 22, 3);
            g.fillCircle(18, 22, 3);
        } else if (inst === "soft-bass") {
            // 流線貝斯琴身＋琴頸（無深灰矩形方塊）
            g.fillStyle(p.secondary, 1);
            g.fillEllipse(-14, 30, 34, 26);
            g.strokeEllipse(-14, 30, 34, 26);
            g.fillEllipse(-14, 22, 22, 16);
            g.strokeEllipse(-14, 22, 22, 16);
            g.fillStyle(p.accent, 1);
            g.fillCircle(-14, 24, 3.2);
            g.fillStyle(p.secondary, 1);
            g.fillRoundedRect(-4, -6, 6, 30, 3);
            g.strokeRoundedRect(-4, -6, 6, 30, 3);
            g.fillStyle(p.accent, 1);
            g.fillCircle(1, -6, 4);
        } else if (inst === "marimba") {
            // 木琴架：斜坡琴鍵＋兩根支架（無整片矩形）
            g.lineStyle(3, INK_COLOR, 1);
            g.lineBetween(-26, 34, -18, 14);
            g.lineBetween(26, 34, 18, 14);
            const keys = [p.belly, p.accent, p.belly, p.accent, p.belly];
            for (let i = 0; i < 5; i++) {
                g.fillStyle(keys[i], 1);
                g.fillRoundedRect(-26 + i * 11, 14 + (i % 2) * 3, 9, 8, 2);
                g.strokeRoundedRect(-26 + i * 11, 14 + (i % 2) * 3, 9, 8, 2);
            }
        } else if (inst === "harp") {
            // 小豎琴
            g.lineStyle(4, p.secondary, 1);
            g.lineBetween(16, -18, 34, 30);
            g.lineBetween(34, 30, 10, 30);
            g.lineStyle(2, INK_COLOR, 0.55);
            for (let i = 0; i < 4; i++) {
                const t = i / 4;
                g.lineBetween(16 + t * 18, -18 + t * 12, 10 + t * 24, 30);
            }
            g.lineStyle(3, INK_COLOR, 1);
        } else {
            // 星光八音盒
            g.fillStyle(p.secondary, 1);
            g.fillRoundedRect(-24, 14, 48, 26, 6);
            g.strokeRoundedRect(-24, 14, 48, 26, 6);
            g.fillStyle(p.accent, 1);
            g.fillCircle(0, 22, 7);
            g.strokeCircle(0, 22, 7);
        }
    }

    /**
     * 自動眨眼排程。
     * @returns {void}
     */
    scheduleBlink() {
        if (this.blinkTimer) this.blinkTimer.remove();
        const delay = Phaser.Math.Between(BLINK_MIN, BLINK_MAX);
        this.blinkTimer = this.scene.time.delayedCall(delay, () => {
            if (this.active) this.doBlink();
            this.scheduleBlink();
        });
    }

    /**
     * 執行一次眨眼。
     * @returns {void}
     */
    doBlink() {
        if (!this.active || this.spotlight || this.mood === "sleeping") return;
        this.eyeL.setScale(1, 0.12);
        this.eyeR.setScale(1, 0.12);
        this.eyeHighlights.setAlpha(0);
        this.scene.time.delayedCall(110, () => {
            if (!this.active || this.spotlight || this.mood === "sleeping") return;
            this.eyeL.setScale(1, 1);
            this.eyeR.setScale(1, 1);
            this.eyeHighlights.setAlpha(1);
        });
    }

    /**
     * 節拍同步彈跳（Squash & Stretch）。
     * @param {number} step
     * @returns {void}
     */
    onBeat(step) {
        if (!this.active || this.mood !== "playing") return;
        if (this.spotlight) {
            // 聚光燈狂歡舞：左右搖擺 + 彈跳
            const dir = step % 2 === 0 ? 1 : -1;
            this.scene.tweens.killTweensOf(this);
            this.scene.tweens.add({
                targets: this,
                angle: 8 * dir,
                scaleX: this.baseScale * SPOTLIGHT_SCALE * 1.05,
                scaleY: this.baseScale * SPOTLIGHT_SCALE * 0.95,
                duration: 130,
                yoyo: true,
                ease: "Sine.easeOut",
                onComplete: () => {
                    if (this.active) this.setAngle(0);
                }
            });
            return;
        }
        const strength = step % 4 === 0 ? 0.16 : 0.09;
        this.scene.tweens.killTweensOf(this);
        this.scene.tweens.add({
            targets: this,
            scaleX: this.baseScale * (1 + strength),
            scaleY: this.baseScale * (1 - strength),
            duration: 110,
            yoyo: true,
            ease: "Sine.easeOut"
        });
    }

    /**
     * 發音動畫：樂器微閃＋聲部色星光粒子。
     * @param {number} colorHex
     * @returns {void}
     */
    playNoteAnim(colorHex) {
        if (!this.active) return;
        const color = typeof colorHex === "number" ? colorHex : this.roleColor;

        // 樂器微閃
        this.scene.tweens.add({
            targets: this.instrumentGfx,
            alpha: { from: 1, to: 0.55 },
            duration: 90,
            yoyo: true,
            ease: "Quad.easeOut"
        });

        // 4–6 顆星光粒子
        const count = Phaser.Math.Between(4, 6);
        for (let i = 0; i < count; i++) {
            const angle = Phaser.Math.Between(0, 359);
            const dist = Phaser.Math.Between(22, 42);
            const px = Math.cos(Phaser.Math.DegToRad(angle)) * dist;
            const py = -30 + Math.sin(Phaser.Math.DegToRad(angle)) * dist * 0.6;
            const star = this.scene.add.star(0, -30, 5, 3, 5, color, 1);
            star.setPosition(0, -30);
            this.add(star);
            this.particles.push(star);
            this.scene.tweens.add({
                targets: star,
                x: px,
                y: py,
                alpha: 0,
                scale: 0.2,
                duration: Phaser.Math.Between(420, 720),
                ease: "Cubic.easeOut",
                onComplete: () => {
                    star.destroy();
                    const idx = this.particles.indexOf(star);
                    if (idx >= 0) this.particles.splice(idx, 1);
                }
            });
        }
    }

    /**
     * 切換心情狀態。
     * @param {"idle"|"queued"|"playing"|"sleeping"} mood
     * @returns {void}
     */
    setMood(mood) {
        this.mood = mood;
        if (!this.active) return;

        if (mood === "queued") {
            this.scene.tweens.killTweensOf(this.ringGfx);
            this.ringGfx.setAngle(0);
            this.ringGfx.setScale(1, 1);
            this.ringGfx.setAlpha(0.95);
            this.glowGfx.setAlpha(0.35);
            // 水平光環柔和呼吸（絕不旋轉傾斜）
            this.scene.tweens.add({
                targets: this.ringGfx,
                scaleX: { from: 0.94, to: 1.12 },
                scaleY: { from: 0.94, to: 1.12 },
                alpha: { from: 0.95, to: 0.35 },
                duration: 680,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        } else {
            this.scene.tweens.killTweensOf(this.ringGfx);
            this.ringGfx.setAlpha(0);
            this.ringGfx.setAngle(0);
            this.ringGfx.setScale(1, 1);
            this.glowGfx.setAlpha(mood === "playing" ? 0.5 : 0);
        }

        if (mood === "sleeping") {
            this.eyeL.setScale(1, 0.12);
            this.eyeR.setScale(1, 0.12);
            this.eyeHighlights.setAlpha(0);
            this.scene.tweens.add({
                targets: this,
                scaleX: this.baseScale * 0.98,
                scaleY: this.baseScale * 1.02,
                duration: 1800,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        } else if (!this.spotlight) {
            this.eyeL.setScale(1, 1);
            this.eyeR.setScale(1, 1);
            this.eyeHighlights.setAlpha(1);
        }
    }

    /**
     * 拖曳狀態樣式。
     * @param {boolean} dragging
     * @returns {void}
     */
    setDragging(dragging) {
        this.isDragging = dragging === true;
        if (!this.active) return;
        this.setAlpha(dragging ? 0.85 : 1);
        this.glowGfx.setAlpha(dragging ? 0.6 : this.mood === "playing" ? 0.5 : this.mood === "queued" ? 0.35 : 0);
    }

    /**
     * 戴上／換掉帽子（`null` 為摘帽）。
     * @param {string|null} hatId
     * @returns {void}
     */
    setHat(hatId) {
        this.hatId = typeof hatId === "string" && getHatById(hatId) ? hatId : null;
        this.drawHat();
        if (!this.active || !this.hatGfx) return;
        this.hatGfx.setAlpha(1);
        this.scene.tweens.add({
            targets: this.hatGfx,
            scaleX: { from: 0.4, to: 1 },
            scaleY: { from: 0.4, to: 1 },
            duration: 220,
            ease: "Back.easeOut"
        });
    }

    /**
     * 繪製帽子造型（相對座標 0,0，頭頂上方）。
     * @returns {void}
     */
    drawHat() {
        const g = this.hatGfx;
        if (!g) return;
        g.clear();
        const hat = this.hatId ? getHatById(this.hatId) : null;
        if (!hat) return;
        g.lineStyle(3, INK_COLOR, 1);
        const top = -58;
        if (hat.id === "crown") {
            g.fillStyle(hat.primary, 1);
            g.fillPoints([
                { x: -16, y: top + 14 }, { x: -16, y: top - 6 }, { x: -8, y: top + 4 },
                { x: 0, y: top - 12 }, { x: 8, y: top + 4 }, { x: 16, y: top - 6 }, { x: 16, y: top + 14 }
            ], true);
            g.strokePoints([
                { x: -16, y: top + 14 }, { x: -16, y: top - 6 }, { x: -8, y: top + 4 },
                { x: 0, y: top - 12 }, { x: 8, y: top + 4 }, { x: 16, y: top - 6 }, { x: 16, y: top + 14 }
            ], true);
            g.fillStyle(hat.accent, 1);
            g.fillCircle(0, top + 8, 3);
        } else if (hat.id === "party") {
            g.fillStyle(hat.primary, 1);
            g.fillTriangle(-14, top + 14, 14, top + 14, 0, top - 16);
            g.strokeTriangle(-14, top + 14, 14, top + 14, 0, top - 16);
            g.fillStyle(hat.accent, 1);
            g.fillCircle(0, top - 16, 5);
            g.fillCircle(-4, top + 4, 2.5);
        } else if (hat.id === "star-band") {
            g.lineStyle(5, hat.primary, 1);
            g.beginPath();
            g.arc(0, top + 20, 18, Math.PI, Math.PI * 2, false);
            g.strokePath();
            g.fillStyle(hat.accent, 1);
            g.fillPoints([
                { x: 0, y: top - 6 }, { x: 3, y: top + 1 }, { x: 10, y: top + 2 },
                { x: 5, y: top + 7 }, { x: 6, y: top + 14 }, { x: 0, y: top + 10 },
                { x: -6, y: top + 14 }, { x: -5, y: top + 7 }, { x: -10, y: top + 2 }, { x: -3, y: top + 1 }
            ], true);
        } else if (hat.id === "sunglasses") {
            // 墨鏡戴在眼睛高度
            g.fillStyle(hat.primary, 0.94);
            g.fillRoundedRect(-20, -40, 16, 11, 4);
            g.fillRoundedRect(4, -40, 16, 11, 4);
            g.fillRect(-4, -38, 8, 4);
            g.fillStyle(hat.accent, 0.55);
            g.fillRect(-17, -38, 5, 3);
            g.fillRect(7, -38, 5, 3);
        } else if (hat.id === "santa") {
            g.fillStyle(hat.primary, 1);
            g.fillTriangle(-16, top + 16, 16, top + 16, -4, top - 18);
            g.strokeTriangle(-16, top + 16, 16, top + 16, -4, top - 18);
            g.fillStyle(hat.accent, 1);
            g.fillCircle(-4, top - 18, 5);
            g.fillRect(-16, top + 12, 32, 7);
        } else {
            // flower
            g.fillStyle(hat.accent, 1);
            g.fillRect(-2, top + 6, 4, 14);
            g.fillStyle(hat.primary, 1);
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
                g.fillCircle(Math.cos(a) * 7, top + Math.sin(a) * 7, 5);
            }
            g.fillStyle(0xffd166, 1);
            g.fillCircle(0, top, 4);
        }
    }

    /**
     * 帽子模式：頭頂瞄準光環開關。
     * @param {boolean} enabled
     * @returns {void}
     */
    setHatTarget(enabled) {
        const on = enabled === true;
        if (!this.active) return;
        if (this.hatTargetTween) {
            this.hatTargetTween.stop();
            this.hatTargetTween = null;
        }
        if (!on) {
            this.hatTargetGfx.setAlpha(0);
            return;
        }
        this.hatTargetGfx.clear();
        this.hatTargetGfx.lineStyle(4, 0xffd166, 0.95);
        this.hatTargetGfx.strokeCircle(0, 0, 26);
        this.hatTargetGfx.lineStyle(2, 0xfff3b0, 0.6);
        this.hatTargetGfx.strokeCircle(0, 0, 34);
        this.hatTargetGfx.setAlpha(1);
        this.hatTargetTween = this.scene.tweens.add({
            targets: this.hatTargetGfx,
            scaleX: { from: 0.92, to: 1.1 },
            scaleY: { from: 0.92, to: 1.1 },
            alpha: { from: 1, to: 0.6 },
            duration: 720,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 靜音顯示：整體調暗但不對子圖層套 alpha（避免半透明疊影）。
     * @param {boolean} dimmed
     * @returns {void}
     */
    setDimmed(dimmed) {
        const on = dimmed === true;
        if (!this.active) return;
        // 純靠著色整體變暗：所有主圖層維持 alpha = 1，杜絕相鄰子圖層半透明疊影
        const tint = on ? 0x8e99aa : 0xffffff;
        const layers = [this.bodyGfx, this.headGfx, this.feetGfx, this.instrumentGfx, this.hatGfx];
        for (const layer of layers) {
            if (!layer) continue;
            if (typeof layer.setAlpha === "function") layer.setAlpha(1);
            if (typeof layer.setTint === "function") layer.setTint(tint);
        }
    }

    /**
     * 開啟／關閉聚光燈獨奏模式。
     * @param {boolean} enabled
     * @returns {void}
     */
    setSpotlight(enabled) {
        this.spotlight = enabled === true;
        if (!this.active) return;
        if (this.spotlight) {
            if (this.eyeL) this.eyeL.setScale(1, 0.12);
            if (this.eyeR) this.eyeR.setScale(1, 0.12);
            if (this.eyeHighlights) this.eyeHighlights.setAlpha(0);
            this.spotGfx.clear();
            this.spotGfx.fillStyle(0xffd166, 0.22);
            this.spotGfx.fillTriangle(-70, 120, 70, 120, 0, -80);
            this.spotGfx.fillStyle(0xfff3b0, 0.16);
            this.spotGfx.fillTriangle(-34, 120, 34, 120, 0, -60);
            this.spotGfx.setAlpha(0);
            this.scene.tweens.add({ targets: this.spotGfx, alpha: 1, duration: 320, ease: "Sine.easeOut" });
            // 歡唱嘴型＋愛心粒子
            if (this.mouthGfx) {
                this.mouthGfx.setScale(1);
                this.scene.tweens.add({ targets: this.mouthGfx, scaleY: { from: 0.5, to: 1.2 }, duration: 300, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            }
            this.emitHeartParticles();
            this.scene.tweens.add({
                targets: this,
                scaleX: this.baseScale * SPOTLIGHT_SCALE,
                scaleY: this.baseScale * SPOTLIGHT_SCALE,
                duration: 320,
                ease: "Back.easeOut"
            });
        } else {
            if (this.mouthGfx) { this.scene.tweens.killTweensOf(this.mouthGfx); this.mouthGfx.setScale(0); }
            if (this.eyeL) this.eyeL.setScale(1, 1);
            if (this.eyeR) this.eyeR.setScale(1, 1);
            if (this.eyeHighlights) this.eyeHighlights.setAlpha(1);
            this.scene.tweens.add({
                targets: this.spotGfx,
                alpha: 0,
                duration: 240,
                ease: "Sine.easeIn",
                onComplete: () => {
                    if (this.spotGfx && this.active) this.spotGfx.clear();
                }
            });
            this.scene.tweens.add({
                targets: this,
                scaleX: this.baseScale,
                scaleY: this.baseScale,
                angle: 0,
                duration: 280,
                ease: "Sine.easeOut"
            });
        }
    }


    /**
     * 獨奏時噴出愛心粒子。
     * @returns {void}
     */
    emitHeartParticles() {
        if (!this.active) return;
        for (let i = 0; i < 4; i++) {
            const g = this.scene.add.graphics({ x: this.x + Phaser.Math.Between(-18, 18), y: this.y - 60 });
            g.fillStyle(0xff9f9f, 1);
            g.fillCircle(-4, 0, 5);
            g.fillCircle(4, 0, 5);
            g.fillTriangle(-9, 2, 9, 2, 0, 12);
            g.setDepth(40);
            this.scene.tweens.add({
                targets: g,
                y: g.y - Phaser.Math.Between(30, 60),
                alpha: { from: 1, to: 0 },
                scale: { from: 0.7, to: 1.25 },
                duration: Phaser.Math.Between(700, 1100),
                delay: i * 90,
                ease: "Sine.easeOut",
                onComplete: () => { if (g.active) g.destroy(); }
            });
        }
    }

    /**
     * 全場眼神追蹤：worldX/worldY 為 null 時回正。
     * @param {number|null} worldX @param {number|null} worldY @returns {void}
     */
    setGazeTarget(worldX, worldY) {
        if (!this.active || !this.eyeL || !this.eyeR || this.spotlight || this.mood === "sleeping") return;
        const fy = this.faceY ?? -34;
        if (worldX == null || worldY == null || !Number.isFinite(worldX) || !Number.isFinite(worldY)) {
            this.gazeX = 0; this.gazeY = 0; this.gazeInited = true;
        } else {
            const dx = worldX - this.x; const dy = worldY - (this.y + fy);
            const len = Math.hypot(dx, dy) || 1;
            const reach = Math.min(5.5, len * 0.024);
            this.gazeX = (dx / len) * reach; this.gazeY = (dy / len) * reach;
            this.gazeInited = true;
        }
        this.eyeL.setPosition(-9 + this.gazeX, fy + this.gazeY);
        this.eyeR.setPosition(9 + this.gazeX, fy + this.gazeY);
        if (this.eyeWhiteL) this.eyeWhiteL.setPosition(-9 + this.gazeX * 0.5, fy + this.gazeY * 0.5);
        if (this.eyeWhiteR) this.eyeWhiteR.setPosition(9 + this.gazeX * 0.5, fy + this.gazeY * 0.5);
        if (this.eyeHighlights) {
            this.eyeHighlights.clear();
            this.eyeHighlights.fillStyle(0xffffff, 0.85);
            this.eyeHighlights.fillCircle(-10 + this.gazeX, fy - 2 + this.gazeY, 1.8);
            this.eyeHighlights.fillCircle(8 + this.gazeX, fy - 2 + this.gazeY, 1.8);
        }
    }
    /** 拎起/放下軟膠手感。playSfx 由外層以 toySfx 播放，此處僅形變。 */
    setLifted(lifted) {
        const on = lifted === true;
        this.lifted = on;
        if (!this.active) return;
        if (this.liftTween) { this.liftTween.stop(); this.liftTween = null; }
        if (on) {
            this.liftTween = this.scene.tweens.add({ targets: this, scaleX: this.baseScale * 0.88, scaleY: this.baseScale * 1.15, angle: { from: -4, to: 4 }, duration: 420, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            // 雙腳懸空踢動
            if (this.feetGfx) {
                this.feetTween = this.scene.tweens.add({ targets: this.feetGfx, y: { from: 0, to: -6 }, angle: { from: -8, to: 8 }, duration: 260, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            }
        } else {
            if (this.feetTween) { this.feetTween.stop(); this.feetTween = null; }
            if (this.feetGfx) { this.feetGfx.setPosition(0, 0); this.feetGfx.setAngle(0); }
            this.setAngle(0);
            this.scene.tweens.add({ targets: this, scaleX: this.baseScale, scaleY: this.baseScale * 0.82, duration: 90, ease: "Quad.easeOut", yoyo: true, onComplete: () => { if (this.active) { this.scene.tweens.add({ targets: this, scaleX: this.baseScale * 1.18, scaleY: this.baseScale * 0.82, duration: 80, ease: "Quad.easeOut", yoyo: true, onComplete: () => { if (this.active) this.scene.tweens.add({ targets: this, scaleX: this.baseScale, scaleY: this.baseScale, duration: 420, ease: "Bounce.easeOut" }); } }); } } });
        }
    }
    /** 8 小節魔法變聲彩虹外框。 */
    setMagicAura(enabled) {
        const on = enabled === true;
        this.magicAura = on;
        if (!this.active || !this.magicGfx) return;
        if (this.magicTween) { this.magicTween.stop(); this.magicTween = null; }
        if (!on) { this.magicGfx.setAlpha(0); return; }
        this.magicGfx.setAlpha(1);
        const colors = [0xff7b72, 0xffd166, 0x4ade80, 0x38bdf8, 0xc084fc];
        let ci = 0;
        const redraw = () => {
            if (!this.active || !this.magicGfx) return;
            const c = colors[ci % colors.length]; ci += 1;
            this.magicGfx.clear();
            this.magicGfx.lineStyle(4, c, 0.9); this.magicGfx.strokeEllipse(0, 0, 84, 112);
            this.magicGfx.lineStyle(2, 0xfff3b0, 0.8); this.magicGfx.strokeEllipse(0, 0, 96, 124);
        };
        redraw();
        this.magicTween = this.scene.time.addEvent({ delay: 280, loop: true, callback: redraw });
        this.scene.tweens.add({ targets: this.magicGfx, alpha: { from: 1, to: 0.55 }, duration: 360, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    /**
     * 戳一下 → Q 彈跳躍、腮紅發亮、噴出彩色音符泡泡。
     * @returns {void}
     */
    pokeGiggle() {
        if (!this.active) return;
        const s = this.baseScale;
        this.scene.tweens.add({
            targets: this,
            y: this.y - 18,
            scaleX: s * 1.08,
            scaleY: s * 0.92,
            duration: 130,
            yoyo: true,
            ease: "Quad.easeOut"
        });
        this.scene.tweens.add({
            targets: [this.cheekL, this.cheekR],
            alpha: { from: 0.5, to: 1 },
            duration: 160,
            yoyo: true,
            repeat: 1
        });
        const colors = [0xffd166, 0xff7b72, 0x38bdf8, 0x4ade80, 0xc084fc];
        const count = Phaser.Math.Between(4, 6);
        for (let i = 0; i < count; i++) {
            const note = this.scene.add.circle(0, -40, Phaser.Math.FloatBetween(3, 5), colors[i % colors.length], 0.85);
            this.add(note);
            this.particles.push(note);
            this.scene.tweens.add({
                targets: note,
                x: Phaser.Math.Between(-40, 40),
                y: -90 - Phaser.Math.Between(0, 50),
                alpha: 0,
                duration: Phaser.Math.Between(600, 950),
                ease: "Cubic.easeOut",
                onComplete: () => {
                    if (note.active) note.destroy();
                    const idx = this.particles.indexOf(note);
                    if (idx >= 0) this.particles.splice(idx, 1);
                }
            });
        }
    }

    /**
     * @returns {void}
     */
    destroy() {        if (this.blinkTimer) {
            this.blinkTimer.remove();
            this.blinkTimer = null;
        }
        if (this.magicTween && this.magicTween.remove) { try { this.magicTween.remove(); } catch { /* 忽略 */ } }
        if (this.liftTween) { try { this.liftTween.stop(); } catch { /* 忽略 */ } }
        for (const star of this.particles) {
            try {
                star.destroy();
            } catch {
                // 忽略
            }
        }
        this.particles.length = 0;
        super.destroy();
    }
}
