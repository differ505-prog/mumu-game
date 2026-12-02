/**
 * G6：`VictoryScene` —— 破關結算畫面。
 *
 * 內容：
 * - 滿天極光綻放 + Phaser 星火煙火
 * - `canvas-confetti` 慶祝彩帶
 * - 全員隊伍歡呼合照
 * - 雙按鈕：「再玩一次」與「換恐龍谷散步」（切換 valley / ice-age 自由音樂沙盒）
 */

import { COLOR, font } from "../constants.js";

/** 沙盒模式可切換的場景。 */
const SANDBOX = ["valley", "ice-age"];

export default class VictoryScene extends Phaser.Scene {
    constructor() {
        super({ key: "VictoryScene" });
    }

    /**
     * @returns {void}
     */
    create() {
        /** @type {number} */
        this.w = this.scale.width;
        /** @type {number} */
        this.h = this.scale.height;
        /** @type {number} */
        this.sandboxIndex = 0;
        /** @type {any} */
        this.bg = null;
        /** @type {any} */
        this.sandboxLabel = null;

        this.createBackground();
        this.createAurora();
        this.createFireworks();
        this.createConfetti();
        this.createCast();
        this.createTitle();
        this.createButtons();

        // 環境配樂
        const sound = this.registry.get("sound");
        if (sound) sound.playVictoryFanfare();

        this.scale.on("resize", this.handleResize, this);
        this.events.once("shutdown", () => {
            this.scale.off("resize", this.handleResize, this);
        });
    }

    /**
     * 建立背景（依沙盒模式切換場景）。
     * @returns {void}
     */
    createBackground() {
        this.bg = this.add.image(0, 0, "christmas");
        this.bg.setOrigin(0, 0);
        this.layoutBackground();

        this.add
            .rectangle(this.w / 2, this.h, this.w, this.h * 0.45, COLOR.NIGHT, 0.45)
            .setOrigin(0.5, 1)
            .setDepth(1);
    }

    /**
     * 背景鋪滿。
     * @returns {void}
     */
    layoutBackground() {
        const key = this.sandboxIndex === 0 ? "christmas" : SANDBOX[this.sandboxIndex - 1];
        const src = this.textures.get(key).getSourceImage();
        const sw = src.width || 1280;
        const sh = src.height || 800;
        const scale = Math.max(this.w / sw, this.h / sh);
        this.bg.setTexture(key);
        this.bg.setScale(scale);
        this.bg.setPosition((this.w - sw * scale) / 2, (this.h - sh * scale) / 2);
    }

    /**
     * 滿天極光。
     * @returns {void}
     */
    createAurora() {
        const colors = [COLOR.AURORA_1, COLOR.AURORA_2, COLOR.AURORA_3];
        for (let i = 0; i < 5; i++) {
            /** @type {any} */
            const band = this.add.graphics();
            band.setDepth(2);
            const color = colors[i % colors.length];
            for (let j = 0; j < 6; j++) {
                band.fillStyle(color, 0.06 + j * 0.014);
                band.fillEllipse(
                    this.w * (0.12 + i * 0.2),
                    this.h * (0.12 + (i % 3) * 0.06),
                    this.w * 0.75,
                    this.h * (0.13 + j * 0.022)
                );
            }
            this.tweens.add({
                targets: band,
                x: band.x + (i % 2 === 0 ? 70 : -70),
                alpha: { from: 0.72, to: 1 },
                duration: 5200 + i * 1300,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }

        // 閃爍星點
        for (let i = 0; i < 60; i++) {
            const star = this.add.circle(
                Phaser.Math.Between(0, this.w),
                Phaser.Math.Between(0, this.h * 0.62),
                Phaser.Math.FloatBetween(1.2, 3),
                0xffffff,
                0.9
            );
            star.setDepth(3);
            this.tweens.add({
                targets: star,
                alpha: { from: 0.9, to: 0.1 },
                scale: { from: 1, to: 1.6 },
                duration: Phaser.Math.Between(900, 2400),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 2000),
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * Phaser 星火煙火。
     * @returns {void}
     */
    createFireworks() {
        const launch = () => {
            const fx = Phaser.Math.Between(60, Math.max(80, this.w - 60));
            const fy = Phaser.Math.Between(50, Math.max(70, this.h * 0.38));
            const colors = [COLOR.WARM, COLOR.STAR, 0xff8a65, 0x9ef7ff];

            for (let i = 0; i < 26; i++) {
                const angle = (Math.PI * 2 * i) / 26 + Phaser.Math.FloatBetween(-0.1, 0.1);
                const spark = this.add.circle(
                    fx, fy, Phaser.Math.FloatBetween(1.8, 3.8),
                    colors[i % colors.length], 1
                );
                spark.setDepth(20);
                const dist = Phaser.Math.Between(50, 130);
                this.tweens.add({
                    targets: spark,
                    x: fx + Math.cos(angle) * dist,
                    y: fy + Math.sin(angle) * dist,
                    alpha: 0,
                    scale: 0.2,
                    duration: Phaser.Math.Between(700, 1150),
                    ease: "Cubic.easeOut",
                    onComplete: () => spark.destroy()
                });
            }

            // 中央閃光
            const flash = this.add.circle(fx, fy, 10, 0xffffff, 0.9);
            flash.setDepth(21);
            this.tweens.add({
                targets: flash,
                scale: 4.5,
                alpha: 0,
                duration: 420,
                ease: "Quad.easeOut",
                onComplete: () => flash.destroy()
            });

            // 音效（八音盒）
            const sound = this.registry.get("sound");
            if (sound) sound.playNote("music_box", "C6", 0.55);
        };

        this.time.addEvent({ delay: 900, loop: true, callback: launch });
        // 開場先放一发
        this.time.delayedCall(320, launch);
    }

    /**
     * `canvas-confetti` 慶祝彩帶（安全降級）。
     * @returns {void}
     */
    createConfetti() {
        /** @type {any} */
        this.confettiModule = null;

        try {
            // 動態匯入本地 vendor（零 CDN）
            import("../../vendor/confetti.mjs")
                .then((mod) => {
                    const confetti = mod?.default || mod;
                    if (typeof confetti !== "function") return;
                    this.confettiModule = confetti;
                    const fire = () => {
                        try {
                            confetti({
                                particleCount: 90,
                                spread: 78,
                                origin: { y: 0.72 },
                                colors: ["#f1c40f", "#5ce1a6", "#63b3ff", "#c77dff", "#fff3b0", "#ff8a65"]
                            });
                        } catch {
                            // 彩帶失敗不影響遊戲
                        }
                    };
                    fire();
                    this.confettiTimer = this.time.addEvent({ delay: 2600, loop: true, callback: fire });
                })
                .catch(() => {
                    // 模組載入失敗 → 靜默降級（Phaser 煙火仍正常）
                });
        } catch {
            // 靜默降級
        }
    }

    /**
     * 全員隊伍歡呼合照。
     * @returns {void}
     */
    createCast() {
        const groundY = this.h * 0.86;
        const cast = [
            { key: "triceratops", scale: 0.42, offset: -190 },
            { key: "mumu", scale: 0.46, offset: -70 },
            { key: "mushroom", scale: 0.34, offset: 60 },
            { key: "seal", scale: 0.34, offset: 165 },
            { key: "penguin", scale: 0.34, offset: 270 }
        ];

        /** @type {any[]} */
        this.castSprites = [];

        cast.forEach((/** @type {any} */ member, /** @type {number} */ i) => {
            const x = this.w / 2 + member.offset;
            /** @type {any} */
            const sprite = this.add.image(x, groundY, member.key);
            sprite.setOrigin(0.5, 1);
            sprite.setScale(member.scale);
            sprite.setDepth(10);

            this.add.ellipse(x, groundY + 6, 90, 18, 0x1b2440, 0.22).setDepth(9);

            // 歡呼跳躍
            this.tweens.add({
                targets: sprite,
                y: groundY - 18,
                duration: 620 + i * 90,
                yoyo: true,
                repeat: -1,
                ease: "Back.easeOut"
            });

            this.castSprites.push(sprite);
        });

        // 中央大北極星
        /** @type {any} */
        const star = this.add.image(this.w / 2, this.h * 0.34, "star");
        star.setScale(0.9);
        star.setDepth(11);
        this.tweens.add({
            targets: star,
            angle: 360,
            duration: 9000,
            repeat: -1,
            ease: "Linear"
        });
        this.tweens.add({
            targets: star,
            scale: { from: 0.9, to: 1.05 },
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 建立標題與結算文案。
     * @returns {void}
     */
    createTitle() {
        const cx = this.w / 2;

        /** @type {any} */
        this.add
            .text(cx, this.h * 0.13, "北極星回來了！", {
                font: font(40),
                color: "#fff3b0",
                stroke: "#b8860b",
                strokeThickness: 7
            })
            .setOrigin(0.5)
            .setDepth(30);

        this.add
            .text(cx, this.h * 0.185, "木木和三位音樂夥伴 把星星唱回來了", {
                font: font(18),
                color: "#e8f0fd"
            })
            .setOrigin(0.5)
            .setDepth(30);
    }

    /**
     * 建立雙按鈕。
     * @returns {void}
     */
    createButtons() {
        const cx = this.w / 2;
        const cy = this.h * 0.63;

        this.playAgainBtn = this.createButton(cx - 140, cy, "再玩一次", () => {
            this.cameras.main.fadeOut(260, 5, 12, 30);
            this.cameras.main.once("camerafadeoutcomplete", () => {
                this.scene.start("TitleScene");
            });
        });

        this.sandboxBtn = this.createButton(cx + 140, cy, "換恐龍谷散步", () => {
            this.sandboxIndex = (this.sandboxIndex + 1) % (SANDBOX.length + 1);
            this.layoutBackground();
            const key = this.sandboxIndex === 0 ? "christmas" : SANDBOX[this.sandboxIndex - 1];
            const names = { christmas: "聖誕雪夜", valley: "恐龍谷", "ice-age": "冰晶極光灣" };
            if (this.sandboxLabel) {
                this.sandboxLabel.setText(`目前場景：${names[key]}`);
            }
            const sound = this.registry.get("sound");
            if (sound) sound.playNote("marimba", "G5", 0.8);
        });

        /** @type {any} */
        this.sandboxLabel = this.add
            .text(cx, cy + 78, "目前場景：聖誕雪夜", {
                font: font(15),
                color: "#cfe0f8"
            })
            .setOrigin(0.5)
            .setDepth(30);
    }

    /**
     * 建立一個 3D 質感按鈕。
     * @param {number} x
     * @param {number} y
     * @param {string} label
     * @param {()=>void} onClick
     * @returns {any}
     */
    createButton(x, y, label, onClick) {
        const padX = 30;
        const padY = 16;

        /** @type {any} */
        const text = this.add.text(x, y, label, {
            font: font(22),
            color: "#3a2a00"
        }).setOrigin(0.5);

        const w = text.width + padX * 2;
        const h = text.height + padY * 2;

        const glow = this.add.rectangle(x, y, w + 18, h + 18, COLOR.WARM, 0.28);
        const lip = this.add.rectangle(x, y + 6, w, h, 0xb8860b, 1);
        const face = this.add.rectangle(x, y, w, h, COLOR.WARM, 1);
        face.setStrokeStyle(3, 0xffd75e, 0.95);

        /** @type {any} */
        const container = this.add.container(x, y, [glow, lip, face, text]);
        container.setSize(w, h);
        container.setDepth(32);
        container.setInteractive(
            new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
            Phaser.Geom.Rectangle.Contains
        );

        this.tweens.add({
            targets: container,
            scale: { from: 1, to: 1.04 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        container.on("pointerover", () => {
            this.tweens.add({ targets: container, scale: 1.07, duration: 130, ease: "Back.easeOut" });
        });
        container.on("pointerout", () => {
            this.tweens.add({ targets: container, scale: 1.04, duration: 130, ease: "Sine.easeOut" });
        });
        container.on("pointerdown", onClick);

        return container;
    }

    /**
     * 視窗尺寸變化時重新佈局。
     * @returns {void}
     */
    handleResize() {
        this.w = this.scale.width;
        this.h = this.scale.height;
        this.layoutBackground();
    }
}
