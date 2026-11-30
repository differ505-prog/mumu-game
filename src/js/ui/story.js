/**
 * 劇情過場 — 全屏場景與章節信件。
 *
 * C2：逐句繪本對話模式
 * - `scene.body` 會被拆成 `beats`（每頁 1–2 句的短節奏卡片）
 * - 顯示進度小點（`1 / 4`）
 * - 點擊對話卡或 CTA 會推進下一句；最後一句才觸發 `onClose()`
 * - 每句切換時同步切換左側恐龍立繪的 mood 動效並播放輕微音效
 */

import { applyTheme } from "./parallax.js";
import { speak } from "../audio/voice.js";
import { playSfx } from "../audio/sfx.js";
import { escapeHtml, safeText } from "../core/sanitize-html.js";
import { setMood } from "./character-render.js";

/**
 * 逐句節奏的角色 mood 序列（依句子索引循環）。
 * 讓恐龍在講故事的時候有表情變化，而不是一動不動。
 * @type {Array<"listen"|"happy"|"roar"|"hint">}
 */
const BEAT_MOODS = ["listen", "happy", "roar", "hint"];

/**
 * 將長敘事拆成短節奏卡片（每頁 1–2 句）。
 *
 * 拆分規則：
 * 1. 先依換行切成段落
 * 2. 每段再依句號／驚嘆號／問號切成句子
 * 3. 每 1–2 句合併為一張卡片（避免單句過短、卡片過碎）
 *
 * @param {string} body 原始正文
 * @returns {string[]} 節奏卡片陣列
 */
export function splitIntoBeats(body) {
    const text = String(body || "").trim();
    if (!text) return [];

    const paragraphs = text
        .split(/[\n\r]+/)
        .map((p) => p.trim())
        .filter(Boolean);

    /** @type {string[]} */
    const sentences = [];
    for (const para of paragraphs) {
        const parts = para
            .split(/(?<=[。！？!?；;])/)
            .map((s) => s.trim())
            .filter(Boolean);
        if (parts.length) sentences.push(...parts);
        else sentences.push(para);
    }

    // 每 1–2 句合併為一張卡片
    const beats = [];
    for (let i = 0; i < sentences.length; i += 2) {
        const group = sentences.slice(i, i + 2).join("");
        if (group) beats.push(group);
    }
    return beats;
}

/**
 * 顯示全屏過場（逐句繪本對話模式）。
 *
 * Step 122：過場是章節信件的呈現方式 —— 含標題、正文、搭檔立繪與 CTA。
 *   - P3：CTA **必須**一開始就是可用的「繼續」／「開始冒險」按鈕。
 *   - C2：正文改以逐句節奏卡片呈現，最後一句才觸發 `onClose`。
 *
 * @param {HTMLElement} root
 * @param {{ title:string, body:string, cta?:string, theme?:string, art?:string, tagline?:string }} scene
 * @param {() => void} [onClose]
 * @param {() => boolean} [onFinalBeat] 抵達最後一句時的回呼。
 *   回傳 `true` 代表「此處需等待玩家互動」，此時 CTA 不會直接關閉過場。
 * @returns {void}
 */
export function showStoryScene(root, scene, onClose, onFinalBeat) {
    const en = (localStorage.getItem("mumu.locale") || "zh-TW") === "en-US";
    const ctaLabel = scene.cta || (en ? "Continue" : "繼續");

    // 內容型資料一律 escape（不得以模板字串直接注入）
    const theme = escapeHtml(safeText(scene.theme));
    const art = safeText(scene.art);
    const title = escapeHtml(safeText(scene.title));
    const tagline = escapeHtml(safeText(scene.tagline));
    const beats = splitIntoBeats(scene.body);
    const total = beats.length;

    root.innerHTML = `
        <div class="story-modal" data-theme="${theme}">
            ${art ? `<img class="story-scene__art" src="${escapeHtml(art)}" alt="" />` : ""}
            <div class="story-scene__body">
                <h2 class="story-scene__title">${title}</h2>
                ${tagline ? `<p class="story-scene__tagline">${tagline}</p>` : ""}
                <div class="story-beats" id="story-beats">
                    <p class="story-scene__text" id="story-beat-text"></p>
                    <div class="story-beats__progress" id="story-beats-progress"></div>
                </div>
                <div class="story-modal__cta">
                    <button class="level-btn" id="story-cta" type="button">${ctaLabel}</button>
                </div>
                <div class="story-ink-choices" id="story-ink-choices"></div>
            </div>
        </div>
    `;
    root.classList.remove("hidden");

    if (scene.theme) {
        applyTheme(root, scene.theme);
    }

    const cta = root.querySelector("#story-cta");
    const beatText = root.querySelector("#story-beat-text");
    const beatProgress = root.querySelector("#story-beats-progress");
    const beatCard = root.querySelector("#story-beats");

    /** @type {number} */
    let index = 0;

    /**
     * 渲染進度小點。
     * @returns {void}
     */
    const renderProgress = () => {
        if (!beatProgress) return;
        const dots = beats
            .map((_, i) => `<span class="story-beat-dot${i === index ? " is-on" : ""}${i < index ? " is-done" : ""}"></span>`)
            .join("");
        const label = total > 1 ? ` ${index + 1} / ${total}` : "";
        beatProgress.innerHTML = `${dots}<span class="story-beats__label">${escapeHtml(label)}</span>`;
    };

    /**
     * 套用當前句子的文字與角色表情。
     * @returns {void}
     */
    const renderBeat = () => {
        const beat = beats[index];
        if (beatText) beatText.textContent = beat || "";
        renderProgress();
        // 角色表情同步切換（依句子索引）
        const mount = document.getElementById("santa-container");
        if (mount) {
            const mood = BEAT_MOODS[index % BEAT_MOODS.length];
            setMood(mount, /** @type {any} */ (mood));
        }
        // 抵達最後一句時，交給呼叫端決定是否需要互動（例如 C3 二選一）
        if (index >= total - 1 && onFinalBeat) {
            try {
                onFinalBeat();
            } catch {
                // 互動掛載失敗 → 退化成一般關閉流程
            }
        }
    };

    /**
     * 朗讀當前句子。
     * @returns {void}
     */
    const speakBeat = () => {
        const beat = beats[index];
        if (!beat) return;
        speak(beat, {
            locale: en ? "en-US" : "zh-TW",
            rate: 0.85,
            onEnd: () => {
                // P3：CTA 一開始即為可用文案；此處僅確保與 ctaLabel 一致
                if (cta && cta.textContent !== ctaLabel) cta.textContent = ctaLabel;
            }
        });
    };

    /**
     * 推進到下一句；已到最後一句則關閉過場。
     * @returns {void}
     */
    const advance = () => {
        if (index < total - 1) {
            index += 1;
            renderBeat();
            speakBeat();
            playSfx("ui.tap");
            return;
        }
        // 最後一句：若有互動需求（例如 C3 的二選一），則等待玩家完成
        if (onFinalBeat && onFinalBeat() === true) return;
        if (root.querySelector("#story-ink-choices .ink-choice")) return;
        hideStoryScene(root);
        onClose?.();
    };

    renderBeat();
    speakBeat();

    // 點擊對話卡本身也可推進（幼兒操作容錯）
    beatCard?.addEventListener("click", advance);
    cta?.addEventListener("click", advance);
}

/**
 * 顯示互動選項（章節二選一分岐）。
 *
 * C3：在過場的 CTA 區渲染 2 顆大按鈕（高對比、含幾何序號徽章、
 * 文字不超過 8 字）。點擊後顯示恐龍專屬回應，再結束過場。
 *
 * @param {HTMLElement} root 過場根節點
 * @param {Array<{ text: string, index: number }>} choices 選項
 * @param {(idx: number) => void} onChoose 選擇回呼
 * @returns {void}
 */
export function renderInkChoices(root, choices, onChoose) {
    const holder = root.querySelector("#story-ink-choices");
    if (!holder || !choices.length) return;

    holder.innerHTML = choices
        .slice(0, 2)
        .map((c, i) => {
            const label = String(c.text || "").slice(0, 12);
            return `<button class="ink-choice ink-choice--${i === 0 ? "a" : "b"}" type="button" data-ink-choice="${i}">
                <span class="ink-choice__badge" aria-hidden="true">${i + 1}</span>
                <span class="ink-choice__label">${escapeHtml(label)}</span>
            </button>`;
        })
        .join("");

    holder.querySelectorAll("[data-ink-choice]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            const idx = Number(/** @type {HTMLElement} */ (btn).dataset.inkChoice ?? 0);
            onChoose(idx);
        });
    });
}

/**
 * 隱藏互動選項。
 * @param {HTMLElement} root
 * @returns {void}
 */
export function hideInkChoices(root) {
    const holder = root.querySelector("#story-ink-choices");
    if (holder) holder.innerHTML = "";
}

/**
 * 隱藏過場。
 * @param {HTMLElement} root
 * @returns {void}
 */
export function hideStoryScene(root) {
    root.classList.add("hidden");
    root.innerHTML = "";
}

/**
 * 顯示信件（可列印）。
 *
 * F6：信件**必須是一個可以關上的過場**。
 *   - 「關上」按鈕確實觸發 `onClose`
 *   - P3：關閉鈕**一開始**即為可用的「關上」，不得卡在「正在說…」
 *   - **不得**用 `setTimeout` 猜測朗讀長度
 *
 * @param {HTMLElement} root
 * @param {string} letter
 * @param {string} [signature]
 * @param {() => void} [onClose]
 * @param {string} [title] 章節標題（雙語由呼叫端決定）
 * @returns {void}
 */
export function showLetter(root, letter, signature = "", onClose, title = "") {
    const en = (localStorage.getItem("mumu.locale") || "zh-TW") === "en-US";
    const closeLabel = en ? "Close" : "關上";

    // 內容型資料一律 escape（信件為長文字，必須完整顯示不得截斷）
    const safeTitle = escapeHtml(safeText(title));
    const safeLetter = escapeHtml(safeText(letter));
    const safeSignature = escapeHtml(safeText(signature));

    root.innerHTML = `
        <div class="letter-wrap">
            <article class="letter" id="print-letter">
                ${safeTitle ? `<h2 class="letter__title">${safeTitle}</h2>` : ""}
                <div class="letter__body">${safeLetter}</div>
                ${safeSignature ? `<div class="letter__signature">${safeSignature}</div>` : ""}
                <button class="level-btn letter__close" id="letter-close" type="button">
                    ${closeLabel}
                </button>
            </article>
        </div>
    `;
    root.classList.remove("hidden");

    const closeBtn = root.querySelector("#letter-close");

    // 朗讀（語音不可用時 speak() 自行降級為字幕提示並觸發 onEnd）
    speak(letter, {
        locale: en ? "en-US" : "zh-TW",
        onEnd: () => {
            if (closeBtn && closeBtn.textContent !== closeLabel) closeBtn.textContent = closeLabel;
        }
    });

    closeBtn?.addEventListener("click", () => {
        root.classList.add("hidden");
        onClose?.();
    });
}
