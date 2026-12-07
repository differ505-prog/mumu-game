/**
 * G3：`TitleScene` —— 活生生的標題畫面。
 *
 * 內容：
 * - 滿版手繪 `christmas.webp` 場景
 * - WebGL 多層飄雪粒子 + 閃爍星光粒子 + 極光緩慢流動
 * - 程序化 `CloudMonster`（打嗝）／`mumu` 與 `triceratops` 立體呼吸彈跳
 * - 溫潤金邊標題《木木與星聲恐龍谷》＋ Q 彈發光「出發找星星」主按鈕
 * - 右上角靜音鈕
 */

import { COLOR, font } from "../constants.js";
import CloudMonster from "../entities/CloudMonster.js";

/** 極光帶的顏色組合。 */
const AURORA_COLORS = [COLOR.AURORA_1, COLOR.AURORA_2, COLOR.AURORA_3];

export default class TitleScene extends Phaser.Scene {
    constructor() {
        super({ key: "TitleScene" });
    }

    /**
     * @returns {void}
     */
    create() {
        /** @type {number} */
        this.w = this.scale.width;
        /** @type {number} */
        this.h = this.scale.height;

        // ── 背景（手繪繪本場景，cover 鋪滿）──
        this.createBackground();

        // ── 極光（緩慢流動的柔和光帶）──
        this.createAurora();

        // ── 飄雪 + 星光粒子 ──
        this.createSnowfall();
        this.createStarlight();

        // ── 雲朵怪（打嗝）──
        this.createCloudMonster();

        // ── 主角與夥伴 ──
        this.createCast();

        // ── 標題 ──
        this.createTitle();

        // ── 主按鈕 ──
        this.createStartButton();

        // ── 靜音鈕 ──
        this.createMuteButton();

        // ── 環境搖籃曲 ──
        const sound = this.registry.get("sound");
        if (sound) sound.startAmbientLullaby();

        // 尺寸變化時重新佈局
        this.scale.on("resize", this.handleResize, this);
        this.events.once("shutdown", () => {
            this.scale.off("resize", this.handleResize, this);
        });
    }

    /**
     * 建立滿版背景。
     * @returns {void}
     */
    createBackground() {
        /** @type {any} */
        this.bg = this.add.image(0, 0, "christmas");
        this.bg.setOrigin(0, 0);
        this.layoutBackground();

        // 底部夜色柔和漸層（多層遞增透明帶，無任何銳利邊界線）
        this.createBottomGradient();
    }

    /**
     * 建立底部柔和垂直漸層（12 層遞增透明帶，alpha 0 → 0.34）。
     * @returns {void}
     */
    createBottomGradient() {
        if (this.gradient) {
            this.gradient.destroy();
            this.gradient = null;
        }

        /** @type {any} */
        const grad = this.add.graphics();
        grad.setDepth(1);

        const layers = 12;
        const bandH = (this.h * 0.42) / layers;
        const baseY = this.h;
        for (let i = 0; i < layers; i++) {
            const t = (i + 1) / layers;
            const alpha = 0.34 * t * t;
            grad.fillStyle(COLOR.NIGHT, alpha);
            grad.fillRect(0, baseY - bandH * (i + 1), this.w, bandH + 1);
        }
        this.gradient = grad;
    }

    /**
     * 背景鋪滿（cover）。
     * @returns {void}
     */
    layoutBackground() {
        const src = this.textures.get("christmas").getSourceImage();
        const sw = src.width || 1280;
        const sh = src.height || 800;
        const scale = Math.max(this.w / sw, this.h / sh);
        this.bg.setScale(scale);
        this.bg.setPosition(
            (this.w - sw * scale) / 2,
            (this.h - sh * scale) / 2
        );
    }

    /**
     * 建立緩慢流動的極光帶。
     * @returns {void}
     */
    createAurora() {
        /** @type {any[]} */
        this.auroraBands = [];
        const count = 3;
        for (let i = 0; i < count; i++) {
            const bandH = this.h * (0.16 + i * 0.05);
            const band = this.add.graphics();
            band.setDepth(2);
            // 以多層橢圓堆疊營造柔和漸層
            const color = AURORA_COLORS[i % AURORA_COLORS.length];
            for (let j = 0; j < 5; j++) {
                band.fillStyle(color, 0.055 + j * 0.012);
                band.fillEllipse(
                    this.w * (0.24 + i * 0.26),
                    this.h * (0.16 + i * 0.06),
                    this.w * (0.7 - j * 0.06),
                    bandH * (1 - j * 0.13)
                );
            }
            this.auroraBands.push(band);

            // 緩慢水平漂移 + 呼吸
            this.tweens.add({
                targets: band,
                x: { from: -this.w * 0.05, to: this.w * 0.05 },
                alpha: { from: 0.72, to: 1 },
                duration: 9000 + i * 2200,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 多層飄雪粒子（三層不同速度與大小）。
     * @returns {void}
     */
    createSnowfall() {
        /** @type {any[]} */
        this.snowLayers = [];
        const layers = [
            { count: 46, speed: 18, size: 1.6, alpha: 0.45, depth: 3 },
            { count: 32, speed: 34, size: 2.6, alpha: 0.7, depth: 4 },
            { count: 20, speed: 58, size: 3.8, alpha: 0.92, depth: 5 }
        ];

        for (const layer of layers) {
            /** @type {any[]} */
            const flakes = [];
            for (let i = 0; i < layer.count; i++) {
                const flake = this.add.circle(
                    Phaser.Math.Between(0, this.w),
                    Phaser.Math.Between(0, this.h),
                    layer.size,
                    0xffffff,
                    layer.alpha
                );
                flake.setDepth(layer.depth);
                flakes.push(flake);

                // 下落
                this.tweens.add({
                    targets: flake,
                    y: this.h + 12,
                    duration: (this.h / layer.speed) * Phaser.Math.FloatBetween(0.7, 1.3),
                    repeat: -1,
                    delay: Phaser.Math.Between(0, 4200),
                    ease: "Linear"
                });
                // 左右飄移
                this.tweens.add({
                    targets: flake,
                    x: flake.x + Phaser.Math.Between(-38, 38),
                    duration: Phaser.Math.Between(2200, 4600),
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut"
                });
            }
            this.snowLayers.push(flakes);
        }
    }

    /**
     * 閃爍星光粒子。
     * @returns {void}
     */
    createStarlight() {
        for (let i = 0; i < 26; i++) {
            const star = this.add.circle(
                Phaser.Math.Between(0, this.w),
                Phaser.Math.Between(0, this.h * 0.55),
                Phaser.Math.FloatBetween(1.4, 3.2),
                COLOR.STAR,
                0.9
            );
            star.setDepth(2);
            this.tweens.add({
                targets: star,
                alpha: { from: 0.9, to: 0.12 },
                scale: { from: 1, to: 1.5 },
                duration: Phaser.Math.Between(1100, 2800),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 2200),
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 建立雲朵怪（會打嗝）。
     * @returns {void}
     */
    createCloudMonster() {
        // 放在標題正下方、主按鈕正上方，絕不壓住標題文字
        const scale = Math.min(0.84, Math.max(0.62, this.w / 960));
        /** @type {any} */
        this.cloud = new CloudMonster(this, this.w * 0.5, this.h * 0.39, { scale });
        this.cloud.float();

        // 定期打嗝
        this.time.addEvent({
            delay: 4200,
            loop: true,
            callback: () => {
                if (this.cloud && this.cloud.active) this.cloud.hiccup();
            }
        });
    }

    /**
     * 建立主角與三角龍夥伴（站在雪地上呼吸彈跳）。
     * @returns {void}
     */
    createCast() {
        const groundY = this.h * 0.91;
        const actorScale = Math.min(0.42, Math.max(0.26, Math.min(this.w / 1700, this.h / 1800)));

        // 左右對稱站立，與主按鈕完全不重疊
        /** @type {any} */
        this.tri = this.add.image(this.w * 0.24, groundY, "triceratops");
        this.tri.setDepth(8);
        this.tri.setScale(actorScale);
        this.tri.setOrigin(0.5, 1);
        this.tri.setFlipX(false);

        /** @type {any} */
        this.mumu = this.add.image(this.w * 0.76, groundY, "mumu");
        this.mumu.setDepth(9);
        this.mumu.setScale(actorScale);
        this.mumu.setOrigin(0.5, 1);

        // 呼吸彈跳（squash & stretch 風格：scaleY 與 scaleX 反向）
        for (const actor of [this.tri, this.mumu]) {
            this.tweens.add({
                targets: actor,
                scaleY: { from: actor.scaleY * 0.94, to: actor.scaleY * 1.07 },
                scaleX: { from: actor.scaleX * 1.04, to: actor.scaleX * 0.95 },
                duration: 1500,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }

        // 雪地陰影
        this.add
            .ellipse(this.mumu.x, groundY + 6, 96, 20, 0x1b2440, 0.22)
            .setDepth(7);
        this.add
            .ellipse(this.tri.x, groundY + 6, 110, 22, 0x1b2440, 0.22)
            .setDepth(7);
    }

    /**
     * 建立標題文字。
     * @returns {void}
     */
    createTitle() {
        const cx = this.w / 2;
        const titleSize = Math.min(50, Math.max(28, Math.floor(this.w * 0.068)));
        const titleY = this.h * 0.16;
        const subY = titleY + Math.max(36, titleSize * 0.92);

        // 標題陰影層（營造金邊立體感）
        /** @type {any} */
        const shadow = this.add
            .text(cx + 3, titleY + 4, "木木與星聲恐龍谷", {
                font: font(titleSize),
                color: "#1b2440",
                align: "center"
            })
            .setOrigin(0.5)
            .setDepth(10)
            .setAlpha(0.55);

        /** @type {any} */
        this.titleText = this.add
            .text(cx, titleY, "木木與星聲恐龍谷", {
                font: font(titleSize),
                color: "#fff3b0",
                align: "center",
                stroke: "#b8860b",
                strokeThickness: Math.max(4, Math.round(titleSize * 0.135))
            })
            .setOrigin(0.5)
            .setDepth(11);

        /** @type {any} */
        const sub = this.add
            .text(cx, subY, "Mumu and the Star-Song Valley", {
                font: font(Math.max(13, Math.min(17, Math.floor(this.w * 0.017)))),
                color: "#dce8fb"
            })
            .setOrigin(0.5)
            .setDepth(11);

        // 標題緩慢上下浮動
        this.tweens.add({
            targets: [this.titleText, shadow, sub],
            y: "-=7",
            duration: 2600,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 建立「出發找星星」主按鈕（Q 彈發光）。
     * @returns {void}
     */
    createStartButton() {
        const cx = this.w / 2;
        const cy = this.h * 0.60;
        const label = "出發找星星";
        const padX = 46;
        const padY = 22;

        // Container 子元件必須使用相對座標 (0, 0)，否則會被容器位置雙倍平移而掉出螢幕
        /** @type {any} */
        const text = this.add
            .text(0, 0, label, {
                font: font(28),
                color: "#3a2a00"
            })
            .setOrigin(0.5);

        const w = text.width + padX * 2;
        const h = text.height + padY * 2;

        /** @type {any} */
        const glow = this.add
            .rectangle(0, 0, w + 24, h + 24, COLOR.WARM, 0.34);

        // 底部厚邊（立體感）
        /** @type {any} */
        const lip = this.add
            .rectangle(0, 6, w, h, 0xb8860b, 1);

        /** @type {any} */
        const btn = this.add
            .rectangle(0, 0, w, h, COLOR.WARM, 1)
            .setStrokeStyle(4, 0xfff3b0, 0.95);

        /** @type {any} */
        const container = this.add.container(cx, cy, [glow, lip, btn, text]);
        container.setSize(w, h);
        container.setDepth(20);
        container.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains
        );
        if (container.input) container.input.cursor = "pointer";

        // 保留主按鈕參考（供場景切換、動畫與驗收使用）
        this.startBtn = container;

        // Q 彈發光
        this.tweens.add({
            targets: container,
            scale: { from: 1, to: 1.045 },
            duration: 950,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
        this.tweens.add({
            targets: glow,
            alpha: { from: 0.3, to: 0.62 },
            duration: 950,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        container.on("pointerover", () => {
            this.tweens.add({ targets: container, scale: 1.07, duration: 140, ease: "Back.easeOut" });
        });
        container.on("pointerout", () => {
            this.tweens.add({ targets: container, scale: 1.045, duration: 140, ease: "Sine.easeOut" });
        });
        container.on("pointerdown", () => this.startGame());
    }

    /**
     * 建立右上角靜音鈕。
     * @returns {void}
     */
    createMuteButton() {
        const sound = this.registry.get("sound");
        const size = 52;
        const x = this.w - size / 2 - 18;
        const y = size / 2 + 18;

        /** @type {any} */
        this.muteBtn = this.add.container(x, y);
        this.muteBtn.setDepth(30);
        this.muteBtn.setSize(size, size);

        const bg = this.add.circle(0, 0, size / 2, 0x0a1a3c, 0.55);
        bg.setStrokeStyle(2, 0xffffff, 0.35);

        /** @type {any} */
        this.muteIcon = this.add.graphics();

        this.muteBtn.add([bg, this.muteIcon]);
        this.updateMuteIcon(sound ? sound.isMuted() : false);

        this.muteBtn.setInteractive(
            new Phaser.Geom.Circle(0, 0, size / 2),
            Phaser.Geom.Circle.Contains
        );
        if (this.muteBtn.input) this.muteBtn.input.cursor = "pointer";
        this.muteBtn.on("pointerdown", () => {
            const engine = this.registry.get("sound");
            if (!engine) return;
            this.updateMuteIcon(engine.toggleMute());
        });
    }

    /**
     * 更新靜音圖示（以 Graphics 繪製喇叭與靜音斜線，零 Emoji）。
     * @param {boolean} muted
     * @returns {void}
     */
    updateMuteIcon(muted) {
        const gfx = this.muteIcon;
        if (!gfx) return;
        gfx.clear();

        // 喇叭主體
        gfx.fillStyle(muted ? 0xff9a9a : 0xfdfaf2, 1);
        gfx.fillTriangle(-9, -3.4, -4, -3.4, -4, 3.4);
        gfx.fillTriangle(-4, -3.4, 0, -8, 0, 8);
        gfx.fillRect(-9, -3.4, 5, 6.8);

        if (muted) {
            // 靜音斜線
            gfx.lineStyle(2.4, 0xff9a9a, 1);
            gfx.lineBetween(-11, -9, 11, 9);
            gfx.lineBetween(-11, 9, 11, -9);
        } else {
            // 聲波
            gfx.lineStyle(2.2, 0xfdfaf2, 0.9);
            gfx.beginPath();
            gfx.arc(2, 0, 7, -0.9, 0.9, false);
            gfx.strokePath();
            gfx.beginPath();
            gfx.arc(2, 0, 11, -0.85, 0.85, false);
            gfx.strokePath();
        }
    }

    /**
     * 開始遊戲。
     * @returns {void}
     */
    startGame() {
        const sound = this.registry.get("sound");
        if (sound) {
            sound.unlock();
            sound.playNote("marimba", "C5", 0.85);
        }
        this.cameras.main.fadeOut(280, 5, 12, 30);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("WorldScene");
        });
    }

    /**
     * 視窗尺寸變化時重新佈局（尺寸變化超過 8px 時以 120ms debounce 重新建立場景）。
     * @returns {void}
     */
    handleResize() {
        const newW = this.scale.width;
        const newH = this.scale.height;

        if (Math.abs(newW - this.w) > 8 || Math.abs(newH - this.h) > 8) {
            // 直轉橫或視窗縮放：重新建立場景，確保極光、飄雪、標題、雲朵怪、角色與主按鈕 100% 重新對齊
            if (this._resizeTimer) this._resizeTimer.remove();
            this._resizeTimer = this.time.delayedCall(120, () => {
                this._resizeTimer = null;
                if (this.scene.isActive("WorldScene")) return;
                this.scene.restart();
            });
            return;
        }

        this.w = newW;
        this.h = newH;
        this.layoutBackground();
        this.createBottomGradient();
    }
}
