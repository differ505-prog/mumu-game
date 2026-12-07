/**
 * `PomodoroWidget` —— 左上角迷你膠囊 + 展開面板。
 *
 * 匯出：`createPomodoroWidget(rootEl, ctx)` → `{ render(), destroy(), getTimer() }`
 *
 * 呈現於左上角迷你膠囊（不擋畫面），點開可切換預設與暫停。
 */

import { createFocusTimer, PRESETS } from "../systems/focus-timer.js";
import { t } from "../i18n/i18n.js";

/**
 * 建立番茄鐘元件。
 *
 * @param {HTMLElement} rootEl
 * @param {any} ctx
 * @returns {any}
 */
export function createPomodoroWidget(rootEl, ctx) {
    let destroyed = false;
    let expanded = false;

    /** @type {any} */
    const timer = createFocusTimer({
        workMinutes: 25,
        breakMinutes: 5,
        isMusicPlaying: () => (ctx && ctx.mixer ? ctx.mixer.isPlaying() : false),
        getActiveCount: () => {
            if (!ctx || !ctx.mixer) return 0;
            return ctx.mixer.getSlotsState().filter((s) => s.status === "active").length;
        }
    });

    /** @type {HTMLElement} */
    let widget;
    /** @type {HTMLElement} */
    let panel;

    /**
     * 建立 DOM。
     * @returns {void}
     */
    function build() {
        widget = document.createElement("div");
        widget.className = "band-pomo";
        widget.setAttribute("role", "group");
        widget.setAttribute("aria-label", t("pomo.title"));

        const time = document.createElement("span");
        time.className = "band-pomo__time";
        time.textContent = "25:00";
        time.setAttribute("role", "timer");
        time.setAttribute("aria-live", "off");

        const stardust = document.createElement("span");
        stardust.className = "band-pomo__stardust";
        stardust.textContent = t("pomo.stardust") + " 0";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "band-btn";
        toggle.textContent = "…";
        toggle.setAttribute("aria-label", t("pomo.title"));
        toggle.addEventListener("click", () => {
            expanded = !expanded;
            panel.style.display = expanded ? "flex" : "none";
            render();
        });

        widget.append(time, stardust, toggle);

        panel = document.createElement("div");
        panel.className = "band-modal";
        panel.style.position = "absolute";
        panel.style.top = "56px";
        panel.style.left = "16px";
        panel.style.width = "min(320px, 90vw)";
        panel.style.maxHeight = "70vh";
        panel.style.padding = "16px";
        panel.style.display = "none";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", t("pomo.title"));

        rootEl.append(widget, panel);
    }

    /**
     * 渲染面板內容。
     * @returns {void}
     */
    function renderPanel() {
        panel.innerHTML = "";
        const state = timer.getState();

        const title = document.createElement("h3");
        title.className = "band-section__title";
        title.textContent = t("pomo.title");
        panel.append(title);

        // 預設
        const presetRow = document.createElement("div");
        presetRow.className = "band-dock__filters";
        for (const preset of PRESETS) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = preset.work + " / " + preset.break + " " + t("pomo.minUnit");
            btn.setAttribute("aria-pressed", state.workMinutes === preset.work ? "true" : "false");
            if (state.workMinutes === preset.work) btn.classList.add("band-btn--active");
            btn.addEventListener("click", () => {
                timer.setPreset(preset.work, preset.break);
                render();
            });
            presetRow.append(btn);
        }
        panel.append(presetRow);

        // 控制
        const controls = document.createElement("div");
        controls.className = "band-dock__toolbar";
        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.className = "band-btn";
        startBtn.textContent = state.phase === "paused" ? t("pomo.resume") : t("pomo.start");
        startBtn.addEventListener("click", () => {
            if (state.phase === "paused") timer.start();
            else if (state.phase === "work") timer.pause();
            else timer.start();
            render();
        });
        const pauseBtn = document.createElement("button");
        pauseBtn.type = "button";
        pauseBtn.className = "band-btn";
        pauseBtn.textContent = t("pomo.pause");
        pauseBtn.addEventListener("click", () => {
            timer.pause();
            render();
        });
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "band-btn";
        resetBtn.textContent = t("pomo.reset");
        resetBtn.addEventListener("click", () => {
            timer.reset();
            render();
        });
        controls.append(startBtn, pauseBtn, resetBtn);
        panel.append(controls);

        // 撒星粉加速孵蛋（花費 60 星塵，縮短 30 秒引誘等待）
        const boostBtn = document.createElement("button");
        boostBtn.type = "button";
        boostBtn.className = "band-btn band-btn--boost";
        boostBtn.textContent = t("pomo.boostBtn");
        boostBtn.addEventListener("click", () => {
            const ok = ctx && typeof ctx.spendStardustToBoost === "function" ? ctx.spendStardustToBoost() : false;
            boostBtn.disabled = !ok;
            if (!ok) {
                boostBtn.textContent = t("pomo.boostFail");
            } else {
                boostBtn.textContent = t("pomo.boostDone");
                if (typeof window !== "undefined" && window.setTimeout) {
                    window.setTimeout(() => {
                        if (!destroyed) render();
                    }, 1400);
                }
            }
        });
        panel.append(boostBtn);

        const hint = document.createElement("p");
        hint.style.margin = "0";
        hint.textContent = state.phase === "idle"
            ? t("pomo.idle")
            : t("pomo.work") + " " + state.workMinutes + " " + t("pomo.minUnit");
        panel.append(hint);
    }

    /**
     * 渲染膠囊與面板。
     * @returns {void}
     */
    function render() {
        if (destroyed || !widget) return;
        const state = timer.getState();
        const mins = Math.floor(state.remaining / 60);
        const secs = state.remaining % 60;
        const timeEl = widget.querySelector(".band-pomo__time");
        if (timeEl) {
            timeEl.textContent = String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
        }
        const dustEl = widget.querySelector(".band-pomo__stardust");
        if (dustEl) {
            // 顯示真實存檔星塵（`ctx.save.stardust` 已即時同步掛機與獎勵增量）
            const total = ctx && ctx.save ? ctx.save.stardust || 0 : state.stardust;
            dustEl.textContent = t("pomo.stardust") + " " + Math.floor(total);
        }
        if (expanded) renderPanel();
    }

    // 每秒把掛機累積的星塵即時寫入真實存檔（讓抓流星／番茄鐘獎勵立刻反映）
    // 注意：完成獎勵由 `onComplete` 單獨入帳（timer 內部 stardust 已含 bonus），
    //       此處只累計「掛機每秒增量」，避免重複計算。
    let lastTickDust = 0;
    timer.onTick((state) => {
        const current = state && typeof state.stardust === "number" ? state.stardust : 0;
        const gained = Math.max(0, current - lastTickDust);
        lastTickDust = current;
        if (gained > 0 && ctx && ctx.save) {
            ctx.save.stardust = (ctx.save.stardust || 0) + gained;
            if (typeof ctx.persist === "function") ctx.persist();
            if (ctx && ctx.tracker) ctx.tracker.set("stardust", ctx.save.stardust || 0);
        }
        render();
    });

    timer.onComplete((result) => {
        if (ctx && ctx.save) {
            ctx.save.pomodorosDone = (ctx.save.pomodorosDone || 0) + 1;
            ctx.save.focusMinutes = (ctx.save.focusMinutes || 0) + result.minutes;
            // 完成獎勵入帳（掛機增量已由 onTick 逐秒入帳，此處只加 bonus）
            ctx.save.stardust = (ctx.save.stardust || 0) + result.bonus;
            if (typeof ctx.persist === "function") ctx.persist();
        }
        if (ctx && ctx.tracker) {
            ctx.tracker.set("pomodorosDone", ctx.save ? ctx.save.pomodorosDone || 0 : 0);
            ctx.tracker.set("focusMinutes", ctx.save ? ctx.save.focusMinutes || 0 : 0);
            ctx.tracker.set("stardust", ctx.save ? ctx.save.stardust || 0 : 0);
        }
        if (ctx && typeof ctx.onPomodoroComplete === "function") ctx.onPomodoroComplete(result);
        render();
    });

    build();
    render();

    return {
        render,
        /** @returns {any} */
        getTimer: () => timer,
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            timer.destroy();
            if (widget && widget.parentNode) widget.parentNode.removeChild(widget);
            if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
        }
    };
}
