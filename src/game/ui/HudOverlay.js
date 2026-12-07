/**
 * G7：`HudOverlay` —— 全螢幕 HUD（精雕極簡）。
 *
 * 內容：
 * - 頂部星星收集進度（0/3）
 * - 指引小箭頭（指向下一位夥伴方向）
 * - 右上角靜音鈕／重來鈕／操作說明彈窗
 * - 觸控熱區 >= 48px；`Esc` 關閉說明彈窗
 */

import { COLOR, font } from "../constants.js";

/** 觸控熱區最小尺寸（WCAG 建議 >= 48px）。 */
const HIT = 48;

export default class HudOverlay {
    /**
     * @param {Phaser.Scene} scene
     * @param {{ onRestart?: () => void, onMuteChange?: (muted:boolean)=>void }} [opts]
     */
    constructor(scene, opts = {}) {
        this.scene = scene;
        this.opts = opts;

        /** @type {number} */
        this.starCount = 0;
        /** @type {number} */
        this.starTotal = 3;
        /** @type {any} */
        this.arrow = null;
        /** @type {any} */
        this.helpPanel = null;
        /** @type {boolean} */
        this.helpOpen = false;

        this.createStarCounter();
        this.createArrow();
        this.createButtons();
        this.bindKeys();

        // 尺寸變化時重新佈局
        scene.scale.on("resize", this.layout, this);
        scene.events.once("shutdown", () => {
            scene.scale.off("resize", this.layout, this);
        });
    }

    /**
     * 建立星星收集計數。
     * @returns {void}
     */
    createStarCounter() {
        const w = this.scene.scale.width;

        /** @type {any} */
        this.counterBg = this.scene.add
            .rectangle(w / 2, 30, 132, 46, COLOR.NIGHT, 0.55)
            .setStrokeStyle(2, COLOR.WARM, 0.5)
            .setScrollFactor(0)
            .setDepth(80);

        // 星形圖示（Graphics 繗製，避免 Emoji／特殊字元）
        /** @type {any} */
        this.starIcon = this.scene.add.graphics();
        this.starIcon.setScrollFactor(0);
        this.starIcon.setDepth(81);
        this.drawStarIcon(this.starIcon, 0xfff3b0);

        /** @type {any} */
        this.counterText = this.scene.add
            .text(w / 2 + 10, 30, "0/3", {
                font: font(22),
                color: "#fff3b0",
                align: "center"
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(81);

        this.layoutCounter();
    }

    /**
     * 繗製五角星圖示。
     * @param {any} gfx
     * @param {number} color
     * @returns {void}
     */
    drawStarIcon(gfx, color) {
        if (!gfx) return;
        gfx.clear();
        gfx.fillStyle(color, 1);
        const R = 11;
        const r = R * 0.44;
        /** @type {number[][]} */
        const points = [];
        for (let i = 0; i < 10; i++) {
            const radius = i % 2 === 0 ? R : r;
            const angle = -Math.PI / 2 + (Math.PI * i) / 5;
            points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
        }
        gfx.beginPath();
        gfx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
            gfx.lineTo(points[i][0], points[i][1]);
        }
        gfx.closePath();
        gfx.fillPath();
    }

    /**
     * 重新置中計數器（星形 + 文字）。
     * @returns {void}
     */
    layoutCounter() {
        const w = this.scene.scale.width;
        if (this.counterBg) this.counterBg.setPosition(w / 2, 30);
        if (this.counterText) this.counterText.setPosition(w / 2 + 10, 30);
        if (this.starIcon) this.starIcon.setPosition(w / 2 - 34, 30);

        // 星數變化時的彈跳
        this.bounceCounter = () => {
            this.scene.tweens.add({
                targets: [this.counterText, this.counterBg],
                scaleY: { from: 1, to: 1.22 },
                scaleX: { from: 1, to: 0.88 },
                duration: 180,
                yoyo: true,
                ease: "Back.easeOut"
            });
        };
    }

    /**
     * 建立指引小箭頭（指向下一位夥伴）。
     * @returns {void}
     */
    createArrow() {
        /** @type {any} */
        this.arrow = this.scene.add.container(0, 0);
        this.arrow.setScrollFactor(0);
        this.arrow.setDepth(82);
        this.arrow.setVisible(false);

        const body = this.scene.add.triangle(0, 0, 0, -16, 18, 10, -18, 10, COLOR.WARM, 0.92);
        const glow = this.scene.add.triangle(0, 0, 0, -22, 26, 14, -26, 14, COLOR.WARM, 0.24);
        this.arrow.add([glow, body]);

        // 呼吸脈動
        this.scene.tweens.add({
            targets: this.arrow,
            scale: { from: 1, to: 1.18 },
            alpha: { from: 0.9, to: 0.55 },
            duration: 820,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
    }

    /**
     * 建立右上角按鈕列。
     * @returns {void}
     */
    createButtons() {
        const w = this.scene.scale.width;
        const size = HIT;
        const gap = 10;
        const right = w - 16;

        /** @type {any[]} */
        this.buttons = [];

        // 靜音鈕（喇叭圖示以 Graphics 繪製，非文字符號）
        /** @type {any} */
        this.muteBtn = this.createIconButton(
            right - size / 2, 16 + size / 2, size, "mute", (btn) => {
                const sound = this.scene.registry.get("sound");
                if (!sound) return;
                const muted = sound.toggleMute();
                this.drawMuteIcon(btn, muted);
                if (typeof this.opts.onMuteChange === "function") this.opts.onMuteChange(muted);
            }
        );
        this.buttons.push(this.muteBtn);

        // 重來鈕
        this.buttons.push(this.createIconButton(
            right - size - gap - size / 2, 16 + size / 2, size, "restart", () => {
                if (typeof this.opts.onRestart === "function") this.opts.onRestart();
            }
        ));

        // 操作說明鈕
        this.buttons.push(this.createIconButton(
            right - size * 2 - gap * 2 - size / 2, 16 + size / 2, size, "help", () => {
                this.toggleHelp();
            }
        ));
    }

    /**
     * 以 Graphics 繪製靜音圖示（喇叭 + 靜音斜線）。
     * @param {any} btn
     * @param {boolean} muted
     * @returns {void}
     */
    drawMuteIcon(btn, muted) {
        const gfx = btn.getData("iconGfx");
        if (!gfx) return;
        gfx.clear();
        const s = 1;

        // 喇叭主體
        gfx.fillStyle(muted ? 0xff9a9a : 0xfdfaf2, 1);
        gfx.fillTriangle(-9 * s, -3.4 * s, -4 * s, -3.4 * s, -4 * s, 3.4 * s);
        gfx.fillTriangle(-4 * s, -3.4 * s, 0, -8 * s, 0, 8 * s);
        gfx.fillRect(-9 * s, -3.4 * s, 5 * s, 6.8 * s);

        if (muted) {
            // 靜音斜線
            gfx.lineStyle(2.4, 0xff9a9a, 1);
            gfx.lineBetween(-11 * s, -9 * s, 11 * s, 9 * s);
            gfx.lineBetween(-11 * s, 9 * s, 11 * s, -9 * s);
        } else {
            // 聲波
            gfx.lineStyle(2.2, 0xfdfaf2, 0.9);
            gfx.beginPath();
            gfx.arc(2 * s, 0, 7 * s, -0.9, 0.9, false);
            gfx.strokePath();
            gfx.beginPath();
            gfx.arc(2 * s, 0, 11 * s, -0.85, 0.85, false);
            gfx.strokePath();
        }
    }

    /**
     * 以 Graphics 繪製重來圖示（逆時針環 + 箭頭）。
     * @param {any} btn
     * @returns {void}
     */
    drawRestartIcon(btn) {
        const gfx = btn.getData("iconGfx");
        if (!gfx) return;
        gfx.clear();
        gfx.lineStyle(2.6, 0xfdfaf2, 1);
        gfx.beginPath();
        gfx.arc(0, 0, 8, -2.5, 1.9, false);
        gfx.strokePath();
        // 箭頭頭部
        gfx.fillStyle(0xfdfaf2, 1);
        gfx.fillTriangle(-1, -11, -6, -5, 3, -5);
    }

    /**
     * 以 Graphics 繪製說明圖示（問號以線條近似）。
     * @param {any} btn
     * @returns {void}
     */
    drawHelpIcon(btn) {
        const gfx = btn.getData("iconGfx");
        if (!gfx) return;
        gfx.clear();
        gfx.lineStyle(2.6, 0xfdfaf2, 1);
        gfx.beginPath();
        gfx.arc(0, -3.5, 5, Math.PI * 0.9, Math.PI * 2.35, false);
        gfx.strokePath();
        gfx.lineBetween(4.2, -1.2, 1.6, 2.6);
        gfx.fillStyle(0xfdfaf2, 1);
        gfx.fillCircle(0.6, 7, 1.8);
    }

    /**
     * 建立一個圖示按鈕（圖示以 Graphics 繪製，零 Emoji、零文字符號）。
     * @param {number} x
     * @param {number} y
     * @param {number} size
     * @param {"mute"|"restart"|"help"} kind
     * @param {(btn:any)=>void} onClick
     * @returns {any}
     */
    createIconButton(x, y, size, kind, onClick) {
        // Container 子元件必須使用相對座標 (0, 0)，否則會被容器位置雙倍平移而掉出螢幕
        /** @type {any} */
        const bg = this.scene.add.circle(0, 0, size / 2, COLOR.NIGHT, 0.62);
        bg.setStrokeStyle(2, 0xffffff, 0.28);
        bg.setScrollFactor(0);

        /** @type {any} */
        const iconGfx = this.scene.add.graphics();
        iconGfx.setScrollFactor(0);
        iconGfx.setPosition(0, 0);

        // 觸控熱區維持在螢幕座標 (x, y)（獨立於 container）
        /** @type {any} */
        const hit = this.scene.add.zone(x, y, size, size);
        hit.setScrollFactor(0);
        hit.setInteractive({ useHandCursor: true });

        /** @type {any} */
        const btn = this.scene.add.container(x, y, [bg, iconGfx]);
        btn.setSize(size, size);
        btn.setScrollFactor(0);
        btn.setDepth(85);
        // 記錄觸控熱區與圖示，讓 resize 時可同步移動（區域獨立於 container）
        btn.setData("hitZone", hit);
        btn.setData("hitSize", size);
        btn.setData("iconGfx", iconGfx);

        // 依類型繪製圖示
        if (kind === "mute") this.drawMuteIcon(btn, false);
        else if (kind === "restart") this.drawRestartIcon(btn);
        else if (kind === "help") this.drawHelpIcon(btn);

        hit.on("pointerdown", () => onClick(btn));

        // 按下回饋
        hit.on("pointerdown", () => {
            this.scene.tweens.add({
                targets: [bg, iconGfx],
                scale: { from: 1, to: 0.9 },
                duration: 80,
                yoyo: true,
                ease: "Quad.easeOut"
            });
        });

        return btn;
    }

    /**
     * 綁定鍵盤（Esc 關閉說明）。
     * @returns {void}
     */
    bindKeys() {
        /** @type {any} */
        this._escHandler = (/** @type {KeyboardEvent} */ event) => {
            if (event.key === "Escape" && this.helpOpen) {
                this.toggleHelp();
            }
        };
        this.scene.input.keyboard?.on("keydown", this._escHandler);
        this.scene.events.once("shutdown", () => {
            this.scene.input.keyboard?.off("keydown", this._escHandler);
        });
    }

    /**
     * 開／關操作說明彈窗。
     * @returns {void}
     */
    toggleHelp() {
        if (this.helpOpen) {
            this.closeHelp();
            return;
        }
        this.openHelp();
    }

    /**
     * 開啟操作說明彈窗。
     * @returns {void}
     */
    openHelp() {
        if (this.helpOpen) return;
        this.helpOpen = true;

        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const panelW = Math.min(520, w - 40);
        const panelH = Math.min(340, h - 60);

        /** @type {any[]} */
        const parts = [];

        const shade = this.scene.add.rectangle(w / 2, h / 2, w, h, 0x050c1e, 0.72);
        shade.setScrollFactor(0);
        shade.setInteractive();
        parts.push(shade);

        const panel = this.scene.add
            .rectangle(w / 2, h / 2, panelW, panelH, COLOR.CREAM, 0.98)
            .setStrokeStyle(4, COLOR.WARM, 0.95);
        panel.setScrollFactor(0);
        parts.push(panel);

        const title = this.scene.add.text(w / 2, h / 2 - panelH / 2 + 46, "怎麼玩", {
            font: font(26),
            color: "#3a2a18"
        }).setOrigin(0.5);
        title.setScrollFactor(0);
        parts.push(title);

        const lines = [
            "點雪地任意處 → 木木跑過去",
            "方向鍵 或 A／D → 木木左右走",
            "走近發光的夥伴 → 照著音階按下去",
            "集滿 3 位夥伴 → 去找打瞌睡的雲朵怪",
            "右上角三顆按鈕：靜音 / 重來 / 說明"
        ];
        const body = this.scene.add.text(w / 2, h / 2 + 6, lines.join("\n"), {
            font: font(17),
            color: "#3a2a18",
            align: "left",
            lineSpacing: 12
        }).setOrigin(0.5);
        body.setScrollFactor(0);
        parts.push(body);

        const close = this.scene.add
            .text(w / 2, h / 2 + panelH / 2 - 38, "知道啦", {
                font: font(18),
                color: "#3a2a00",
                backgroundColor: "#f1c40f",
                padding: { x: 26, y: 11 },
                fixedWidth: 0
            })
            .setOrigin(0.5);
        close.setScrollFactor(0);
        parts.push(close);

        /** @type {any} */
        this.helpPanel = this.scene.add.container(0, 0, parts);
        this.helpPanel.setScrollFactor(0);
        this.helpPanel.setDepth(95);

        const closeBtn = this.scene.add.zone(close.x, close.y, 140, 56);
        closeBtn.setDepth(96);
        closeBtn.setScrollFactor(0);
        closeBtn.setInteractive({ useHandCursor: true });
        closeBtn.on("pointerdown", () => this.closeHelp());
        this.scene.add.existing(closeBtn);
        this._closeBtn = closeBtn;

        // 淡入
        this.helpPanel.setAlpha(0);
        this.scene.tweens.add({
            targets: this.helpPanel,
            alpha: 1,
            duration: 180
        });
    }

    /**
     * 關閉操作說明彈窗。
     * @returns {void}
     */
    closeHelp() {
        if (!this.helpOpen) return;
        this.helpOpen = false;

        /** @type {any} */
        const panel = this.helpPanel;
        this.helpPanel = null;
        if (this._closeBtn) {
            this._closeBtn.destroy();
            this._closeBtn = null;
        }
        if (panel) {
            this.scene.tweens.add({
                targets: panel,
                alpha: 0,
                duration: 150,
                onComplete: () => panel.destroy()
            });
        }
    }

    /**
     * 更新星星收集數。
     * @param {number} count
     * @param {number} [total]
     * @returns {void}
     */
    setStars(count, total = this.starTotal) {
        this.starCount = count;
        this.starTotal = total;
        if (this.counterText) this.counterText.setText(`${count}/${total}`);
        if (typeof this.bounceCounter === "function") this.bounceCounter();
    }

    /**
     * 設定指引箭頭（指向世界座標）。
     * @param {number|null} targetX 世界 X 座標（null 隱藏）
     * @param {number} [screenY]
     * @returns {void}
     */
    setArrowTarget(targetX, screenY = null) {
        if (!this.arrow) return;
        if (targetX === null || targetX === undefined) {
            this.arrow.setVisible(false);
            return;
        }
        const cam = this.scene.cameras.main;
        const sx = targetX - (cam ? cam.scrollX : 0);
        const sy = screenY === null ? this.scene.scale.height * 0.24 : screenY;
        this.arrow.setVisible(true);
        this.arrow.setPosition(Math.max(28, Math.min(this.scene.scale.width - 28, sx)), sy);
    }

    /**
     * 視窗尺寸變化時重新佈局。
     * @returns {void}
     */
    layout() {
        const w = this.scene.scale.width;
        if (this.counterBg) this.counterBg.setPosition(w / 2, 30);
        if (this.counterText) this.counterText.setPosition(w / 2, 30);

        const size = HIT;
        const gap = 10;
        const right = w - 16;

        // 由右至左：靜音 → 重來 → 說明
        const offsets = [
            size / 2,
            size + gap + size / 2,
            size * 2 + gap * 2 + size / 2
        ];
        this.buttons.forEach((/** @type {any} */ btn, /** @type {number} */ i) => {
            if (!btn) return;
            const x = right - offsets[i];
            const y = 16 + size / 2;
            btn.setPosition(x, y);
            // 同步內部的背景圓與圖示（container 以座標為中心）
            for (const child of btn.list || []) {
                if (child.setPosition) child.setPosition(0, 0);
            }
            // 同步觸控熱區（獨立於 container 的 scene object）
            const hit = btn.getData("hitZone");
            if (hit && hit.setPosition) hit.setPosition(x, y);
        });
    }

    /**
     * 銷毀 HUD。
     * @returns {void}
     */
    destroy() {
        this.closeHelp();
        this.scene.scale.off("resize", this.layout, this);
    }
}
