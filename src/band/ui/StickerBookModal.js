/**
 * `StickerBookModal` —— 學齡前 100% 無字「恐龍貼紙收集冊」。
 *
 * 匯出契約：`createStickerBookModal(rootEl, ctx)` → `{ open(), close(), toggle(), render(), destroy() }`
 *
 * 設計鐵律：
 * - 頂部僅顯示「星星圖示 + 進度條 + X / 24 數字」（零段落文字）。
 * - 右上角超大 64×64px 圓形關閉鈕（`Esc` 或點背景亦可關閉）。
 * - 24 張厚白邊貼紙卡：
 *   - 已解鎖：彩色恐龍貼紙 + 樂器小徽章，點一下播樂句＋咯咯笑＋彈跳，附大綠色「上場箭頭」鈕。
 *   - 未解鎖：柔和剪影 + 2–3 顆純圖案配方徽章（生態＋道具＋樂器），完全不寫字。
 */

import { DINOS } from "../data/dinos.js";
import { ROLE_COLORS } from "../data/config.js";
import { t } from "../i18n/i18n.js";
import {
    hexToCss,
    toyDinoIcon,
    toyWorldIcon,
    toyWeatherIcon,
    toyPropIcon,
    toyRoleIcon
} from "./toy-icons.js";

/** 大關閉鈕 X SVG。 */
const ICON_CLOSE_X =
    '<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M10 10l16 16M26 10L10 26" stroke="#fff9ed" stroke-width="4.5" stroke-linecap="round"/>' +
    "</svg>";

/** 星星圖示 SVG。 */
const ICON_STAR_BIG =
    '<svg width="34" height="34" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M24 6l5.5 11.5L42 19.3l-9 8.8 2.1 12.5L24 34.7l-11.1 5.9L15 28.1l-9-8.8 12.5-1.8z" ' +
    'fill="#ffd166" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/>' +
    "</svg>";

/** 上場大箭頭 SVG。 */
const ICON_SEND_UP =
    '<svg width="22" height="22" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M12 4l7 8h-4.5v8h-5v-8H5l7-8z" fill="#2d1e15"/>' +
    "</svg>";

/**
 * 建立恐龍貼紙收集冊彈窗。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createStickerBookModal(rootEl, ctx) {
    let opened = false;
    let destroyed = false;

    /** @type {HTMLElement} */
    let overlay;
    /** @type {HTMLElement} */
    let card;

    /**
     * 取得已解鎖集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const ids = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        return new Set(ids);
    }

    /**
     * 試聽恐龍樂句並咯咯笑。
     * @param {any} _dino
     * @returns {void}
     */
    function previewDino(_dino) {
        if (ctx && ctx.toySfx && typeof ctx.toySfx.giggle === "function") {
            ctx.toySfx.giggle();
        }
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (mixer && typeof mixer.unlock === "function") {
            mixer.unlock().catch(() => {});
        }
    }

    /**
     * 建立純圖案徽章。
     * @param {string} svgMarkup
     * @param {string} label
     * @returns {HTMLElement}
     */
    function makeBadge(svgMarkup, label) {
        const b = document.createElement("span");
        b.className = "sticker-badge";
        b.setAttribute("aria-label", label);
        b.innerHTML = svgMarkup;
        return b;
    }

    /**
     * 渲染單張貼紙卡（零文字）。
     * @param {any} dino
     * @param {boolean} isUnlocked
     * @returns {HTMLElement}
     */
    function renderCard(dino, isUnlocked) {
        const el = document.createElement("div");
        el.className = "sticker-card" + (isUnlocked ? "" : " sticker-card--locked");
        el.setAttribute("data-dino-id", dino.id);
        el.setAttribute("aria-label", isUnlocked ? t("dino." + dino.id + ".name") : t("codex.lockedTitle"));

        const art = document.createElement("div");
        art.className = "sticker-card__art";
        if (isUnlocked) {
            art.innerHTML = toyDinoIcon(dino.palette.primary, dino.palette.secondary, dino.palette.accent);
        } else {
            art.innerHTML = toyDinoIcon(0xc8bfa8, 0xb2a892, 0xd8d0be);
            art.style.opacity = "0.55";
        }
        el.append(art);

        const badges = document.createElement("div");
        badges.className = "sticker-card__badges";
        if (isUnlocked) {
            const roleBadge = makeBadge(toyRoleIcon(dino.role), t("role." + dino.role));
            roleBadge.style.borderColor = hexToCss(ROLE_COLORS[dino.role] || ROLE_COLORS.melody);
            badges.append(roleBadge);
            el.append(badges);

            const sendBtn = document.createElement("button");
            sendBtn.type = "button";
            sendBtn.className = "sticker-card__send";
            sendBtn.setAttribute("aria-label", t("codex.sendToStage"));
            sendBtn.innerHTML = ICON_SEND_UP;
            sendBtn.addEventListener("click", (event) => {
                event.stopPropagation();
                if (ctx && typeof ctx.sendDinoToStage === "function") ctx.sendDinoToStage(dino.id);
                if (ctx && ctx.mixer && !ctx.mixer.isPlaying()) ctx.mixer.start();
                if (ctx && ctx.toySfx && typeof ctx.toySfx.boing === "function") ctx.toySfx.boing();
                close();
            });
            el.append(sendBtn);

            el.addEventListener("click", () => {
                el.classList.remove("sticker-card--pop");
                void el.offsetWidth;
                el.classList.add("sticker-card--pop");
                previewDino(dino);
            });
        } else {
            const r = dino.recipe || {};
            if (r.theme) badges.append(makeBadge(toyWorldIcon(r.theme), r.theme));
            if (r.weather) badges.append(makeBadge(toyWeatherIcon(r.weather), r.weather));
            if (r.prop) badges.append(makeBadge(toyPropIcon(r.prop), r.prop));
            if (Array.isArray(r.requiredRoles) && r.requiredRoles[0]) {
                badges.append(makeBadge(toyRoleIcon(r.requiredRoles[0]), r.requiredRoles[0]));
            }
            el.append(badges);
        }

        return el;
    }

    /**
     * 建立骨架。
     * @returns {void}
     */
    function build() {
        overlay = document.createElement("div");
        overlay.id = "sticker-book-modal";
        overlay.className = "sticker-book";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", t("toy.stickers"));
        overlay.hidden = true;

        card = document.createElement("div");
        card.className = "sticker-book__card";
        overlay.append(card);

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) close();
        });

        rootEl.append(overlay);
    }

    /**
     * 渲染貼紙冊。
     * @returns {void}
     */
    function render() {
        if (destroyed || !card) return;
        if (!opened) {
            card.innerHTML = "";
            return;
        }
        card.innerHTML = "";

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "sticker-book__close";
        closeBtn.setAttribute("aria-label", t("common.close"));
        closeBtn.innerHTML = ICON_CLOSE_X;
        closeBtn.addEventListener("click", close);
        card.append(closeBtn);

        const unlocked = unlockedSet();
        const total = DINOS.length;
        const current = unlocked.size;

        const prog = document.createElement("div");
        prog.className = "sticker-book__progress";
        const starSpan = document.createElement("span");
        starSpan.innerHTML = ICON_STAR_BIG;
        const bar = document.createElement("div");
        bar.className = "band-progress";
        const fill = document.createElement("div");
        fill.className = "band-progress__fill";
        fill.style.width = Math.round((current / total) * 100) + "%";
        bar.append(fill);
        const count = document.createElement("span");
        count.className = "sticker-book__count";
        count.textContent = current + " / " + total;
        prog.append(starSpan, bar, count);
        card.append(prog);

        const grid = document.createElement("div");
        grid.className = "sticker-book__grid";
        for (const dino of DINOS) {
            grid.append(renderCard(dino, unlocked.has(dino.id)));
        }
        card.append(grid);
    }

    /** @returns {void} */
    function open() {
        if (destroyed) return;
        opened = true;
        overlay.hidden = false;
        render();
    }

    /** @returns {void} */
    function close() {
        if (destroyed) return;
        opened = false;
        overlay.hidden = true;
        card.innerHTML = "";
    }

    /** @param {KeyboardEvent} event */
    function onKeyDown(event) {
        if (opened && event.key === "Escape") {
            event.preventDefault();
            close();
        }
    }

    build();
    document.addEventListener("keydown", onKeyDown);

    return {
        open,
        close,
        /** @returns {void} */
        toggle: () => {
            if (opened) close();
            else open();
        },
        render,
        /** @returns {void} */
        destroy: () => {
            destroyed = true;
            document.removeEventListener("keydown", onKeyDown);
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
    };
}
