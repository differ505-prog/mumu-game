/**
 * `ToyDock` —— 100% 零文字的大圓球底部玩具托盤。
 *
 * 匯出契約：`createToyDock(rootEl, ctx)` → `{ render(), setVisible(bool), setMode("dinos"|"hats"), destroy() }`
 *
 * 結構（高度 <= 116px，奶油描邊圓潤玩具風格，零 `backdrop-filter`）：
 * - 左側 3 顆 68×68px 圓球：播放／暫停、隨機合奏骰子、恐龍／帽子切換。
 * - 中間可橫向滑動圓球列：
 *   - 恐龍模式：已解鎖恐龍（依真實 palette 繪製小恐龍 SVG，外框為聲部色環）。
 *   - 帽子模式：6 頂帽子 + 1 顆摘帽球（可拖到恐龍頭上）。
 * - 右側 2 顆 68×68px 圓球：貼紙收集冊、召喚流星雨。
 *
 * 所有按鈕僅有 SVG 圖示與 `aria-label`，螢幕閱讀器可讀、小孩眼前零文字。
 */

import { ROLE_COLORS } from "../data/config.js";
import { getDinoById } from "../data/dinos.js";import { HATS } from "../data/hats.js";
import { t } from "../i18n/i18n.js";
import { hexToCss, toyDinoIcon, toyHatIcon, TOY_ICON_PLAY, TOY_ICON_PAUSE, TOY_ICON_DICE, TOY_ICON_CROWN, TOY_ICON_STICKER_BOOK, TOY_ICON_METEOR } from "./toy-icons.js";

/**
 * 建立玩具托盤。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createToyDock(rootEl, ctx) {
    /** @type {"dinos"|"hats"} */
    let mode = "dinos";
    let visible = true;
    let destroyed = false;

    /** @type {HTMLElement} */
    let root;
    /** @type {HTMLElement} */
    let leftCol;
    /** @type {HTMLElement} */
    let rail;
    /** @type {HTMLElement} */
    let rightCol;

    /**
     * 建立圓球按鈕。
     * @param {string} icon SVG 字串
     * @param {string} label aria-label
     * @param {() => void} onClick
     * @param {string} [variant] 額外樣式類別
     * @returns {HTMLButtonElement}
     */
    function makeBall(icon, label, onClick, variant) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toy-ball" + (variant ? " toy-ball--" + variant : "");
        btn.setAttribute("aria-label", label);
        btn.innerHTML = icon;
        btn.addEventListener("click", (event) => {
            event.preventDefault();
            try {
                onClick();
            } catch {
                // 單一按鈕失敗不得中斷托盤
            }
        });
        return btn;
    }

    /**
     * 播放／暫停切換。
     * @returns {void}
     */
    function togglePlay() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (!mixer) return;
        if (mixer.isPlaying()) mixer.stop();
        else mixer.start();
        playToySfx("boing");
        render();
    }

    /**
     * 隨機好聽合奏。
     * @returns {void}
     */
    function shuffle() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (!mixer) return;
        const unlocked = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        mixer.shuffleBand(unlocked);
        if (!mixer.isPlaying()) mixer.start();
        if (ctx && ctx.syncSlots) ctx.syncSlots();
        playToySfx("boing");
        render();
    }

    /**
     * 播放玩具音效。
     * @param {string} name
     * @param {any} [arg]
     * @returns {void}
     */
    function playToySfx(name, arg) {
        const sfx = ctx && ctx.toySfx ? ctx.toySfx : null;
        if (!sfx || typeof sfx[name] !== "function") return;
        try {
            sfx[name](arg);
        } catch {
            // 忽略
        }
    }

    /**
     * 送上舞台。
     * @param {string} dinoId
     * @returns {void}
     */
    function sendToStage(dinoId) {
        if (ctx && typeof ctx.sendDinoToStage === "function") ctx.sendDinoToStage(dinoId);
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (mixer && !mixer.isPlaying()) mixer.start();
        playToySfx("boing");
        render();
    }

    /**
     * 幫中央恐龍戴帽子。
     * @param {string|null} hatId
     * @returns {void}
     */
    function applyHatToSpotlight(hatId) {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        const slots = mixer ? mixer.getSlotsState() : [];
        const target = slots[2] && slots[2].dinoId ? slots[2].dinoId : (slots.find((s) => s.dinoId) || {}).dinoId;
        const stage = ctx && ctx.game ? ctx.game.scene.getScene("StageScene") : null;
        if (stage && typeof stage.applyHat === "function" && target) {
            stage.applyHat(target, hatId);
        } else {
            playToySfx("hatPop");
        }
        render();
    }

    /**
     * 建立一顆帽子球（可拖曳）。
     * @param {any} hat
     * @returns {HTMLButtonElement}
     */
    function makeHatBall(hat) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toy-ball toy-ball--hat";
        btn.setAttribute("aria-label", t(hat.labelKey));
        btn.innerHTML = toyHatIcon(hat.id, hat.primary, hat.accent);
        btn.setAttribute("draggable", "true");
        btn.addEventListener("dragstart", (event) => {
            const dt = event.dataTransfer;
            if (!dt) return;
            dt.setData("application/x-mumu-hat", hat.id);
            dt.effectAllowed = "copy";
            btn.classList.add("toy-ball--dragging");
        });
        btn.addEventListener("dragend", () => btn.classList.remove("toy-ball--dragging"));
        btn.addEventListener("click", () => applyHatToSpotlight(hat.id));
        return btn;
    }

    /**
     * 建立摘帽球。
     * @returns {HTMLButtonElement}
     */
    function makeRemoveHatBall() {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toy-ball toy-ball--hat toy-ball--remove";
        btn.setAttribute("aria-label", t("toy.removeHat"));
        btn.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="14" fill="none" stroke="#2d1e15" stroke-width="3" stroke-dasharray="5 5"/><path d="M16 16l16 16M32 16L16 32" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/></svg>';
        btn.setAttribute("draggable", "true");
        btn.addEventListener("dragstart", (event) => {
            const dt = event.dataTransfer;
            if (!dt) return;
            dt.setData("application/x-mumu-hat", "__none__");
            dt.effectAllowed = "copy";
        });
        btn.addEventListener("click", () => applyHatToSpotlight(null));
        return btn;
    }

    /**
     * 建立恐龍球（可拖曳）。
     * @param {any} dino
     * @returns {HTMLButtonElement}
     */
    function makeDinoBall(dino) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toy-ball toy-ball--dino";
        btn.style.setProperty("--role-color", hexToCss(ROLE_COLORS[dino.role] || ROLE_COLORS.melody));
        btn.setAttribute("aria-label", t("dino." + dino.id + ".name"));
        btn.setAttribute("data-dino-role", dino.role);
        btn.innerHTML = toyDinoIcon(dino.palette.primary, dino.palette.secondary, dino.palette.accent);
        btn.setAttribute("draggable", "true");
        btn.addEventListener("dragstart", (event) => {
            const dt = event.dataTransfer;
            if (!dt) return;
            dt.setData("text/plain", "dino:" + dino.id);
            dt.setData("application/x-mumu-dino", dino.id);
            dt.effectAllowed = "copy";
            btn.classList.add("toy-ball--dragging");
        });
        btn.addEventListener("dragend", () => btn.classList.remove("toy-ball--dragging"));
        btn.addEventListener("click", () => {
            const mixer = ctx && ctx.mixer ? ctx.mixer : null;
            const onStage = mixer ? mixer.getSlotsState().some((s) => s.dinoId === dino.id) : false;
            if (onStage) {
                // 已在場上 → 讓牠跳起笑
                playToySfx("giggle");
                return;
            }
            sendToStage(dino.id);
        });
        return btn;
    }

    /**
     * 切換托盤模式（dinos / hats），並通知外層。
     * @param {"dinos"|"hats"} next
     * @returns {void}
     */
    function setMode(next) {
        const normalized = next === "hats" ? "hats" : "dinos";
        if (normalized === mode) return;
        mode = normalized;
        playToySfx("hatPop");
        render();
        if (ctx && typeof ctx.onDockModeChange === "function") {
            try {
                ctx.onDockModeChange(mode);
            } catch {
                // 外層回呼失敗不影響托盤
            }
        }
    }

    /**
     * 閃金指路：切回恐龍模式，並為對應聲部的已解鎖恐龍球加上 `.toy-ball--beacon` 2500ms。
     * @param {string} role
     * @returns {void}
     */
    function highlightRole(role) {
        if (!role) return;
        if (mode !== "dinos") setMode("dinos");
        const balls = rail ? Array.from(rail.querySelectorAll('[data-dino-role="' + role + '"]')) : [];
        for (const ball of balls) {
            const el = /** @type {HTMLElement} */ (ball);
            el.classList.add("toy-ball--beacon");
            setTimeout(() => el.classList.remove("toy-ball--beacon"), 2500);
        }
    }

    /**
     * 閃金指路：左下「播放」球閃金 2500ms（孵蛋提示燈）。
     * @returns {void}
     */
    function flashHint() {
        if (!leftCol) return;
        const ball = leftCol.querySelector(".toy-ball--gold") || leftCol.querySelector(".toy-ball");
        if (!ball) return;
        ball.classList.add("toy-ball--beacon");
        setTimeout(() => ball.classList.remove("toy-ball--beacon"), 2500);
    }

    /**
     * 重建整個托盤。
     * @returns {void}
     */
    function render() {
        if (destroyed || !root) return;
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        const playing = mixer ? mixer.isPlaying() : false;

        leftCol.innerHTML = "";
        leftCol.append(
            makeBall(playing ? TOY_ICON_PAUSE : TOY_ICON_PLAY, playing ? t("toy.pause") : t("toy.play"), togglePlay, "gold"),
            makeBall(TOY_ICON_DICE, t("toy.shuffle"), shuffle),
            makeBall(TOY_ICON_CROWN, mode === "hats" ? t("toy.switchToDinos") : t("toy.switchToHats"), () => {
                setMode(mode === "hats" ? "dinos" : "hats");
            })
        );

        rail.innerHTML = "";
        if (mode === "hats") {
            for (const hat of HATS) rail.append(makeHatBall(hat));
            rail.append(makeRemoveHatBall());
        } else {
            const unlocked = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
            for (const id of unlocked) {
                const dino = getDinoById(id);
                if (dino) rail.append(makeDinoBall(dino));
            }
            // 尚未解鎖的恐龍不塞滿托盤（改由貼紙冊與孵蛋呈現）
        }

        rightCol.innerHTML = "";
        rightCol.append(
            makeBall(TOY_ICON_STICKER_BOOK, t("toy.stickers"), () => {
                if (ctx && ctx.stickerBook && typeof ctx.stickerBook.toggle === "function") ctx.stickerBook.toggle();
            }),
            makeBall(TOY_ICON_METEOR, t("toy.meteor"), () => {
                if (ctx && typeof ctx.summonMeteorShower === "function") ctx.summonMeteorShower();
                playToySfx("starDing", 1);
            }, "purple")
        );
    }

    // ── 建立骨幹 ──
    root = document.createElement("div");
    root.id = "toy-dock";
    root.className = "toy-dock";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", t("app.title"));

    leftCol = document.createElement("div");
    leftCol.className = "toy-dock__side";
    rail = document.createElement("div");
    rail.className = "toy-dock__rail";
    rightCol = document.createElement("div");
    rightCol.className = "toy-dock__side";

    root.append(leftCol, rail, rightCol);
    rootEl.append(root);
    render();

    return {
        render,
        highlightRole,
        flashHint,
        /**
         * 顯示／隱藏。
         * @param {boolean} show
         * @returns {void}
         */
        setVisible: (show) => {
            visible = show !== false;
            if (root) root.hidden = !visible;
        },
        /**
         * 切換托盤模式。
         * @param {"dinos"|"hats"} next
         * @returns {void}
         */
        setMode: (next) => {
            const normalized = next === "hats" ? "hats" : "dinos";
            mode = normalized;
            render();
            if (ctx && typeof ctx.onDockModeChange === "function") {
                try {
                    ctx.onDockModeChange(mode);
                } catch {
                    // 外層回呼失敗不影響托盤
                }
            }
        },
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            if (root && root.parentNode) root.parentNode.removeChild(root);
        }
    };
}
