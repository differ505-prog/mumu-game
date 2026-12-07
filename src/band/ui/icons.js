/**
 * 內建 SVG 圖示（零 Unicode Emoji、零外部素材）。
 *
 * 所有圖示皆為純路徑，與 `docs/DESIGN_SYSTEM.md` §3 的「乾淨 SVG」要求一致。
 */

/**
 * 建立 SVG 元素。
 * @param {string} viewBox
 * @param {string} inner
 * @param {string} [extraClass]
 * @returns {string}
 */
function svg(viewBox, inner, extraClass) {
    return (
        '<svg class="band-btn__icon ' + (extraClass || "") + '" viewBox="' + viewBox +
        '" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        inner +
        "</svg>"
    );
}

/** 播放圖示。 */
export const ICON_PLAY = svg("0 0 24 24", '<path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor"/>');

/** 暫停圖示。 */
export const ICON_PAUSE = svg("0 0 24 24", '<path d="M7 5h3.5v14H7V5zm6.5 0H17v14h-3.5V5z" fill="currentColor"/>');

/** 隨機圖示。 */
export const ICON_SHUFFLE = svg(
    "0 0 24 24",
    '<path d="M17 4l4 3.5L17 11V8h-2.2c-1.6 0-2.6 1-3.6 2.4l-1.2 1.7-1.3-1.8C9.7 8.5 8.2 7 6 7H3v2h3c1.6 0 2.6 1 3.6 2.4l6 8.4c1 1.4 2 2.4 3.6 2.4H17v-3l4 3.5L17 21v-3h-2.8c-1.6 0-2.6-1-3.6-2.4l-1.2-1.7 1.3-1.8C9.7 12.9 10.9 14 13 14h4v-3l-4 3.5V17h-4c-1.8 0-3.2-.9-4.2-2.3l-6-8.4C6 4.9 4.8 4 3 4H1v2h2c1.6 0 2.6 1 3.6 2.4l1.2 1.7L9.5 8.3C10.5 6.9 11.9 6 13.6 6H17V4z" fill="currentColor"/>'
);

/** 清空圖示。 */
export const ICON_CLEAR = svg(
    "0 0 24 24",
    '<path d="M6 7h12l-1 13H7L6 7zm3-3h6l1 2H8l1-2z" fill="currentColor"/>'
);

/** 分享圖示。 */
export const ICON_SHARE = svg(
    "0 0 24 24",
    '<path d="M18 16a3 3 0 00-2.2 1l-6.4-3.5a3 3 0 000-1.5L15.8 8.5a3 3 0 10-1-2c0 .17.02.33.05.49L8.4 10.6a3 3 0 100 2.8l6.45 3.6A3 3 0 1018 16z" fill="currentColor"/>'
);

/** 底條模式圖示。 */
export const ICON_BAR = svg(
    "0 0 24 24",
    '<path d="M3 5h18v4H3V5zm0 6h18v8H3v-8z" fill="currentColor" opacity="0.9"/>'
);

/** 圖鑑圖示。 */
export const ICON_CODEX = svg(
    "0 0 24 24",
    '<path d="M5 4h6a3 3 0 013 3v13a2.5 2.5 0 00-2.5-2.5H5V4zm14 0h-6a3 3 0 00-3 3v13a2.5 2.5 0 012.5-2.5H19V4z" fill="currentColor"/>'
);

/** 設定圖示。 */
export const ICON_SETTINGS = svg(
    "0 0 24 24",
    '<path d="M12 8a4 4 0 100 8 4 4 0 000-8zm9.4 4a7.6 7.6 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 00-2-1.2L16.5 3h-4l-.4 2.6a7.4 7.4 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 000 2.4l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 002 1.2l.4 2.6h4l.4-2.6a7.4 7.4 0 002-1.2l2.4 1 2-3.4-2-1.6c.06-.4.1-.8.1-1.2z" fill="currentColor"/>'
);

/** 展開圖示。 */
export const ICON_EXPAND = svg("0 0 24 24", '<path d="M12 4l6 6-1.4 1.4L13 7.8V16h-2V7.8L7.4 11.4 6 10l6-6z" fill="currentColor"/>');

/** 收合圖示。 */
export const ICON_COLLAPSE = svg("0 0 24 24", '<path d="M12 20l-6-6 1.4-1.4L11 16.2V8h2v8.2l3.6-3.6L18 14l-6 6z" fill="currentColor"/>');

/** 流星圖示（召喚流星抓拍）。 */
export const ICON_STAR = svg(
    "0 0 24 24",
    '<path d="M12 2.6l2.35 6.05L20.4 11l-6.05 2.35L12 19.4l-2.35-6.05L3.6 11l6.05-2.35L12 2.6z" fill="currentColor"/>' +
        '<path d="M18.5 16l.95 2.05 2.05.95-2.05.95-.95 2.05-.95-2.05-2.05-.95 2.05-.95.95-2.05z" fill="currentColor" opacity="0.8"/>'
);

/** 恐龍頭像（統一 SVG 頭像）。 */
export const ICON_DINO = svg(
    "0 0 64 64",
    '<path d="M14 40c0-9 7-16 16-16 4 0 8 2 11 4 3-3 7-5 11-5v10c-3 0-6 1-8 3 2 2 3 4 3 7 0 9-7 15-17 15S14 49 14 40z" fill="currentColor" opacity="0.9"/>' +
        '<circle cx="27" cy="36" r="3" fill="#2d1e15"/><circle cx="40" cy="36" r="3" fill="#2d1e15"/>'
);
