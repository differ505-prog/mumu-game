/**
 * G5：`MusicChallenge` —— 音樂魔法共鳴關卡節點。
 *
 * 流程：
 * 1. 玩家走近或點擊未喚醒的夥伴 → 攝影機推近特寫（zoomTo 1.16）
 * 2. 底部浮出 3–4 顆大尺寸發光魔法墊（hit area >= 68px）
 * 3. 夥伴依序跳起演奏旋律 → 輪到玩家點擊魔法墊重現
 * 4. 每拍對一音 → 發射發光粒子星光流飛向夥伴 + 播放真實樂器音
 * 5. 拍錯 → 溫柔搖頭重播（不懲罰）
 * 6. 成功 → 夥伴加入跟隨列車
 */

import { COLOR, font } from "../constants.js";

/** 魔法墊外觀（顏色 + 圖案符號，非 Emoji）。 */
const PAD_STYLE = {
    C5: { color: 0xf1c40f, symbol: "●", label: "C5" },
    D5: { color: 0x5ce1a6, symbol: "▲", label: "D5" },
    E5: { color: 0x63b3ff, symbol: "■", label: "E5" },
    G5: { color: 0xc77dff, symbol: "◆", label: "G5" },
    A5: { color: 0xff8a65, symbol: "+", label: "A5" }
};

export default class MusicChallenge {
    /**
     * @param {Phaser.Scene} scene
     * @param {{
     *   critter: any,
     *   instrument: string,
     *   melody: string[],
     *   onComplete: () => void,
     *   onStart?: () => void
     * }} config
     */
    constructor(scene, config) {
        this.scene = scene;
        this.critter = config.critter;
        this.instrument = config.instrument;
        this.melody = Array.isArray(config.melody) ? config.melody : [];
        this.onComplete = config.onComplete;
        this.onStart = config.onStart;

        /** @type {any[]} */
        this.pads = [];
        /** @type {number} */
        this.stepIndex = 0;
        /** @type {boolean} */
        this.active = false;
        /** @type {boolean} */
        this.awaitingPlayer = false;
        /** @type {any} */
        this._melodyTimer = null;
        /** @type {any[]} */
        this._particles = [];
    }

    /**
     * 開始挑戰（攝影機推近 + 顯示魔法墊 + 夥伴示範）。
     * @returns {void}
     */
    start() {
        if (this.active) return;
        this.active = true;
        this.stepIndex = 0;

        if (typeof this.onStart === "function") this.onStart();

        // ── 攝影機平移至夥伴（維持 zoom = 1，避免放大後底部魔法墊被擠出手機畫面）──
        const cam = this.scene.cameras.main;
        if (cam && typeof cam.pan === "function") {
            const targetY = this.scene.scale.height / 2;
            cam.pan(this.critter.x, targetY, 420, "Sine.easeInOut");
        }

        this.createPads();
        this.showHint();

        // 稍候讓夥伴示範旋律
        this.scene.time.delayedCall(700, () => this.playDemonstration());
    }

    /**
     * 顯示提示文字。
     * @returns {void}
     */
    showHint() {
        const w = this.scene.scale.width;
        /** @type {any} */
        this.hint = this.scene.add
            .text(w / 2, this.scene.scale.height * 0.2, "聽好音，再照著按～", {
                font: font(22),
                color: "#fdfaf2",
                align: "center",
                stroke: "#1b2440",
                strokeThickness: 5
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(70);
    }

    /**
     * 建立底部魔法墊（3–4 顆，hit area >= 68px）。
     * @returns {void}
     */
    createPads() {
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const notes = [...new Set(this.melody)].slice(0, 4);
        const padSize = Math.max(68, Math.min(96, (w - 80) / notes.length - 16));
        const gap = 18;
        const totalW = notes.length * padSize + (notes.length - 1) * gap;
        const startX = (w - totalW) / 2 + padSize / 2;
        const y = h - Math.max(96, h * 0.16);

        notes.forEach((note, i) => {
            const style = PAD_STYLE[note] || PAD_STYLE.C5;
            const x = startX + i * (padSize + gap);

            // 發光底
            /** @type {any} */
            const glow = this.scene.add.circle(x, y, padSize * 0.62, style.color, 0.32);
            glow.setScrollFactor(0);
            glow.setDepth(70);

            /** @type {any} */
            const pad = this.scene.add.circle(x, y, padSize * 0.5, style.color, 0.92);
            pad.setStrokeStyle(4, 0xffffff, 0.9);
            pad.setScrollFactor(0);
            pad.setDepth(71);

            /** @type {any} */
            const symbol = this.scene.add.text(x, y - 6, style.symbol, {
                font: font(Math.round(padSize * 0.36)),
                color: "#ffffff"
            }).setOrigin(0.5).setScrollFactor(0).setDepth(72);

            /** @type {any} */
            const label = this.scene.add.text(x, y + padSize * 0.32, style.label, {
                font: font(15),
                color: "#ffffff"
            }).setOrigin(0.5).setScrollFactor(0).setDepth(72);

            // 點擊區（放大到 >= 68px 觸控目標）
            /** @type {any} */
            const hit = this.scene.add.zone(x, y, Math.max(68, padSize), Math.max(68, padSize));
            hit.setDepth(73);
            hit.setScrollFactor(0);
            hit.setInteractive({ useHandCursor: true });
            hit.on("pointerdown", () => this.handlePadTap(note));

            this.pads.push({ note, pad, glow, symbol, label, hit, x, y, padSize });

            // 浮動呼吸
            this.scene.tweens.add({
                targets: [pad, glow],
                scaleY: { from: 1, to: 1.06 },
                scaleX: { from: 1, to: 0.96 },
                duration: 1000 + i * 130,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        });
    }

    /**
     * 夥伴示範旋律（依序跳起發光演奏）。
     * @returns {void}
     */
    playDemonstration() {
        this.awaitingPlayer = false;
        this.stepIndex = 0;

        /** @type {any} */
        const sound = this.scene.registry.get("sound");

        const step = () => {
            if (!this.active) return;
            if (this.stepIndex >= this.melody.length) {
                // 示範結束 → 輪到玩家（必須重設 stepIndex，否則永遠答錯）
                this.scene.time.delayedCall(320, () => {
                    if (!this.active) return;
                    this.stepIndex = 0;
                    this.awaitingPlayer = true;
                    if (this.hint) this.hint.setText("換你來按！");
                });
                return;
            }

            const note = this.melody[this.stepIndex];
            if (sound) sound.playNote(this.instrument, note, 0.95);
            this.pulseCritter();
            this.pulsePad(note, 1.28);

            this.stepIndex += 1;
            this._melodyTimer = this.scene.time.delayedCall(520, step);
        };

        step();
    }

    /**
     * 夥伴跳起發光。
     * @returns {void}
     */
    pulseCritter() {
        if (!this.critter || !this.critter.active) return;
        const base = this.critter.scaleY ?? 1;
        this.scene.tweens.add({
            targets: this.critter,
            y: this.critter.y - 22,
            duration: 150,
            yoyo: true,
            ease: "Back.easeOut"
        });
        this.scene.tweens.add({
            targets: this.critter,
            scaleY: { from: base, to: base * 1.12 },
            duration: 150,
            yoyo: true,
            ease: "Back.easeOut"
        });
    }

    /**
     * 指定魔法墊發光脈動。
     * @param {string} note
     * @param {number} [scale]
     * @returns {void}
     */
    pulsePad(note, scale = 1.2) {
        const entry = this.pads.find((p) => p.note === note);
        if (!entry) return;
        this.scene.tweens.add({
            targets: [entry.pad, entry.glow],
            scale: { from: 1, to: scale },
            duration: 140,
            yoyo: true,
            ease: "Quad.easeOut"
        });
    }

    /**
     * 玩家點擊魔法墊。
     * @param {string} note
     * @returns {void}
     */
    handlePadTap(note) {
        if (!this.active || !this.awaitingPlayer) {
            // 非作答階段 → 仍給予輕微回饋（不懲罰）
            const sound = this.scene.registry.get("sound");
            if (sound) sound.playNote("music_box", note, 0.42);
            this.pulsePad(note, 1.12);
            return;
        }

        const expected = this.melody[this.stepIndex];

        if (note === expected) {
            // ── 答對 ──
            const sound = this.scene.registry.get("sound");
            if (sound) sound.playNote(this.instrument, note, 1);

            this.pulsePad(note, 1.3);
            this.pulseCritter();
            this.emitStarStream(note);

            this.stepIndex += 1;

            if (this.stepIndex >= this.melody.length) {
                this.awaitingPlayer = false;
                this.scene.time.delayedCall(420, () => this.succeed());
            }
        } else {
            // ── 拍錯：溫柔搖頭重播，不懲罰 ──
            this.shakeHead();
        }
    }

    /**
     * 答對時發射發光粒子星光流飛向夥伴。
     * @param {string} note
     * @returns {void}
     */
    emitStarStream(note) {
        const entry = this.pads.find((p) => p.note === note);
        if (!entry || !this.critter) return;

        const targetX = this.critter.x;
        const targetY = this.critter.y;

        // 魔法墊為 scrollFactor = 0（螢幕座標），需換算為世界座標才能飛向夥伴
        const cam = this.scene.cameras.main;
        const scrollX = cam ? cam.scrollX : 0;
        const scrollY = cam ? cam.scrollY : 0;
        const startX = scrollX + entry.x;
        const startY = scrollY + entry.y;

        for (let i = 0; i < 10; i++) {
            const spark = this.scene.add.circle(
                startX + Phaser.Math.Between(-14, 14),
                startY + Phaser.Math.Between(-14, 14),
                Phaser.Math.FloatBetween(2.4, 5),
                COLOR.STAR,
                0.95
            );
            spark.setDepth(75);
            this._particles.push(spark);

            this.scene.tweens.add({
                targets: spark,
                x: targetX,
                y: targetY,
                scale: 0.25,
                alpha: 0.15,
                duration: 520 + i * 34,
                ease: "Cubic.easeIn",
                onComplete: () => {
                    spark.destroy();
                    this._particles = this._particles.filter((p) => p !== spark);
                }
            });
        }
    }

    /**
     * 溫柔搖頭（拍錯回饋）。
     * @returns {void}
     */
    shakeHead() {
        if (!this.critter || !this.critter.active) return;
        const originX = this.critter.x;
        this.scene.tweens.add({
            targets: this.critter,
            x: { from: originX - 8, to: originX + 8 },
            duration: 110,
            yoyo: true,
            repeat: 2,
            ease: "Sine.easeInOut",
            onComplete: () => {
                if (this.critter && this.critter.active) this.critter.x = originX;
            }
        });
        // 重新示範
        this.scene.time.delayedCall(420, () => {
            if (this.active) {
                this.awaitingPlayer = false;
                this.stepIndex = 0;
                if (this.hint) this.hint.setText("再聽一次～");
                this.playDemonstration();
            }
        });
    }

    /**
     * 挑戰成功。
     * @returns {void}
     */
    succeed() {
        this.active = false;
        const sound = this.scene.registry.get("sound");
        if (sound) sound.playVictoryFanfare();

        if (this.hint) {
            this.hint.setText("太好聽了！你加入我們吧！");
            this.scene.tweens.add({
                targets: this.hint,
                alpha: 0,
                delay: 1500,
                duration: 400,
                onComplete: () => {
                    if (this.hint) this.hint.destroy();
                }
            });
        }

        // 夥伴歡呼跳躍
        if (this.critter && this.critter.active) {
            this.scene.tweens.add({
                targets: this.critter,
                y: this.critter.y - 34,
                duration: 210,
                yoyo: true,
                repeat: 2,
                ease: "Back.easeOut"
            });
        }

        this.cleanupPads();

        // 攝影機復原（回到木木身上，維持 zoom = 1）
        const cam = this.scene.cameras.main;
        const mumu = this.scene.mumu || (this.scene.children && this.scene.children.list
            ? this.scene.children.list.find((/** @type {any} */ o) => o && o.getData && o.getData("isMumu"))
            : null);
        if (cam && typeof cam.pan === "function") {
            const backX = mumu && typeof mumu.x === "number" ? mumu.x : this.critter.x;
            cam.pan(backX, this.scene.scale.height / 2, 520, "Sine.easeInOut");
        }

        this.scene.time.delayedCall(900, () => {
            if (typeof this.onComplete === "function") this.onComplete();
        });
    }

    /**
     * 清除魔法墊。
     * @returns {void}
     */
    cleanupPads() {
        for (const entry of this.pads) {
            for (const obj of [entry.pad, entry.glow, entry.symbol, entry.label, entry.hit]) {
                if (obj && obj.destroy) obj.destroy();
            }
        }
        this.pads = [];
    }

    /**
     * 場景離開時清理。
     * @returns {void}
     */
    destroy() {
        this.active = false;
        if (this._melodyTimer) {
            this._melodyTimer.remove();
            this._melodyTimer = null;
        }
        this.cleanupPads();
        for (const p of this._particles) {
            if (p && p.destroy) p.destroy();
        }
        this._particles = [];
        if (this.hint && this.hint.destroy) this.hint.destroy();
    }
}
