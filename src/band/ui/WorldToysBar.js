/**
 * `WorldToysBar` —— 左上角 3 顆無字世界玩具球。
 *
 * 匯出契約：`createWorldToysBar(rootEl, ctx)` → `{ render(), destroy() }`
 *
 * - 世界球：循環切換 3 種生態主題。
 * - 天氣球：循環切換 3 種天氣。
 * - 營地道具球：循環切換 4 種營地道具。
 *
 * 每顆球僅有 SVG 圖示與 `aria-label`，點一下即切換並播放彈跳音效。
 */

import { THEMES, WEATHERS, PROPS } from "../data/config.js";
import { getUnlockedThemes, getUnlockedProps } from "../scenes/MilestoneDirector.js";
import { t } from "../i18n/i18n.js";
import { toyWorldIcon, toyWeatherIcon, toyPropIcon } from "./toy-icons.js";

/**
 * 由清單中取得下一項 id（循環）。
 * @param {string[]} ids
 * @param {string} current
 * @returns {string}
 */
function nextId(ids, current) {
    const index = ids.indexOf(current);
    return ids[(index + 1) % ids.length];
}

/**
 * 建立世界玩具列。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createWorldToysBar(rootEl, ctx) {
    let destroyed = false;
    /** @type {HTMLElement} */
    let root;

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
     * 套用世界狀態到舞台並寫回存檔。
     * @param {"theme"|"weather"|"prop"} kind
     * @param {string} id
     * @returns {void}
     */
    function apply(kind, id) {
        if (kind === "theme" && !getUnlockedThemes(unlockedCount()).includes(id)) {
            playToySfx("boing");
            return;
        }
        if (kind === "prop" && !getUnlockedProps(unlockedCount()).includes(id)) {
            playToySfx("boing");
            return;
        }
        if (ctx && ctx.save) ctx.save[kind] = id;
        const stage = ctx && ctx.game ? ctx.game.scene.getScene("StageScene") : null;
        if (stage) {
            if (kind === "theme" && typeof stage.setTheme === "function") stage.setTheme(id);
            if (kind === "weather" && typeof stage.setWeather === "function") stage.setWeather(id);
            if (kind === "prop" && typeof stage.setProp === "function") stage.setProp(id);
        }
        if (ctx && ctx.tracker) {
            if (kind === "theme") ctx.tracker.recordTheme(id);
            if (kind === "weather") ctx.tracker.recordWeather(id);
            if (kind === "prop") ctx.tracker.recordProp(id);
        }
        if (ctx && typeof ctx.persist === "function") ctx.persist();
    }

    /**
     * 目前已解鎖恐龍數。
     * @returns {number}
     */
    function unlockedCount() {
        const ids = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        return ids.length;
    }

    /**
     * 目前生態 id。
     * @returns {string}
     */
    function currentThemeId() {
        const save = ctx && ctx.save ? ctx.save : {};
        return THEMES[save.theme] ? save.theme : "snow-night";
    }

    /**
     * 目前道具 id。
     * @returns {string}
     */
    function currentPropId() {
        const save = ctx && ctx.save ? ctx.save : {};
        return PROPS[save.prop] ? save.prop : "campfire";
    }

    /**
     * 建立一顆世界玩具球。
     * @param {string} label
     * @param {() => string} iconFn
     * @param {() => void} onClick
     * @param {string} [worldKind]
     * @returns {HTMLButtonElement}
     */
    function makeBall(label, iconFn, onClick, worldKind) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toy-ball toy-ball--world";
        btn.setAttribute("aria-label", label);
        if (worldKind) btn.setAttribute("data-world-kind", worldKind);
        if (worldKind === "theme" && !getUnlockedThemes(unlockedCount()).includes(currentThemeId())) btn.classList.add("toy-ball--locked");
        if (worldKind === "prop" && !getUnlockedProps(unlockedCount()).includes(currentPropId())) btn.classList.add("toy-ball--locked");
        btn.innerHTML = iconFn();
        btn.addEventListener("click", () => {
            try {
                onClick();
            } catch {
                // 單一按鈕失敗不得中斷其他球
            }
        });
        return btn;
    }

    /**
     * 重建 3 顆球（圖示反映目前世界狀態）。
     * @returns {void}
     */
    function render() {
        if (destroyed || !root) return;
        const save = ctx && ctx.save ? ctx.save : {};
        const themeId = THEMES[save.theme] ? save.theme : "snow-night";
        const weatherId = WEATHERS[save.weather] ? save.weather : "snow";
        const propId = PROPS[save.prop] ? save.prop : "campfire";

        const count = unlockedCount();
        const openThemes = getUnlockedThemes(count);
        const openProps = getUnlockedProps(count);
        root.innerHTML = "";
        root.append(
            makeBall(t("toy.world"), () => toyWorldIcon(themeId), () => {
                const next = nextId(Object.keys(THEMES).filter((id) => openThemes.includes(id)), themeId);
                apply("theme", next);
                playToySfx("boing");
                render();
            }, "theme"),
            makeBall(t("toy.weather"), () => toyWeatherIcon(weatherId), () => {
                const next = nextId(Object.keys(WEATHERS), weatherId);
                apply("weather", next);
                playToySfx("propChime", next === "starfall" ? "sky" : "tree");
                render();
            }, "weather"),
            makeBall(t("toy.prop"), () => toyPropIcon(propId), () => {
                const next = nextId(Object.keys(PROPS).filter((id) => openProps.includes(id)), propId);
                apply("prop", next);
                playToySfx("propChime", next === "campfire" ? "campfire" : next === "lantern" ? "lantern" : next === "dino-egg" ? "egg" : "tree");
                render();
            }, "prop")
        );
    }

    /**
     * 閃金指路：對應種類的玩具球加上 `.toy-ball--beacon` 2500ms 後移除。
     * @param {"theme"|"weather"|"prop"} kind
     * @returns {void}
     */
    function highlightKind(kind) {
        if (!root) return;
        const ball = /** @type {HTMLElement|null} */ (root.querySelector('[data-world-kind="' + kind + '"]'));
        if (!ball) return;
        ball.classList.add("toy-ball--beacon");
        setTimeout(() => ball.classList.remove("toy-ball--beacon"), 2500);
    }

    /**
     * 條件高光：對指定種類／id 的球加金光脈衝，切換後自動取消。
     * @param {"theme"|"weather"|"prop"} kind
     * @param {string} [id]
     * @returns {void}
     */
    function flashCondition(kind, id) {
        if (!root) return;
        const ball = /** @type {HTMLElement|null} */ (root.querySelector('[data-world-kind="' + kind + '"]'));
        if (!ball) return;
        ball.setAttribute("data-flash-id", String(id || ""));
        ball.classList.add("toy-ball--beacon");
        ball.addEventListener("click", () => ball.classList.remove("toy-ball--beacon"), { once: true });
        setTimeout(() => ball.classList.remove("toy-ball--beacon"), 6000);
    }

    root = document.createElement("div");
    root.className = "world-toys";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", t("app.title"));
    rootEl.append(root);
    render();

    return {
        render,
        highlightKind,
        flashCondition,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            if (root && root.parentNode) root.parentNode.removeChild(root);
        }
    };
}
