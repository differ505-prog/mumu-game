/**
 * 主箱庭舞台場景（3 生態、3 天氣、6 演奏席位拖放與營地彩蛋）。
 *
 * - 背景 `cover` 滿版自適應，切換生態時平滑淡入淡出。
 * - `barMode = true` 時隱藏不透明天空底色，只保留雪地前景、恐龍與發光粒子。
 * - 地面 6 個弧形發光演奏席位（熱區 >= 72x72px）。
 * - 嚴格實作 `handleResize`：桌機 1280x720、窄條 1280x260、手機 390x844 零重疊零裁切。
 */

import { THEMES, WEATHERS, PROPS, STAGE_SLOTS, ROLE_COLORS } from "../data/config.js";
import { getDinoById } from "../data/dinos.js";
import DinoPuppet from "../graphics/DinoPuppet.js";
import EggBubbleView from "../graphics/EggBubbleView.js";
import { playColdOpen } from "./IntroDirector.js";
import { getPendingMilestone, applyMilestoneRewards, hasDiscoBall, playMilestone } from "./MilestoneDirector.js";
import { t } from "../i18n/i18n.js";

/** 席位熱區尺寸（px）。 */
const SLOT_HIT = 72;

/** 中央聚光燈獨奏位索引。 */
const SPOTLIGHT_SLOT = 2;

/** 聚光燈位熱區尺寸（px，>= 84）。 */
const SPOTLIGHT_HIT = 88;

/** 手機斷點：寬度低於此值時席位改為錯落兩排。 */
const MOBILE_BREAKPOINT = 640;

/** 手機版席位最小水平間距（px）。 */
const MOBILE_GAP = 84;

/**
 * 產生正多邊形星形頂點座標（供流星召喚星使用）。
 *
 * @param {number} outer 外徑
 * @param {number} points 角數
 * @param {number} rotation 起始旋轉角（弧度）
 * @returns {Array<{ x: number, y: number }>}
 */
function starPoints(outer, points, rotation) {
    /** @type {Array<{ x: number, y: number }>} */
    const list = [];
    const inner = outer * 0.45;
    for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = rotation + (i * Math.PI) / points;
        list.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
    }
    return list;
}

export default class StageScene extends Phaser.Scene {
    constructor() {
        super({ key: "StageScene" });
    }

    /**
     * @returns {void}
     */
    create() {
        this.themeId = "snow-night";
        this.weatherId = "snow";
        this.propId = "campfire";
        this.barMode = false;

        // 從存檔還原世界狀態（theme / weather / prop / barMode）
        const saved = (typeof window !== "undefined" && window.bandApp && window.bandApp.save) || null;
        if (saved) {
            if (THEMES[saved.theme]) this.themeId = saved.theme;
            if (WEATHERS[saved.weather]) this.weatherId = saved.weather;
            if (PROPS[saved.prop]) this.propId = saved.prop;
            if (saved.barMode === true) this.barMode = true;
        }

        /** @type {any[]} */
        this.slotViews = [];
        /** @type {any[]} */
        this.puppets = [];
        /** @type {any[]} */
        this.weatherParticles = [];
        /** @type {any} */
        this.eggView = null;
        /** @type {any} */
        this.eggProgress = 0;
        /** @type {string|null} */
        this.lastPointerRegion = null;
        /** @type {any} */
        this.meteorStar = null;
        /** @type {any} 進場引導小手 */
        this.onboardHand = null;
        /** @type {any} 劇院暗幕（聚光燈反差） */
        this.spotlightDim = null;
        /** @type {any} 聚光燈獨奏光柱 */
        this.spotBeam = null;
        /** @type {any} 拖曳中的恐龍 */
        this.draggingPuppet = null;
        /** @type {any} 剛破殼的新生恐龍 */
        this.newbornPuppet = null;
        /** @type {any[]} 地上的星星軟糖 */
        this.candies = [];
        /** @type {any} 迪斯可星光球 */
        this.discoBall = null;
        /** @type {number} 上次觸發相鄰彩蛋的小節數 */
        this.lastChemistryBar = -1;
        /** @type {any} 開場演出 */
        this.coldOpen = null;

        if (this.barMode) {
            this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
        } else {
            this.cameras.main.setBackgroundColor("#0c1c3e");
        }

        /** @type {any} */
        this.bg = this.add.image(0, 0, "theme:snow-night").setOrigin(0.5).setDepth(-20);
        /** @type {any} */
        this.bgNext = this.add.image(0, 0, "theme:snow-night").setOrigin(0.5).setAlpha(0).setDepth(-19);
        // 劇院暗幕：中央聚光燈有恐龍演奏時淡入，讓獨奏反差清晰（depth -3）
        this.spotlightDim = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0a1230, 1)
            .setOrigin(0)
            .setDepth(-3)
            .setAlpha(0);
        /** @type {any} */
        this.ground = this.add.graphics().setDepth(-5);
        /** @type {any} */
        this.slotLayer = this.add.container(0, 0).setDepth(0);
        /** @type {any} */
        this.puppetLayer = this.add.container(0, 0).setDepth(10);
        /** @type {any} */
        this.propLayer = this.add.container(0, 0).setDepth(5);

        this.createGround();
        this.createSlots();
        this.createProps();
        this.startWeather("snow");
        this.createMeteorStar();

        this.scale.on("resize", this.handleResize, this);
        this.handleResize();

        this.input.on("dragstart", this.onDragStart, this);
        this.input.on("dragend", this.onDragEnd, this);
        this.input.on("drag", this.onDrag, this);

        // 桌角窄條模式：天空區滑鼠穿透（僅桌面版生效）
        this.input.on("pointermove", this.onPointerMove, this);
        this.input.on("pointerdown", this.onPointerMove, this);
        // 指標離開畫布（移到底部 DOM 工具列）→ 立即恢復可點擊，避免工具列被穿透
        this.input.on("pointerout", this.onPointerOut, this);

        // 點擊夜空空白處 → 柔和發光彩色氣泡
        this.input.on("pointerdown", (pointer, currentlyOver) => {
            if (currentlyOver && currentlyOver.length > 0) return;
            const inGroundArea = pointer.worldY > this.groundY() - 40;
            if (inGroundArea) return;
            this.burstBubbles(pointer.worldX, pointer.worldY);
            this.playToySfx("propChime", "sky");
        });

        // HTML5 拖放：從 BandDock 拖恐龍卡片上舞台
        this.bindHtml5Drop();

        // 舞台就緒 → 立即渲染已存檔／預設樂團
        if (typeof window !== "undefined" && window.bandApp && typeof window.bandApp.syncSlots === "function") {
            window.bandApp.syncSlots();
        }
        // 重載頁面也要恢復迪斯可星光球（24 隻集滿）
        this.checkMilestones();

        // 看圖孵蛋泡泡：先建立視覺物件（由 gameplay-wiring 每幀更新條件）
        this.eggNest = this.add.graphics().setDepth(27);
        this.bubbleView = new EggBubbleView(this, 0, 0, {
            onPoke: () => {
                this.playToySfx("eggCrack");
                this.eggBoostPending = 5;
                this.emitEvent("egg-poke");
            },
            onBubbleHint: (icon) => this.emitEvent("bubble-hint", icon)
        });
        this.bubbleView.setVisible(false);
        this.layoutBubbleView();

        // 首次進場：12 秒零文字 Cold Open（看過則直接顯示引導小手）
        const introSeen = Boolean(window.bandApp && window.bandApp.save && window.bandApp.save.introSeen);
        if (!introSeen) {
            this.time.delayedCall(600, () => {
                if (!this.scene || !this.scene.isActive()) return;
                this.playColdOpenStory();
            });
        } else {
            try {
                const onboarded = typeof localStorage !== "undefined" && localStorage.getItem("mumu_toybox_onboarded_v1") === "1";
                if (!onboarded) this.showOnboardingHand();
            } catch {
                // 隱私模式忽略
            }
        }
    }

    /**
     * 播放 12 秒 Cold Open（首次進場或家長專區重看）。
     * @returns {void}
     */
    playColdOpenStory() {
        if (!this.scene || !this.scene.isActive() || this.coldOpen) return;
        const app = window.bandApp;
        this.coldOpen = playColdOpen(this, {
            toySfx: app ? app.toySfx : null,
            onDone: () => {
                this.coldOpen = null;
                if (app && typeof app.persist === "function") app.persist();
                // Cold Open 結束才啟動合奏（首次互動已解鎖 AudioContext 時）
                try {
                    if (app && app.mixer && !app.mixer.isPlaying()) {
                        app.mixer.start();
                        if (app.dock) app.dock.render();
                    }
                } catch {
                    // 音訊啟動失敗不影響遊玩
                }
            }
        });
    }

    /**
     * 定位孵蛋泡泡（降落至地面暖窩）。
     * @returns {void}
     */
    layoutBubbleView() {
        if (!this.bubbleView) return;
        const w = this.scale.width;
        const gy = this.groundY();
        if (w < MOBILE_BREAKPOINT) {
            this.bubbleView.setScale(0.8);
            this.bubbleView.setPosition(w / 2, gy - 26);
        } else {
            this.bubbleView.setScale(1);
            const x = Math.max(108, Math.min(w * 0.11, 148));
            this.bubbleView.setPosition(x, gy - 36);
        }
        this.bubbleView.setDepth(28);
        this.drawEggNest();
    }

    /**
     * 在蛋下方繪製暖草／雪窩。
     * @returns {void}
     */
    drawEggNest() {
        if (!this.bubbleView || !this.eggNest) return;
        const g = this.eggNest;
        g.clear();
        g.setPosition(this.bubbleView.x, this.bubbleView.y + 44);
        g.fillStyle(0x5b4636, 0.9);
        g.fillEllipse(0, 6, 92, 26);
        g.fillStyle(0x8c6b4f, 1);
        g.fillEllipse(0, 2, 84, 22);
        g.fillStyle(0xd8b98a, 1);
        g.fillEllipse(-14, 0, 30, 12);
        g.fillEllipse(14, 2, 30, 12);
        g.fillEllipse(0, -4, 34, 12);
        g.fillStyle(0xfff3b0, 0.85);
        g.fillCircle(-24, -2, 3);
        g.fillCircle(22, 0, 3);
        g.fillCircle(0, 6, 2.6);
    }

    /**
     * 流星按鈕呼吸發亮（引導嘴饞蛋去抓軟糖）。
     * @returns {void}
     */
    pulseMeteorStar() {
        if (!this.meteorStar || !this.meteorStar.gfx) return;
        const gfx = this.meteorStar.gfx;
        this.tweens.add({ targets: gfx, scale: { from: 1, to: 1.35 }, duration: 420, yoyo: true, repeat: 3, ease: "Sine.easeInOut" });
    }

    /**
     * 建立夜空「流星召喚星」（右上角可點擊的五角星，熱區 >= 56x56px）。
     * @returns {void}
     */
    createMeteorStar() {
        if (this.meteorStar) return;
        const gfx = this.add.graphics().setDepth(25);
        const zone = this.add.zone(0, 0, 60, 60).setInteractive({ useHandCursor: true });
        zone.setName("meteor-star");
        zone.on("pointerdown", () => {
            if (typeof window !== "undefined" && window.bandApp && typeof window.bandApp.summonMeteorShower === "function") {
                window.bandApp.summonMeteorShower();
            }
        });
        this.meteorStar = { gfx, zone };
        this.tweens.add({
            targets: gfx,
            alpha: { from: 0.55, to: 1 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
        this.layoutMeteorStar();
    }

    /**
     * 定位流星召喚星（右上夜空）。
     * @returns {void}
     */
    layoutMeteorStar() {
        if (!this.meteorStar) return;
        const w = this.scale.width;
        const h = this.scale.height;
        const x = w - 64;
        const y = Math.max(52, h * 0.16);
        this.meteorStar.zone.setPosition(x, y);
        this.meteorStar.gfx.setPosition(x, y);
        this.meteorStar.gfx.clear();
        this.meteorStar.gfx.fillStyle(0xffd166, 1);
        this.meteorStar.gfx.fillPoints(starPoints(22, 5, -Math.PI / 2), true);
        this.meteorStar.gfx.lineStyle(3, 0x2d1e15, 1);
        this.meteorStar.gfx.strokePoints(starPoints(22, 5, -Math.PI / 2), true);
        this.meteorStar.gfx.fillStyle(0xfff6d8, 0.85);
        this.meteorStar.gfx.fillCircle(0, 0, 6);
    }

    /**
     * 綁定 HTML5 `dragover` / `drop`（讓 BandDock 卡片可拖上舞台）。
     * @returns {void}
     */
    bindHtml5Drop() {
        const canvas = this.game && this.game.canvas ? this.game.canvas : null;
        if (!canvas || typeof canvas.addEventListener !== "function") return;

        /** @type {(e: any) => void} */
        this.onHtmlDragOver = (e) => {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
            const point = this.canvasToWorld(e.clientX, e.clientY);
            const index = this.findSlotAt(point.x, point.y);
            for (let i = 0; i < this.slotViews.length; i++) {
                this.slotViews[i].hovered = i === index;
            }
            this.layoutSlots();
        };

        /** @type {(e: any) => void} */
        this.onHtmlDrop = (e) => {
            e.preventDefault();
            const hatPayload = e.dataTransfer ? e.dataTransfer.getData("application/x-mumu-hat") : "";
            if (hatPayload) {
                const hatPoint = this.canvasToWorld(e.clientX, e.clientY);
                let hatTarget = null;
                let hatDist = Infinity;
                for (const hatPuppet of this.puppets) {
                    if (!hatPuppet || !hatPuppet.active) continue;
                    const hdx = hatPuppet.x - hatPoint.x;
                    const hdy = hatPuppet.y - hatPoint.y;
                    const hd = hdx * hdx + hdy * hdy;
                    if (hd < hatDist) {
                        hatDist = hd;
                        hatTarget = hatPuppet;
                    }
                }
                if (hatTarget && typeof hatTarget.getData === "function") {
                    this.applyHat(hatTarget.getData("dinoId"), hatPayload === "__none__" ? null : hatPayload);
                }
                return;
            }
            const raw = e.dataTransfer ? e.dataTransfer.getData("text/plain") : "";
            let dinoId = String(raw || "");
            if (dinoId.startsWith("dino:")) dinoId = dinoId.slice(5);
            else {
                const custom = e.dataTransfer ? e.dataTransfer.getData("application/x-mumu-dino") : "";
                if (custom) dinoId = String(custom);
            }
            if (!dinoId) return;
            const point = this.canvasToWorld(e.clientX, e.clientY);
            let index = this.findSlotAt(point.x, point.y);
            if (index < 0) index = this.nearestSlot(point.x, point.y);
            if (index >= 0) this.emitEvent("slot-drop", { index, dinoId });
            for (let i = 0; i < this.slotViews.length; i++) this.slotViews[i].hovered = false;
            this.layoutSlots();
        };

        canvas.addEventListener("dragover", this.onHtmlDragOver);
        canvas.addEventListener("drop", this.onHtmlDrop);
    }

    /**
     * 瀏覽器座標 → Phaser 世界座標。
     *
     * @param {number} clientX
     * @param {number} clientY
     * @returns {{ x: number, y: number }}
     */
    canvasToWorld(clientX, clientY) {
        const canvas = this.game && this.game.canvas ? this.game.canvas : null;
        let x = Number(clientX) || 0;
        let y = Number(clientY) || 0;
        try {
            if (canvas && typeof canvas.getBoundingClientRect === "function") {
                const rect = canvas.getBoundingClientRect();
                x = x - rect.left;
                y = y - rect.top;
            }
        } catch {
            // 取不到 rect → 以視窗座標近似
        }
        const ratioX = (this.game && this.game.scale && this.game.scale.displayScale) ? this.game.scale.displayScale.x : 1;
        const ratioY = (this.game && this.game.scale && this.game.scale.displayScale) ? this.game.scale.displayScale.y : 1;
        return { x: x * ratioX, y: y * ratioY };
    }

    /**
     * 找出離指定座標最近的席位索引。
     *
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    nearestSlot(x, y) {
        const positions = this.slotPositions();
        let best = -1;
        let bestDist = Infinity;
        for (let i = 0; i < positions.length; i++) {
            const dx = positions[i].x - x;
            const dy = positions[i].y - y;
            const dist = dx * dx + dy * dy;
            if (dist < bestDist) {
                bestDist = dist;
                best = i;
            }
        }
        return best;
    }

    /**
     * 指標離開 Phaser 畫布（通常是移到底部 DOM 工具列）。
     * @returns {void}
     */
    onPointerOut() {
        if (!this.barMode) return;
        if (this.lastPointerRegion === "interactive") return;
        this.lastPointerRegion = "interactive";
        const bridge = typeof window !== "undefined" ? window.mumuDesktop : null;
        if (!bridge || typeof bridge.reportPointerRegion !== "function") return;
        try {
            bridge.reportPointerRegion("interactive");
        } catch {
            // 恢復失敗靜默忽略
        }
    }

    /**
     * 指標移動 → 判斷位於「可互動區」（席位／道具／恐龍）或「天空區」。
     *
     * 天空區會回報給 Electron 主行程開啟滑鼠穿透（`setIgnoreMouseEvents(true, { forward: true })`），
     * 讓窄條模式的透明天空不會擋住底下桌面；滑回恐龍或工具列時立即恢復可點擊。
     *
     * @param {any} pointer
     * @returns {void}
     */
    onPointerMove(pointer) {
        if (!this.barMode) return;
        const bridge = typeof window !== "undefined" ? window.mumuDesktop : null;
        if (!bridge || typeof bridge.reportPointerRegion !== "function") return;

        const region = this.isInteractivePoint(pointer.worldX, pointer.worldY) ? "interactive" : "sky";
        if (region === this.lastPointerRegion) return;
        this.lastPointerRegion = region;
        try {
            bridge.reportPointerRegion(region);
        } catch {
            // 穿透切換失敗靜默忽略（主行程可能尚未就緒）
        }
    }

    /**
     * 判斷世界座標是否落在可互動元素上（席位／道具／恐龍）。
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    isInteractivePoint(x, y) {
        for (const view of this.slotViews) {
            if (!view || !view.zone) continue;
            if (this.pointInZone(view.zone, x, y)) return true;
        }
        for (const propId of Object.keys(this.propViews)) {
            const view = this.propViews[propId];
            if (!view || !view.zone) continue;
            if (this.pointInZone(view.zone, x, y)) return true;
        }
        for (const puppet of this.puppets) {
            if (!puppet) continue;
            const half = 44;
            if (Math.abs(x - puppet.x) <= half && Math.abs(y - puppet.y) <= half) return true;
        }
        return false;
    }

    /**
     * 判斷世界座標是否落在矩形熱區內。
     *
     * @param {any} zone
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    pointInZone(zone, x, y) {
        try {
            const bounds = typeof zone.getBounds === "function" ? zone.getBounds() : null;
            if (!bounds) return false;
            return x >= bounds.x && x <= bounds.x + bounds.width && y >= bounds.y && y <= bounds.y + bounds.height;
        } catch {
            return false;
        }
    }

    /**
     * 繪製雪地前景。
     * @returns {void}
     */
    createGround() {
        this.ground.clear();
        const w = this.scale.width;
        const groundY = this.groundY();
        this.ground.fillStyle(0xf3f8ff, this.barMode ? 0.92 : 0.96);
        this.ground.fillEllipse(w / 2, groundY + 26, w * 1.35, 150);
        this.ground.fillStyle(0xd8e6f7, 0.5);
        this.ground.fillEllipse(w / 2, groundY + 52, w * 1.2, 90);
    }

    /**
     * 取得雪地基準線 Y。
     * @returns {number}
     */
    groundY() {
        const h = this.scale.height;
        if (this.barMode) return h - 56;
        // 80% 開放大舞台：留出底部托盤與樂器底部完整間距，零重疊
        const dockClear = this.scale.width < MOBILE_BREAKPOINT ? 176 : 178;
        return Math.max(240, h - Math.max(dockClear, Math.round(h * 0.25)));
    }

    /**
     * 建立 6 個弧形發光席位。
     * @returns {void}
     */
    createSlots() {
        // 中央聚光燈獨奏位（Slot 2）大型發光五角星地毯
        this.spotlightCarpet = this.add.graphics().setDepth(-1);
        for (let i = 0; i < STAGE_SLOTS; i++) {
            const glow = this.add.graphics();
            const ring = this.add.graphics();
            const zone = this.add.zone(0, 0, i === SPOTLIGHT_SLOT ? SPOTLIGHT_HIT : SLOT_HIT, i === SPOTLIGHT_SLOT ? SPOTLIGHT_HIT : SLOT_HIT).setInteractive({ useHandCursor: true });
            zone.setName("slot-zone-" + i);
            zone.on("pointerdown", () => this.onSlotPointerDown(i));
            zone.on("pointerover", () => this.setSlotHover(i, true));
            zone.on("pointerout", () => this.setSlotHover(i, false));
            this.slotLayer.add([glow, ring, zone]);
            this.slotViews.push({ glow, ring, zone, index: i, hovered: false });
        }
    }

    /**
     * 計算 6 個席位的座標。
     * @returns {Array<{x: number, y: number}>}
     */
    slotPositions() {
        const w = this.scale.width;
        const h = this.scale.height;
        const gy = this.groundY();

        // 手機版（w < 640）：6 席改為錯落兩排（前排 3 席、後排 3 席），安全縮進左右邊界
        // 前排將聚光燈位（Slot 2）置於中央 col=1，確保獨奏主角永遠居中不被裁切
        if (w < MOBILE_BREAKPOINT) {
            const perRow = 3;
            const gap = Math.min(112, Math.max(MOBILE_GAP, Math.floor((w - 116) / (perRow - 1))));
            const startX = w / 2 - (gap * (perRow - 1)) / 2;
            const colOrder = [0, 2, 1, 0, 1, 2];
            /** @type {Array<{x: number, y: number}>} */
            const mobile = [];
            for (let i = 0; i < STAGE_SLOTS; i++) {
                const row = Math.floor(i / perRow);
                const col = colOrder[i] ?? (i % perRow);
                const x = startX + col * gap;
                // 前排較低、後排較高，形成錯落階梯
                const y = gy - 18 - row * 102;
                mobile.push({ x, y });
            }
            return mobile;
        }

        // 桌機版左側保留 250px 草地／雪地專區給孵蛋與營火，避免跟 Slot 0 恐龍重疊
        const leftPad = Math.min(250, w * 0.21);
        const rightPad = 84;
        const spread = Math.min(w - leftPad - rightPad, this.barMode ? 1020 : 900);
        const startX = leftPad + Math.max(0, (w - leftPad - rightPad - spread) / 2);
        /** @type {Array<{x: number, y: number}>} */
        const list = [];
        for (let i = 0; i < STAGE_SLOTS; i++) {
            const t = i / (STAGE_SLOTS - 1);
            const x = startX + t * spread;
            // 弧形排列：中央略高
            const y = gy - Math.sin(t * Math.PI) * (this.barMode ? 26 : 48);
            list.push({ x, y });
        }
        if (h < 420) {
            for (const p of list) p.y = gy - 12;
        }
        return list;
    }

    /**
     * 繪製席位弧線與發光。
     * @returns {void}
     */
    layoutSlots() {
        const positions = this.slotPositions();
        // 中央聚光燈獨奏位：大型發光五角星地毯
        if (this.spotlightCarpet && positions[SPOTLIGHT_SLOT]) {
            const sp = positions[SPOTLIGHT_SLOT];
            this.spotlightCarpet.clear();
            this.spotlightCarpet.setPosition(sp.x, sp.y + 30);
            this.spotlightCarpet.fillStyle(0xffd166, 0.16);
            this.spotlightCarpet.fillEllipse(0, 0, 150, 46);
            this.spotlightCarpet.fillStyle(0xffd166, 1);
            const pts = starPoints(38, 5, -Math.PI / 2);
            this.spotlightCarpet.fillPoints(pts, true);
            this.spotlightCarpet.lineStyle(3, 0x2d1e15, 0.85);
            this.spotlightCarpet.strokePoints(pts, true);
            this.spotlightCarpet.fillStyle(0xfff3b0, 0.9);
            this.spotlightCarpet.fillCircle(0, 0, 8);
        }
        for (let i = 0; i < this.slotViews.length; i++) {
            const view = this.slotViews[i];
            const p = positions[i];
            view.glow.setPosition(p.x, p.y + 26);
            view.ring.setPosition(p.x, p.y + 26);
            view.zone.setPosition(p.x, p.y + 8);
            view.glow.clear();
            // 暖木紋／奶油金地墊＋柔和投影（高對比好認）
            view.glow.fillStyle(0x2d1e15, 0.18);
            view.glow.fillEllipse(0, 4, 100, 32);
            view.glow.fillStyle(0xffd166, view.hovered ? 0.5 : 0.34);
            view.glow.fillEllipse(0, 0, 100, 30);
            view.glow.fillStyle(0xfff3b0, view.hovered ? 0.55 : 0.35);
            view.glow.fillEllipse(0, -2, 84, 20);
            view.glow.lineStyle(2, 0xb07a3f, 0.6);
            view.glow.lineBetween(-36, 2, 36, 2);
            view.glow.lineBetween(-30, -4, 30, -4);
            view.ring.clear();
            view.ring.lineStyle(3, view.hovered ? 0xffd166 : 0xfff3b0, view.hovered ? 0.95 : 0.7);
            view.ring.strokeEllipse(0, 0, 92, 26);
        }
    }

    /**
     * 建立營地道具（營火／星光樹／恐龍蛋／提燈）。
     * @returns {void}
     */
    createProps() {
        this.propViews = {};
        const props = [
            { id: "campfire", kind: "campfire" },
            { id: "star-tree", kind: "tree" },
            { id: "dino-egg", kind: "egg" },
            { id: "lantern", kind: "lantern" }
        ];
        for (const prop of props) {
            const gfx = this.add.graphics();
            const zone = this.add.zone(0, 0, 96, 96).setInteractive({ useHandCursor: true });
            zone.setName("prop-" + prop.id);
            zone.on("pointerdown", () => this.onPropClick(prop.id));
            // 營火／提燈可拖近恐龍蛋取暖
            if (prop.id === "campfire" || prop.id === "lantern") {
                this.input.setDraggable(zone);
                zone.on("drag", (_pointer, dragX, dragY) => {
                    zone.setPosition(dragX, dragY);
                    gfx.setPosition(dragX, dragY);
                });
                zone.on("dragend", () => this.onPropDragEnd(prop.id));
            }
            this.propLayer.add([gfx, zone]);
            this.propViews[prop.id] = { gfx, zone, kind: prop.kind };
        }
        this.drawProps();
    }

    /**
     * 依目前道具設定繪製。
     * @returns {void}
     */
    drawProps() {
        const gy = this.groundY();
        const w = this.scale.width;
        const propLeft = w < MOBILE_BREAKPOINT ? 52 : Math.max(68, w * 0.065);
        const propRight = w < MOBILE_BREAKPOINT ? w - 52 : Math.min(w - 68, w * 0.92);
        const positions = {
            campfire: { x: propLeft, y: gy - 18 },
            "star-tree": { x: propRight, y: gy - 22 },
            "dino-egg": { x: propRight, y: gy - 24 },
            lantern: { x: propLeft, y: gy - 24 }
        };
        this.propHomes = positions;
        for (const id of Object.keys(this.propViews)) {
            const view = this.propViews[id];
            const p = positions[id] || { x: 40, y: gy };
            view.gfx.setPosition(p.x, p.y);
            view.zone.setPosition(p.x, p.y);
            view.gfx.clear();
            const active = this.propId === id;
            view.gfx.setVisible(active);
            view.zone.setVisible(active);
            if (active) {
                view.gfx.setAlpha(1);
                this.drawPropShape(view.gfx, view.kind);
            }
        }
    }

    /**
     * 繪製單一道具形狀。
     * @param {any} g
     * @param {string} kind
     * @returns {void}
     */
    drawPropShape(g, kind) {
        const ink = 0x2d1e15;
        g.lineStyle(3, ink, 1);
        g.save();
        g.scaleCanvas(2.2, 2.2);
        if (kind === "campfire") {
            g.fillStyle(0x8c4a2f, 1);
            g.fillTriangle(-18, 18, 18, 18, 0, -12);
            g.strokeTriangle(-18, 18, 18, 18, 0, -12);
            g.fillStyle(0xff9f45, 1);
            g.fillTriangle(-11, 18, 11, 18, 0, -4);
            g.strokeTriangle(-11, 18, 11, 18, 0, -4);
            g.fillStyle(0xffd166, 1);
            g.fillCircle(0, 8, 6);
        } else if (kind === "tree") {
            g.fillStyle(0x4a3728, 1);
            g.fillRoundedRect(-5, -6, 10, 26, 3);
            g.strokeRoundedRect(-5, -6, 10, 26, 3);
            g.fillStyle(0x3f624d, 1);
            g.fillTriangle(0, -46, 26, 2, -26, 2);
            g.strokeTriangle(0, -46, 26, 2, -26, 2);
            g.fillStyle(0xfff3b0, 1);
            g.fillCircle(-8, -18, 3);
            g.fillCircle(10, -10, 3);
            g.fillCircle(2, -30, 3);
        } else if (kind === "egg") {
            g.fillStyle(0xfff0c2, 1);
            g.fillEllipse(0, 4, 34, 44);
            g.strokeEllipse(0, 4, 34, 44);
            g.fillStyle(0xffd166, 1);
            g.fillCircle(0, 2, 4);
        } else {
            g.fillStyle(0x3f4756, 1);
            g.fillRoundedRect(-12, -20, 24, 30, 6);
            g.strokeRoundedRect(-12, -20, 24, 30, 6);
            g.fillStyle(0xffd166, 1);
            g.fillRoundedRect(-8, -14, 16, 16, 4);
            g.strokeRoundedRect(-8, -14, 16, 16, 4);
        }
        g.restore();
    }

    /**
     * 啟動天氣粒子。
     * @param {string} weatherId
     * @returns {void}
     */
    startWeather(weatherId) {
        this.weatherId = weatherId;
        for (const p of this.weatherParticles) {
            try {
                p.destroy();
            } catch {
                // 忽略
            }
        }
        this.weatherParticles.length = 0;
        const count = this.barMode ? 14 : 26;
        const color = (WEATHERS[weatherId] || WEATHERS.snow).color;
        for (let i = 0; i < count; i++) {
            const x = Phaser.Math.Between(0, this.scale.width);
            const y = Phaser.Math.Between(0, this.scale.height);
            const dot = this.add.circle(x, y, Phaser.Math.FloatBetween(1.5, 3.4), color, 0.85).setDepth(20);
            const speed = weatherId === "starfall" ? Phaser.Math.Between(160, 300) : Phaser.Math.Between(28, 70);
            this.tweens.add({
                targets: dot,
                y: this.scale.height + 12,
                x: dot.x + (weatherId === "snow" ? Phaser.Math.Between(-24, 24) : 0),
                duration: speed * 10,
                repeat: -1,
                delay: Phaser.Math.Between(0, 4000),
                ease: "Linear"
            });
            this.weatherParticles.push(dot);
        }
    }

    /**
     * 營火／提燈拖曳結束：拖近恐龍蛋 110px 內 → 暖心金星並彈回角落。
     * @param {string} propId
     * @returns {void}
     */
    onPropDragEnd(propId) {
        const view = this.propViews[propId];
        const home = this.propHomes ? this.propHomes[propId] : null;
        if (!view || !home) return;
        const egg = this.bubbleView && this.bubbleView.active && this.bubbleView.visible ? this.bubbleView : null;
        const near = egg ? Phaser.Math.Distance.Between(view.zone.x, view.zone.y, egg.x, egg.y) <= 110 : false;
        if (near) {
            this.playToySfx("propChime", propId);
            this.burstParticles(0xffd166, 14);
            this.tweens.add({ targets: view.gfx, scaleX: 1.2, scaleY: 1.2, duration: 130, yoyo: true });
            this.emitEvent("prop-warm-egg", propId);
        }
        this.tweens.add({
            targets: [view.zone, view.gfx],
            x: home.x,
            y: home.y,
            duration: 260,
            ease: "Back.easeOut"
        });
    }

    /**
     * 道具點擊互動。
     * @param {string} propId
     * @returns {void}
     */
    onPropClick(propId) {
        const colors = { campfire: 0xff9f45, "star-tree": 0xbae6fd, "dino-egg": 0xfff0c2, lantern: 0xffd166 };
        this.burstParticles(colors[propId] || 0xffd166, propId === "campfire" ? 16 : 10);
        this.tweens.add({
            targets: this.propViews[propId].gfx,
            scaleX: 1.12,
            scaleY: 1.12,
            duration: 110,
            yoyo: true,
            ease: "Sine.easeOut"
        });
        this.emitEvent("prop-interact", propId);
    }

    /**
     * 迸出粒子。
     * @param {number} color
     * @param {number} count
     * @returns {void}
     */
    burstParticles(color, count) {
        const origin = this.propLayer ? this.propLayer : this;
        const w = this.scale.width;
        const h = this.scale.height;
        for (let i = 0; i < count; i++) {
            const x = Phaser.Math.Between(Math.floor(w * 0.05), Math.floor(w * 0.95));
            const y = Phaser.Math.Between(Math.floor(h * 0.45), Math.floor(h * 0.9));
            const spark = this.add.circle(x, y, Phaser.Math.FloatBetween(2, 4), color, 0.95).setDepth(30);
            this.tweens.add({
                targets: spark,
                y: y - Phaser.Math.Between(30, 90),
                alpha: 0,
                duration: Phaser.Math.Between(600, 1200),
                ease: "Cubic.easeOut",
                onComplete: () => spark.destroy()
            });
        }
        void origin;
    }

    /**
     * 席位 hover 樣式。
     * @param {number} index
     * @param {boolean} hovered
     * @returns {void}
     */
    setSlotHover(index, hovered) {
        const view = this.slotViews[index];
        if (!view) return;
        view.hovered = hovered;
        this.layoutSlots();
    }

    /**
     * 席位點擊：空位 → 請求 UI 填補；有樂手 → 請求拖放／靜音。
     * @param {number} index
     * @returns {void}
     */
    onSlotPointerDown(index) {
        this.emitEvent("slot-click", index);
    }
    /**
     * 發出事件給應用程式層。
     * @param {string} name
     * @param {any} payload
     * @returns {void}
     */
    emitEvent(name, payload) {
        const handler = this[name + "Handler"];
        if (typeof handler === "function") {
            try {
                handler(payload);
            } catch {
                // 忽略
            }
        }
        this.events.emit(name, payload);
    }

    /**
     * 播放玩具擬聲（若 app 已建立音效庫）。
     * @param {string} method
     * @param {any} [arg]
     * @returns {void}
     */
    playToySfx(method, arg) {
        const app = typeof window !== "undefined" ? /** @type {any} */ (window).bandApp : null;
        const sfx = app && app.toySfx ? app.toySfx : null;
        if (!sfx || typeof sfx[method] !== "function") return;
        try {
            sfx[method](arg);
        } catch {
            // 音效失敗不影響遊戲
        }
    }

    /**
     * 在指定座標迸出柔和發光彩色氣泡。
     * @param {number} x
     * @param {number} y
     * @returns {void}
     */
    /**
     * 取出並清空「戳蛋加速」待辦秒數。
     * @returns {number}
     */
    consumeEggBoost() {
        const n = Number(this.eggBoostPending) || 0;
        this.eggBoostPending = 0;
        return n;
    }

    /**
     * 設定蛋殼裂痕階段（0–3，3 立即破殼）。
     * @param {number} stage
     * @returns {void}
     */
    setEggCrackStage(stage) {
        if (this.bubbleView && this.bubbleView.active && typeof this.bubbleView.setCrackStage === "function") {
            this.bubbleView.setCrackStage(stage);
        }
    }

    /**
     * 帽子模式：批次顯示／隱藏所有場上恐龍頭頂的瞄準光環。
     * @param {boolean} enabled
     * @returns {void}
     */
    setHatTargetMode(enabled) {
        for (const puppet of this.puppets) {
            if (puppet && typeof puppet.setHatTarget === "function") puppet.setHatTarget(enabled === true);
        }
    }

    /**
     * 進場引導：無字動畫小手滑向中央聚光位（或左側恐龍蛋）。
     * @returns {void}
     */
    showOnboardingHand() {
        if (this.onboardHand && this.onboardHand.active) return;
        const gfx = this.add.graphics().setDepth(42).setScale(1.45);
        const hasCenter = Boolean(this.puppets[SPOTLIGHT_SLOT]);
        const target = hasCenter
            ? this.getBubblePosition()
            : (this.slotPositions ? this.slotPositions()[SPOTLIGHT_SLOT] : { x: this.scale.width / 2, y: this.groundY() });
        const startX = this.scale.width / 2;
        const startY = this.scale.height - (this.scale.width < MOBILE_BREAKPOINT ? 156 : 132);
        gfx.setPosition(startX, startY);
        this.onboardHand = gfx;
        this.drawOnboardingHand(gfx);

        if (typeof window !== "undefined" && !this._onboardDismissBound) {
            this._onboardDismissBound = () => this.dismissOnboardingHand();
            window.addEventListener("pointerdown", this._onboardDismissBound, { once: true });
            window.addEventListener("keydown", this._onboardDismissBound, { once: true });
        }

        const moveTo = () => {
            if (!gfx.active) return;
            this.tweens.add({
                targets: gfx,
                x: target.x,
                y: target.y,
                duration: 1800,
                ease: "Sine.easeInOut",
                onComplete: () => {
                    if (!gfx.active) return;
                    this.tweens.add({
                        targets: gfx,
                        alpha: { from: 1, to: 0.5 },
                        duration: 400,
                        yoyo: true,
                        onComplete: () => {
                            if (!gfx.active) return;
                            gfx.setPosition(startX, startY).setAlpha(1);
                            moveTo();
                        }
                    });
                }
            });
        };
        moveTo();
    }

    /**
     * 繪製無字暖白小手（純 Graphics）。
     * @param {any} g
     * @returns {void}
     */
    drawOnboardingHand(g) {
        g.clear();
        g.fillStyle(0xfffaf0, 1);
        g.lineStyle(3, 0x2d1e15, 0.9);
        g.fillRoundedRect(-7, -2, 14, 16, 6);
        g.strokeRoundedRect(-7, -2, 14, 16, 6);
        for (let i = 0; i < 3; i++) {
            g.fillRoundedRect(-6 + i * 4.5, -12, 3.6, 12, 1.8);
            g.strokeRoundedRect(-6 + i * 4.5, -12, 3.6, 12, 1.8);
        }
        g.fillStyle(0xffd166, 0.9);
        g.fillCircle(0, 22, 4);
    }

    /**
     * 關閉進場小手（玩家完成任一次互動即呼叫）。
     * @returns {void}
     */
    dismissOnboardingHand() {
        if (this.onboardHand) {
            const gfx = this.onboardHand;
            this.onboardHand = null;
            this.tweens.add({
                targets: gfx,
                alpha: 0,
                duration: 260,
                onComplete: () => {
                    if (gfx.active) gfx.destroy();
                }
            });
        }
        try {
            if (typeof localStorage !== "undefined") localStorage.setItem("mumu_toybox_onboarded_v1", "1");
        } catch {
            // 隱私模式無法寫入 → 忽略
        }
    }

    /**
     * 更新孵蛋泡泡條件與進度。
     * @param {any} targetInfo
     * @param {any} worldState
     * @returns {void}
     */
    updateBubble(targetInfo, worldState) {
        if (!this.bubbleView || !this.bubbleView.active) return;
        this.bubbleView.updateState(targetInfo, worldState);
    }

    /**
     * 孵化演出：泡泡蛋裂開並噴出彩球。
     * @param {() => void} [onDone]
     * @returns {void}
     */
    hatchBubble(onDone) {
        this.playToySfx("hatchFanfare");
        if (!this.bubbleView || !this.bubbleView.active) {
            if (typeof onDone === "function") onDone();
            return;
        }
        this.bubbleView.playHatch(() => {
            if (this.bubbleView && this.bubbleView.active) this.bubbleView.setVisible(false);
            if (typeof onDone === "function") onDone();
        });
    }

    burstBubbles(x, y) {
        const colors = [0xffd166, 0xff7b72, 0x38bdf8, 0x4ade80, 0xc084fc];
        for (let i = 0; i < 8; i++) {
            const bubble = this.add.circle(x, y, Phaser.Math.FloatBetween(4, 9), colors[i % colors.length], 0.55).setDepth(35);
            this.tweens.add({
                targets: bubble,
                x: x + Phaser.Math.Between(-60, 60),
                y: y - Phaser.Math.Between(40, 110),
                alpha: 0,
                scale: 1.6,
                duration: Phaser.Math.Between(600, 1000),
                ease: "Cubic.easeOut",
                onComplete: () => bubble.destroy()
            });
        }
    }

    /**
     * 讓指定恐龍戴上帽子並寫入存檔。
     * @param {string} dinoId
     * @param {string|null} hatId
     * @returns {void}
     */
    applyHat(dinoId, hatId) {
        const puppet = this.puppets.find((p) => p && p.getData && p.getData("dinoId") === dinoId);
        if (puppet) puppet.setHat(hatId);
        const app = typeof window !== "undefined" ? /** @type {any} */ (window).bandApp : null;
        if (app && app.save) {
            if (!app.save.dinoHats || typeof app.save.dinoHats !== "object") app.save.dinoHats = {};
            if (hatId) app.save.dinoHats[dinoId] = hatId;
            else delete app.save.dinoHats[dinoId];
            if (typeof app.persist === "function") app.persist();
            // 成就：變裝帽統計（場上同時不重複帽子數）
            if (app.tracker) {
                const hats = Object.values(app.save.dinoHats || {});
                const unique = new Set(hats).size;
                app.tracker.add("hatsChanged", 1);
                if (unique >= 6) app.tracker.set("hatsChanged", Math.max(6, unique));
            }
        }
        this.playToySfx("hatPop");
        this.emitEvent("hat-changed", { dinoId, hatId });
    }

    /**
     * 切換生態主題（平滑淡入淡出）。
     * @param {string} themeId
     * @returns {void}
     */
    setTheme(themeId) {
        const theme = THEMES[themeId] ? themeId : "snow-night";
        if (theme === this.themeId) return;
        this.themeId = theme;
        const key = "theme:" + theme;
        if (!this.textures.exists(key)) {
            this.emitEvent("theme-changed", theme);
            return;
        }
        this.bgNext.setTexture(key).setAlpha(0).setDepth(-19);
        this.tweens.add({ targets: this.bgNext, alpha: 1, duration: 620, ease: "Sine.easeInOut" });
        this.tweens.add({
            targets: this.bg,
            alpha: 0,
            duration: 620,
            ease: "Sine.easeInOut",
            onComplete: () => {
                this.bg.setTexture(key).setAlpha(1).setDepth(-20);
                this.bgNext.setAlpha(0).setDepth(-19);
            }
        });
        this.emitEvent("theme-changed", theme);
        this.syncAmbience();
    }

    /**
     * 切換天氣。
     * @param {string} weatherId
     * @returns {void}
     */
    setWeather(weatherId) {
        if (!WEATHERS[weatherId]) return;
        this.startWeather(weatherId);
        this.emitEvent("weather-changed", weatherId);
        this.syncAmbience();
    }

    /**
     * 同步環境音場（場景／天氣切換時平滑交叉淡化）。
     * @returns {void}
     */
    syncAmbience() {
        const mixer = typeof window !== "undefined" && window.bandApp ? window.bandApp.mixer : null;
        if (mixer && typeof mixer.setEnvironment === "function") {
            mixer.setEnvironment(this.themeId || "snow-night", this.weatherId || "snow");
        }
    }

    /**
     * 切換營地道具。
     * @param {string} propId
     * @returns {void}
     */
    setProp(propId) {
        if (!PROPS[propId]) return;
        this.propId = propId;
        this.drawProps();
        this.emitEvent("prop-changed", propId);
    }

    /**
     * 同步 6 個席位狀態（建立／移除／更新恐龍）。
     * @param {any[]} slotsState
     * @returns {void}
     */
    syncSlots(slotsState) {
        if (!Array.isArray(slotsState)) return;
        // 中央聚光燈獨奏反差：Slot 2 有恐龍演奏且非靜音 → 暗幕淡入
        const spotlightState = slotsState[SPOTLIGHT_SLOT];
        const soloing = Boolean(spotlightState && spotlightState.dinoId && spotlightState.status === "active" && !spotlightState.muted);
        this.setSpotlightDim(soloing);
        for (let i = 0; i < this.slotViews.length; i++) {
            const state = slotsState[i] || { dinoId: null, status: "empty", muted: false };
            const existing = this.puppets[i];
            const dino = state.dinoId ? getDinoById(state.dinoId) : null;

            if (!dino) {
                if (existing) {
                    existing.destroy();
                    this.puppets[i] = null;
                }
                continue;
            }
            if (existing && existing.dino.id === dino.id) {
                existing.setMood(state.status === "queued" ? "queued" : state.status === "active" ? "playing" : "idle");
                if (typeof existing.setDimmed === "function") existing.setDimmed(state.muted === true);
                else existing.setAlpha(state.muted ? 0.45 : 1);
                continue;
            }
            if (existing) existing.destroy();
            const positions = this.slotPositions();
            // 80% 大舞台：恐龍放大 1.22（手機 0.80 避免左右溢位）
            const puppetScale = this.scale.width < MOBILE_BREAKPOINT ? 0.8 : 1.22;
            const puppet = new DinoPuppet(this, positions[i].x, positions[i].y, dino, { scale: puppetScale, interactive: true });
            puppet.setDepth(10 + i);
            puppet.setMood(state.status === "queued" ? "queued" : state.status === "active" ? "playing" : "idle");
            if (typeof puppet.setDimmed === "function") puppet.setDimmed(state.muted === true);
            else puppet.setAlpha(state.muted ? 0.45 : 1);
            puppet.setData("dinoId", dino.id);
            puppet.setData("slotIndex", i);
            // 還原存檔中的變裝帽
            const hats = (typeof window !== "undefined" && window.bandApp && window.bandApp.save && window.bandApp.save.dinoHats) || {};
            if (hats[dino.id]) puppet.setHat(hats[dino.id]);
            // 中央聚光燈位自動開啟獨奏聚光
            if (i === SPOTLIGHT_SLOT) puppet.setSpotlight(true);
            if (typeof this.input.setDraggable === "function") {
                this.input.setDraggable(puppet);
            }
            puppet.on("pointerdown", (pointer) => {
                // 右鍵 → 移除席位；左鍵 → 戳一下咯咯笑（長按或拖出舞台才退場）
                if (pointer && pointer.rightButtonDown && pointer.rightButtonDown()) {
                    this.emitEvent("slot-clear", i);
                    return;
                }
                puppet.pokeGiggle();
                this.playToySfx("giggle");
                this.emitEvent("slot-poke", i);
            });
            this.puppets[i] = puppet;
        }
    }

    /**
     * 將所有恐龍彈回各自席位座標（拖曳取消或未換位時）。
     * @returns {void}
     */
    layoutPuppetsToSlots() {
        const positions = this.slotPositions();
        for (let i = 0; i < this.puppets.length; i++) {
            const puppet = this.puppets[i];
            if (!puppet || !positions[i]) continue;
            this.tweens.add({
                targets: puppet,
                x: positions[i].x,
                y: positions[i].y,
                duration: 240,
                ease: "Back.easeOut"
            });
        }
    }

    /**
     * 顯示發光恐龍蛋與孵化進度環。
     * @param {number} progress 0–1
     * @param {string} _dinoId
     * @returns {void}
     */
    spawnEggProgress(progress, _dinoId) {
        // 進度已完全由左側 EggBubbleView 呈現，移除重複繪製於恐龍頭頂的舊 eggView
        this.eggProgress = Math.min(1, Math.max(0, Number(progress) || 0));
    }

    /**
     * 孵化慶祝演出。
     * @param {any} dinoData
     * @returns {void}
     */
    hatchEggCelebration(dinoData) {
        if (this.eggView) {
            this.eggView.gfx.destroy();
            this.eggView.ring.destroy();
            this.eggView.glow.destroy();
            this.eggView = null;
        }
        this.burstParticles(0xffd166, 26);
        const positions = this.slotPositions();
        const pos = positions[Math.floor(positions.length / 2)];
        const dino = dinoData || {};
        const puppet = new DinoPuppet(this, pos.x, pos.y - 10, dino, { scale: 0.4 });
        puppet.setDepth(40);
        this.tweens.add({
            targets: puppet,
            scale: 1,
            y: pos.y,
            duration: 620,
            ease: "Back.easeOut"
        });
        this.tweens.add({
            targets: puppet,
            angle: { from: -6, to: 6 },
            duration: 340,
            yoyo: true,
            repeat: 3,
            ease: "Sine.easeInOut"
        });
        this.newbornPuppet = puppet;
        this.time.delayedCall(2600, () => {
            if (this.newbornPuppet === puppet) this.newbornPuppet = null;
            if (puppet.active) puppet.destroy();
        });
        this.checkMilestones();
    }

    /**
     * 切換底部窄條模式。
     * @param {boolean} isBarMode
     * @returns {void}
     */
    setBarMode(isBarMode) {
        this.barMode = isBarMode === true;
        // 窄條模式：透明天空（僅保留雪地前景、恐龍與發光粒子）
        this.cameras.main.setBackgroundColor(this.barMode ? "rgba(0,0,0,0)" : "#0c1c3e");
        if (this.bg) this.bg.setVisible(!this.barMode);
        if (this.bgNext) this.bgNext.setVisible(!this.barMode);
        this.ground.setAlpha(this.barMode ? 0.92 : 1);
        this.handleResize();
        this.startWeather(this.weatherId);
    }

    /**
     * 中央聚光燈反差：有恐龍獨奏時暗幕淡入 0.24，離開時淡出。
     * @param {boolean} enabled
     * @returns {void}
     */
    setSpotlightDim(enabled) {
        if (!this.spotlightDim) return;
        const target = enabled === true ? 0.24 : 0;
        if (Math.abs(Number(this.spotlightDim.alpha) - target) < 0.01) return;
        this.tweens.add({ targets: this.spotlightDim, alpha: target, duration: 460, ease: "Sine.easeInOut" });
    }

    /**
     * 取得左側恐龍蛋的世界座標（供接星彗星飛向）。
     * @returns {{ x: number, y: number }}
     */
    getBubblePosition() {
        if (this.bubbleView && this.bubbleView.active) return { x: this.bubbleView.x, y: this.bubbleView.y };
        return { x: 110, y: this.groundY() - 40 };
    }

    /**
     * 視窗尺寸變化 → 重算背景、雪地與席位座標。
     * @returns {void}
     */
    handleResize() {
        // 背景等比 `cover` 縮放（不可用 setDisplaySize 拉扁圖片）
        this.applyCoverScale(this.bg);
        this.applyCoverScale(this.bgNext);
        if (this.spotlightDim) this.spotlightDim.setSize(this.scale.width, this.scale.height);
        this.createGround();
        this.layoutSlots();
        this.layoutMeteorStar();
        this.layoutBubbleView();
        this.drawProps();
        if (this.discoBall && typeof this.discoBall.layout === "function") this.discoBall.layout();
        const positions = this.slotPositions();
        const isMobile = this.scale.width < MOBILE_BREAKPOINT;
        const puppetScale = isMobile ? 0.78 : 1.22;
        for (let i = 0; i < this.puppets.length; i++) {
            const puppet = this.puppets[i];
            if (!puppet || !positions[i]) continue;
            // 直接對齊座標與縮放，避免被節拍 tween 中斷導致停在半路被邊界裁切
            puppet.setPosition(positions[i].x, positions[i].y);
            puppet.baseScale = puppetScale;
            const targetScale = puppet.spotlight ? puppetScale * (isMobile ? 1.18 : 1.32) : puppetScale;
            puppet.setScale(targetScale);
        }
    }

    /**
     * 依貼圖原始寬高等比 `cover` 縮放並置中滿版。
     *
     * @param {any} img
     * @returns {void}
     */
    applyCoverScale(img) {
        if (!img) return;
        const w = this.scale.width;
        const h = this.scale.height;
        const sw = img.width || img.texture ? img.width : 0;
        const sh = img.height || img.texture ? img.height : 0;
        if (!sw || !sh) {
            // 貼圖尚未載入 → 先置中滿版，載入後會再重算
            img.setPosition(w / 2, h / 2).setDisplaySize(w, h);
            return;
        }
        const scale = Math.max(w / sw, h / sh);
        img.setPosition(w / 2, h / 2).setScale(scale);
    }

    /**
     * 拖曳開始。
     * @param {any} pointer
     * @param {any} gameObject
     * @returns {void}
     */
    onDragStart(pointer, gameObject) {
        if (!gameObject) return;
        gameObject.setAlpha(0.85);
        if (typeof gameObject.setDragging === "function") gameObject.setDragging(true);
        if (gameObject instanceof DinoPuppet) {
            this.draggingPuppet = gameObject;
            if (typeof gameObject.setLifted === "function") gameObject.setLifted(true);
            this.playToySfx("slideWhistle", true);
        }
    }

    /**
     * 拖曳結束：落在席位上則進場。
     * @param {any} pointer
     * @param {any} gameObject
     * @returns {void}
     */
    onDragEnd(pointer, gameObject) {
        if (!gameObject) return;
        gameObject.setAlpha(1);
        if (typeof gameObject.setDragging === "function") gameObject.setDragging(false);
        if (gameObject instanceof DinoPuppet) {
            if (this.draggingPuppet === gameObject) this.draggingPuppet = null;
            if (typeof gameObject.setLifted === "function") gameObject.setLifted(false);
            this.playToySfx("thump");
        }
        const dinoId = gameObject.getData ? gameObject.getData("dinoId") : null;
        const fromIndex = gameObject.getData ? gameObject.getData("slotIndex") : -1;
        if (typeof fromIndex !== "number" || fromIndex < 0) return;

        let index = this.findSlotAt(pointer.worldX, pointer.worldY);
        if (index < 0) index = this.nearestSlot(pointer.worldX, pointer.worldY);

        if (index >= 0 && index !== fromIndex) {
            // 拖到另一席位 → 交換
            this.emitEvent("slot-swap", { from: fromIndex, to: index, dinoId });
            return;
        }
        if (index < 0) {
            // 拖到舞台外遠處 → 清除席位
            this.emitEvent("slot-clear", fromIndex);
            return;
        }
        // 拖回原位或未換位 → 彈回席位座標
        this.layoutPuppetsToSlots?.();
    }

    /**
     * 拖曳中（高亮目標席位）。
     * @param {any} pointer
     * @param {any} gameObject
     * @returns {void}
     */
    onDrag(pointer, gameObject, dragX, dragY) {
        if (!gameObject) return;
        // 關鍵：Phaser 不會自動移動被拖曳物件，必須手動套用 dragX/dragY
        if (typeof gameObject.setPosition === "function" && typeof dragX === "number" && typeof dragY === "number") {
            gameObject.setPosition(dragX, dragY);
        }
        const index = this.findSlotAt(pointer.worldX, pointer.worldY);
        for (let i = 0; i < this.slotViews.length; i++) {
            this.slotViews[i].hovered = i === index;
        }
        this.layoutSlots();
    }

    /**
     * 找出指定世界座標下的席位索引。
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    findSlotAt(x, y) {
        const positions = this.slotPositions();
        for (let i = 0; i < positions.length; i++) {
            const dx = x - positions[i].x;
            const dy = y - (positions[i].y + 8);
            if (Math.abs(dx) <= SLOT_HIT / 2 && Math.abs(dy) <= SLOT_HIT / 2) return i;
        }
        return -1;
    }

    /**
     * 節拍同步：所有演奏中的恐龍彈跳。
     * @param {any} info
     * @returns {void}
     */
    onBeat(info) {
        for (const puppet of this.puppets) {
            if (puppet) puppet.onBeat(info.step);
        }
        const mixer = window.bandApp ? window.bandApp.mixer : null;
        if (mixer && typeof mixer.getBarsElapsed === "function") {
            const bars = mixer.getBarsElapsed();
            if (bars > 0 && bars % 8 === 0 && bars !== this.lastChemistryBar) {
                this.lastChemistryBar = bars;
                this.playAdjacencyChemistry();
            }
        }
    }

    /**
     * 6 組相鄰夥伴互動小劇場（每 8 小節）。
     * @returns {void}
     */
    playAdjacencyChemistry() {
        const pairs = [];
        for (let i = 0; i < this.puppets.length - 1; i++) {
            const a = this.puppets[i];
            const b = this.puppets[i + 1];
            if (a && b && a.active && b.active) pairs.push([a, b]);
        }
        if (pairs.length === 0) return;
        const pick = pairs[Math.floor(Math.random() * pairs.length)];
        const [a, b] = pick;
        const kind = this.chemistryKind(a.dino, b.dino);
        const sound = { warm: "propChime", conductor: "hatPop", sleep: "snore", tall: "boing", drums: "thump", aurora: "starDing" }[kind];
        if (sound) this.playToySfx(sound, kind === "warm" ? "campfire" : undefined);
        const positions = this.slotPositions();
        const homeOf = (p) => positions[p.getData ? p.getData("slotIndex") : -1] || { x: p.x, y: p.y };
        // 6 套明確不同的雙人小劇場
        if (kind === "warm") this.actWarmDuet(a, b, homeOf);
        else if (kind === "conductor") this.actConductorDuet(a, b, homeOf);
        else if (kind === "drums") this.actDrumBattle(a, b, homeOf);
        else if (kind === "sleep") this.actSleepDuet(a, b, homeOf);
        else if (kind === "tall") this.actTallDuet(a, b, homeOf);
        else this.actAuroraDuet(a, b, homeOf);
    }

    /**
     * 在兩隻恐龍之間噴出彩色粒子。
     * @param {any} a @param {any} b @param {number} color @param {number} [count]
     * @returns {void}
     */
    chemistryBurst(a, b, color, count) {
        const cx = (a.x + b.x) / 2;
        const cy = Math.min(a.y, b.y) - 70;
        const n = count || 8;
        for (let i = 0; i < n; i++) {
            const dot = this.add.circle(cx, cy, Phaser.Math.FloatBetween(3, 6), color, 0.9).setDepth(41);
            this.tweens.add({ targets: dot, x: cx + Phaser.Math.Between(-40, 40), y: cy - Phaser.Math.Between(20, 60), alpha: 0, duration: 700, ease: "Cubic.easeOut", onComplete: () => { if (dot.active) dot.destroy(); } });
        }
    }

    /**
     * 火／冷取暖：互靠取暖、噴橘紅火花。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actWarmDuet(a, b, homeOf) {
        for (const [p, dir] of [[a, 1], [b, -1]]) {
            const home = homeOf(p);
            this.tweens.add({ targets: p, x: home.x + dir * 16, duration: 280, yoyo: true, hold: 300, ease: "Sine.easeInOut", onComplete: () => { if (p.active) p.setPosition(home.x, home.y); } });
        }
        this.chemistryBurst(a, b, 0xff9f45, 12);
        this.time.delayedCall(360, () => this.chemistryBurst(a, b, 0xff7b72, 6));
    }

    /**
     * 指揮家：領隊舉棒，夥伴立正跳。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actConductorDuet(a, b, homeOf) {
        const leader = a.dino && a.dino.id === "mumu-conductor" ? a : b;
        const buddy = leader === a ? b : a;
        const lh = homeOf(leader);
        this.tweens.add({ targets: leader, y: lh.y - 26, duration: 200, yoyo: true, repeat: 2, ease: "Quad.easeOut", onComplete: () => { if (leader.active) leader.y = lh.y; } });
        const bh = homeOf(buddy);
        this.tweens.add({ targets: buddy, scaleX: buddy.baseScale * 1.12, scaleY: buddy.baseScale * 1.2, duration: 220, yoyo: true, repeat: 2, ease: "Back.easeOut", onComplete: () => { if (buddy.active) { buddy.setScale(buddy.baseScale); buddy.y = bh.y; } } });
        this.chemistryBurst(a, b, 0xffd166, 8);
    }

    /**
     * 雙鼓：互尬節奏、震地圈。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actDrumBattle(a, b, homeOf) {
        for (const [p, delay] of [[a, 0], [b, 160]]) {
            const home = homeOf(p);
            this.time.delayedCall(delay, () => {
                if (!p.active) return;
                this.tweens.add({ targets: p, scaleX: p.baseScale * 1.2, scaleY: p.baseScale * 0.85, duration: 110, yoyo: true, ease: "Quad.easeOut", onComplete: () => { if (p.active) { p.setScale(p.baseScale); p.y = home.y; } } });
                const ring = this.add.circle(p.x, p.y + 40, 8, 0xff7b72, 0.4).setDepth(20);
                this.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 500, ease: "Cubic.easeOut", onComplete: () => { if (ring.active) ring.destroy(); } });
            });
        }
        this.chemistryBurst(a, b, 0xff7b72, 8);
    }

    /**
     * 睡眠系：同步打哈欠冒粉愛心。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actSleepDuet(a, b, homeOf) {
        for (const p of [a, b]) {
            const home = homeOf(p);
            this.tweens.add({ targets: p, angle: { from: -6, to: 6 }, y: home.y - 6, duration: 600, yoyo: true, ease: "Sine.easeInOut", onComplete: () => { if (p.active) { p.setAngle(0); p.y = home.y; } } });
        }
        this.chemistryBurst(a, b, 0xffb3d9, 10);
    }

    /**
     * 長頸龍與小矮龍：上下比高、摸頭。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actTallDuet(a, b, homeOf) {
        const tall = a.dino && a.dino.bodyType === "brachio" ? a : b;
        const small = tall === a ? b : a;
        const th = homeOf(tall);
        const sh = homeOf(small);
        this.tweens.add({ targets: tall, y: th.y - 40, duration: 320, yoyo: true, hold: 260, ease: "Sine.easeOut", onComplete: () => { if (tall.active) tall.y = th.y; } });
        this.tweens.add({ targets: small, y: sh.y - 8, duration: 320, yoyo: true, hold: 260, ease: "Sine.easeOut", onComplete: () => { if (small.active) small.y = sh.y; } });
        this.chemistryBurst(a, b, 0x7dd3fc, 8);
    }

    /**
     * 極光雲：雙雲盪漾、極光波。
     * @param {any} a @param {any} b @param {(p: any) => { x: number, y: number }} homeOf
     * @returns {void}
     */
    actAuroraDuet(a, b, homeOf) {
        for (const [p, dir] of [[a, -1], [b, 1]]) {
            const home = homeOf(p);
            this.tweens.add({ targets: p, x: home.x + dir * 22, angle: dir * 8, duration: 480, yoyo: true, ease: "Sine.easeInOut", onComplete: () => { if (p.active) { p.setPosition(home.x, home.y); p.setAngle(0); } } });
        }
        this.chemistryBurst(a, b, 0x7dd3fc, 12);
        this.time.delayedCall(300, () => this.chemistryBurst(a, b, 0xc084fc, 6));
    }

    /**
     * 判定兩隻恐龍的彩蛋類型。
     * @param {any} a
     * @param {any} b
     * @returns {string}
     */
    chemistryKind(a, b) {
        if (!a || !b) return "warm";
        const ids = [a.id, b.id];
        if (ids.includes("mumu-conductor")) return "conductor";
        if (a.role === "beat" && b.role === "beat") return "drums";
        if ((a.role === "harmony" || a.bodyType === "cloud") && (b.role === "harmony" || b.bodyType === "cloud")) return "aurora";
        if ((a.instrument === "music_box" && b.instrument === "music_box")) return "sleep";
        if ((a.bodyType === "brachio") !== (b.bodyType === "brachio")) return "tall";
        // 取暖組合：一只帶暖色（火／橙）＋一只冷色（藍／白）夥伴
        const isWarmDino = (d) => [0xff9f45, 0xff7b72, 0xffd166].includes(d.palette && d.palette.accent);
        const isCoolDino = (d) => [0x38bdf8, 0xbae6fd, 0xffffff, 0x8be9fd].includes(d.palette && d.palette.accent);
        if ((isWarmDino(a) && isCoolDino(b)) || (isWarmDino(b) && isCoolDino(a))) return "warm";
        return "warm";
    }

    /**
     * 鎖定／解鎖舞台輸入（四幕派對過場期間）。
     * @param {boolean} locked
     * @returns {void}
     */
    setInputLocked(locked) {
        const on = locked === true;
        this.inputLocked = on;
        if (this.input && typeof this.input.enabled !== "undefined") this.input.enabled = !on;
        if (on) this.draggingPuppet = null;
    }

    /**
     * 檢查四幕派對與場景解鎖（孵化後或進場時）。
     * @returns {void}
     */
    checkMilestones() {
        const app = window.bandApp;
        if (!app || !app.save) return;
        const count = Array.isArray(app.save.unlockedDinos) ? app.save.unlockedDinos.length : 0;
        const pending = getPendingMilestone(count, app.save.milestonesSeen);
        if (pending > 0 && !this.milestoneShow) {
            applyMilestoneRewards(app.save, pending);
            if (typeof app.persist === "function") app.persist();
            this.milestoneShow = playMilestone(this, pending, {
                toySfx: app.toySfx,
                onDone: () => {
                    this.milestoneShow = null;
                    if (app.worldToys && typeof app.worldToys.render === "function") app.worldToys.render();
                    if (app.dock && typeof app.dock.render === "function") app.dock.render();
                }
            });
        } else if (pending === 0) {
            applyMilestoneRewards(app.save, count);
        }
        if (hasDiscoBall(app.save) && !this.discoBall) this.createDiscoBall();
    }

    /**
     * 重看已解鎖的派對安可秀（貼紙冊里程碑圖章）。
     * @param {number} count
     * @returns {void}
     */
    replayMilestone(count) {
        const app = window.bandApp;
        if (this.milestoneShow && typeof this.milestoneShow.destroy === "function") this.milestoneShow.destroy();
        this.milestoneShow = playMilestone(this, count, {
            toySfx: app ? app.toySfx : null,
            onDone: () => { this.milestoneShow = null; }
        });
    }

    /**
     * 24 隻終幕後永久出現的迪斯可星光球按鈕。
     * @returns {void}
     */
    createDiscoBall() {
        if (this.discoBall) return;
        const gfx = this.add.graphics().setDepth(44);
        const zone = this.add.zone(this.scale.width - 64, 108, 64, 64).setInteractive({ useHandCursor: true });
        const draw = () => {
            gfx.clear();
            gfx.setPosition(this.scale.width - 64, 108);
            gfx.fillStyle(0xc084fc, 0.35);
            gfx.fillCircle(0, 0, 30);
            gfx.fillStyle(0xfff3b0, 1);
            gfx.fillPoints(starPoints(20, 5, -Math.PI / 2), true);
            gfx.lineStyle(3, 0x2d1e15, 1);
            gfx.strokePoints(starPoints(20, 5, -Math.PI / 2), true);
            gfx.fillStyle(0xffffff, 0.9);
            gfx.fillCircle(0, 0, 5);
        };
        draw();
        this.tweens.add({ targets: gfx, angle: 360, duration: 6000, repeat: -1 });
        zone.on("pointerdown", () => this.playDiscoEncore());
        this.discoBall = { gfx, zone, layout: draw };
    }

    /**
     * 迪斯可星光球：一鍵七彩燈光＋煙火安可。
     * @returns {void}
     */
    playDiscoEncore() {
        const app = window.bandApp;
        if (app && app.toySfx && typeof app.toySfx.fireworkPop === "function") app.toySfx.fireworkPop();
        if (app && app.tracker && !this.discoEncoreCounted) {
            this.discoEncoreCounted = true;
            app.tracker.add("encoreCount", 1);
        }
        this.burstParticles(0xc084fc, 30);
        for (const puppet of this.puppets) {
            if (puppet && puppet.active && typeof puppet.setMagicAura === "function") {
                puppet.setMagicAura(true);
                this.time.delayedCall(4000, () => { if (puppet.active) puppet.setMagicAura(false); });
            }
        }
        const overlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xff7b72, 0.16).setOrigin(0).setDepth(69);
        this.tweens.add({ targets: overlay, fillAlpha: 0, duration: 2200, onComplete: () => { if (overlay.active) overlay.destroy(); } });
    }

    /**
     * 每幀：全場眼神追蹤（優先級：拖曳中 > 中央聚光位 > 剛破殼）。
     * @returns {void}
     */
    update() {
        if (!this.puppets || this.puppets.length === 0) return;
        let target = null;
        if (this.draggingPuppet && this.draggingPuppet.active) {
            target = { x: this.draggingPuppet.x, y: this.draggingPuppet.y - 20 };
        } else if (this.puppets[SPOTLIGHT_SLOT] && this.puppets[SPOTLIGHT_SLOT].active) {
            target = { x: this.puppets[SPOTLIGHT_SLOT].x, y: this.puppets[SPOTLIGHT_SLOT].y - 60 };
        } else if (this.newbornPuppet && this.newbornPuppet.active) {
            target = { x: this.newbornPuppet.x, y: this.newbornPuppet.y - 10 };
        }
        for (const puppet of this.puppets) {
            if (!puppet || !puppet.active) continue;
            if (typeof puppet.setGazeTarget === "function") {
                if (target) puppet.setGazeTarget(target.x, target.y);
                else puppet.setGazeTarget(null, null);
            }
        }
    }

    /**
     * 掉落一顆可拖曳的發光星星軟糖（場上最多 5 顆，超出吃掉最舊）。
     * @param {number} [x]
     * @param {number} [y]
     * @returns {void}
     */
    dropCandy(x, y) {
        const px = Number.isFinite(x) ? x : Phaser.Math.Between(Math.floor(this.scale.width * 0.25), Math.floor(this.scale.width * 0.75));
        const py = Number.isFinite(y) ? y : this.groundY() - Phaser.Math.Between(10, 30);
        while (this.candies.length >= 5) {
            const oldest = this.candies.shift();
            if (oldest && oldest.active) oldest.destroy();
        }
        const candy = this.add.container(px, py).setDepth(38);
        const gfx = this.add.graphics();
        gfx.fillStyle(0xfff3b0, 0.35);
        gfx.fillCircle(0, 0, 18);
        gfx.fillStyle(0xffd166, 1);
        gfx.fillPoints(starPoints(12, 5, -Math.PI / 2), true);
        gfx.lineStyle(2, 0x2d1e15, 1);
        gfx.strokePoints(starPoints(12, 5, -Math.PI / 2), true);
        gfx.fillStyle(0xffffff, 0.9);
        gfx.fillCircle(0, 0, 3);
        candy.add(gfx);
        candy.setSize(44, 44);
        candy.setInteractive(new Phaser.Geom.Circle(0, 0, 26), Phaser.Geom.Circle.Contains);
        this.input.setDraggable(candy);
        this.candies.push(candy);
        this.tweens.add({ targets: candy, y: py - 6, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

        candy.on("dragend", () => {
            if (!candy.active) return;
            const egg = this.bubbleView && this.bubbleView.active && this.bubbleView.visible ? { x: this.bubbleView.x, y: this.bubbleView.y } : null;
            if (egg && Math.hypot(candy.x - egg.x, candy.y - egg.y) < 130) {
                this.emitEvent("candy-feed-egg");
                this.popCandy(candy);
                return;
            }
            const index = this.nearestSpriteSlot(candy.x, candy.y);
            if (index >= 0) {
                this.emitEvent("candy-feed-dino", index);
                this.popCandy(candy);
                return;
            }
            candy.setPosition(Phaser.Math.Clamp(candy.x, 40, this.scale.width - 40), this.groundY() - 20);
        });
    }

    /**
     * 軟糖被吃掉：爆出彩色音符後移除。
     * @param {any} candy
     * @returns {void}
     */
    popCandy(candy) {
        const i = this.candies.indexOf(candy);
        if (i >= 0) this.candies.splice(i, 1);
        if (!candy || !candy.active) return;
        for (let k = 0; k < 8; k++) {
            const dot = this.add.circle(candy.x, candy.y, Phaser.Math.FloatBetween(2, 5), [0xffd166, 0xff7b72, 0x4ade80, 0x38bdf8, 0xc084fc][k % 5], 0.95).setDepth(39);
            this.tweens.add({ targets: dot, x: candy.x + Phaser.Math.Between(-30, 30), y: candy.y - Phaser.Math.Between(20, 60), alpha: 0, duration: 620, ease: "Cubic.easeOut", onComplete: () => { if (dot.active) dot.destroy(); } });
        }
        candy.destroy();
    }

    /**
     * 找出座標最近的席位索引（寬鬆判定）。
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    nearestSpriteSlot(x, y) {
        const positions = this.slotPositions();
        let best = -1;
        let bestDist = Infinity;
        for (let i = 0; i < positions.length; i++) {
            const d = Math.hypot(x - positions[i].x, y - positions[i].y);
            if (d < bestDist) { bestDist = d; best = i; }
        }
        return bestDist <= 110 ? best : -1;
    }

    /**
     * 音符視覺：噴出聲部色星光。
     * @param {any} info
     * @returns {void}
     */
    onNote(info) {
        const puppet = this.puppets[info.slotIndex];
        if (!puppet) return;
        const color = ROLE_COLORS[info.role] || ROLE_COLORS.melody;
        puppet.playNoteAnim(color);
    }

    /**
     * 清理。
     * @returns {void}
     */
    shutdown() {
        this.scale.off("resize", this.handleResize, this);
        for (const puppet of this.puppets) {
            if (puppet) puppet.destroy();
        }
        this.puppets.length = 0;
        void t;
    }
}
