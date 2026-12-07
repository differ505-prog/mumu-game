/**
 * G4–G6：`WorldScene` —— 橫向捲動雪夜世界。
 *
 * 內容：
 * - 2400px 寬橫向冒險世界（雙倍無縫延伸繪本背景 + 視差 + 攝影機跟隨）
 * - 開場 3 秒動態劇情演出（Show, Don't Tell）：雲朵怪偷吃北極星
 * - 直覺操作：點擊／按住雪地或方向鍵 → 木木跑跳移動（squash & stretch）
 * - 三角龍以彈簧跟隨在身後
 * - Toyetic 滿螢幕彩蛋（松樹＋鈴鐺、發光彩蛋雪堆、發光恐龍蛋）
 * - 3 段音樂魔法共鳴關卡（`MusicChallenge`）→ 夥伴加入跟隨列車
 * - 終點雲朵怪 Boss 大合唱高潮
 */

import { COLOR, VIEW, font } from "../constants.js";
import ComicBubble from "../ui/ComicBubble.js";
import CloudMonster from "../entities/CloudMonster.js";
import MusicChallenge from "../systems/MusicChallenge.js";
import HudOverlay from "../ui/HudOverlay.js";

/** 三位音樂夥伴的設定。 */
const CRITTERS = [
    {
        key: "mushroom",
        sprite: "mushroom",
        name: "鼓手蘑菇",
        instrument: "marimba",
        melody: ["C5", "E5", "G5"],
        x: 620
    },
    {
        key: "seal",
        sprite: "seal",
        name: "號角海豹",
        instrument: "music_box",
        melody: ["D5", "G5", "A5"],
        x: 1180
    },
    {
        key: "penguin",
        sprite: "penguin",
        name: "冰琴企鵝",
        instrument: "harp",
        melody: ["C5", "D5", "E5", "G5"],
        x: 1760
    }
];

export default class WorldScene extends Phaser.Scene {
    constructor() {
        super({ key: "WorldScene" });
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
        this.worldWidth = VIEW.WORLD_WIDTH;
        /** @type {number} */
        this.worldHeight = Math.max(VIEW.WORLD_HEIGHT, this.h);
        /** @type {number} */
        this.groundY = Math.round(Math.min(this.h * 0.72, VIEW.GROUND_Y));

        /** @type {number} */
        this.starsCollected = 0;
        /** @type {any[]} */
        this.critters = [];
        /** @type {any[]} */
        this.followers = [];
        /** @type {any} */
        this.challenge = null;
        /** @type {boolean} */
        this.introPlayed = false;
        /** @type {boolean} */
        this.bossEncountered = false;
        /** @type {boolean} */
        this.finalePlaying = false;

        this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);

        this.createBackground();
        this.createGround();
        this.createSnowfall();
        this.createPlayer();
        this.createFollowerBase();
        this.createCritters();
        this.createEasterEggs();
        this.createBoss();
        this.createHud();
        this.bindInput();

        // 攝影機跟隨木木
        this.cameras.main.startFollow(this.mumu, true, 0.08, 0.08);
        this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.cameras.main.fadeIn(320, 5, 12, 30);

        // 開場劇情演出
        this.time.delayedCall(260, () => this.playIntro());

        // 視窗尺寸變化時重新佈局（桌機／手機直橫屏皆需滿版）
        this.scale.on("resize", this.handleResize, this);
        this.events.once("shutdown", () => {
            this.scale.off("resize", this.handleResize, this);
        });
    }

    /**
     * 視窗尺寸變化：更新世界高度、地面線、背景縮放與攝影機邊界。
     * @param {{ width: number, height: number }} [gameSize]
     * @returns {void}
     */
    handleResize(gameSize) {
        const width = gameSize && gameSize.width ? gameSize.width : this.scale.width;
        const height = gameSize && gameSize.height ? gameSize.height : this.scale.height;
        this.w = width;
        this.h = height;

        this.worldHeight = Math.max(VIEW.WORLD_HEIGHT, height);
        this.groundY = Math.round(Math.min(height * 0.72, VIEW.GROUND_Y));

        this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

        // 背景依新高度重新縮放（滿版無黑邊）
        const source = this.textures.exists("christmas")
            ? this.textures.get("christmas").getSourceImage()
            : null;
        const sw = source && source.width ? source.width : VIEW.DESIGN_WIDTH;
        const sh = source && source.height ? source.height : VIEW.DESIGN_HEIGHT;
        const scale = this.worldHeight / (sh || 720);
        const scaledW = sw * scale;
        this.bgLayers.forEach((/** @type {any} */ layer, /** @type {number} */ i) => {
            if (!layer) return;
            layer.setPosition(i * scaledW, 0);
            layer.setScale(scale);
        });

        // 雪地補滿至世界底部
        if (this.ground) {
            const groundH = Math.max(300, this.worldHeight - this.groundY + 120);
            this.ground.setPosition(this.worldWidth / 2, this.groundY + groundH / 2);
            this.ground.setSize(this.worldWidth, groundH);
        }

        // 大合唱節拍圓維持置中
        if (this.chorusBeat) {
            this.chorusBeat.setPosition(this.scale.width / 2, this.groundY - 150);
        }
        if (this.chorusStar) {
            this.chorusStar.setPosition(this.scale.width / 2, this.groundY - 150);
        }
        if (this.chorusText) {
            this.chorusText.setPosition(this.scale.width / 2, this.groundY - 220);
        }
    }

    /* ---------------------------------------------------------------- *
     * 場景佈置
     * ---------------------------------------------------------------- */

    /**
     * 建立雙倍無縫延伸的繪本背景（視差）。
     * @returns {void}
     */
    createBackground() {
        /** @type {any[]} */
        this.bgLayers = [];

        // 讀取來源圖尺寸，依視窗高度縮放，確保直向手機與大螢幕皆滿版無黑邊
        const source = this.textures.exists("christmas")
            ? this.textures.get("christmas").getSourceImage()
            : null;
        const sw = source && source.width ? source.width : VIEW.DESIGN_WIDTH;
        const sh = source && source.height ? source.height : VIEW.DESIGN_HEIGHT;
        const worldH = Math.max(VIEW.WORLD_HEIGHT, this.h);
        const scale = worldH / (sh || 720);
        const scaledW = sw * scale;

        // 遠景：手繪場景（水平並排鋪滿世界）
        for (let i = 0; i < 3; i++) {
            /** @type {any} */
            const layer = this.add.image(i * scaledW, 0, "christmas");
            layer.setOrigin(0, 0);
            layer.setScale(scale);
            layer.setScrollFactor(0.25);
            layer.setDepth(-10);
            this.bgLayers.push(layer);
        }

        // 中景夜色帶
        /** @type {any} */
        const haze = this.add.rectangle(
            this.worldWidth / 2, this.h * 0.5, this.worldWidth, this.h,
            COLOR.SKY, 0.16
        );
        haze.setScrollFactor(0.4);
        haze.setDepth(-8);

        // 極光帶
        for (let i = 0; i < 3; i++) {
            /** @type {any} */
            const band = this.add.graphics();
            band.setDepth(-7);
            const color = [COLOR.AURORA_1, COLOR.AURORA_2, COLOR.AURORA_3][i];
            for (let j = 0; j < 5; j++) {
                band.fillStyle(color, 0.05 + j * 0.011);
                band.fillEllipse(
                    this.worldWidth * (0.2 + i * 0.3),
                    this.h * (0.14 + i * 0.05),
                    this.worldWidth * 0.6,
                    this.h * (0.14 + j * 0.02)
                );
            }
            this.tweens.add({
                targets: band,
                x: band.x - 90,
                alpha: { from: 0.7, to: 1 },
                duration: 9000 + i * 1800,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 建立雪地與地面裝飾。
     * @returns {void}
     */
    createGround() {
        // 雪地：自地面線一路鋪滿至世界底部，確保直向手機不露出黑邊
        const groundH = Math.max(300, this.worldHeight - this.groundY + 120);
        /** @type {any} */
        this.ground = this.add.rectangle(
            this.worldWidth / 2, this.groundY + groundH / 2 - 120 + 120, this.worldWidth, groundH, 0xf3f8ff, 1
        );
        this.ground.setDepth(0);

        // 雪地陰影帶
        this.add
            .rectangle(this.worldWidth / 2, this.groundY + 22, this.worldWidth, 46, 0xd8e6f7, 0.85)
            .setDepth(1);

        // 雪堆起伏
        for (let i = 0; i < 26; i++) {
            const x = Phaser.Math.Between(0, this.worldWidth);
            const w = Phaser.Math.Between(60, 190);
            this.add
                .ellipse(x, this.groundY + Phaser.Math.Between(10, 60), w, Phaser.Math.Between(18, 40), 0xffffff, 0.62)
                .setDepth(1);
        }
    }

    /**
     * 建立飄雪粒子。
     * @returns {void}
     */
    createSnowfall() {
        for (let i = 0; i < 54; i++) {
            const flake = this.add.circle(
                Phaser.Math.Between(0, this.worldWidth),
                Phaser.Math.Between(0, this.h),
                Phaser.Math.FloatBetween(1.4, 3.4),
                0xffffff,
                Phaser.Math.FloatBetween(0.35, 0.85)
            );
            flake.setDepth(40);
            flake.setScrollFactor(Phaser.Math.FloatBetween(0.5, 1));

            this.tweens.add({
                targets: flake,
                y: this.h + 12,
                duration: Phaser.Math.Between(6000, 14000),
                repeat: -1,
                delay: Phaser.Math.Between(0, 8000),
                ease: "Linear"
            });
            this.tweens.add({
                targets: flake,
                x: flake.x + Phaser.Math.Between(-40, 40),
                duration: Phaser.Math.Between(2400, 5200),
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 建立主角木木。
     * @returns {void}
     */
    createPlayer() {
        /** @type {any} */
        this.mumu = this.physics.add.sprite(200, this.groundY, "mumu");
        this.mumu.setOrigin(0.5, 1);
        this.mumu.setScale(0.42);
        this.mumu.setDepth(20);
        this.mumu.setCollideWorldBounds(true);
        this.mumu.body.setAllowGravity(false);

        // 雪地陰影
        /** @type {any} */
        this.mumuShadow = this.add.ellipse(200, this.groundY + 8, 86, 20, 0x1b2440, 0.24);
        this.mumuShadow.setDepth(19);

        // 目標位置（點擊移動）
        /** @type {number} */
        this.targetX = 200;
        /** @type {boolean} */
        this.isMoving = false;
        /** @type {number} */
        this.moveDirection = 0;
    }

    /**
     * 建立跟隨列車的基礎夥伴（三角龍）。
     * @returns {void}
     */
    createFollowerBase() {
        /** @type {any} */
        this.tri = this.physics.add.sprite(120, this.groundY, "triceratops");
        this.tri.setOrigin(0.5, 1);
        this.tri.setScale(0.38);
        this.tri.setDepth(18);
        this.tri.body.setAllowGravity(false);
    }

    /**
     * 建立三位音樂夥伴。
     * @returns {void}
     */
    createCritters() {
        for (const cfg of CRITTERS) {
            /** @type {any} */
            const sprite = this.physics.add.sprite(cfg.x, this.groundY, cfg.sprite);
            sprite.setOrigin(0.5, 1);
            sprite.setScale(0.36);
            sprite.setDepth(15);
            sprite.body.setAllowGravity(false);

            // 頭頂跳動音符指引光圈
            /** @type {any} */
            const halo = this.add.circle(cfg.x, this.groundY - 92, 26, COLOR.WARM, 0.16);
            halo.setDepth(14);

            /** @type {any} */
            const note = this.add.image(cfg.x, this.groundY - 96, "note");
            note.setScale(0.16);
            note.setDepth(16);

            // 音符上下跳動
            this.tweens.add({
                targets: note,
                y: note.y - 10,
                duration: 760,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
            this.tweens.add({
                targets: halo,
                alpha: { from: 0.16, to: 0.42 },
                scale: { from: 1, to: 1.22 },
                duration: 900,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });

            // 點擊喚醒
            sprite.setInteractive({ useHandCursor: true });
            sprite.on("pointerdown", () => this.tryWakeCritter(cfg));

            this.critters.push({ ...cfg, sprite, halo, note, awakened: false });
        }
    }

    /**
     * 建立滿螢幕 Toyetic 彩蛋。
     * @returns {void}
     */
    createEasterEggs() {
        /** @type {any[]} */
        this.eggs = [];

        // ── 松樹 + 鈴鐺 ──
        for (const tx of [380, 900, 1520, 2100]) {
            /** @type {any} */
            const tree = this.add.image(tx, this.groundY, "tree");
            tree.setOrigin(0.5, 1);
            tree.setScale(0.34);
            tree.setDepth(12);
            tree.setInteractive({ useHandCursor: true });

            /** @type {any} */
            const bell = this.add.image(tx + 26, this.groundY - 78, "bell");
            bell.setScale(0.14);
            bell.setDepth(13);
            bell.setInteractive({ useHandCursor: true });

            /** @type {any} */
            const ring = (/** @type {any} */ target) => {
                const sound = this.registry.get("sound");
                if (sound) sound.playBell();
                this.tweens.add({
                    targets: target,
                    angle: { from: -14, to: 14 },
                    duration: 110,
                    yoyo: true,
                    repeat: 2,
                    ease: "Sine.easeInOut"
                });
                this.spawnSnowPuff(target.x, target.y);
            };

            tree.on("pointerdown", () => {
                ring(tree);
                this.tweens.add({
                    targets: tree,
                    angle: { from: -3, to: 3 },
                    duration: 150,
                    yoyo: true,
                    repeat: 2,
                    ease: "Sine.easeInOut"
                });
            });
            bell.on("pointerdown", () => ring(bell));

            this.eggs.push({ type: "tree", obj: tree });
        }

        // ── 發光彩蛋雪堆 ──
        for (const sx of [500, 1080, 1880]) {
            /** @type {any} */
            const mound = this.add.ellipse(sx, this.groundY + 6, 120, 46, 0xffffff, 0.92);
            mound.setDepth(11);
            /** @type {any} */
            const glow = this.add.circle(sx, this.groundY - 6, 22, COLOR.WARM, 0.3);
            glow.setDepth(12);

            this.tweens.add({
                targets: glow,
                alpha: { from: 0.3, to: 0.75 },
                scale: { from: 1, to: 1.35 },
                duration: 1000,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });

            mound.setInteractive({ useHandCursor: true });
            mound.on("pointerdown", () => {
                const sound = this.registry.get("sound");
                if (sound) sound.playBubblePop();
                this.tweens.add({
                    targets: mound,
                    scaleY: { from: 1, to: 1.3 },
                    scaleX: { from: 1, to: 0.78 },
                    duration: 150,
                    yoyo: true,
                    ease: "Back.easeOut"
                });
                // 彈出音符與星粉
                for (let i = 0; i < 3; i++) {
                    const note = this.add.image(sx, this.groundY - 30, "note");
                    note.setScale(0.14);
                    note.setDepth(30);
                    this.tweens.add({
                        targets: note,
                        y: note.y - 90 - i * 18,
                        x: note.x + (i - 1) * 26,
                        alpha: 0,
                        duration: 800 + i * 120,
                        ease: "Cubic.easeOut",
                        onComplete: () => note.destroy()
                    });
                }
                this.spawnStarDust(sx, this.groundY - 24);
            });
        }

        // ── 發光恐龍蛋 ──
        for (const ex of [760, 1400, 2020]) {
            /** @type {any} */
            const egg = this.add.image(ex, this.groundY - 6, "egg");
            egg.setOrigin(0.5, 1);
            egg.setScale(0.3);
            egg.setDepth(12);
            egg.setInteractive({ useHandCursor: true });

            this.tweens.add({
                targets: egg,
                angle: { from: -4, to: 4 },
                duration: 1400,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });

            egg.on("pointerdown", () => {
                const sound = this.registry.get("sound");
                if (sound) sound.playNote("music_box", "G5", 0.8);
                this.tweens.add({
                    targets: egg,
                    scaleX: { from: 0.3, to: 0.24 },
                    scaleY: { from: 0.3, to: 0.37 },
                    duration: 140,
                    yoyo: true,
                    ease: "Quad.easeOut"
                });
                this.spawnStarDust(ex, this.groundY - 34);
            });
        }
    }

    /**
     * 終點的巨大打瞌睡雲朵怪 Boss。
     * @returns {void}
     */
    createBoss() {
        /** @type {any} */
        this.boss = new CloudMonster(this, this.worldWidth - 180, this.groundY - 150, {
            scale: 1.9,
            withStar: false
        });
        this.boss.setDepth(17);
        this.boss.float();

        // 睡覺的 Z（以文字呈現，非 Emoji）
        /** @type {any} */
        this.zzz = this.add.text(this.boss.x + 70, this.boss.y - 60, "Z", {
            font: font(26),
            color: "#dce8fb"
        }).setDepth(25).setAlpha(0.8);

        this.tweens.add({
            targets: this.zzz,
            y: this.zzz.y - 34,
            alpha: { from: 0.8, to: 0 },
            duration: 2200,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        // 指引箭頭（指向 Boss）
        this.boss.setInteractive();
        this.boss.on("pointerdown", () => this.tryMeetBoss());
    }

    /**
     * 建立 HUD。
     * @returns {void}
     */
    createHud() {
        this.hud = new HudOverlay(this, {
            onRestart: () => this.restart(),
            onMuteChange: () => { }
        });
        this.hud.setStars(0, 3);
    }

    /* ---------------------------------------------------------------- *
     * 輸入
     * ---------------------------------------------------------------- */

    /**
     * 綁定鍵盤與指標輸入。
     * @returns {void}
     */
    bindInput() {
        /** @type {any} */
        const keyboard = this.input.keyboard;

        /** @type {any} */
        this.keyHandler = (/** @type {any} */ event) => {
            const key = event.key;
            if (key === "ArrowLeft" || key === "a" || key === "A") {
                this.moveDirection = -1;
                this.isMoving = true;
            } else if (key === "ArrowRight" || key === "d" || key === "D") {
                this.moveDirection = 1;
                this.isMoving = true;
            }
        };
        /** @type {any} */
        this.keyUpHandler = (/** @type {any} */ event) => {
            const key = event.key;
            if (key === "ArrowLeft" || key === "a" || key === "A") {
                if (this.moveDirection < 0) this.isMoving = false;
            } else if (key === "ArrowRight" || key === "d" || key === "D") {
                if (this.moveDirection > 0) this.isMoving = false;
            }
        };
        keyboard?.on("keydown", this.keyHandler);
        keyboard?.on("keyup", this.keyUpHandler);

        // 點擊雪地移動
        /** @type {any} */
        this.pointerHandler = (/** @type {any} */ pointer) => {
            if (this.challenge || this.finalePlaying) return;
            const worldX = pointer.worldX;
            if (worldX === undefined || Number.isNaN(worldX)) return;
            this.targetX = Phaser.Math.Clamp(worldX, 40, this.worldWidth - 40);
            this.isMoving = true;
            this.moveDirection = 0;
        };
        this.input.on("pointerdown", this.pointerHandler);

        this.events.once("shutdown", () => {
            keyboard?.off("keydown", this.keyHandler);
            keyboard?.off("keyup", this.keyUpHandler);
            this.input.off("pointerdown", this.pointerHandler);
        });
    }

    /* ---------------------------------------------------------------- *
     * 開場劇情演出（G4.2）
     * ---------------------------------------------------------------- */

    /**
     * 開場 3 秒動態劇情演出。
     * @returns {void}
     */
    playIntro() {
        if (this.introPlayed) return;
        this.introPlayed = true;

        const cam = this.cameras.main;

        // 1) 鏡頭帶到雲朵怪（世界右側）
        cam.stopFollow();
        cam.pan(this.worldWidth - 420, this.groundY - 220, 900, "Sine.easeInOut");

        // 2) 雲朵怪偷吃北極星 → 打嗝
        this.time.delayedCall(900, () => {
            if (this.boss) this.boss.hiccup();
            this.spawnStarDust(this.boss.x - 40, this.boss.y - 20);
        });

        // 3) 旁白泡泡
        this.time.delayedCall(1250, async () => {
            await this.sayBubble("星星被吞了！", this.boss.x, this.boss.y - 130, "cloud");
        });

        // 4) 鏡頭推回木木
        this.time.delayedCall(2900, () => {
            cam.pan(200, this.groundY - 120, 850, "Sine.easeInOut");
        });

        this.time.delayedCall(3700, async () => {
            await this.sayBubble("用音樂逗牠笑！", this.mumu.x, this.mumu.y - 110, "mumu");
            cam.startFollow(this.mumu, true, 0.08, 0.08);
            this.updateArrow();
        });
    }

    /**
     * 顯示一句漫畫泡泡。
     * @param {string} text
     * @param {number} x
     * @param {number} y
     * @param {"mumu"|"triceratops"|"cloud"|"narrator"} [speaker]
     * @returns {Promise<void>}
     */
    sayBubble(text, x, y, speaker = "narrator") {
        const bubble = new ComicBubble(this, x, y, text, { speaker });
        const delay = Math.max(1400, text.length * 190);
        this.time.delayedCall(delay, () => bubble.finish());
        return bubble.wait();
    }

    /* ---------------------------------------------------------------- *
     * 移動與跟隨
     * ---------------------------------------------------------------- */

    /**
     * 每幀更新（移動、跟隨列車）。
     * @returns {void}
     */
    update() {
        this.updateMovement();
        this.updateFollowers();
        this.updateShadow();
        if (this.hud) this.updateArrow();
    }

    /**
     * 更新木木移動。
     * @returns {void}
     */
    updateMovement() {
        if (this.challenge || this.finalePlaying) {
            this.mumu.body.setVelocityX(0);
            return;
        }

        /** @type {number} */
        let velocity = 0;
        const speed = 260;

        if (this.moveDirection !== 0) {
            velocity = this.moveDirection * speed;
        } else if (this.isMoving) {
            const diff = this.targetX - this.mumu.x;
            if (Math.abs(diff) < 14) {
                this.isMoving = false;
            } else {
                velocity = Math.sign(diff) * speed;
            }
        }

        this.mumu.body.setVelocityX(velocity);

        // 面朝移動方向
        if (velocity !== 0) {
            this.mumu.setScale(Math.abs(this.mumu.scaleX) * (velocity > 0 ? 1 : -1), this.mumu.scaleY);
        }

        // 跑跳動畫（squash & stretch）
        if (velocity !== 0) {
            if (!this._bobTween) {
                this._bobTween = this.tweens.add({
                    targets: this.mumu,
                    scaleY: { from: 0.42, to: 0.48 },
                    duration: 190,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut"
                });
            }
            // 濺起雪粉
            if (Phaser.Math.Between(0, 3) === 0) {
                this.spawnSnowPuff(this.mumu.x, this.groundY, 3);
            }
        } else if (this._bobTween) {
            this._bobTween.remove();
            this._bobTween = null;
            this.mumu.setScale(Math.abs(this.mumu.scaleX) * 0.42, 0.42);
        }
    }

    /**
     * 更新跟隨列車（三角龍 + 已喚醒夥伴）。
     * @returns {void}
     */
    updateFollowers() {
        // 三角龍：以彈簧方式跟隨木木
        const triTargetX = this.mumu.x - 74;
        this.tri.x = Phaser.Math.Linear(this.tri.x, triTargetX, 0.045);
        this.tri.y = this.groundY + Math.abs(Math.sin(this.time.now / 190)) * 9;

        // 已喚醒的夥伴：排隊跟隨
        this.followers.forEach((/** @type {any} */ follower, /** @type {number} */ index) => {
            const offset = -(150 + index * 66);
            const targetX = this.mumu.x + offset;
            follower.sprite.x = Phaser.Math.Linear(follower.sprite.x, targetX, 0.032);
            follower.sprite.y = this.groundY + Math.abs(Math.sin(this.time.now / 210 + index)) * 8;
        });
    }

    /**
     * 更新主角陰影。
     * @returns {void}
     */
    updateShadow() {
        if (this.mumuShadow) {
            this.mumuShadow.x = this.mumu.x;
            this.mumuShadow.y = this.groundY + 8;
        }
    }

    /**
     * 更新指引箭頭（指向下一位未喚醒的夥伴或 Boss）。
     * @returns {void}
     */
    updateArrow() {
        if (!this.hud) return;
        const next = this.critters.find((/** @type {any} */ c) => !c.awakened);
        if (next) {
            this.hud.setArrowTarget(next.x, this.groundY - 210);
            return;
        }
        if (this.starsCollected >= 3) {
            this.hud.setArrowTarget(this.worldWidth - 180, this.groundY - 300);
            return;
        }
        this.hud.setArrowTarget(null);
    }

    /* ---------------------------------------------------------------- *
     * 夥伴喚醒（G5）
     * ---------------------------------------------------------------- */

    /**
     * 嘗試喚醒夥伴（走近或點擊皆可）。
     * @param {any} cfg
     * @returns {void}
     */
    tryWakeCritter(cfg) {
        if (cfg.awakened || this.challenge || this.finalePlaying) return;

        // 距離過遠 → 提示玩家走近
        const distance = Math.abs(this.mumu.x - cfg.x);
        if (distance > 200) {
            this.showHint(`${cfg.name}在那裡，走近一點！`, cfg.x, cfg.y - 140);
            return;
        }

        cfg.awakened = true;

        // 喚醒動畫：光圈爆發
        this.tweens.add({
            targets: cfg.halo,
            alpha: 0,
            scale: 2.4,
            duration: 420,
            ease: "Cubic.easeOut"
        });
        this.tweens.add({
            targets: cfg.note,
            alpha: 0,
            y: cfg.note.y - 50,
            duration: 420,
            onComplete: () => {
                if (cfg.note) cfg.note.destroy();
                if (cfg.halo) cfg.halo.destroy();
            }
        });

        // 夥伴跳躍
        this.tweens.add({
            targets: cfg.sprite,
            y: this.groundY - 26,
            duration: 200,
            yoyo: true,
            ease: "Back.easeOut"
        });

        // 開始音樂挑戰
        this.challenge = new MusicChallenge(this, {
            critter: cfg.sprite,
            instrument: cfg.instrument,
            melody: cfg.melody,
            onComplete: () => this.onCritterJoined(cfg)
        });
        this.challenge.start();
    }

    /**
     * 夥伴加入跟隨列車。
     * @param {any} cfg
     * @returns {void}
     */
    onCritterJoined(cfg) {
        this.challenge = null;

        // 加入跟隨隊伍
        this.followers.push({ sprite: cfg.sprite, cfg });

        // 星星計數 +1
        this.starsCollected += 1;
        if (this.hud) this.hud.setStars(this.starsCollected, 3);

        // 柔和星光彩帶
        this.emitCelebrationRibbon(cfg.sprite.x, cfg.sprite.y - 40);

        // 提示
        this.showHint(`${cfg.name}加入隊伍啦！`, cfg.sprite.x, cfg.sprite.y - 140);

        this.updateArrow();

        // 集滿 3 位 → 提示前往終點
        if (this.starsCollected >= 3) {
            this.time.delayedCall(1600, () => {
                this.showHint("去找打瞌睡的雲朵怪吧！", this.mumu.x, this.mumu.y - 130);
            });
        }
    }

    /* ---------------------------------------------------------------- *
     * Boss 大合唱（G6）
     * ---------------------------------------------------------------- */

    /**
     * 嘗試與 Boss 互動。
     * @returns {void}
     */
    tryMeetBoss() {
        if (this.finalePlaying || this.bossEncountered) return;

        const distance = Math.abs(this.mumu.x - this.boss.x);
        if (distance > 260) {
            this.showHint("雲朵怪在前面呢！", this.boss.x, this.boss.y - 170);
            return;
        }

        if (this.starsCollected < 3) {
            // 還沒集滿 → 可愛地打呼 + 泡泡提示
            if (this.boss) this.boss.giggle();
            const sound = this.registry.get("sound");
            if (sound) sound.playNote("music_box", "E5", 0.6);
            this.showHint(
                `還差 ${3 - this.starsCollected} 位音樂夥伴喔！`,
                this.boss.x,
                this.boss.y - 170
            );
            return;
        }

        this.startFinale();
    }

    /**
     * 開始最終高潮大合唱。
     * @returns {void}
     */
    startFinale() {
        if (this.finalePlaying) return;
        this.finalePlaying = true;
        this.bossEncountered = true;

        const sound = this.registry.get("sound");
        if (sound) sound.playVictoryFanfare();

        // 攝影機推近
        this.cameras.main.stopFollow();
        this.cameras.main.pan(this.boss.x - 160, this.groundY - 200, 800, "Sine.easeInOut");

        // 全員列隊
        const squad = [this.mumu, this.tri, ...this.followers.map((/** @type {any} */ f) => f.sprite)];
        squad.forEach((/** @type {any} */ member, /** @type {number} */ i) => {
            member.x = this.boss.x - 340 + i * 78;
            member.y = this.groundY;
        });

        // 4 拍歡樂大合唱：玩家跟著閃光音符連點
        this.time.delayedCall(900, () => this.startChorus());
    }

    /**
     * 大合唱：跟著閃光音符連點完成 4 拍。
     * @returns {void}
     */
    startChorus() {
        /** @type {number} 大合唱總拍數 */
        this.chorusTotal = 4;
        /** @type {number} 目前已完成的拍數 */
        this.chorusBeatIndex = 0;

        /** @type {any} */
        this.chorusBeat = this.add.circle(this.scale.width / 2, this.groundY - 150, 42, COLOR.WARM, 0.9);
        this.chorusBeat.setScrollFactor(0);
        this.chorusBeat.setDepth(50);
        this.chorusBeat.setStrokeStyle(4, 0xffffff, 0.95);

        // 節拍按鈕中心的北極星圖示（讓玩家一眼知道這是節拍鈕）
        /** @type {any} */
        this.chorusStar = this.add.image(this.scale.width / 2, this.groundY - 150, "star");
        this.chorusStar.setScrollFactor(0);
        this.chorusStar.setScale(0.17);
        this.chorusStar.setDepth(51);
        this.chorusStar.setAlpha(0.95);

        /** @type {any} */
        this.chorusText = this.add.text(
            this.scale.width / 2, this.groundY - 220, "一起唱！",
            { font: font(24), color: "#fdfaf2", stroke: "#1b2440", strokeThickness: 5 }
        ).setOrigin(0.5).setScrollFactor(0).setDepth(51);

        this.chorusBeat.setInteractive({ useHandCursor: true });
        this.chorusBeat.on("pointerdown", () => this.onChorusBeat());

        /** @type {any} */
        this.chorusTimer = this.time.addEvent({
            delay: 900,
            loop: true,
            callback: () => {
                // 節拍提示（自動脈動）
                this.tweens.add({
                    targets: [this.chorusBeat, this.chorusStar],
                    scale: { from: 1, to: 1.16 },
                    duration: 200,
                    yoyo: true,
                    ease: "Sine.easeInOut"
                });
            }
        });
    }

    /**
     * 玩家點擊節拍。
     * @returns {void}
     */
    onChorusBeat() {
        if (!this.finalePlaying) return;

        /** @type {any} */
        const sound = this.registry.get("sound");
        if (sound) {
            const notes = ["C5", "E5", "G5", "C6"];
            sound.playNote("harp", notes[this.chorusBeatIndex % notes.length], 1);
        }

        this.tweens.add({
            targets: this.chorusBeat,
            scale: { from: 1.3, to: 1 },
            duration: 160,
            ease: "Back.easeOut"
        });

        // 全員跳躍
        const squad = [this.mumu, this.tri, ...this.followers.map((/** @type {any} */ f) => f.sprite)];
        squad.forEach((/** @type {any} */ member) => {
            this.tweens.add({
                targets: member,
                y: this.groundY - 26,
                duration: 140,
                yoyo: true,
                ease: "Back.easeOut"
            });
        });

        this.chorusBeatIndex = (this.chorusBeatIndex || 0) + 1;

        if (this.chorusBeatIndex >= this.chorusTotal) {
            this.onChorusComplete();
        }
    }

    /**
     * 大合唱完成 → 雲朵怪爆笑並吐出北極星。
     * @returns {void}
     */
    onChorusComplete() {
        if (this.chorusTimer) {
            this.chorusTimer.remove();
            this.chorusTimer = null;
        }
        if (this.chorusBeat) {
            this.chorusBeat.disableInteractive();
        }

        // 淡出節拍按鈕與標題（避免北極星飛天時圓鈕殘留畫面）
        for (const obj of [this.chorusBeat, this.chorusStar, this.chorusText]) {
            if (!obj) continue;
            this.tweens.add({
                targets: obj,
                alpha: 0,
                scale: obj === this.chorusBeat ? 0.6 : undefined,
                duration: 420,
                ease: "Quad.easeIn",
                onComplete: () => {
                    if (obj && obj.destroy) obj.destroy();
                }
            });
        }
        this.chorusBeat = null;
        this.chorusStar = null;
        this.chorusText = null;

        // 攝影機微震動
        this.cameras.main.shake(420, 0.008);

        // 雲朵怪捧腹大笑
        if (this.boss) {
            this.boss.giggle();
            this.time.delayedCall(700, () => {
                if (this.boss) {
                    this.boss.burpStar((/** @type {any} */ star) => {
                        // 北極星飛回夜空
                        this.tweens.add({
                            targets: star,
                            y: star.y - 420,
                            scale: 2.4,
                            alpha: 0.15,
                            duration: 1400,
                            ease: "Cubic.easeOut",
                            onComplete: () => {
                                star.destroy();
                                this.enterVictory();
                            }
                        });
                    });
                }
            });
        }
    }

    /**
     * 進入結算畫面。
     * @returns {void}
     */
    enterVictory() {
        this.cameras.main.fadeOut(420, 5, 12, 30);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("VictoryScene");
        });
    }

    /* ---------------------------------------------------------------- *
     * 粒子與提示
     * ---------------------------------------------------------------- */

    /**
     * 濺起雪粉。
     * @param {number} x
     * @param {number} y
     * @param {number} [count]
     * @returns {void}
     */
    spawnSnowPuff(x, y, count = 5) {
        for (let i = 0; i < count; i++) {
            const puff = this.add.circle(x, y, Phaser.Math.FloatBetween(2, 4.5), 0xffffff, 0.85);
            puff.setDepth(22);
            this.tweens.add({
                targets: puff,
                y: y - Phaser.Math.Between(16, 40),
                x: x + Phaser.Math.Between(-24, 24),
                alpha: 0,
                duration: 480,
                ease: "Cubic.easeOut",
                onComplete: () => puff.destroy()
            });
        }
    }

    /**
     * 星塵爆發。
     * @param {number} x
     * @param {number} y
     * @returns {void}
     */
    spawnStarDust(x, y) {
        for (let i = 0; i < 12; i++) {
            const dust = this.add.circle(
                x, y, Phaser.Math.FloatBetween(1.6, 3.6), COLOR.STAR, 0.95
            );
            dust.setDepth(26);
            const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
            const dist = Phaser.Math.Between(30, 96);
            this.tweens.add({
                targets: dust,
                x: x + Math.cos(angle) * dist,
                y: y + Math.sin(angle) * dist,
                alpha: 0,
                scale: 0.3,
                duration: 620,
                ease: "Cubic.easeOut",
                onComplete: () => dust.destroy()
            });
        }
    }

    /**
     * 柔和星光彩帶（夥伴加入慶祝）。
     * @param {number} x
     * @param {number} y
     * @returns {void}
     */
    emitCelebrationRibbon(x, y) {
        const colors = [COLOR.WARM, COLOR.AURORA_1, COLOR.AURORA_2, COLOR.AURORA_3, 0xff8a65];
        for (let i = 0; i < 22; i++) {
            const ribbon = this.add.rectangle(
                x + Phaser.Math.Between(-70, 70),
                y + Phaser.Math.Between(-30, 30),
                Phaser.Math.Between(4, 9),
                Phaser.Math.Between(12, 26),
                colors[i % colors.length],
                0.92
            );
            ribbon.setDepth(28);
            ribbon.setAngle(Phaser.Math.Between(0, 180));
            this.tweens.add({
                targets: ribbon,
                y: ribbon.y - Phaser.Math.Between(90, 220),
                x: ribbon.x + Phaser.Math.Between(-70, 70),
                angle: ribbon.angle + Phaser.Math.Between(-180, 180),
                alpha: 0,
                duration: Phaser.Math.Between(900, 1500),
                ease: "Cubic.easeOut",
                onComplete: () => ribbon.destroy()
            });
        }
    }

    /**
     * 顯示提示泡泡。
     * @param {string} text
     * @param {number} x
     * @param {number} y
     * @returns {void}
     */
    showHint(text, x, y) {
        const bubble = new ComicBubble(this, x, y, text, { speaker: "narrator" });
        this.time.delayedCall(1900, () => bubble.finish());
    }

    /**
     * 重來（從標題重玩）。
     * @returns {void}
     */
    restart() {
        this.cameras.main.fadeOut(240, 5, 12, 30);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            this.scene.start("TitleScene");
        });
    }
}
