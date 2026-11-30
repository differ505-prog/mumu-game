/**
 * 恐龍圖鑑介面 — 24 格。
 *
 * 規範：未解鎖顯示剪影與**真實學習條件文字**，進度條顯示實際完成度。
 */

import { checkDexUnlock, dexUnlockProgress, unlockConditionText, childVoice } from "../core/dex.js";
import { itemLabel } from "../data/items.js";
import { escapeHtml, safeText } from "../core/sanitize-html.js";
import { playDinoRoar } from "../audio/sfx.js";
import { playWalkCycle } from "./character-render.js";
import { burst } from "./particles.js";

/**
 * 單次渲染的最大節點數（Step 149：長列表分頁懶載入）。
 * @type {number}
 */
export const DEX_PAGE_SIZE = 24;

/**
 * 圖鑑分頁狀態（依 root 記住目前頁碼）。
 * @type {WeakMap<HTMLElement, number>}
 */
const dexPages = new WeakMap();

/**
 * 目前圖鑑的選取回呼（分頁重繪後仍須有效）。
 * @type {((dinoId:string)=>void)|null}
 */
let dexSelect = null;

/**
 * 渲染圖鑑。
 *
 * F8：圖鑑**必須有「關上」按鈕**（點進去就出不來是既有缺陷）。
 * 關上後回到**開啟圖鑑的那個畫面**（由呼叫端透過 `onClose` 決定）。
 *
 * @param {HTMLElement} root
 * @param {any} bundle
 * @param {any} progress
 * @param {string} locale
 * @param {() => void} [onClose]
 */
export function renderDex(root, bundle, progress, locale, onClose) {
    const dex = bundle?.dex || [];
    const voice = childVoice() || {};
    const key = locale === "en-US" ? "en-US" : "zh-TW";
    const en = locale === "en-US";

    // 分頁（單次渲染 <= 24 節點）
    const totalPages = Math.max(1, Math.ceil(dex.length / DEX_PAGE_SIZE));
    const page = Math.min(dexPages.get(root) || 0, totalPages - 1);
    dexPages.set(root, page);
    const pageItems = dex.slice(page * DEX_PAGE_SIZE, (page + 1) * DEX_PAGE_SIZE);

    // 內容型資料一律 escape（不得以模板字串直接注入未信任內容）
    const progressLabel = escapeHtml(safeText(
        voice.dexProgressLabel?.[key] || (locale === "en-US" ? "Collection" : "收集進度")
    ));
    const unlockedBadge = escapeHtml(safeText(voice.dexUnlockedBadge?.[key] || ""));
    const lockedSilhouette = escapeHtml(safeText(voice.dexLockedSilhouette?.[key] || ""));

    root.innerHTML = `
        <div class="dex-header">
            <h2>${locale === "en-US" ? "Dinosaur Encyclopedia" : "恐龍圖鑑"}</h2>
            <p class="dex-count">
                ${progressLabel}
                ${(progress.unlockedDex || []).length} / ${dex.length}
            </p>
        </div>
        ${dex.length === 0 ? `
            <div class="dex-empty" role="status">
                <p>${en ? "No dinosaurs yet. Play a level to start collecting." : "還沒有圖鑑資料，先去玩一關開始收集吧。"}</p>
            </div>
        ` : ""}
        <div class="dex-grid" data-dex-page="${page}">
            ${pageItems.map((/** @type {any} */ d) => {
                const unlocked = checkDexUnlock(bundle, progress, d.id);
                const pct = dexUnlockProgress(bundle, progress, d.id);
                const name = escapeHtml(safeText(d.name?.[locale] || d.name?.["zh-TW"] || d.id));
                const art = escapeHtml(safeText(d.art?.file || ""));
                const milestone = escapeHtml(safeText(
                    d.personality?.[locale] || d.personality?.["zh-TW"] || ""
                ));
                const condText = escapeHtml(safeText(
                    unlockConditionText(bundle, progress, d.id, locale, "child")
                ));
                const pctInt = Math.round(pct * 100);

                return `
                    <div class="dex-entry ${unlocked ? "dex-entry--unlocked" : "dex-entry--locked"}"
                         data-dino="${escapeHtml(safeText(d.id))}" role="button" tabindex="0"
                         aria-label="${name}${unlocked ? "" : "（" + condText + "）"}">
                        <div class="dex-entry__art">
                            <img src="${art}" alt="${name}"
                                 loading="lazy" decoding="async"
                                 ${unlocked ? "" : 'class="dex-entry__silhouette"'} />
                            ${unlocked ? "" : `<span class="dex-entry__lock" aria-hidden="true">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                                     stroke="currentColor" stroke-width="2"
                                     stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="3" y="11" width="18" height="11" rx="2" />
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                </svg>
                            </span>`}
                        </div>
                        <div class="dex-entry__no">No.${Number(d.dexNo) || 0}</div>
                        <div class="dex-entry__name">${unlocked ? name : "???"}</div>
                        <div class="dex-entry__milestone">${unlocked
                            ? (unlockedBadge || milestone)
                            : `${lockedSilhouette} ${condText}`}</div>
                        ${unlocked ? "" : `
                            <div class="dex-entry__progress" role="progressbar"
                                 aria-valuenow="${pctInt}" aria-valuemin="0" aria-valuemax="100">
                                <div class="dex-entry__progress-bar" style="width:${pctInt}%"></div>
                            </div>
                        `}
                    </div>
                `;
            }).join("")}
        </div>
    `;

    /**
     * 綁定點擊事件。
     *
     * 分頁後每次重繪都會產生新的圖鑑節點，因此以**事件委派**掛在 root 上，
     * 確保翻頁後仍可操作（並保留鍵盤 Enter／Space 觸發）。
     *
     * C4：事件委派**必須在每次 renderDex 都綁定** ——
     * 舊實作只在呼叫端取用 `onSelect()` 時才綁定，
     * 而 `main.js` 從未呼叫它，導致圖鑑條目完全不可點（死 UI）。
     * 現在直接於渲染流程內綁定，並讓 `onSelect(cb)` 僅作為
     * 「額外選取回呼」的註冊入口。
     *
     * @param {(dinoId:string)=>void} [cb]
     */
    function onSelect(cb) {
        if (cb) dexSelect = cb;
        if (root.dataset.dexBound === "1") return;
        root.dataset.dexBound = "1";

        root.addEventListener("click", (/** @type {MouseEvent} */ e) => {
            const target = /** @type {HTMLElement} */ (e.target);
            if (!target) return;
            const entry = /** @type {HTMLElement} */ (target.closest("[data-dino]"));
            if (!entry) return;
            const id = /** @type {HTMLElement} */ (entry).dataset.dino || "";
            if (!id) return;
            // C4：已解鎖的恐龍 → 先玩互動玩具箱（吼聲＋步行＋粒子）
            if (playToyBox(entry, id, bundle, progress)) return;
            dexSelect?.(id);
        });

        root.addEventListener("keydown", (/** @type {KeyboardEvent} */ e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const target = /** @type {HTMLElement} */ (e.target);
            if (!target) return;
            if (target.tagName === "BUTTON" || target.tagName === "INPUT") return;
            const entry = /** @type {HTMLElement} */ (target.closest("[data-dino]"));
            if (!entry) return;
            e.preventDefault();
            const id = /** @type {HTMLElement} */ (entry).dataset.dino || "";
            if (!id) return;
            // C4：鍵盤操作同樣支援玩具箱互動
            if (playToyBox(entry, id, bundle, progress)) return;
            dexSelect?.(id);
        });
    }

    // 分頁控制（<= 24 節點／頁）
    if (totalPages > 1) {
        const nav = document.createElement("div");
        nav.className = "dex-pager";
        nav.setAttribute("role", "group");
        nav.setAttribute("aria-label", en ? "Dex pages" : "圖鑑分頁");

        const prev = document.createElement("button");
        prev.className = "level-btn level-btn--secondary dex-pager__btn";
        prev.type = "button";
        prev.id = "dex-page-prev";
        prev.textContent = en ? "Previous" : "上一頁";
        prev.disabled = page <= 0;
        prev.addEventListener("click", () => {
            dexPages.set(root, Math.max(0, page - 1));
            renderDex(root, bundle, progress, locale, onClose);
        });

        const next = document.createElement("button");
        next.className = "level-btn level-btn--secondary dex-pager__btn";
        next.type = "button";
        next.id = "dex-page-next";
        next.textContent = en ? "Next" : "下一頁";
        next.disabled = page >= totalPages - 1;
        next.addEventListener("click", () => {
            dexPages.set(root, Math.min(totalPages - 1, page + 1));
            renderDex(root, bundle, progress, locale, onClose);
        });

        const status = document.createElement("span");
        status.className = "dex-pager__status";
        status.setAttribute("aria-live", "polite");
        status.textContent = `${page + 1} / ${totalPages}`;

        nav.appendChild(prev);
        nav.appendChild(status);
        nav.appendChild(next);
        root.appendChild(nav);
    }

    // F8：關上按鈕（右上角），關上後回到開啟圖鑑的那個畫面
    const close = document.createElement("button");
    close.className = "level-btn level-btn--secondary overlay__back";
    close.id = "dex-close";
    close.type = "button";
    close.setAttribute("aria-label", locale === "en-US" ? "Close" : "關上");
    close.textContent = locale === "en-US" ? "Close" : "關上";
    const closeDex = () => {
        root.classList.add("hidden");
        onClose?.();
    };
    close.addEventListener("click", closeDex);
    root.appendChild(close);

    // Esc 可關閉圖鑑（鍵盤流完整）
    const onKeydown = (/** @type {KeyboardEvent} */ e) => {
        if (e.key === "Escape") closeDex();
    };
    root.addEventListener("keydown", onKeydown);

    // C4：圖鑑條目互動（玩具箱）必須在每次渲染後即可用
    onSelect();

    return { onSelect };
}

/**
 * 判斷是否為減少動效模式。
 *
 * 同時檢查作業系統偏好與應用程式內設定開關
 * （`<html data-reduced-motion="on">`）。
 *
 * @returns {boolean}
 */
function prefersReducedMotion() {
    if (typeof window === "undefined") return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return true;
    return document.documentElement.dataset.reducedMotion === "on";
}

/**
 * 圖鑑互動玩具箱 —— 點擊已解鎖的恐龍時播放互動演出。
 *
 * C4 規格：
 * - 步行循環：4 幀 walk 圖依序切換（playWalkCycle）
 * - 吼聲：播放恐龍吼叫（若音效庫有對應項目）
 * - 星星爆發：粒子引擎在圖片上散出星星
 * - 未解鎖的恐龍不觸發（回傳 false，由呼叫端走原本的 dexSelect）
 *
 * @param {HTMLElement} entry 圖鑑條目節點
 * @param {string} dinoId 恐龍 ID
 * @param {any} bundle
 * @param {any} progress
 * @returns {boolean} 是否已執行玩具箱互動
 */
function playToyBox(entry, dinoId, bundle, progress) {
    if (!entry || !dinoId) return false;
    const en = (localStorage.getItem("mumu.locale") || "zh-TW") === "en-US";
    if (!checkDexUnlock(bundle, progress, dinoId)) return false;

    const entryData = bundle?.dex?.find((d) => d.id === dinoId);
    if (!entryData) return false;

    const img = entry.querySelector(".dex-entry__art img");
    if (!img) return false;
    const mount = /** @type {HTMLElement} */ (entry.querySelector(".dex-entry__art"));

    // 1) 步行循環（4 幀）
    if (mount) playWalkCycle(mount, entryData);

    // 2) 吼聲（依恐龍音色；音效不存在時自動忽略）
    try {
        playDinoRoar(String(entryData.roar || "mid"));
    } catch {
        // 音效不可用 → 略過
    }

    // 3) 星星爆發（減少動效模式下跳過粒子，改以文字氣泡提示）
    const reduced = prefersReducedMotion();
    if (!reduced) {
        try {
            burst(mount, { kind: "star", count: 14 });
        } catch {
            // 粒子引擎不可用 → 略過
        }
    }

    // 4) 加入動效 class（動畫結束後移除，避免累積）
    //    減少動效模式下改以安全 .textContent 顯示短暫視覺提示
    if (reduced) {
        showToyBubble(entry, en ? "Roar!" : "吼——！");
    } else {
        entry.classList.add("dex-entry--playing");
        window.setTimeout(() => entry.classList.remove("dex-entry--playing"), 1400);
    }

    return true;
}

/**
 * 以安全 `.textContent` 顯示短暫視覺提示氣泡（無障礙／減少動效模式用）。
 *
 * 嚴禁使用 `innerHTML`（內容型資料一律 escape）。
 *
 * @param {HTMLElement} entry 圖鑑條目節點
 * @param {string} text 提示文字
 * @returns {void}
 */
function showToyBubble(entry, text) {
    if (!entry) return;
    const existing = entry.querySelector(".dex-entry__bubble");
    if (existing) existing.remove();

    const bubble = document.createElement("span");
    bubble.className = "dex-entry__bubble";
    bubble.setAttribute("role", "status");
    bubble.textContent = text;
    entry.appendChild(bubble);

    window.setTimeout(() => bubble.remove(), 1600);
}

/**
 * 取得圖鑑條目的解鎖狀態。
 * @param {any} bundle
 * @param {any} progress
 * @param {string} dinoId
 * @returns {{ unlocked:boolean, condition:string, progressPct:number }}
 */
export function dexUnlockState(bundle, progress, dinoId) {
    return {
        unlocked: checkDexUnlock(bundle, progress, dinoId),
        condition: unlockConditionText(bundle, progress, dinoId, "zh-TW", "child"),
        progressPct: Math.round(dexUnlockProgress(bundle, progress, dinoId) * 100)
    };
}

/**
 * 取得恐龍在圖鑑中的名稱。
 * @param {any} bundle
 * @param {string} locale
 * @param {string} dinoId
 */
export function dexName(bundle, locale, dinoId) {
    const entry = bundle?.dex?.find((/** @type {any} */ d) => d.id === dinoId);
    if (entry) return entry.name?.[locale] || entry.name?.["zh-TW"] || dinoId;
    return itemLabel(bundle, locale, dinoId, "dinos");
}

/**
 * 顯示圖鑑載入骨架（Loading 狀態）。
 *
 * @param {HTMLElement} root
 * @param {number} [count] 骨架數量
 */
export function showDexSkeleton(root, count = 8) {
    if (!root) return;
    const n = Math.max(1, Math.min(count, DEX_PAGE_SIZE));
    let out = '<div class="dex-grid dex-grid--loading" aria-hidden="true">';
    for (let i = 0; i < n; i++) {
        out += '<div class="dex-entry dex-entry--skeleton"></div>';
    }
    out += "</div>";
    root.innerHTML = out;
}
