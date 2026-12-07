/**
 * `CodexModal` —— 24 隻星聲恐龍圖鑑彈窗。
 *
 * 匯出：`createCodexModal(rootEl, ctx)` → `{ open(), close(), toggle(), render(), destroy() }`
 *
 * - 羊皮紙質感置中卡片（`Esc` 關閉、響應式 2–4 欄網格）。
 * - 頂部收集進度條 `X / 24` 與聲部篩選。
 * - 已解鎖：繪本色卡、名稱、聲部標籤、小故事、試聽獨奏與一鍵上場。
 * - 未解鎖：柔和星光剪影、稀有度標記、食譜線索提示。
 */

import { DINOS } from "../data/dinos.js";
import { ROLE_COLORS, ROLE_KEYS } from "../data/config.js";
import { t } from "../i18n/i18n.js";
import { ICON_DINO } from "./icons.js";

/** 稀有度排序權重（由大到小）。 */
const RARITY_ORDER = { legendary: 0, rare: 1, common: 2 };

/**
 * 建立圖鑑彈窗。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createCodexModal(rootEl, ctx) {
    let isOpen = false;
    let destroyed = false;
    let filter = "all";

    /** @type {HTMLElement} */
    let overlay;
    /** @type {HTMLElement} */
    let box;

    /**
     * 取得已解鎖集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const ids = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        return new Set(ids);
    }

    /**
     * 建立 DOM 骨架。
     * @returns {void}
     */
    function build() {
        overlay = document.createElement("div");
        overlay.className = "band-overlay band-overlay--hidden";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "false");
        overlay.setAttribute("aria-label", t("codex.title"));

        box = document.createElement("div");
        box.className = "band-modal";
        overlay.append(box);
        rootEl.append(overlay);

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) close();
        });
    }

    /**
     * 建立食譜線索文字（依 recipe 內容動態組成）。
     * @param {any} dino
     * @returns {string}
     */
    function clueText(dino) {
        const recipe = dino.recipe;
        if (!recipe) return "";
        const parts = [];
        if (recipe.theme) parts.push(t("theme." + themeKey(recipe.theme)));
        if (recipe.weather) parts.push(t("weather." + recipe.weather));
        if (recipe.prop) parts.push(t("prop." + recipe.prop));
        const roles = recipe.requiredRoles.map((r) => t("role." + r)).join(" + ");
        const slots = t("dock.emptySlot");
        void slots;
        const hint = parts.length ? parts.join("・") : "";
        const roleHint = roles ? roles : "";
        return t("recipe.lureHint") + "：" + [hint, roleHint].filter(Boolean).join(" + ");
    }

    /**
     * 生態 id 轉為 i18n key 片段。
     * @param {string} themeId
     * @returns {string}
     */
    function themeKey(themeId) {
        if (themeId === "snow-night") return "snowNight";
        if (themeId === "dino-valley") return "dinoValley";
        if (themeId === "crystal-bay") return "crystalBay";
        return themeId;
    }

    /**
     * 建立小按鈕。
     * @param {string} label
     * @param {() => void} onClick
     * @returns {HTMLElement}
     */
    function smallButton(label, onClick) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "band-btn";
        btn.textContent = label;
        btn.addEventListener("click", (event) => {
            event.preventDefault();
            try {
                onClick();
            } catch {
                // 忽略
            }
        });
        return btn;
    }

    /**
     * 渲染一張圖鑑卡。
     * @param {any} dino
     * @param {boolean} isUnlocked
     * @returns {HTMLElement}
     */
    function renderCard(dino, isUnlocked) {
        const card = document.createElement("article");
        card.className = "band-codex-card" + (isUnlocked ? "" : " band-codex-card--locked");

        const avatar = document.createElement("div");
        avatar.className = "band-codex-card__avatar";
        avatar.innerHTML = ICON_DINO;
        const color = "#" + (ROLE_COLORS[dino.role] || 0xffffff).toString(16).padStart(6, "0");
        avatar.style.color = isUnlocked ? color : "rgba(45,30,21,0.35)";
        card.append(avatar);

        const name = document.createElement("h4");
        name.className = "band-codex-card__name";
        name.textContent = isUnlocked ? t("dino." + dino.id + ".name") : t("codex.lockedTitle");
        card.append(name);

        const tag = document.createElement("span");
        tag.className = "band-tag";
        tag.style.setProperty("--role-color", color);
        tag.textContent = t("role." + dino.role) + " · " + t("codex.rarity." + dino.rarity);
        card.append(tag);

        if (isUnlocked) {
            const story = document.createElement("p");
            story.className = "band-codex-card__story";
            story.textContent = t("dino." + dino.id + ".story");
            card.append(story);

            const actions = document.createElement("div");
            actions.className = "band-codex-card__actions";
            actions.append(
                smallButton(t("codex.solo"), () => {
                    if (ctx && typeof ctx.soloDino === "function") ctx.soloDino(dino.id);
                })
            );
            actions.append(
                smallButton(t("codex.sendToStage"), () => {
                    if (ctx && typeof ctx.sendDinoToStage === "function") ctx.sendDinoToStage(dino.id);
                    close();
                })
            );
            card.append(actions);
        } else {
            const clue = document.createElement("p");
            clue.className = "band-codex-card__clue";
            clue.textContent = clueText(dino);
            card.append(clue);
        }
        return card;
    }

    /**
     * 渲染整個圖鑑。
     * @returns {void}
     */
    function render() {
        if (destroyed || !box) return;
        box.innerHTML = "";

        const title = document.createElement("h2");
        title.className = "band-modal__title";
        title.textContent = t("codex.title");
        box.append(title);

        const unlocked = unlockedSet();
        const total = DINOS.length;
        const current = unlocked.size;

        const progress = document.createElement("div");
        progress.className = "band-progress";
        const fill = document.createElement("div");
        fill.className = "band-progress__fill";
        fill.style.width = Math.round((current / total) * 100) + "%";
        progress.append(fill);
        box.append(progress);

        const progressLabel = document.createElement("p");
        progressLabel.style.margin = "0";
        progressLabel.textContent = t("codex.progress", { current, total });
        box.append(progressLabel);

        // 聲部篩選
        const filterRow = document.createElement("div");
        filterRow.className = "band-dock__filters";
        filterRow.setAttribute("role", "group");
        const options = [{ id: "all", labelKey: "dock.filterAll" }].concat(
            ROLE_KEYS.map((role) => ({ id: role, labelKey: "role." + role }))
        );
        for (const opt of options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = t(opt.labelKey);
            btn.setAttribute("aria-pressed", filter === opt.id ? "true" : "false");
            if (filter === opt.id) btn.classList.add("band-btn--active");
            btn.addEventListener("click", () => {
                filter = opt.id;
                render();
            });
            filterRow.append(btn);
        }
        box.append(filterRow);

        // 卡片網格
        const grid = document.createElement("div");
        grid.className = "band-grid";
        const visible = DINOS.filter((d) => filter === "all" || d.role === filter).sort((a, b) => {
            const ra = RARITY_ORDER[a.rarity] === undefined ? 9 : RARITY_ORDER[a.rarity];
            const rb = RARITY_ORDER[b.rarity] === undefined ? 9 : RARITY_ORDER[b.rarity];
            if (ra !== rb) return ra - rb;
            return a.id < b.id ? -1 : 1;
        });
        for (const dino of visible) {
            grid.append(renderCard(dino, unlocked.has(dino.id)));
        }
        box.append(grid);

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "band-btn";
        closeBtn.textContent = t("common.close");
        closeBtn.addEventListener("click", () => close());
        box.append(closeBtn);
    }

    /**
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    function onKeyDown(event) {
        if (isOpen && event.key === "Escape") {
            event.preventDefault();
            close();
        }
    }

    build();
    render();
    document.addEventListener("keydown", onKeyDown);

    return {
        /**
         * @returns {void}
         */
        open: () => {
            if (destroyed) return;
            isOpen = true;
            overlay.classList.remove("band-overlay--hidden");
            overlay.setAttribute("aria-modal", "true");
            render();
        },
        /**
         * @returns {void}
         */
        close: () => {
            if (destroyed) return;
            isOpen = false;
            overlay.classList.add("band-overlay--hidden");
            overlay.setAttribute("aria-modal", "false");
        },
        /**
         * @returns {void}
         */
        toggle: () => {
            if (isOpen) close();
            else open();
        },
        render,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            document.removeEventListener("keydown", onKeyDown);
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
    };
}
