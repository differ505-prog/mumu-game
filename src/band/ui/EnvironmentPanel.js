/**
 * `EnvironmentPanel` —— 右側滑出毛玻璃抽屜。
 *
 * 匯出：`createEnvironmentPanel(rootEl, ctx)` → `{ open(), close(), toggle(), isOpen(), render(), destroy() }`
 *
 * 內容：
 * 1. 3 張生態主題切換卡
 * 2. 3 種天氣切換 + 4 種營地道具切換
 * 3. 音量混音區（主音量／樂團／營火／雪風／夜雨）＋ BPM 速度條（75–110）
 * 4. 4 語系即時切換鈕
 *
 * 所有變更即時生效，並以 300ms 防抖寫入 `saveManager`。
 */

import { THEMES, WEATHERS, PROPS, BPM_MIN, BPM_MAX, clampBpm } from "../data/config.js";
import { t, setLocale, getLocale, SUPPORTED_LOCALES } from "../i18n/i18n.js";
import { isFeatureLockedInDemo, STEAM_WISHLIST_URL, IS_STEAM_DEMO } from "../data/demo-mode.js";

/** 語系顯示名稱（不隨語系切換而改變）。 */
const LOCALE_LABELS = {
    "zh-TW": "繁中",
    "zh-CN": "簡中",
    en: "EN",
    ja: "日本語"
};

/** 寫入存檔的防抖毫秒數。 */
const PERSIST_DEBOUNCE = 300;

/**
 * 建立環境面板。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createEnvironmentPanel(rootEl, ctx) {
    let isOpen = false;
    let destroyed = false;
    /** @type {any} */
    let persistTimer = 0;

    /** @type {HTMLElement} */
    let overlay;
    /** @type {HTMLElement} */
    let panel;

    /**
     * 防抖寫入存檔。
     * @returns {void}
     */
    function schedulePersist() {
        if (persistTimer) clearTimeout(persistTimer);
        persistTimer = setTimeout(() => {
            persistTimer = 0;
            if (ctx && typeof ctx.persist === "function") ctx.persist();
        }, PERSIST_DEBOUNCE);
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
        overlay.setAttribute("aria-label", t("env.title"));

        panel = document.createElement("div");
        panel.className = "band-panel";

        const header = document.createElement("div");
        header.style.display = "flex";
        header.style.alignItems = "center";
        header.style.justifyContent = "space-between";

        const title = document.createElement("h2");
        title.className = "band-section__title";
        title.style.margin = "0";
        title.textContent = t("env.title");

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "band-btn";
        closeBtn.textContent = t("env.close");
        closeBtn.addEventListener("click", () => close());

        header.append(title, closeBtn);
        panel.append(header);
        overlay.append(panel);
        rootEl.append(overlay);

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) close();
        });
    }


    /**
     * 建立 Demo 模式下鎖定功能的引導卡（願望清單 CTA，絕不卡死）。
     * @returns {HTMLElement}
     */
    function demoLockedCard() {
        const card = document.createElement("div");
        card.className = "band-demo-lock";
        card.setAttribute("role", "status");

        const title = document.createElement("p");
        title.className = "band-demo-lock__title";
        title.textContent = t("demo.lockedTitle");

        const cta = document.createElement("button");
        cta.type = "button";
        cta.className = "band-btn band-btn--primary";
        cta.textContent = t("demo.wishlistCta");
        cta.addEventListener("click", () => {
            const url = STEAM_WISHLIST_URL;
            try {
                if (ctx && ctx.steam && typeof ctx.steam.openStorePage === "function") {
                    ctx.steam.openStorePage(0);
                } else if (typeof window.open === "function") {
                    window.open(url, "_blank", "noopener,noreferrer");
                }
            } catch {
                // 開啟失敗靜默忽略
            }
        });

        card.append(title, cta);
        return card;
    }

    /**
     * 建立區塊標題。
     * @param {string} key
     * @returns {HTMLElement}
     */
    function sectionTitle(key) {
        const h = document.createElement("h3");
        h.className = "band-section__title";
        h.textContent = t(key);
        return h;
    }

    /**
     * 渲染生態主題卡。
     * @returns {void}
     */
    /** @returns {HTMLElement} */
    function renderThemes() {
        const sec = document.createElement("section");
        sec.append(sectionTitle("env.themes"));
        const grid = document.createElement("div");
        grid.className = "band-grid";
        const current = ctx && ctx.save ? ctx.save.theme : "snow-night";
        for (const theme of Object.values(THEMES)) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.style.minHeight = "72px";
            btn.style.flexDirection = "column";
            btn.textContent = t(theme.nameKey);
            btn.setAttribute("aria-pressed", current === theme.id ? "true" : "false");
            if (current === theme.id) btn.classList.add("band-btn--active");
            if (isFeatureLockedInDemo("theme", theme.id)) {
                btn.classList.add("band-btn--locked");
                btn.setAttribute("aria-disabled", "true");
            }
            btn.addEventListener("click", () => {
                if (isFeatureLockedInDemo("theme", theme.id)) return;
                if (ctx && ctx.save) ctx.save.theme = theme.id;
                const stage = ctx && ctx.game ? ctx.game.scene.getScene("StageScene") : null;
                if (stage && typeof stage.setTheme === "function") stage.setTheme(theme.id);
                if (ctx && ctx.tracker) ctx.tracker.recordTheme(theme.id);
                schedulePersist();
                render();
            });
            grid.append(btn);
        }
        sec.append(grid);
        // 正式版絕不可出現「Demo 模式鎖定」卡片（僅 Steam Demo 版顯示）
        if (IS_STEAM_DEMO) sec.append(demoLockedCard());
        return sec;
    }

    /**
     * 渲染天氣切換。
     * @returns {HTMLElement}
     */
    function renderWeathers() {
        const sec = document.createElement("section");
        sec.append(sectionTitle("env.weathers"));
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.gap = "8px";
        row.style.flexWrap = "wrap";
        const current = ctx && ctx.save ? ctx.save.weather : "snow";
        for (const weather of Object.values(WEATHERS)) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = t(weather.nameKey);
            btn.setAttribute("aria-pressed", current === weather.id ? "true" : "false");
            if (current === weather.id) btn.classList.add("band-btn--active");
            if (isFeatureLockedInDemo("weather", weather.id)) {
                btn.classList.add("band-btn--locked");
                btn.setAttribute("aria-disabled", "true");
            }
            btn.addEventListener("click", () => {
                if (isFeatureLockedInDemo("weather", weather.id)) return;
                if (ctx && ctx.save) ctx.save.weather = weather.id;
                const stage = ctx && ctx.game ? ctx.game.scene.getScene("StageScene") : null;
                if (stage && typeof stage.setWeather === "function") stage.setWeather(weather.id);
                if (ctx && ctx.tracker) ctx.tracker.recordWeather(weather.id);
                schedulePersist();
                render();
            });
            row.append(btn);
        }
        sec.append(row);
        return sec;
    }

    /**
     * 渲染營地道具切換。
     * @returns {HTMLElement}
     */
    function renderProps() {
        const sec = document.createElement("section");
        sec.append(sectionTitle("env.props"));
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.gap = "8px";
        row.style.flexWrap = "wrap";
        const current = ctx && ctx.save ? ctx.save.prop : "campfire";
        for (const prop of Object.values(PROPS)) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = t(prop.nameKey);
            btn.setAttribute("aria-pressed", current === prop.id ? "true" : "false");
            if (current === prop.id) btn.classList.add("band-btn--active");
            if (isFeatureLockedInDemo("prop", prop.id)) {
                btn.classList.add("band-btn--locked");
                btn.setAttribute("aria-disabled", "true");
            }
            btn.addEventListener("click", () => {
                if (isFeatureLockedInDemo("prop", prop.id)) return;
                if (ctx && ctx.save) ctx.save.prop = prop.id;
                const stage = ctx && ctx.game ? ctx.game.scene.getScene("StageScene") : null;
                if (stage && typeof stage.setProp === "function") stage.setProp(prop.id);
                if (ctx && ctx.tracker) ctx.tracker.recordProp(prop.id);
                schedulePersist();
                render();
            });
            row.append(btn);
        }
        sec.append(row);
        return sec;
    }

    /**
     * 建立一條音量滑桿。
     * @param {string} labelKey
     * @param {string} channel
     * @returns {HTMLElement}
     */
    function volumeSlider(labelKey, channel) {
        const field = document.createElement("div");
        field.className = "band-field";
        const row = document.createElement("div");
        row.className = "band-field__row";
        const label = document.createElement("span");
        label.textContent = t(labelKey);
        const value = document.createElement("span");
        value.textContent = "80%";
        row.append(label, value);

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = "100";
        slider.step = "1";
        slider.className = "band-slider";
        slider.setAttribute("aria-label", t(labelKey));
        const volumes = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        slider.value = String(Math.round((volumes[channel] === undefined ? 0.8 : volumes[channel]) * 100));
        value.textContent = slider.value + "%";

        slider.addEventListener("input", () => {
            const v = Number(slider.value) / 100;
            value.textContent = slider.value + "%";
            if (ctx && ctx.save && ctx.save.volumes) ctx.save.volumes[channel] = v;
            applyVolumes();
            schedulePersist();
        });

        field.append(row, slider);
        return field;
    }

    /**
     * 套用音量設定到混音器。
     * @returns {void}
     */
    function applyVolumes() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (!mixer) return;
        const v = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        if (typeof mixer.setMasterVolume === "function") mixer.setMasterVolume(v.master === undefined ? 0.8 : v.master);
        if (typeof mixer.setMusicVolume === "function") mixer.setMusicVolume(v.music === undefined ? 0.85 : v.music);
        const amb = typeof mixer.getAmbience === "function" ? mixer.getAmbience() : null;
        if (amb && typeof amb.setChannelVolume === "function") {
            amb.setChannelVolume("fire", v.fire === undefined ? 0.5 : v.fire);
            amb.setChannelVolume("snow", v.snow === undefined ? 0.4 : v.snow);
            amb.setChannelVolume("rain", v.rain === undefined ? 0.35 : v.rain);
        }
    }

    /**
     * 渲染 BPM 速度條。
     * @returns {HTMLElement}
     */
    function renderBpm() {
        const field = document.createElement("div");
        field.className = "band-field";
        const row = document.createElement("div");
        row.className = "band-field__row";
        const label = document.createElement("span");
        label.textContent = t("env.bpm");
        const value = document.createElement("span");
        const bpm = ctx && ctx.save ? clampBpm(ctx.save.bpm) : 90;
        value.textContent = t("env.bpmValue", { bpm });
        row.append(label, value);

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = String(BPM_MIN);
        slider.max = String(BPM_MAX);
        slider.step = "1";
        slider.value = String(bpm);
        slider.className = "band-slider";
        slider.setAttribute("aria-label", t("env.bpm"));

        slider.addEventListener("input", () => {
            const next = clampBpm(Number(slider.value));
            slider.value = String(next);
            value.textContent = t("env.bpmValue", { bpm: next });
            if (ctx && ctx.save) ctx.save.bpm = next;
            const mixer = ctx && ctx.mixer ? ctx.mixer : null;
            if (mixer && typeof mixer.setBpm === "function") mixer.setBpm(next);
            if (ctx && ctx.tracker) ctx.tracker.add("bpmChangeCount", 1);
            schedulePersist();
        });

        field.append(row, slider);
        return field;
    }

    /**
     * 渲染語系切換。
     * @returns {HTMLElement}
     */
    function renderLanguages() {
        const sec = document.createElement("section");
        sec.append(sectionTitle("env.language"));
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.gap = "8px";
        row.style.flexWrap = "wrap";
        const current = getLocale();
        for (const locale of SUPPORTED_LOCALES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = LOCALE_LABELS[locale] || locale;
            btn.setAttribute("aria-pressed", current === locale ? "true" : "false");
            if (current === locale) btn.classList.add("band-btn--active");
            btn.addEventListener("click", () => {
                if (ctx && typeof ctx.changeLocale === "function") ctx.changeLocale(locale);
                else {
                    setLocale(locale);
                    if (ctx && ctx.save) ctx.save.locale = locale;
                }
                schedulePersist();
                render();
            });
            row.append(btn);
        }
        sec.append(row);
        return sec;
    }

    /**
     * 渲染整個面板。
     * @returns {void}
     */
    function render() {
        if (destroyed || !panel) return;
        const header = panel.firstElementChild;
        panel.innerHTML = "";
        if (header) {
            // 切換語系時同步更新標題與關閉鈕文案（避免 EN / JA 殘留中文）
            const titleEl = /** @type {any} */ (header.querySelector(".band-section__title"));
            const closeEl = /** @type {any} */ (header.querySelector("button"));
            if (titleEl) titleEl.textContent = t("env.title");
            if (closeEl) closeEl.textContent = t("env.close");
            panel.append(header);
        }
        panel.append(renderThemes(), renderWeathers(), renderProps());
        const volSec = document.createElement("section");
        volSec.append(sectionTitle("env.volumes"));
        volSec.append(volumeSlider("env.volMaster", "master"));
        volSec.append(volumeSlider("env.volMusic", "music"));
        volSec.append(volumeSlider("env.volFire", "fire"));
        volSec.append(volumeSlider("env.volSnow", "snow"));
        volSec.append(volumeSlider("env.volRain", "rain"));
        volSec.append(renderBpm());
        panel.append(volSec, renderLanguages());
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
         * 開啟面板。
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
         * 關閉面板。
         * @returns {void}
         */
        close: () => {
            if (destroyed) return;
            isOpen = false;
            overlay.classList.add("band-overlay--hidden");
            overlay.setAttribute("aria-modal", "false");
        },
        /**
         * 切換開關。
         * @returns {void}
         */
        toggle: () => {
            if (isOpen) close();
            else open();
        },
        /** @returns {boolean} */
        isOpen: () => isOpen,
        render,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            document.removeEventListener("keydown", onKeyDown);
            if (persistTimer) {
                clearTimeout(persistTimer);
                persistTimer = 0;
            }
            if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
    };
}
