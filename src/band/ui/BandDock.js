/**
 * `BandDock` —— 底部樂手列、快捷合奏工具列與分享碼彈窗。
 *
 * 匯出：`createBandDock(rootEl, ctx)` → `{ render(), setVisible(bool), destroy() }`
 *
 * 設計要點：
 * - 緊湊毛玻璃底欄；`barMode` 時可收合為迷你浮動展開鈕。
 * - 5 聲部篩選膠囊 + 工具按鈕（播放/暫停、Shuffle、清場、分享碼、窄條模式、圖鑑、環境）。
 * - 樂手卡片支援點擊快速填補空位與指標拖曳至舞台。
 * - 所有按鈕 `min 44x44px`，支援 `:hover/:active/:focus-visible` 與鍵盤 `1`–`6` 快速靜音。
 */

import { ROLE_COLORS, ROLE_KEYS, STAGE_SLOTS } from "../data/config.js";
import { DINOS } from "../data/dinos.js";
import { t } from "../i18n/i18n.js";
import { encodeBandCode, decodeBandCode } from "../state/save-manager.js";
import {
    ICON_PLAY, ICON_PAUSE, ICON_SHUFFLE, ICON_CLEAR, ICON_SHARE,
    ICON_BAR, ICON_CODEX, ICON_SETTINGS, ICON_EXPAND, ICON_COLLAPSE, ICON_DINO,
    ICON_STAR
} from "./icons.js";

/** 聲部篩選值。 */
const FILTER_ALL = "all";

/**
 * 建立底部樂手列。
 *
 * @param {HTMLElement} rootEl 容器（`#band-ui-root`）
 * @param {any} ctx 應用程式脈絡（`window.bandApp`）
 * @returns {any}
 */
export function createBandDock(rootEl, ctx) {
    let filter = FILTER_ALL;
    let collapsed = false;
    let destroyed = false;
    /** @type {any} */
    let modal = null;
    /** @type {any} */
    let shareKeyHandler = null;

    /**
     * 建立根元素與子節點。
     * @returns {void}
     */
    function build() {
        root = document.createElement("div");
        root.id = "band-dock";
        root.className = "band-dock";
        root.setAttribute("role", "toolbar");
        root.setAttribute("aria-label", t("app.title"));

        toolbar = document.createElement("div");
        toolbar.className = "band-dock__toolbar";

        filters = document.createElement("div");
        filters.className = "band-dock__filters";
        filters.setAttribute("role", "group");

        list = document.createElement("div");
        list.className = "band-dock__list";
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", t("dock.filterAll"));

        root.append(toolbar, filters, list);
        rootEl.append(root);
    }

    /** @type {HTMLElement} */
    let root;
    /** @type {HTMLElement} */
    let toolbar;
    /** @type {HTMLElement} */
    let filters;
    /** @type {HTMLElement} */
    let list;

    /**
     * 建立工具按鈕。
     * @param {string} icon
     * @param {string} label
     * @param {() => void} onClick
     * @param {string} [id]
     * @returns {HTMLElement}
     */
    function makeButton(icon, label, onClick, id) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "band-btn";
        btn.title = label;
        btn.setAttribute("aria-label", label);
        btn.innerHTML = icon + "<span>" + label + "</span>";
        if (id) btn.id = id;
        btn.addEventListener("click", (event) => {
            event.preventDefault();
            try {
                onClick();
            } catch {
                // 單一按鈕失敗不得中斷整列
            }
        });
        return btn;
    }

    /**
     * 渲染工具列。
     * @returns {void}
     */
    function renderToolbar() {
        toolbar.innerHTML = "";
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;

        // 播放 / 暫停
        const isPlaying = mixer ? mixer.isPlaying() : false;
        toolbar.append(
            makeButton(isPlaying ? ICON_PAUSE : ICON_PLAY, isPlaying ? t("dock.pause") : t("dock.play"), () => {
                if (!mixer) return;
                if (mixer.isPlaying()) {
                    mixer.stop();
                } else {
                    mixer.start();
                }
                renderToolbar();
            }, "band-play-toggle")
        );

        // 隨機好聽合奏
        toolbar.append(
            makeButton(ICON_SHUFFLE, t("dock.shuffle"), () => {
                if (!mixer || !ctx) return;
                const unlocked = ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
                mixer.shuffleBand(unlocked);
                if (ctx.tracker) ctx.tracker.add("shuffleCount", 1);
                if (ctx.syncSlots) ctx.syncSlots();
            }, "band-shuffle")
        );

        // 一鍵清場
        toolbar.append(
            makeButton(ICON_CLEAR, t("dock.clear"), () => {
                if (!mixer) return;
                for (let i = 0; i < STAGE_SLOTS; i++) mixer.clearSlot(i);
                if (ctx.syncSlots) ctx.syncSlots();
            }, "band-clear")
        );

        // 分享碼
        toolbar.append(
            makeButton(ICON_SHARE, t("dock.share"), () => openShareModal(), "band-share")
        );

        // 召喚流星（抓拍挑戰）— 讓滑鼠與手機玩家不需背 C 快捷鍵也能隨時開玩
        toolbar.append(
            makeButton(ICON_STAR, t("dock.starCatch"), () => {
                if (ctx && typeof ctx.summonMeteorShower === "function") ctx.summonMeteorShower();
            }, "band-star-catch")
        );

        // 底部窄條模式
        toolbar.append(
            makeButton(ICON_BAR, t("dock.barMode"), () => {
                if (ctx && typeof ctx.setBarMode === "function") ctx.setBarMode(!ctx.barMode);
            }, "band-bar-mode")
        );

        // 圖鑑
        toolbar.append(
            makeButton(ICON_CODEX, t("dock.codex"), () => {
                if (ctx && ctx.codex && typeof ctx.codex.toggle === "function") ctx.codex.toggle();
            }, "band-codex")
        );

        // 環境面板
        toolbar.append(
            makeButton(ICON_SETTINGS, t("dock.env"), () => {
                if (ctx && ctx.envPanel && typeof ctx.envPanel.toggle === "function") ctx.envPanel.toggle();
            }, "band-env")
        );

        // 收合 / 展開
        toolbar.append(
            makeButton(collapsed ? ICON_EXPAND : ICON_COLLAPSE, collapsed ? t("dock.expand") : t("dock.collapse"), () => {
                collapsed = !collapsed;
                root.classList.toggle("band-dock--collapsed", collapsed);
            }, "band-collapse")
        );
    }

    /**
     * 渲染聲部篩選膠囊。
     * @returns {void}
     */
    function renderFilters() {
        filters.innerHTML = "";
        const options = [{ id: FILTER_ALL, labelKey: "dock.filterAll", color: null }].concat(
            ROLE_KEYS.map((role) => ({ id: role, labelKey: "role." + role, color: ROLE_COLORS[role] }))
        );
        for (const opt of options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "band-btn";
            btn.textContent = t(opt.labelKey);
            btn.setAttribute("aria-pressed", filter === opt.id ? "true" : "false");
            if (filter === opt.id) btn.classList.add("band-btn--active");
            if (opt.color) btn.style.setProperty("--role-color", "#" + opt.color.toString(16).padStart(6, "0"));
            btn.addEventListener("click", () => {
                filter = opt.id;
                render();
            });
            filters.append(btn);
        }
    }

    /**
     * 取得目前已解鎖的恐龍 id 集合。
     * @returns {Set<string>}
     */
    function unlockedSet() {
        const list2 = ctx && ctx.save && Array.isArray(ctx.save.unlockedDinos) ? ctx.save.unlockedDinos : [];
        return new Set(list2);
    }

    /**
     * 找到第一個空槽位。
     * @returns {number}
     */
    function firstEmptySlot() {
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (!mixer) return 0;
        const state = mixer.getSlotsState();
        for (let i = 0; i < state.length; i++) {
            if (!state[i].dinoId) return i;
        }
        return 0;
    }

    /**
     * 渲染樂手卡片列。
     * @returns {void}
     */
    function renderList() {
        list.innerHTML = "";
        const unlocked = unlockedSet();
        const visible = DINOS.filter((d) => filter === FILTER_ALL || d.role === filter);

        for (const dino of visible) {
            const isUnlocked = unlocked.has(dino.id);
            const card = document.createElement("div");
            card.className = "band-card" + (isUnlocked ? "" : " band-card--locked");
            card.setAttribute("role", "option");
            card.setAttribute("aria-selected", isUnlocked ? "false" : "false");
            card.setAttribute("aria-disabled", isUnlocked ? "false" : "true");
            card.tabIndex = 0;
            card.style.setProperty("--role-color", "#" + (ROLE_COLORS[dino.role] || 0xffffff).toString(16).padStart(6, "0"));
            card.setAttribute("data-dino-id", dino.id);

            const roleBar = document.createElement("div");
            roleBar.className = "band-card__role";

            const avatar = document.createElement("div");
            avatar.className = "band-card__avatar";
            avatar.innerHTML = ICON_DINO;
            avatar.style.color = "#" + (ROLE_COLORS[dino.role] || 0xffffff).toString(16).padStart(6, "0");

            const name = document.createElement("div");
            name.className = "band-card__name";
            name.textContent = t("dino." + dino.id + ".name");

            card.append(roleBar, avatar, name);

            if (!isUnlocked) {
                const lock = document.createElement("div");
                lock.className = "band-card__lock";
                lock.textContent = t("dock.lockedHint");
                card.append(lock);
                card.addEventListener("click", () => {
                    if (ctx && ctx.codex && typeof ctx.codex.open === "function") ctx.codex.open();
                });
                card.addEventListener("keydown", (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        if (ctx && ctx.codex && typeof ctx.codex.open === "function") ctx.codex.open();
                    }
                });
                list.append(card);
                continue;
            }

            /**
             * 將樂手放上舞台。
             * @returns {void}
             */
            const place = () => {
                const mixer = ctx && ctx.mixer ? ctx.mixer : null;
                if (!mixer) return;
                const index = firstEmptySlot();
                mixer.assignSlot(index, dino.id);
                // 音樂尚未開始 → 自動啟動（點擊恐龍即刻有聲音）
                if (!mixer.isPlaying()) mixer.start();
                if (ctx && ctx.tracker) ctx.tracker.set("maxBandSize", mixer.getSlotsState().filter((s) => s.status === "active").length);
                if (ctx.syncSlots) ctx.syncSlots();
                renderToolbar();
            };

            card.addEventListener("click", place);
            card.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    place();
                }
            });

            // 指標拖曳至舞台
            card.setAttribute("draggable", "true");
            card.addEventListener("dragstart", (event) => {
                const dt = event.dataTransfer;
                if (dt) {
                    // 以 `dino:` 前綴標記 payload 類型，避免與純文字混淆
                    dt.setData("text/plain", "dino:" + dino.id);
                    dt.setData("application/x-mumu-dino", dino.id);
                    dt.effectAllowed = "copy";
                }
                card.classList.add("band-card--dragging");
            });
            card.addEventListener("dragend", () => card.classList.remove("band-card--dragging"));

            list.append(card);
        }
    }

    /**
     * 重新渲染整列（工具列 + 篩選 + 卡片）。
     * @returns {void}
     */
    function render() {
        if (destroyed) return;
        renderToolbar();
        renderFilters();
        renderList();
    }

    /**
     * 開啟分享碼彈窗。
     * @returns {void}
     */
    function openShareModal() {
        if (modal) {
            modal.remove();
            modal = null;
        }
        if (ctx && ctx.tracker) ctx.tracker.add("shareCount", 1);
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        const state = mixer ? mixer.getSlotsState() : [];
        const code = encodeBandCode({
            theme: ctx && ctx.save ? ctx.save.theme : "snow-night",
            weather: ctx && ctx.save ? ctx.save.weather : "snow",
            prop: ctx && ctx.save ? ctx.save.prop : "campfire",
            bpm: ctx && ctx.save ? ctx.save.bpm : 90,
            slots: state.map((s) => s.dinoId)
        });

        modal = document.createElement("div");
        modal.className = "band-overlay";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-label", t("share.title"));

        const box = document.createElement("div");
        box.className = "band-modal";

        const title = document.createElement("h2");
        title.className = "band-modal__title";
        title.textContent = t("share.title");

        const intro = document.createElement("p");
        intro.textContent = t("share.intro");
        intro.style.margin = "0";

        const codeLabel = document.createElement("label");
        codeLabel.textContent = t("share.codeLabel");
        const codeInput = document.createElement("input");
        codeInput.type = "text";
        codeInput.readOnly = true;
        codeInput.value = code;
        codeInput.className = "band-code-input";
        codeInput.style.width = "100%";
        codeInput.style.minHeight = "44px";
        codeInput.style.padding = "8px";
        codeInput.style.borderRadius = "8px";
        codeInput.style.border = "1px solid rgba(45,30,21,0.24)";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "band-btn";
        copyBtn.textContent = t("common.copy");
        copyBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(code);
                copyBtn.textContent = t("common.copied");
            } catch {
                codeInput.select();
                copyBtn.textContent = t("common.copy");
            }
        });

        const importLabel = document.createElement("label");
        importLabel.textContent = t("share.importLabel");
        const importInput = document.createElement("input");
        importInput.type = "text";
        importInput.placeholder = "MUMU1-";
        importInput.className = "band-code-input";
        importInput.style.width = "100%";
        importInput.style.minHeight = "44px";
        importInput.style.padding = "8px";
        importInput.style.borderRadius = "8px";
        importInput.style.border = "1px solid rgba(45,30,21,0.24)";

        const status = document.createElement("p");
        status.style.margin = "0";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");

        const importBtn = document.createElement("button");
        importBtn.type = "button";
        importBtn.className = "band-btn";
        importBtn.textContent = t("share.import");
        importBtn.addEventListener("click", () => {
            const decoded = decodeBandCode(importInput.value);
            if (!decoded) {
                status.textContent = t("share.invalid");
                return;
            }
            if (ctx && ctx.applyBandSnapshot) ctx.applyBandSnapshot(decoded);
            if (ctx && ctx.tracker) ctx.tracker.add("importCount", 1);
            status.textContent = t("share.success");
        });

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "band-btn";
        closeBtn.textContent = t("common.close");
        closeBtn.addEventListener("click", closeShareModal);

        const codeField = document.createElement("div");
        codeField.className = "band-field";
        codeField.append(codeLabel, codeInput, copyBtn);

        const importField = document.createElement("div");
        importField.className = "band-field";
        importField.append(importLabel, importInput, importBtn);

        box.append(title, intro, codeField, importField, status, closeBtn);
        modal.append(box);
        rootEl.append(modal);

        modal.addEventListener("click", (event) => {
            if (event.target === modal) closeShareModal();
        });
        /** @param {KeyboardEvent} event */
        shareKeyHandler = (event) => {
            if (event.key === "Escape") closeShareModal();
        };
        document.addEventListener("keydown", shareKeyHandler);
        closeBtn.focus();
    }

    /**
     * 關閉分享碼彈窗。
     * @returns {void}
     */
    function closeShareModal() {
        if (modal) {
            modal.remove();
            modal = null;
        }
        if (shareKeyHandler) {
            document.removeEventListener("keydown", shareKeyHandler);
            shareKeyHandler = null;
        }
    }

    /**
     * 鍵盤快捷：`1`–`6` 靜音對應席位，`Space` 播放/暫停。
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    function onKeyDown(event) {
        if (destroyed) return;
        const target = /** @type {any} */ (event.target);
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        const mixer = ctx && ctx.mixer ? ctx.mixer : null;
        if (!mixer) return;

        // 流星抓拍進行中 → Space 專心給抓拍使用，不得攔截暫停音樂
        const starCatchActive = Boolean(ctx && ctx.wiring && typeof ctx.wiring.isStarCatchActive === "function" && ctx.wiring.isStarCatchActive());
        if (event.code === "Space" && !starCatchActive && !(target && target.tagName === "BUTTON")) {
            event.preventDefault();
            if (mixer.isPlaying()) mixer.stop();
            else mixer.start();
            renderToolbar();
            return;
        }
        if (event.key >= "1" && event.key <= "6") {
            const index = Number(event.key) - 1;
            if (index < STAGE_SLOTS) {
                event.preventDefault();
                mixer.toggleMuteSlot(index);
                if (ctx.syncSlots) ctx.syncSlots();
            }
        }
    }

    build();
    render();

    document.addEventListener("keydown", onKeyDown);

    return {
        /**
         * 重新渲染整列。
         * @returns {void}
         */
        render,
        /**
         * 顯示／隱藏。
         * @param {boolean} visible
         * @returns {void}
         */
        setVisible: (visible) => {
            if (destroyed) return;
            root.style.display = visible ? "" : "none";
        },
        /**
         * @returns {void}
         */
        destroy: () => {
            destroyed = true;
            document.removeEventListener("keydown", onKeyDown);
            closeShareModal();
            if (root && root.parentNode) root.parentNode.removeChild(root);
        }
    };
}

