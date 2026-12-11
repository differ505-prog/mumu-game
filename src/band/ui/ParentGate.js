/**
 * `ParentGate` —— 右上角「家長長按 3 秒鎖」。
 *
 * 匯出契約：`createParentGate(rootEl, ctx)` → `{ open(), close(), isOpen(), render(), destroy() }`
 *
 * - 平常只是一顆低調 44×44px 鎖頭圖示（零文字）。
 * - 單擊僅左右晃動提示「需長按」；持續按住 3 秒（圓環進度條填滿）才開啟家長專區。
 * - 家長專區是主畫面**唯一**允許顯示文字的地方：音量、語系、窄條模式、
 *   Demo 願望清單、重設進度（二次確認）、隱私權／條款／版本號。
 */

import { t, setLocale, getLocale, SUPPORTED_LOCALES } from "../i18n/i18n.js";
import { IS_STEAM_DEMO, STEAM_WISHLIST_URL } from "../data/demo-mode.js";

/** 長按解鎖所需毫秒數（測試亦會匯入驗證 >= 3000）。 */
export const HOLD_MS = 3000;

/** 版本號（與 index.html 頁尾一致）。 */
const APP_VERSION = "1.0.0";

/** 語系顯示名稱（不隨語系切換而改變）。 */
const LOCALE_LABELS = {
    "zh-TW": "繁中",
    "zh-CN": "簡中",
    en: "EN",
    ja: "日本語"
};

/** 家長專區音量滑桿（標籤 Key + 存檔頻道）。 */
const VOLUME_ROWS = [
    ["env.volMaster", "master"],
    ["env.volMusic", "music"],
    ["env.volFire", "fire"],
    ["env.volSnow", "snow"],
    ["env.volRain", "rain"]
];

/** 鎖頭圖示（含進度圓環）。 */
const LOCK_SVG =
    '<svg class="parent-gate__icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
    '<rect x="13" y="21" width="22" height="18" rx="6" fill="#ffd166" stroke="#2d1e15" stroke-width="3"/>' +
    '<path d="M18 21v-5a6 6 0 0112 0v5" fill="none" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="24" cy="29" r="3" fill="#2d1e15"/><path d="M24 31v4" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/>' +
    "</svg>";

/** 進度圓環 SVG（周長 2πr，r = 20）。 */
const RING_RADIUS = 20;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const RING_SVG =
    '<svg class="parent-gate__progress" viewBox="0 0 44 44" aria-hidden="true" focusable="false">' +
    '<circle cx="22" cy="22" r="' + RING_RADIUS + '" fill="none" stroke="rgba(45,30,21,0.18)" stroke-width="4"/>' +
    '<circle class="parent-gate__ring" cx="22" cy="22" r="' + RING_RADIUS + '" fill="none" stroke="#4ade80" stroke-width="4" stroke-linecap="round" ' +
    'stroke-dasharray="' + RING_LENGTH.toFixed(2) + '" stroke-dashoffset="' + RING_LENGTH.toFixed(2) + '" transform="rotate(-90 22 22)"/>' +
    "</svg>";

/**
 * 建立家長鎖。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createParentGate(rootEl, ctx) {
    let destroyed = false;
    let opened = false;
    /** @type {number} 長按開始時間（0 代表未按住） */
    let holdStart = 0;
    /** @type {number} */
    let rafId = 0;
    let resetArmed = false;
    /** @type {number} */
    let resetTimer = 0;

    /** @type {HTMLButtonElement} */
    let gateBtn;
    /** @type {SVGCircleElement|null} */
    let ringEl = null;
    /** @type {HTMLElement} */
    let modal;

    /**
     * 播放玩具音效。
     * @param {string} name
     * @returns {void}
     */
    function playToySfx(name) {
        const sfx = ctx && ctx.toySfx ? ctx.toySfx : null;
        if (!sfx || typeof sfx[name] !== "function") return;
        try {
            sfx[name]();
        } catch {
            // 音效失敗不影響操作
        }
    }

    /**
     * 更新圓環進度（0–1）。
     * @param {number} ratio
     * @returns {void}
     */
    function setRing(ratio) {
        if (!ringEl) return;
        const clamped = Math.min(1, Math.max(0, ratio));
        ringEl.setAttribute("stroke-dashoffset", (RING_LENGTH * (1 - clamped)).toFixed(2));
    }

    /**
     * 取消長按（pointerup / pointercancel / 離開）。
     * @returns {void}
     */
    function cancelHold() {
        holdStart = 0;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        setRing(0);
        if (gateBtn) gateBtn.classList.remove("parent-gate--holding");
    }

    /**
     * 每幀更新長按進度。
     * @returns {void}
     */
    function stepHold() {
        if (!holdStart) {
            rafId = 0;
            return;
        }
        const elapsed = Date.now() - holdStart;
        setRing(elapsed / HOLD_MS);
        if (elapsed >= HOLD_MS) {
            cancelHold();
            open();
            return;
        }
        rafId = requestAnimationFrame(stepHold);
    }

    /**
     * 開始長按。
     * @returns {void}
     */
    function startHold() {
        if (opened || holdStart) return;
        holdStart = Date.now();
        if (gateBtn) gateBtn.classList.add("parent-gate--holding");
        rafId = requestAnimationFrame(stepHold);
    }

    /**
     * 單擊（未滿 3 秒）→ 左右晃動提示。
     * @returns {void}
     */
    function shake() {
        if (!gateBtn) return;
        gateBtn.classList.remove("parent-gate--shaking");
        // 強制重排以重啟動畫
        void gateBtn.offsetWidth;
        gateBtn.classList.add("parent-gate--shaking");
        setTimeout(() => {
            if (gateBtn) gateBtn.classList.remove("parent-gate--shaking");
        }, 360);
    }

    /**
     * 套用目前音量到混音器。
     * @returns {void}
     */
    function applyVolumes() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        const volumes = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        if (!mixer) return;
        if (typeof mixer.setMasterVolume === "function") mixer.setMasterVolume(volumes.master === undefined ? 0.8 : volumes.master);
        if (typeof mixer.setMusicVolume === "function") mixer.setMusicVolume(volumes.music === undefined ? 0.85 : volumes.music);
        const ambience = typeof mixer.getAmbience === "function" ? mixer.getAmbience() : null;
        if (ambience && typeof ambience.setChannelVolume === "function") {
            ambience.setChannelVolume("fire", volumes.fire === undefined ? 0.5 : volumes.fire);
            ambience.setChannelVolume("snow", volumes.snow === undefined ? 0.4 : volumes.snow);
            ambience.setChannelVolume("rain", volumes.rain === undefined ? 0.35 : volumes.rain);
        }
    }

    /**
     * 建立一條音量滑桿。
     * @param {string} labelKey
     * @param {string} channel
     * @returns {HTMLElement}
     */
    function volumeRow(labelKey, channel) {
        const field = document.createElement("label");
        field.className = "parent-modal__row";

        const row = document.createElement("span");
        row.className = "band-field__row";
        const label = document.createElement("span");
        label.textContent = t(labelKey);
        const value = document.createElement("span");
        row.append(label, value);

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = "100";
        slider.step = "1";
        slider.className = "band-slider";
        slider.setAttribute("aria-label", t(labelKey));
        const volumes = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        const initial = Math.round((volumes[channel] === undefined ? 0.8 : volumes[channel]) * 100);
        slider.value = String(initial);
        value.textContent = initial + "%";

        slider.addEventListener("input", () => {
            const ratio = Number(slider.value) / 100;
            value.textContent = slider.value + "%";
            if (ctx && ctx.save && ctx.save.volumes) ctx.save.volumes[channel] = ratio;
            applyVolumes();
            if (ctx && typeof ctx.persist === "function") ctx.persist();
        });

        field.append(row, slider);
        return field;
    }

    /**
     * 建立文字按鈕。
     * @param {string} label
     * @param {() => void} onClick
     * @param {string} [variant]
     * @returns {HTMLButtonElement}
     */
    function makeBtn(label, onClick, variant) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "band-btn" + (variant ? " " + variant : "");
        btn.textContent = label;
        btn.addEventListener("click", () => {
            try {
                onClick();
            } catch {
                // 單一按鈕失敗不得中斷家長專區
            }
        });
        return btn;
    }

    /**
     * 重設進度（需二次確認）。
     * @returns {void}
     */
    function resetProgress() {
        if (!resetArmed) {
            resetArmed = true;
            if (resetTimer) clearTimeout(resetTimer);
            resetTimer = /** @type {any} */ (setTimeout(() => {
                resetArmed = false;
                resetTimer = 0;
                render();
            }, 4000));
            render();
            return;
        }
        resetArmed = false;
        if (resetTimer) {
            clearTimeout(resetTimer);
            resetTimer = 0;
        }
        if (ctx && typeof ctx.resetProgress === "function") {
            ctx.resetProgress();
        } else if (ctx && ctx.save) {
            if (Array.isArray(ctx.save.unlockedDinos)) ctx.save.unlockedDinos = ctx.save.unlockedDinos.slice(0, 3);
            ctx.save.slots = new Array(6).fill(null);
            ctx.save.introSeen = false;
            ctx.save.milestonesSeen = [];
            ctx.save.unlockedThemes = ["snow-night"];
            ctx.save.candiesFed = 0;
            if (ctx.save.dinoHats) ctx.save.dinoHats = {};
            if (typeof ctx.persist === "function") ctx.persist();
        }
        playToySfx("hatchFanfare");
        render();
    }

    /**
     * 開啟家長專區。
     * @returns {void}
     */
    function open() {
        if (destroyed || opened) return;
        opened = true;
        playToySfx("hatPop");
        render();
        if (modal) modal.hidden = false;
        const firstFocusable = modal ? /** @type {any} */ (modal.querySelector("button, input")) : null;
        if (firstFocusable && typeof firstFocusable.focus === "function") firstFocusable.focus();
    }

    /**
     * 關閉家長專區。
     * @returns {void}
     */
    function close() {
        if (!opened) return;
        opened = false;
        resetArmed = false;
        if (resetTimer) {
            clearTimeout(resetTimer);
            resetTimer = 0;
        }
        if (modal) modal.hidden = true;
        if (gateBtn && typeof gateBtn.focus === "function") gateBtn.focus();
    }

    /**
     * 重建家長專區內容。
     * @returns {void}
     */
    function renderModal() {
        if (!modal) return;
        modal.innerHTML = "";

        const card = document.createElement("div");
        card.className = "parent-modal__card";
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-modal", "true");
        card.setAttribute("aria-label", t("parent.title"));

        const head = document.createElement("div");
        head.className = "parent-modal__head";
        const title = document.createElement("h2");
        title.className = "parent-modal__title";
        title.textContent = t("parent.title");
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "parent-modal__close";
        closeBtn.setAttribute("aria-label", t("parent.close"));
        closeBtn.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" width="26" height="26"><path d="M14 14l20 20M34 14L14 34" stroke="#2d1e15" stroke-width="6" stroke-linecap="round"/></svg>';
        closeBtn.addEventListener("click", () => close());
        head.append(title, closeBtn);

        const volumeSec = document.createElement("div");
        volumeSec.className = "parent-modal__row";
        const volumeTitle = document.createElement("strong");
        volumeTitle.textContent = t("parent.volume");
        volumeSec.append(volumeTitle);
        for (const [labelKey, channel] of VOLUME_ROWS) volumeSec.append(volumeRow(labelKey, channel));

        const languageRow = document.createElement("div");
        languageRow.className = "parent-modal__actions";
        for (const locale of SUPPORTED_LOCALES) {
            const btn = makeBtn(LOCALE_LABELS[locale] || locale, () => {
                if (ctx && typeof ctx.changeLocale === "function") ctx.changeLocale(locale);
                else {
                    setLocale(locale);
                    if (ctx && ctx.save) ctx.save.locale = locale;
                    if (ctx && typeof ctx.persist === "function") ctx.persist();
                }
                render();
            });
            if (getLocale() === locale) btn.classList.add("band-btn--active");
            btn.setAttribute("aria-pressed", getLocale() === locale ? "true" : "false");
            languageRow.append(btn);
        }

        const actions = document.createElement("div");
        actions.className = "parent-modal__actions";
        actions.append(
            makeBtn(t("parent.barMode"), () => {
                if (ctx && typeof ctx.setBarMode === "function") ctx.setBarMode(!ctx.barMode);
                render();
            }),
            makeBtn(t("parent.replayIntro"), () => {
                close();
                if (ctx && typeof ctx.replayIntro === "function") ctx.replayIntro();
                else if (typeof window !== "undefined" && window.bandApp && window.bandApp.stage && typeof window.bandApp.stage.playColdOpenStory === "function") {
                    window.bandApp.stage.playColdOpenStory();
                }
            }),
            makeBtn(resetArmed ? t("parent.resetConfirm") : t("parent.reset"), resetProgress)
        );
        if (IS_STEAM_DEMO) {
            actions.append(makeBtn(t("parent.wishlist"), () => {
                try {
                    if (ctx && ctx.steam && typeof ctx.steam.openStorePage === "function") ctx.steam.openStorePage(0);
                    else if (typeof window !== "undefined" && typeof window.open === "function") window.open(STEAM_WISHLIST_URL, "_blank", "noopener,noreferrer");
                } catch {
                    // 開啟失敗靜默忽略
                }
            }));
        }

        const meta = document.createElement("p");
        meta.className = "parent-modal__meta";
        const privacy = document.createElement("a");
        privacy.href = "./content/privacy.zh-TW.md";
        privacy.textContent = t("parent.privacy");
        privacy.rel = "noopener";
        const sep1 = document.createTextNode(" · ");
        const terms = document.createElement("a");
        terms.href = "./content/terms.zh-TW.md";
        terms.textContent = t("parent.terms");
        terms.rel = "noopener";
        const sep2 = document.createTextNode(" · ");
        const version = document.createElement("span");
        version.textContent = t("parent.version", { version: APP_VERSION });
        meta.append(privacy, sep1, terms, sep2, version);

        card.append(head, volumeSec, languageRow, actions, meta);
        modal.append(card);
    }

    /**
     * 重建家長鎖（按鈕 + 彈窗）。
     * @returns {void}
     */
    function render() {
        if (destroyed) return;
        renderModal();
        if (gateBtn) gateBtn.setAttribute("aria-expanded", opened ? "true" : "false");
    }

    // ── 建立骨幹 ──
    gateBtn = document.createElement("button");
    gateBtn.type = "button";
    gateBtn.id = "parent-gate-btn";
    gateBtn.className = "parent-gate";
    gateBtn.setAttribute("aria-label", t("toy.parentLock"));
    gateBtn.setAttribute("aria-haspopup", "dialog");
    gateBtn.setAttribute("aria-expanded", "false");
    gateBtn.innerHTML = LOCK_SVG + RING_SVG;
    ringEl = /** @type {any} */ (gateBtn.querySelector(".parent-gate__ring"));

    gateBtn.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (typeof gateBtn.setPointerCapture === "function") {
            try {
                gateBtn.setPointerCapture(event.pointerId);
            } catch {
                // 某些環境不支援 pointer capture
            }
        }
        startHold();
    });
    gateBtn.addEventListener("pointerup", () => {
        cancelHold();
    });
    gateBtn.addEventListener("pointercancel", () => cancelHold());
    gateBtn.addEventListener("pointerleave", () => {
        if (holdStart) cancelHold();
    });
    gateBtn.addEventListener("click", () => {
        if (!opened) shake();
    });
    gateBtn.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            shake();
        }
    });

    modal = document.createElement("div");
    modal.id = "parent-gate-modal";
    modal.className = "parent-modal";
    modal.hidden = true;
    modal.addEventListener("click", (event) => {
        if (event.target === modal) close();
    });

    document.addEventListener("keydown", onKeyDown);
    rootEl.append(gateBtn, modal);
    render();

    /**
     * Esc 關閉家長專區。
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    function onKeyDown(event) {
        if (opened && event.key === "Escape") {
            event.preventDefault();
            close();
        }
    }

    return {
        open,
        close,
        /** @returns {boolean} */
        isOpen: () => opened,
        render,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            cancelHold();
            if (resetTimer) clearTimeout(resetTimer);
            document.removeEventListener("keydown", onKeyDown);
            if (gateBtn && gateBtn.parentNode) gateBtn.parentNode.removeChild(gateBtn);
            if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
        }
    };
}
