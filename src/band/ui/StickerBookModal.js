/**
 * `StickerBookModal` —— 無字「恐龍貼紙收集冊」。
 *
 * 匯出契約：`createStickerBookModal(rootEl, ctx)` → `{ open(), close(), toggle(), render(), destroy() }`
 *
 * - 奶油白繪本大卡片，右上角 64×64px 圓形關閉鈕（`Esc` 或點背景亦可關）。
 * - 頂部只顯示「星星圖示 + 進度條 + `6 / 24` 數字」，零段落文字。
 * - 24 張厚白邊貼紙卡：
 *   - 已解鎖：彩色恐龍貼紙 + 樂器小圖章；點一下播放專屬樂句並彈跳發光，
 *     另附大綠色「上場箭頭」鈕。
 *   - 未解鎖：柔和剪影 + 2–3 顆純圖案小徽章（生態／道具／聲部）提示配方。
 */

import { DINOS } from "../data/dinos.js";
import { classifyDrama } from "../systems/recipe-lure.js";
import { MILESTONE_COUNTS } from "../scenes/MilestoneDirector.js";
import { THEMES, WEATHERS, PROPS, ROLE_COLORS } from "../data/config.js";
import { t } from "../i18n/i18n.js";
import { hexToCss, toyDinoIcon, toyWorldIcon, toyWeatherIcon, toyPropIcon, toyRoleIcon } from "./toy-icons.js";

/** 關閉鈕圖示。 */
const CLOSE_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
    '<path d="M15 15l18 18M33 15L15 33" stroke="#2d1e15" stroke-width="6" stroke-linecap="round"/></svg>';

/** 星星圖示。 */
const STAR_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" width="32" height="32">' +
    '<path d="M24 6l5.4 11.4 12.6 1.6-9.2 8.6 2.4 12.4L24 34l-11.2 6 2.4-12.4-9.2-8.6 12.6-1.6z" fill="#ffd166" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/></svg>';

/** 上場箭頭圖示。 */
const SEND_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
    '<path d="M24 8v24M14 24l10 10 10-10" fill="none" stroke="#2d1e15" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * 建立貼紙收集冊。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createStickerBookModal(rootEl, ctx) {
    let destroyed = false;
    let opened = false;
    /** @type {HTMLElement} */
    let overlay;
    /** @type {HTMLElement} */
    let card;
    /** @type {HTMLElement} */
    let grid;
    /** @type {HTMLElement} */
    let countEl;
    /** @type {HTMLElement} */
    let fillEl;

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
            // 音效失敗不影響遊戲
        }
    }

    /**
     * 已解鎖恐龍集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const ids = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        return new Set(ids);
    }

    /**
     * 建立未解鎖配方的純圖案徽章。
     * @param {any} dino
     * @returns {HTMLElement}
     */
    function buildRecipeBadges(dino) {
        const wrapEl = document.createElement("div");
        wrapEl.className = "sticker-card__badges";
        const recipe = dino.recipe || {};
        /** @type {string[]} */
        const badges = [];
        if (recipe.theme && THEMES[recipe.theme]) badges.push(toyWorldIcon(recipe.theme));
        if (recipe.weather && WEATHERS[recipe.weather]) badges.push(toyWeatherIcon(recipe.weather));
        if (recipe.prop && PROPS[recipe.prop]) badges.push(toyPropIcon(recipe.prop));
        const roles = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
        for (const role of roles.slice(0, 1)) badges.push(toyRoleIcon(role));
        // 4 種戲劇類型線索：冷／睡／害羞／嘴饞
        const drama = classifyDrama(dino);
        if (drama === "cold" && PROPS[recipe.prop] === undefined) badges.push(toyPropIcon("campfire"));
        if (drama === "sleepy") badges.push(toyRoleIcon(dino.role));
        if (drama === "shy" && recipe.weather && WEATHERS[recipe.weather]) badges.push(toyWeatherIcon(recipe.weather));
        if (drama === "hungry") badges.push('<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M24 8l4.2 8.9 9.8 1.3-7.1 6.7 1.8 9.7L24 30l-8.7 4.6 1.8-9.7-7.1-6.7 9.8-1.3z" fill="#ffd166" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/></svg>');
        if (badges.length === 0) badges.push(toyRoleIcon(dino.role));
        for (const svg of badges.slice(0, 3)) {
            const badge = document.createElement("span");
            badge.className = "sticker-badge";
            badge.innerHTML = svg;
            wrapEl.append(badge);
        }
        return wrapEl;
    }

    /**
     * 建立已解鎖貼紙卡。
     * @param {any} dino
     * @returns {HTMLElement}
     */
    function buildUnlockedCard(dino) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "sticker-card";
        el.setAttribute("aria-label", t("dino." + dino.id + ".name"));
        el.style.setProperty("--role-color", hexToCss(ROLE_COLORS[dino.role] || ROLE_COLORS.melody));

        const art = document.createElement("div");
        art.className = "sticker-card__art";
        art.innerHTML = toyDinoIcon(dino.palette.primary, dino.palette.secondary, dino.palette.accent);

        const badgeRow = document.createElement("div");
        badgeRow.className = "sticker-card__badges";
        const roleBadge = document.createElement("span");
        roleBadge.className = "sticker-badge";
        roleBadge.innerHTML = toyRoleIcon(dino.role);
        badgeRow.append(roleBadge);

        const send = document.createElement("span");
        send.className = "sticker-card__send";
        send.setAttribute("role", "button");
        send.setAttribute("tabindex", "0");
        send.setAttribute("aria-label", t("sticker.sendToStage"));
        send.innerHTML = SEND_SVG;
        const sendDino = (event) => {
            event.stopPropagation();
            playToySfx("boing");
            if (ctx && typeof ctx.sendDinoToStage === "function") ctx.sendDinoToStage(dino.id);
            close();
        };
        send.addEventListener("click", sendDino);
        send.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                sendDino(event);
            }
        });

        el.append(art, badgeRow, send);
        el.addEventListener("click", () => {
            // 專屬樂句 → 播放該聲部的五聲音符
            const mixer = ctx && ctx.mixer ? ctx.mixer : null;
            if (mixer && typeof mixer.previewDino === "function") {
                try {
                    mixer.previewDino(dino.id);
                } catch {
                    // 預覽失敗不影響貼紙冊
                }
            }
            playToySfx("giggle");
            el.classList.remove("sticker-card--pop");
            void el.offsetWidth;
            el.classList.add("sticker-card--pop");
        });
        return el;
    }

    /**
     * 建立未解鎖剪影卡。
     * @param {any} dino
     * @returns {HTMLElement}
     */
    function buildLockedCard(dino) {
        const el = document.createElement("div");
        el.className = "sticker-card sticker-card--locked";
        el.setAttribute("aria-label", t("common.locked"));

        const art = document.createElement("div");
        art.className = "sticker-card__art sticker-card__art--ghost";
        art.innerHTML = toyDinoIcon(0xd8c7b0, 0xd8c7b0, 0xe8dcc9);

        el.append(art, buildRecipeBadges(dino));
        return el;
    }

    /**
     * 重建整個貼紙冊。
     * @returns {void}
     */
    function render() {
        if (destroyed || !grid) return;
        const unlocked = unlockedSet();
        let count = 0;
        grid.innerHTML = "";
        for (const dino of DINOS) {
            if (unlocked.has(dino.id)) {
                count += 1;
                grid.append(buildUnlockedCard(dino));
            } else {
                grid.append(buildLockedCard(dino));
            }
        }
        if (countEl) countEl.textContent = count + " / " + DINOS.length;
        const seen = ctx && ctx.save && Array.isArray(ctx.save.milestonesSeen) ? ctx.save.milestonesSeen : [];
        const stampEls = overlay ? overlay.querySelectorAll(".sticker-stamp") : [];
        for (const el of stampEls) {
            const n = Number(el.dataset.count);
            el.classList.toggle("sticker-stamp--earned", seen.includes(n));
            el.classList.toggle("sticker-stamp--locked", !seen.includes(n));
        }
        if (fillEl) fillEl.style.width = Math.round((count / DINOS.length) * 100) + "%";
    }

    /**
     * 開啟貼紙冊。
     * @returns {void}
     */
    function open() {
        if (destroyed || opened) return;
        opened = true;
        render();
        overlay.hidden = false;
        playToySfx("hatPop");
        const closeBtn = /** @type {any} */ (overlay.querySelector(".sticker-book__close"));
        if (closeBtn && typeof closeBtn.focus === "function") closeBtn.focus();
    }

    /**
     * 關閉貼紙冊。
     * @returns {void}
     */
    function close() {
        if (!opened) return;
        opened = false;
        overlay.hidden = true;
    }

    /**
     * 切換開關。
     * @returns {void}
     */
    function toggle() {
        if (opened) close();
        else open();
    }

    /**
     * Esc 關閉。
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    function onKeyDown(event) {
        if (opened && event.key === "Escape") {
            event.preventDefault();
            close();
        }
    }

    // ── 建立骨幹 ──
    overlay = document.createElement("div");
    overlay.className = "sticker-book";
    overlay.hidden = true;

    card = document.createElement("div");
    card.className = "sticker-book__card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", t("toy.stickers"));

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "sticker-book__close";
    closeBtn.setAttribute("aria-label", t("common.close"));
    closeBtn.innerHTML = CLOSE_SVG;
    closeBtn.addEventListener("click", () => close());

    const progress = document.createElement("div");
    progress.className = "sticker-book__progress";
    progress.setAttribute("aria-label", t("sticker.progress"));

    const star = document.createElement("span");
    star.className = "sticker-book__star";
    star.innerHTML = STAR_SVG;

    const bar = document.createElement("div");
    bar.className = "band-progress";
    fillEl = document.createElement("div");
    fillEl.className = "band-progress__fill";
    bar.append(fillEl);

    countEl = document.createElement("span");
    countEl.className = "sticker-book__count";

    progress.append(star, bar, countEl);

    // 里程碑圖章（6/12/18/24 星星）：已解鎖可點擊重看派對安可秀
    const stamps = document.createElement("div");
    stamps.className = "sticker-book__stamps";
    for (const count of MILESTONE_COUNTS) {
        const stamp = document.createElement("button");
        stamp.type = "button";
        stamp.className = "sticker-stamp";
        stamp.setAttribute("aria-label", t("sticker.milestone"));
        stamp.dataset.count = String(count);
        stamp.innerHTML = "<span>" + count + "</span>";
        stamp.addEventListener("click", () => {
            const save = ctx && ctx.save ? ctx.save : {};
            const seen = Array.isArray(save.milestonesSeen) ? save.milestonesSeen : [];
            if (!seen.includes(count)) {
                playToySfx("boing");
                return;
            }
            playToySfx("hatPop");
            if (ctx && typeof ctx.replayMilestone === "function") ctx.replayMilestone(count);
            close();
        });
        stamps.append(stamp);
    }
    progress.append(stamps);

    grid = document.createElement("div");
    grid.className = "sticker-book__grid";

    card.append(closeBtn, progress, grid);
    overlay.append(card);
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) close();
    });
    document.addEventListener("keydown", onKeyDown);
    rootEl.append(overlay);
    render();

    return {
        open,
        close,
        toggle,
        render,
        /**
         * @returns {boolean}
         */
        isOpen: () => opened,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            opened = false;
            document.removeEventListener("keydown", onKeyDown);
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
    };
}
