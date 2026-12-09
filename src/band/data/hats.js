/**
 * 6 款恐龍變裝帽資料表（純圖案、零文字）。
 *
 * 每頂帽子皆提供 `id`（唯一鍵）、`primary`（主色）、`accent`（點綴色），
 * 以及 `labelKey`（僅供螢幕閱讀器 `aria-label`，絕不在遊戲主畫面顯示）。
 */

/**
 * 帽子定義。
 * @type {ReadonlyArray<{ id: string, primary: number, accent: number, labelKey: string }>}
 */
export const HATS = Object.freeze([
    Object.freeze({ id: "crown", primary: 0xffd166, accent: 0xfff3b0, labelKey: "hat.crown" }),
    Object.freeze({ id: "party", primary: 0xff7b72, accent: 0xffd166, labelKey: "hat.party" }),
    Object.freeze({ id: "star-band", primary: 0x38bdf8, accent: 0xfff3b0, labelKey: "hat.starBand" }),
    Object.freeze({ id: "sunglasses", primary: 0x2d3b55, accent: 0x8be9fd, labelKey: "hat.sunglasses" }),
    Object.freeze({ id: "santa", primary: 0xff7b72, accent: 0xfffaf0, labelKey: "hat.santa" }),
    Object.freeze({ id: "flower", primary: 0xc084fc, accent: 0x4ade80, labelKey: "hat.flower" })
]);

/**
 * 依 id 取得帽子；未知 id 回傳 `null`。
 * @param {string} id
 * @returns {{ id: string, primary: number, accent: number, labelKey: string }|null}
 */
export function getHatById(id) {
    return HATS.find((h) => h.id === id) || null;
}
