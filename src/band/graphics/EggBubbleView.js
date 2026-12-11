/**
 * 「看圖孵蛋」視覺泡泡系統（`EggBubbleView`）。
 *
 * 取代成人版文字食譜：在舞台左側草地／雪地擺一顆會呼吸微晃的發光大恐龍蛋，
 * 上方浮出 2–3 顆純圖案條件泡泡（生態圖／道具圖／樂器聲部圖）。
 * 達成的條件泡泡立刻亮起暖金色並加上綠色打勾；全部達成後蛋加速搖晃與發光。
 *
 * 匯出契約：
 * `updateState(targetInfo, worldState)`、`wobble()`、`playHatch(onDone)`、
 * `setCrackStage(stage)`、`setReadyToHatch(ready)`、`destroy()`。
 *
 * 4 種演戲式過家家（`dramaKind`）：
 * - `"cold"`：結霜發抖打噴嚏＋火苗氣泡。
 * - `"sleepy"`：睡帽緩慢呼吸＋樂器氣泡。
 * - `"shy"`：躲在雪堆後探頭偷看＋天氣氣泡。
 * - `"hungry"`：張小嘴咕嚕叫＋星星軟糖氣泡＋吃飽小星點。
 * 停滯 >= 20 秒（`needsHintBeacon`）時蛋呼吸金光。
 *
 * 設計鐵律：所有子元件一律使用相對座標 `(0, 0)`；零文字。
 *
 * 選項：
 * - `onPoke()`：戳蛋回呼。
 * - `onBubbleHint(icon)`：戳中未達成泡泡時回呼（例如 `"theme:dino-valley"`、`"role:beat"`），
 *   由外層負責閃燈指路。
 */

import { ROLE_COLORS, INK_COLOR } from "../data/config.js";
import { getDinoById } from "../data/dinos.js";

/** 條件泡泡直徑（px）。 */
const BUBBLE_SIZE = 44;

/** 泡泡間距（px）。 */
const BUBBLE_GAP = 52;

/** 生態圖示顏色（與 `toy-icons.js` 世界球同一套語言：雪屋／大樹／水晶）。 */
const THEME_STYLE = {
    "snow-night": { color: 0xbfe3ff, shape: "cabin" },
    "dino-valley": { color: 0x6fbf73, shape: "tree" },
    "crystal-bay": { color: 0xbae6fd, shape: "crystal" }
};

/** 道具圖示顏色（營火與左上角營火球一致的雙層圓潤火苗）。 */
const PROP_STYLE = {
    campfire: { color: 0xff9f45, shape: "flame" },
    "star-tree": { color: 0xfff3b0, shape: "starTree" },
    "dino-egg": { color: 0xfff0c2, shape: "egg" },
    lantern: { color: 0xffd166, shape: "lantern" }
};

/** 天氣圖示顏色。 */
const WEATHER_STYLE = {
    snow: { color: 0xffffff, shape: "snowflake" },
    aurora: { color: 0x7dd3fc, shape: "wave" },
    starfall: { color: 0xfff3b0, shape: "comet" }
};

/**
 * 小星點頂點（相對座標）。
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @returns {Array<{ x: number, y: number }>}
 */
function dotStar(cx, cy, radius) {
    const list = [];
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? radius : radius * 0.45;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        list.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return list;
}

export default class EggBubbleView extends Phaser.GameObjects.Container {
    /**
     * @param {any} scene
     * @param {number} x
     * @param {number} y
     * @param {{ onPoke?: () => void, onBubbleHint?: (icon: string) => void }} [options]
     */
    constructor(scene, x, y, options) {
        super(scene, x, y);
        /** @type {any} */
        this.eggGfx = scene.add.graphics();
        /** @type {any} */
        this.eggGlow = scene.add.circle(0, 0, 34, 0xfff3b0, 0.2);
        /** @type {any} */
        this.ringGfx = scene.add.graphics();
        /** @type {any[]} */
        this.bubbles = [];
        /** @type {any} */
        this.bubbleGfx = scene.add.graphics();
        /** @type {any} */
        this.checkGfx = scene.add.graphics();
        /** @type {any} 蛋殼裂痕層 */
        this.crackGfx = scene.add.graphics();
        /** @type {any} 「點這裡」小手層 */
        this.handGfx = scene.add.graphics();
        /** @type {any} 4 種演戲表情層 */
        this.dramaGfx = scene.add.graphics();
        /** @type {any} 20 秒呼吸提示光 */
        this.hintGlow = scene.add.circle(0, 0, 40, 0xffd166, 0);
        /** @type {string} 目前演戲類型 */
        this.dramaKind = "cold";
        /** @type {number} 嘴饞蛋已吃軟糖數 */
        this.candiesFed = 0;
        /** @type {boolean} 是否需要呼吸提示 */
        this.hintBeacon = false;
        /** @type {any} 演技循環計時器 */
        this.dramaTimer = null;
        /** @type {any} 演技搖擺 Tween */
        this.dramaTween = null;
        /** @type {any} */
        this.hintTween = null;
        /** @type {string|null} */
        this.targetId = null;
        this.progress = 0;
        this.lastDrawn = -1;
        this.lastBubbleKey = "";
        this.conditions = [];
        this.hatching = false;
        this.crackStage = 0;
        this.readyToHatch = false;
        /** @type {any} */
        this.handTween = null;
        /** @type {(() => void)|null} */
        this.onPoke = options && typeof options.onPoke === "function" ? options.onPoke : null;
        /** @type {((icon: string) => void)|null} */
        this.onBubbleHint = options && typeof options.onBubbleHint === "function" ? options.onBubbleHint : null;

        this.add([this.eggGlow, this.hintGlow, this.eggGfx, this.dramaGfx, this.ringGfx, this.bubbleGfx, this.checkGfx, this.crackGfx, this.handGfx]);
        this.setSize(188, 160);
        this.setInteractive(new Phaser.Geom.Rectangle(-94, -112, 188, 160), Phaser.Geom.Rectangle.Contains);
        if (this.input) this.input.cursor = "pointer";
        this.on("pointerdown", (pointer) => {
            // 先判斷是否戳中某一顆「未達成」條件泡泡 → 指路；否則視為戳蛋
            const hit = this.hitUndoneBubble(pointer);
            if (hit && this.onBubbleHint) {
                this.onBubbleHint(hit.icon);
                return;
            }
            this.wobble();
            if (this.onPoke) this.onPoke();
        });
        scene.add.existing(this);

        this.drawEgg();
        scene.tweens.add({
            targets: this,
            scaleX: { from: 1, to: 1.04 },
            scaleY: { from: 1, to: 0.96 },
            duration: 1400,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });
        this.setAlpha(0);
        scene.tweens.add({ targets: this, alpha: 1, duration: 320 });
    }

    /**
     * 依引誘目標與世界狀態更新泡泡條件。
     * @param {any} targetInfo `{ dinoId, progress, required, seconds }` 或 null
     * @param {any} worldState `{ theme, weather, prop, activeRoles, activeCount }`
     * @returns {void}
     */
    updateState(targetInfo, worldState) {
        if (!targetInfo || !targetInfo.dinoId) {
            this.setVisible(false);
            this.targetId = null;
            this.progress = 0;
            return;
        }
        this.setVisible(true);
        const dino = getDinoById(targetInfo.dinoId);
        const recipe = dino && dino.recipe ? dino.recipe : null;
        if (!recipe) {
            this.setVisible(false);
            return;
        }
        const prevTarget = this.targetId;
        this.targetId = targetInfo.dinoId;
        this.progress = Math.min(1, Number(targetInfo.progress) || 0);

        const state = worldState || {};
        /** @type {Array<{ icon: string, done: boolean }>} */
        const conditions = [];
        if (recipe.theme) conditions.push({ icon: "theme:" + recipe.theme, done: state.theme === recipe.theme });
        if (recipe.weather) conditions.push({ icon: "weather:" + recipe.weather, done: state.weather === recipe.weather });
        if (recipe.prop) conditions.push({ icon: "prop:" + recipe.prop, done: state.prop === recipe.prop });
        const roles = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
        const activeRoles = Array.isArray(state.activeRoles) ? state.activeRoles : [];
        for (const role of roles) {
            if (conditions.length >= 3) break;
            conditions.push({ icon: "role:" + role, done: activeRoles.includes(role) });
        }
        // 每次只顯示 1 顆漫畫思考氣泡（Story Bible §三.1）：優先挑「尚未達成的主要條件」，全達成則顯示蛋主題圖示
        const candyKind = targetInfo.dramaKind === "hungry" || targetInfo.dramaKind === "candy";
        /** @type {Array<{ icon: string, done: boolean }>} */
        let picked;
        if (candyKind) {
            picked = [{ icon: "candy", done: false }];
        } else {
            const undone = conditions.find((c) => !c.done);
            picked = undone ? [undone] : [{ icon: "done", done: true }];
        }
        this.conditions = picked;

        // 4 種演戲式過家家＋20 秒呼吸提示
        this.setDrama(targetInfo.dramaKind || "cold", Number(targetInfo.candiesFed) || 0);
        this.setHintBeacon(targetInfo.needsHintBeacon === true);

        // 條件變化才重繪泡泡；進度變化 >= 1% 或切換目標才重繪外環（零空轉）
        const bubbleKey = this.targetId + "|" + this.conditions.map((c) => c.icon + (c.done ? "1" : "0")).join(",");
        if (bubbleKey !== this.lastBubbleKey) {
            this.lastBubbleKey = bubbleKey;
            this.drawBubbles();
        }
        if (prevTarget !== this.targetId) {
            this.setCrackStage(0);
        }
        if (prevTarget !== this.targetId || Math.abs(this.progress - this.lastDrawn) >= 0.01) {
            this.lastDrawn = this.progress;
            this.drawRing();
        }

        // 全部條件達成 → 顯示小手並催促孵化
        const allDone = this.conditions.length > 0 && this.conditions.every((c) => c.done);
        if (allDone !== this.readyToHatch) this.setReadyToHatch(allDone);
    }

    /**
     * 判斷點擊是否落在某顆「未達成」條件泡泡上。
     * @param {any} pointer
     * @returns {{ icon: string }|null}
     */
    hitUndoneBubble(pointer) {
        if (!pointer || this.conditions.length === 0) return null;
        const rawX = Number(pointer.worldX ?? pointer.x);
        const rawY = Number(pointer.worldY ?? pointer.y);
        const sx = this.scaleX || 1;
        const sy = this.scaleY || 1;
        const px = (rawX - this.x) / sx;
        const py = (rawY - this.y) / sy;
        const count = this.conditions.length;
        const startX = -((count - 1) * BUBBLE_GAP) / 2;
        const radius = BUBBLE_SIZE / 2 + 6;
        for (let i = 0; i < count; i++) {
            const cond = this.conditions[i];
            if (cond.done) continue;
            const bx = startX + i * BUBBLE_GAP;
            const by = -78;
            const dx = px - bx;
            const dy = py - by;
            if (dx * dx + dy * dy <= radius * radius) return { icon: cond.icon };
        }
        return null;
    }

    /**
     * 繪製蛋本體。
     * @returns {void}
     */
    drawEgg() {
        const g = this.eggGfx;
        g.clear();
        g.lineStyle(3, INK_COLOR, 1);
        g.fillStyle(0xfff0c2, 1);
        g.fillEllipse(0, 0, 44, 56);
        g.strokeEllipse(0, 0, 44, 56);
        g.fillStyle(0xffd166, 1);
        g.fillCircle(-6, -4, 3);
        g.fillCircle(8, 8, 2.5);
        g.fillCircle(-2, 16, 2);
        g.lineStyle(2, INK_COLOR, 0.5);
        g.strokeEllipse(0, 0, 44, 56);
    }

    /**
     * 繪製進度環（1% 節流）。
     * @returns {void}
     */
    drawRing() {
        const g = this.ringGfx;
        g.clear();
        g.lineStyle(5, 0x2d1e15, 0.22);
        g.strokeEllipse(0, 0, 60, 72);
        if (this.progress <= 0) return;
        g.lineStyle(5, 0xffd166, 1);
        g.beginPath();
        g.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.progress, false);
        g.strokePath();
    }

    /**
     * 繪製條件泡泡與打勾。
     * @returns {void}
     */
    drawBubbles() {
        const g = this.bubbleGfx;
        const c = this.checkGfx;
        g.clear();
        c.clear();
        const count = this.conditions.length;
        const startX = -((count - 1) * BUBBLE_GAP) / 2;
        for (let i = 0; i < count; i++) {
            const cond = this.conditions[i];
            const bx = startX + i * BUBBLE_GAP;
            const by = -78;
            g.fillStyle(cond.done ? 0xffd166 : 0xfff9ed, cond.done ? 0.95 : 0.9);
            g.fillCircle(bx, by, BUBBLE_SIZE / 2);
            g.lineStyle(3, INK_COLOR, cond.done ? 1 : 0.6);
            g.strokeCircle(bx, by, BUBBLE_SIZE / 2);
            this.drawIcon(g, cond.icon, bx, by);
            if (cond.done) {
                c.fillStyle(0x4ade80, 1);
                c.fillCircle(bx + 15, by + 15, 9);
                c.lineStyle(3, 0xffffff, 1);
                c.beginPath();
                c.moveTo(bx + 11, by + 15);
                c.lineTo(bx + 14, by + 18);
                c.lineTo(bx + 19, by + 11);
                c.strokePath();
            }
        }
    }

    /**
     * 繪製單一純圖案圖示。
     * @param {any} g
     * @param {string} icon `theme:...` / `weather:...` / `prop:...` / `role:...`
     * @param {number} cx
     * @param {number} cy
     * @returns {void}
     */
    drawIcon(g, icon, cx, cy) {
        const [kind, id] = icon.split(":");
        if (kind === "candy") {
            // 發光星星軟糖
            g.fillStyle(0xffd166, 1);
            this.drawShape(g, "star", cx, cy, 0xffd166);
            g.fillStyle(0xffffff, 0.85);
            g.fillCircle(cx - 4, cy - 5, 2.5);
            return;
        }
        if (kind === "done") {
            this.drawShape(g, "star", cx, cy, 0x4ade80);
            return;
        }
        if (kind === "theme") {
            const style = THEME_STYLE[id] || THEME_STYLE["snow-night"];
            this.drawShape(g, style.shape, cx, cy, style.color);
            return;
        }
        if (kind === "weather") {
            const style = WEATHER_STYLE[id] || WEATHER_STYLE.snow;
            this.drawShape(g, style.shape, cx, cy, style.color);
            return;
        }
        if (kind === "prop") {
            const style = PROP_STYLE[id] || PROP_STYLE.campfire;
            this.drawShape(g, style.shape, cx, cy, style.color);
            return;
        }
        // role：樂器聲部圖示
        const color = ROLE_COLORS[id] || ROLE_COLORS.melody;
        const shape = id === "beat" ? "drum" : id === "bass" ? "bass" : id === "harmony" ? "harp" : id === "sparkle" ? "bell" : "marimba";
        this.drawShape(g, shape, cx, cy, color);
    }

    /**
     * 繪製基本圖形（純 Phaser Graphics）。
     * @param {any} g
     * @param {string} shape
     * @param {number} cx
     * @param {number} cy
     * @param {number} color
     * @returns {void}
     */
    drawShape(g, shape, cx, cy, color) {
        g.lineStyle(2, INK_COLOR, 0.85);
        g.fillStyle(color, 1);
        if (shape === "snowflake") {
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                g.lineBetween(cx, cy, cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
            }
            g.fillCircle(cx, cy, 3);
        } else if (shape === "tree") {
            g.fillTriangle(cx - 11, cy + 10, cx + 11, cy + 10, cx, cy - 13);
            g.fillRect(cx - 2, cy + 8, 4, 6);
        } else if (shape === "crystal") {
            g.fillTriangle(cx - 8, cy + 11, cx - 3, cy - 12, cx + 3, cy + 11);
            g.fillTriangle(cx + 1, cy + 11, cx + 7, cy - 6, cx + 11, cy + 11);
        } else if (shape === "flame") {
            // 雙層圓潤火苗（與左上角營火球一致）
            g.fillStyle(color, 1);
            g.fillCircle(cx, cy + 3, 10);
            g.fillTriangle(cx - 9, cy + 6, cx + 9, cy + 6, cx, cy - 14);
            g.fillStyle(0xffd166, 1);
            g.fillCircle(cx, cy + 5, 5.5);
            g.fillTriangle(cx - 5, cy + 6, cx + 5, cy + 6, cx, cy - 4);
        } else if (shape === "cabin") {
            // 雪屋：三角屋頂＋暖黃窗戶（與世界球一致，絕不與雪花撞圖）
            g.fillStyle(0xfff9ed, 1);
            g.fillRoundedRect(cx - 10, cy - 2, 20, 13, 2);
            g.fillStyle(0xffd166, 1);
            g.fillTriangle(cx - 13, cy - 1, cx + 13, cy - 1, cx, cy - 14);
            g.fillStyle(0xff9f45, 1);
            g.fillRect(cx - 4, cy + 2, 6, 7);
        } else if (shape === "starTree") {
            g.fillTriangle(cx - 9, cy + 11, cx + 9, cy + 11, cx, cy - 6);
            g.fillStyle(0xfff3b0, 1);
            g.fillCircle(cx, cy - 8, 4);
        } else if (shape === "egg") {
            g.fillEllipse(cx, cy, 20, 26);
            g.fillStyle(0xffd166, 1);
            g.fillCircle(cx, cy, 3);
        } else if (shape === "lantern") {
            g.fillRoundedRect(cx - 8, cy - 10, 16, 20, 5);
            g.fillStyle(0xfff3b0, 1);
            g.fillRect(cx - 4, cy - 6, 8, 12);
        } else if (shape === "wave") {
            g.lineStyle(3, color, 1);
            g.beginPath();
            g.moveTo(cx - 12, cy);
            g.lineTo(cx - 4, cy - 8);
            g.lineTo(cx + 4, cy);
            g.lineTo(cx + 12, cy - 8);
            g.strokePath();
        } else if (shape === "comet") {
            g.fillCircle(cx + 4, cy - 4, 4);
            g.lineStyle(2, color, 0.85);
            g.lineBetween(cx + 1, cy - 1, cx - 11, cy + 11);
        } else if (shape === "drum") {
            g.fillEllipse(cx, cy, 24, 12);
            g.fillRect(cx - 12, cy, 24, 10);
            g.fillStyle(0xfffaf0, 1);
            g.fillEllipse(cx, cy, 24, 12);
        } else if (shape === "bass") {
            g.fillCircle(cx - 2, cy + 4, 8);
            g.fillRect(cx + 2, cy - 12, 3, 16);
        } else if (shape === "harp") {
            g.lineStyle(3, color, 1);
            g.lineBetween(cx - 8, cy + 10, cx - 8, cy - 10);
            g.lineBetween(cx - 8, cy + 10, cx + 9, cy + 6);
            for (let i = 1; i <= 3; i++) g.lineBetween(cx - 8 + i * 4, cy - 10 + i * 2, cx - 8 + i * 3, cy + 10 - i);
        } else if (shape === "star") {
            // 五角星（星星軟糖／完成記號）
            const r1 = 12, r2 = 5.2;
            g.beginPath();
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + (i * Math.PI) / 5;
                const r = i % 2 === 0 ? r1 : r2;
                const px = cx + Math.cos(a) * r;
                const py = cy + Math.sin(a) * r;
                if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.closePath();
            g.fillPath();
            g.strokePath();
        } else if (shape === "bell") {
            g.fillTriangle(cx - 8, cy + 8, cx + 8, cy + 8, cx, cy - 10);
            g.fillCircle(cx, cy + 10, 3);
        } else {
            // marimba
            for (let i = 0; i < 4; i++) {
                g.fillRect(cx - 12 + i * 7, cy - 6 + (i % 2) * 2, 5, 14 + (i % 2) * 2);
            }
        }
    }

    /**
     * 切換 4 種演戲表情（僅在變化時重繪）。
     * @param {string} kind `"cold"|"sleepy"|"shy"|"hungry"`
     * @param {number} candiesFed
     * @returns {void}
     */
    setDrama(kind, candiesFed) {
        const next = ["cold", "sleepy", "shy", "hungry"].includes(kind) ? kind : "cold";
        const fed = Math.max(0, Math.min(3, Math.round(candiesFed)));
        if (next === this.dramaKind && fed === this.candiesFed && this.dramaDrawn) return;
        this.dramaKind = next;
        this.candiesFed = fed;
        this.dramaDrawn = true;
        this.drawDrama();
        this.drawEgg();
        this.playDramaActing();
    }

    /**
     * 連續過家家演技：依情緒持續播放動態與粒子。
     * @returns {void}
     */
    playDramaActing() {
        const scene = this.scene;
        if (!scene || !this.active) return;
        if (this.dramaTimer) { this.dramaTimer.remove(false); this.dramaTimer = null; }
        if (this.dramaTween) { this.dramaTween.stop(); this.dramaTween = null; }
        this.dramaGfx.setPosition(0, 0);
        this.dramaGfx.setAngle(0);
        const kind = this.dramaKind;
        if (kind === "cold") {
            // 低幅高頻發抖
            this.dramaTween = scene.tweens.add({ targets: this.dramaGfx, x: { from: -1.5, to: 1.5 }, duration: 70, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            this.dramaTimer = scene.time.addEvent({ delay: 1400, loop: true, callback: () => this.puffSneeze() });
        } else if (kind === "sleepy") {
            // 週期緩升紫色 Zzz
            this.dramaTimer = scene.time.addEvent({ delay: 1100, loop: true, callback: () => this.riseZzz() });
        } else if (kind === "shy") {
            // 雪堆微晃
            this.dramaTween = scene.tweens.add({ targets: this.dramaGfx, y: { from: 0, to: -2 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        } else {
            // hungry：肚子咕嚕晃動
            this.dramaTween = scene.tweens.add({ targets: this.dramaGfx, scaleX: { from: 0.97, to: 1.03 }, scaleY: { from: 1.03, to: 0.97 }, duration: 320, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            this.dramaTimer = scene.time.addEvent({ delay: 1600, loop: true, callback: () => this.burpRainbow() });
        }
    }

    /**
     * 冷：噴出雪花。
     * @returns {void}
     */
    puffSneeze() {
        if (!this.active) return;
        for (let i = 0; i < 3; i++) {
            const flake = this.scene.add.circle(this.x + Phaser.Math.Between(-4, 6), this.y - 4, Phaser.Math.Between(2, 4), 0xbfe3ff, 0.9).setDepth(30);
            this.scene.tweens.add({
                targets: flake,
                x: flake.x + Phaser.Math.Between(18, 40),
                y: flake.y + Phaser.Math.Between(-14, 8),
                alpha: 0,
                duration: Phaser.Math.Between(420, 700),
                ease: "Sine.easeOut",
                onComplete: () => { if (flake.active) flake.destroy(); }
            });
        }
    }

    /**
     * 睡：緩升紫色 Zzz 泡泡（以圓弧圖形繪製，零文字）。
     * @returns {void}
     */
    riseZzz() {
        if (!this.active) return;
        const g = this.scene.add.graphics({ x: this.x + 16, y: this.y - 16 }).setDepth(30);
        g.lineStyle(3, 0xc084fc, 0.9);
        g.beginPath();
        g.moveTo(-6, -4); g.lineTo(6, -4); g.lineTo(-6, 6); g.lineTo(6, 6);
        g.strokePath();
        this.scene.tweens.add({
            targets: g,
            x: g.x + 12,
            y: g.y - 44,
            alpha: { from: 0.95, to: 0 },
            scale: { from: 0.7, to: 1.3 },
            duration: 1600,
            ease: "Sine.easeOut",
            onComplete: () => { if (g.active) g.destroy(); }
        });
    }

    /**
     * 餓：吃糖後彩虹嗝泡泡。
     * @returns {void}
     */
    burpRainbow() {
        if (!this.active) return;
        const colors = [0xff7b72, 0xffd166, 0x4ade80, 0x38bdf8, 0xc084fc];
        const bubble = this.scene.add.circle(this.x, this.y + 12, 5, colors[Math.floor(Math.random() * colors.length)], 0.85).setDepth(30);
        this.scene.tweens.add({
            targets: bubble,
            y: bubble.y - 34,
            scale: { from: 0.7, to: 1.6 },
            alpha: 0,
            duration: 900,
            ease: "Sine.easeOut",
            onComplete: () => { if (bubble.active) bubble.destroy(); }
        });
    }

    /**
     * 繪製演戲表情。
     * @returns {void}
     */
    drawDrama() {
        const g = this.dramaGfx;
        g.clear();
        const kind = this.dramaKind;
        if (kind === "cold") {
            // 結霜 + 發抖噴嚏
            g.fillStyle(0xffffff, 0.75);
            g.fillEllipse(-8, -18, 14, 9);
            g.fillEllipse(6, 20, 12, 8);
            g.lineStyle(2, 0xbfe3ff, 0.9);
            g.strokeEllipse(0, 0, 46, 58);
            g.fillStyle(0x2d1e15, 0.85);
            g.fillCircle(-10, -6, 2.6);
            g.fillCircle(9, -5, 2.6);
            g.lineStyle(2, 0x2d1e15, 0.7);
            g.beginPath();
            g.moveTo(-6, 8);
            g.lineTo(-2, 5);
            g.lineTo(2, 8);
            g.lineTo(6, 5);
            g.strokePath();
        } else if (kind === "sleepy") {
            // 睡帽 + 閉眼
            g.fillStyle(0xc084fc, 1);
            g.fillTriangle(-18, -22, 16, -24, 22, -46);
            g.fillCircle(22, -46, 6);
            g.lineStyle(3, 0x2d1e15, 1);
            g.lineBetween(-14, -6, -4, -6);
            g.lineBetween(4, -6, 14, -6);
            g.lineStyle(2, 0x2d1e15, 0.6);
            g.beginPath();
            g.arc(0, 10, 6, 0.2, Math.PI - 0.2, false);
            g.strokePath();
        } else if (kind === "shy") {
            // 躲在雪堆後只露雙眼
            g.fillStyle(0xfff9ed, 1);
            g.fillEllipse(0, 22, 62, 30);
            g.lineStyle(2, 0x2d1e15, 0.5);
            g.strokeEllipse(0, 22, 62, 30);
            g.fillStyle(0x2d1e15, 1);
            g.fillCircle(-9, 0, 3.4);
            g.fillCircle(9, 0, 3.4);
            g.fillStyle(0xff9f45, 0.6);
            g.fillCircle(-16, 10, 4);
            g.fillCircle(16, 10, 4);
        } else {
            // hungry：張小嘴 + 吃飽小星點
            g.fillStyle(0x2d1e15, 0.9);
            g.fillEllipse(-9, -6, 6, 7);
            g.fillEllipse(9, -6, 6, 7);
            g.fillStyle(0x8c4a2f, 1);
            g.fillEllipse(0, 12, 14, 10);
            g.fillStyle(0xff7b72, 0.8);
            g.fillEllipse(0, 15, 8, 5);
            for (let i = 0; i < 3; i++) {
                g.fillStyle(i < this.candiesFed ? 0xffd166 : 0xd8c7b0, 1);
                g.fillPoints(dotStar(-12 + i * 12, 30, 4), true);
            }
        }
    }

    /**
     * 20 秒停滯 → 呼吸金光引導。
     * @param {boolean} on
     * @returns {void}
     */
    setHintBeacon(on) {
        const next = on === true;
        if (next === this.hintBeacon) return;
        this.hintBeacon = next;
        if (this.hintTween) {
            this.hintTween.stop();
            this.hintTween = null;
        }
        if (next) {
            this.hintGlow.setAlpha(0.35);
            this.hintTween = this.scene.tweens.add({
                targets: this.hintGlow,
                alpha: { from: 0.18, to: 0.42 },
                scale: { from: 0.9, to: 1.12 },
                duration: 900,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        } else {
            this.hintGlow.setAlpha(0);
            this.hintGlow.setScale(1);
        }
    }

    /**
     * 戳一下 → 搖晃。
     * @returns {void}
     */
    wobble() {
        if (!this.active) return;
        this.scene.tweens.add({
            targets: this,
            angle: { from: -8, to: 8 },
            duration: 90,
            yoyo: true,
            repeat: 2,
            ease: "Sine.easeInOut",
            onComplete: () => this.setAngle(0)
        });
    }

    /**
     * 設定蛋殼裂痕階段（0 = 無裂痕、1 = 第一道、2 = 大裂痕透金光、3 = 破殼）。
     * @param {number} stage
     * @returns {void}
     */
    setCrackStage(stage) {
        if (this.hatching) return;
        const next = Math.max(0, Math.min(3, Math.round(Number(stage) || 0)));
        if (next === this.crackStage && next < 3) return;
        this.crackStage = next;
        this.drawCracks();
        if (next >= 3) this.playHatch();
    }

    /**
     * 全部條件達成：顯示蛋右側上下輕點的小手並加快歡快跳動。
     * @param {boolean} ready
     * @returns {void}
     */
    setReadyToHatch(ready) {
        const on = ready === true;
        if (on === this.readyToHatch) return;
        this.readyToHatch = on;
        this.drawHand();
        if (this.handTween) {
            this.handTween.stop();
            this.handTween = null;
        }
        if (on && !this.hatching) {
            this.handTween = this.scene.tweens.add({
                targets: this.handGfx,
                y: { from: 0, to: -8 },
                alpha: { from: 1, to: 0.6 },
                duration: 420,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }
    }

    /**
     * 繪製蛋殼裂痕。
     * @returns {void}
     */
    drawCracks() {
        const g = this.crackGfx;
        g.clear();
        if (this.crackStage <= 0) return;
        g.lineStyle(3, INK_COLOR, 1);
        g.beginPath();
        g.moveTo(-14, -18);
        g.lineTo(-6, -8);
        g.lineTo(-12, 0);
        g.lineTo(-4, 10);
        g.strokePath();
        if (this.crackStage >= 2) {
            // 大裂痕透出暖金光芒
            g.fillStyle(0xffd166, 0.55);
            g.fillTriangle(-10, -6, 6, 2, -6, 16);
            g.lineStyle(3, INK_COLOR, 1);
            g.beginPath();
            g.moveTo(4, -22);
            g.lineTo(10, -10);
            g.lineTo(4, -2);
            g.lineTo(12, 8);
            g.strokePath();
        }
    }

    /**
     * 繪製「點這裡」暖白小手。
     * @returns {void}
     */
    drawHand() {
        const g = this.handGfx;
        g.clear();
        if (!this.readyToHatch) return;
        const cx = 34;
        const cy = 6;
        g.fillStyle(0xfffaf0, 1);
        g.lineStyle(2, INK_COLOR, 0.9);
        // 手掌 + 4 根手指 + 大拇指（圓潤繪本風）
        g.fillRoundedRect(cx - 7, cy - 2, 14, 16, 6);
        g.strokeRoundedRect(cx - 7, cy - 2, 14, 16, 6);
        for (let i = 0; i < 3; i++) {
            g.fillRoundedRect(cx - 6 + i * 4.5, cy - 12, 3.6, 12, 1.8);
            g.strokeRoundedRect(cx - 6 + i * 4.5, cy - 12, 3.6, 12, 1.8);
        }
        g.fillRoundedRect(cx - 10, cy + 2, 4, 8, 2);
        g.strokeRoundedRect(cx - 10, cy + 2, 4, 8, 2);
        // 金色微光圓點
        g.fillStyle(0xffd166, 0.8);
        g.fillCircle(cx, cy + 22, 3);
    }

    /**
     * 孵化演出：蛋裂開、噴出彩色氣球。
     * @param {() => void} [onDone]
     * @returns {void}
     */
    playHatch(onDone) {
        if (this.hatching) return;
        this.hatching = true;
        this.setReadyToHatch(false);
        const scene = this.scene;
        scene.tweens.add({
            targets: this,
            scaleX: 1.18,
            scaleY: 1.18,
            duration: 160,
            yoyo: true,
            repeat: 2,
            ease: "Quad.easeOut",
            onComplete: () => {
                for (let i = 0; i < 12; i++) {
                    const balloon = scene.add.circle(this.x, this.y, Phaser.Math.FloatBetween(5, 10), [0xffd166, 0xff7b72, 0x38bdf8, 0x4ade80, 0xc084fc][i % 5], 0.9).setDepth(45);
                    scene.tweens.add({
                        targets: balloon,
                        x: this.x + Phaser.Math.Between(-90, 90),
                        y: this.y - Phaser.Math.Between(60, 160),
                        alpha: 0,
                        duration: Phaser.Math.Between(700, 1200),
                        ease: "Cubic.easeOut",
                        onComplete: () => balloon.destroy()
                    });
                }
                this.hatching = false;
                if (typeof onDone === "function") onDone();
            }
        });
    }

    /**
     * @returns {void}
     */
    destroy() {
        if (this.scene) this.scene.tweens.killTweensOf(this);
        if (this.handTween) {
            this.handTween.stop();
            this.handTween = null;
        }
        this.bubbles.length = 0;
        if (this.dramaTimer) { this.dramaTimer.remove(false); this.dramaTimer = null; }
        if (this.dramaTween) { this.dramaTween.stop(); this.dramaTween = null; }
        super.destroy();
    }
}
