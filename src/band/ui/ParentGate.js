/**
 * `ParentGate` —— 右上角「家長長按 3 秒鎖」與家長專區彈窗。
 *
 * 匯出契約：`createParentGate(rootEl, ctx)` → `{ open(), close(), isOpen(), render(), destroy() }`
 *
 * 設計鐵律（`docs/DESIGN_SYSTEM.md` §1）：
 * - 平常僅顯示低調 44×44px 鎖頭齒輪圖示（零文字）。
 * - 單擊只會輕微左右晃動（防止 4 歲小孩誤觸開啟設定）。
 * - 必須持續按住 `>= 3000ms`（SVG 圓環填滿）才會打開家長專區。
 * - 家長專區內才顯示文字：5 軌音量滑桿、4 語系、桌角窄條模式、Demo 願望清單、重設進度（二次確認）、隱私與版本。
 */

import { t, setLocale, getLocale, SUPPORTED_LOCALES } from "../i18n/i18n.js";
import { IS_STEAM_DEMO, STEAM_WISHLIST_URL } from "../data/demo-mode.js";

/** 長按解鎖時間（毫秒）。 */
export const HOLD_MS = 3000;

/** 語系顯示名稱。 */
const LOCALE_LABELS = {
    "zh-TW": "繁中",
    "zh-CN": "簡中",
    en: "EN",
    ja: "日本語"
};

/** 鎖頭齒輪 SVG（零文字）。 */
const ICON_LOCK =
    '<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<path d="M12 16v-4a6 6 0 0112 0v4" fill="none" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="9" y="16" width="18" height="14" rx="4" fill="#ffd166" stroke="#2d1e15" stroke-width="2.6"/>' +
    '<circle cx="18" cy="23" r="2.2" fill="#2d1e15"/>' +
    "</svg>";

/**
 * 建立家長鎖元件。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createParentGate(rootEl, ctx) {
    let opened = false;
    let destroyed = false;
    let resetArmed = false;
    /** @type {any} */
    let holdTimer = 0;
    /** @type {any} */
    let progressRaf = 0;
    let holdStart = 0;

    /** @type {HTMLButtonElement} */
    let lockBtn;
    /** @type {SVGCircleElement|null} */
    let ringCircle = null;
    /** @type {HTMLElement} */
    let modal;
    /** @type {HTMLElement} */
    let card;

    const RING_CIRCUMFERENCE = 2 * Math.PI * 20;

    /**
     * 更新長按進度環。
     * @param {number} ratio 0–1
     * @returns {void}
     */
    function setRingProgress(ratio) {
        if (!ringCircle) return;
        const clamped = Math.max(0, Math.min(1, ratio));
        ringCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
    }

    /**
     * 取消長按。
     * @param {boolean} shakeIfShort
     * @returns {void}
     */
    function cancelHold(shakeIfShort) {
        const elapsed = holdStart ? Date.now() - holdStart : 0;
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = 0;
        }
        if (progressRaf) {
            cancelAnimationFrame(progressRaf);
            progressRaf = 0;
        }
        holdStart = 0;
        setRingProgress(0);
        if (shakeIfShort && elapsed > 0 && elapsed < HOLD_MS && lockBtn) {
            lockBtn.classList.remove("parent-gate--shaking");
            void lockBtn.offsetWidth;
            lockBtn.classList.add("parent-gate--shaking");
        }
    }

    /**
     * 開始長按計時。
     * @returns {void}
     */
    function beginHold() {
        if (destroyed || opened) return;
        cancelHold(false);
        holdStart = Date.now();
        const tick = () => {
            if (!holdStart || destroyed) return;
            const ratio = (Date.now() - holdStart) / HOLD_MS;
            setRingProgress(ratio);
            if (ratio < 1 && typeof requestAnimationFrame === "function") {
                progressRaf = requestAnimationFrame(tick);
            }
        };
        if (typeof requestAnimationFrame === "function") {
            progressRaf = requestAnimationFrame(tick);
        }
        holdTimer = setTimeout(() => {
            holdTimer = 0;
            holdStart = 0;
            setRingProgress(0);
            open();
        }, HOLD_MS);
    }

    /**
     * 套用音量到混音器與擬聲庫。
     * @returns {void}
     */
    function applyVolumes() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        const v = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        if (mixer) {
            if (typeof mixer.setMasterVolume === "function") mixer.setMasterVolume(v.master ?? 0.8);
            if (typeof mixer.setMusicVolume === "function") mixer.setMusicVolume(v.music ?? 0.85);
            const amb = typeof mixer.getAmbience === "function" ? mixer.getAmbience() : null;
            if (amb && typeof amb.setChannelVolume === "function") {
                amb.setChannelVolume("fire", v.fire ?? 0.45);
                amb.setChannelVolume("snow", v.snow ?? 0.35);
                amb.setChannelVolume("rain", v.rain ?? 0.25);
            }
        }
        if (ctx && ctx.toySfx && typeof ctx.toySfx.setMuted === "function") {
            ctx.toySfx.setMuted((v.master ?? 0.8) <= 0.01);
        }
    }

    /**
     * 建立一條音量滑桿。
     * @param {string} labelKey
     * @param {string} channel
     * @returns {HTMLElement}
     */
    function makeSlider(labelKey, channel) {
        const row = document.createElement("div");
        row.className = "parent-modal__row";

        const head = document.createElement("div");
        head.className = "band-field__row";
        const label = document.createElement("span");
        label.textContent = t(labelKey);
        const valEl = document.createElement("span");
        const volumes = ctx && ctx.save && ctx.save.volumes ? ctx.save.volumes : {};
        const initPct = Math.round((volumes[channel] ?? 0.8) * 100);
        valEl.textContent = initPct + "%";
        head.append(label, valEl);

        const input = document.createElement("input");
        input.type = "range";
        input.min = "0";
        input.max = "100";
        input.step = "1";
        input.value = String(initPct);
        input.className = "band-slider";
        input.setAttribute("aria-label", t(labelKey));
        input.addEventListener("input", () => {
            const pct = Number(input.value);
            valEl.textContent = pct + "%";
            if (ctx && ctx.save && ctx.save.volumes) ctx.save.volumes[channel] = pct / 100;
            applyVolumes();
            if (ctx && typeof ctx.persist === "function") ctx.persist();
        });

        row.append(head, input);
        return row;
    }

    /**
     * 建立 DOM 骨架。
     * @returns {void}
     */
    function build() {
        lockBtn = document.createElement("button");
        lockBtn.type = "button";
        lockBtn.id = "parent-gate-btn";
        lockBtn.className = "parent-gate";
        lockBtn.setAttribute("aria-label", t("toy.parentLock"));
        lockBtn.innerHTML =
            ICON_LOCK +
            '<svg class="parent-gate__progress" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="20" fill="none" stroke="#ffd166" stroke-width="4" ' +
            'stroke-linecap="round" transform="rotate(-90 24 24)" ' +
            'stroke-dasharray="' + RING_CIRCUMFERENCE.toFixed(1) + '" ' +
            'stroke-dashoffset="' + RING_CIRCUMFERENCE.toFixed(1) + '"/>' +
            "</svg>";
        ringCircle = /** @type {SVGCircleElement|null} */ (lockBtn.querySelector(".parent-gate__progress circle"));

        lockBtn.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            beginHold();
        });
        lockBtn.addEventListener("pointerup", () => cancelHold(true));
        lockBtn.addEventListener("pointerleave", () => cancelHold(false));
        lockBtn.addEventListener("pointercancel", () => cancelHold(false));
        lockBtn.addEventListener("click", (e) => {
            // 單擊絕不直接開啟，僅搖晃提示需長按 3 秒
            e.preventDefault();
            lockBtn.classList.remove("parent-gate--shaking");
            void lockBtn.offsetWidth;
            lockBtn.classList.add("parent-gate--shaking");
        });

        modal = document.createElement("div");
        modal.id = "parent-gate-modal";
        modal.className = "parent-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-label", t("parent.title"));
        modal.hidden = true;

        card = document.createElement("div");
        card.className = "parent-modal__card";
        modal.append(card);

        modal.addEventListener("click", (event) => {
            if (event.target === modal) close();
        });

        rootEl.append(lockBtn, modal);
    }

    /**
     * 渲染家長專區內容（僅開啟時顯示，關閉時保持 hidden）。
     * @returns {void}
     */
    function render() {
        if (destroyed || !card) return;
        if (lockBtn) lockBtn.setAttribute("aria-label", t("toy.parentLock"));
        if (modal) modal.setAttribute("aria-label", t("parent.title"));
        if (!opened) {
            card.innerHTML = "";
            return;
        }
        card.innerHTML = "";

        const head = document.createElement("div");
        head.className = "parent-modal__head";
        const title = document.createElement("h2");
        title.className = "parent-modal__title";
        title.textContent = t("parent.title");
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "parent-modal__close";
        closeBtn.setAttribute("aria-label", t("parent.close"));
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", close);
        head.append(title, closeBtn);
        card.append(head);

        // 音量區
        const volHeading = document.createElement("h3");
        volHeading.className = "band-section__title";
        volHeading.style.color = "#2d1e15";
        volHeading.textContent = t("parent.volume");
        card.append(
            volHeading,
            makeSlider("env.volMaster", "master"),
            makeSlider("env.volMusic", "music"),
            makeSlider("env.volFire", "fire"),
            makeSlider("env.volSnow", "snow"),
            makeSlider("env.volRain", "rain")
        );

        // 語系切換
        const langRow = document.createElement("div");
        langRow.className = "parent-modal__actions";
        const curLocale = getLocale();
        for (const loc of SUPPORTED_LOCALES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn" + (curLocale === loc ? " band-btn--active" : "");
            btn.textContent = LOCALE_LABELS[loc] || loc;
            btn.setAttribute("aria-pressed", curLocale === loc ? "true" : "false");
            btn.addEventListener("click", () => {
                if (ctx && typeof ctx.changeLocale === "function") ctx.changeLocale(loc);
                else {
                    setLocale(loc);
                    if (ctx && ctx.save) ctx.save.locale = loc;
                }
                render();
            });
            langRow.append(btn);
        }
        card.append(langRow);

        // 操作區：窄條模式 / Demo 願望清單 / 二次確認重設
        const actions = document.createElement("div");
        actions.className = "parent-modal__actions";

        const barBtn = document.createElement("button");
        barBtn.type = "button";
        barBtn.className = "band-btn" + (ctx && ctx.barMode ? " band-btn--active" : "");
        barBtn.textContent = t("parent.barMode");
        barBtn.addEventListener("click", () => {
            if (ctx && typeof ctx.setBarMode === "function") ctx.setBarMode(!ctx.barMode);
            render();
        });
        actions.append(barBtn);

        if (IS_STEAM_DEMO) {
            const wishBtn = document.createElement("button");
            wishBtn.type = "button";
            wishBtn.className = "band-btn band-btn--primary";
            wishBtn.textContent = t("parent.wishlist");
            wishBtn.addEventListener("click", () => {
                try {
                    if (ctx && ctx.steam && typeof ctx.steam.openStorePage === "function") {
                        ctx.steam.openStorePage(0);
                    } else if (typeof window.open === "function") {
                        window.open(STEAM_WISHLIST_URL, "_blank", "noopener,noreferrer");
                    }
                } catch {
                    // 忽略
                }
            });
            actions.append(wishBtn);
        }

        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "band-btn";
        resetBtn.textContent = resetArmed ? t("parent.resetConfirm") : t("parent.reset");
        resetBtn.addEventListener("click", () => {
            if (!resetArmed) {
                resetArmed = true;
                render();
                return;
            }
            resetArmed = false;
            if (ctx && typeof ctx.resetProgress === "function") ctx.resetProgress();
            close();
        });
        actions.append(resetBtn);
        card.append(actions);

        // 隱私與版本資訊（僅在家長專區呈現，不佔主畫面）
        const meta = document.createElement("p");
        meta.className = "parent-modal__meta";
        meta.textContent = "Mumu's Dino Music Toybox · v2.0.0 · Local Save Only · support@mumu-game.app";
        card.append(meta);
    }

    /**
     * 開啟家長專區。
     * @returns {void}
     */
    function open() {
        if (destroyed) return;
        opened = true;
        resetArmed = false;
        modal.hidden = false;
        render();
    }

    /**
     * 關閉家長專區。
     * @returns {void}
     */
    function close() {
        if (destroyed) return;
        opened = false;
        resetArmed = false;
        modal.hidden = true;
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
        /** @returns {boolean} */
        isOpen: () => opened,
        render,
        /** @returns {void} */
        destroy: () => {
            destroyed = true;
            cancelHold(false);
            document.removeEventListener("keydown", onKeyDown);
            if (lockBtn && lockBtn.parentNode) lockBtn.parentNode.removeChild(lockBtn);
            if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
        }
    };
}
