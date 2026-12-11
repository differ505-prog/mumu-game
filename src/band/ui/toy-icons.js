/**
 * 玩具風純 SVG 圖示庫（零 Unicode Emoji、零外部素材、零文字）。
 *
 * 每個圖示皆回傳完整 `<svg>` 字串，尺寸由 CSS 控制（預設填滿 68px 圓球）。
 * 圖示只負責造型；顏色由呼叫端以參數帶入。
 */

/**
 * 包裝 SVG。
 * @param {string} inner 內部圖形
 * @returns {string}
 */
function wrap(inner) {
    return '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + inner + "</svg>";
}

/**
 * 16 進位色碼轉 CSS。
 * @param {number} hex
 * @returns {string}
 */
export function hexToCss(hex) {
    const n = Number(hex);
    if (!Number.isFinite(n)) return "#ffd166";
    return "#" + (n & 0xffffff).toString(16).padStart(6, "0");
}

/** 成就獎盃（Zero-Text 通知徽章用）。 */
export const TOY_ICON_TROPHY = wrap(
    '<path d="M15 10h18v10a9 9 0 01-18 0z" fill="#ffd166" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M15 14H9v4a7 7 0 007 7M33 14h6v4a7 7 0 01-7 7" fill="none" stroke="#2d1e15" stroke-width="2.5" stroke-linecap="round"/>' +
    '<rect x="21" y="27" width="6" height="7" fill="#ff9f45" stroke="#2d1e15" stroke-width="2.5"/>' +
    '<rect x="15" y="34" width="18" height="5" rx="2" fill="#8c4a2f" stroke="#2d1e15" stroke-width="2.5"/>' +
    '<path d="M24 13l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#fff3b0"/>'
);

/** 播放（三角形）。 */
export const TOY_ICON_PLAY = wrap('<path d="M18 13l18 11-18 11z" fill="#3b2a10"/>');

/** 暫停（雙長條）。 */
export const TOY_ICON_PAUSE = wrap('<rect x="15" y="13" width="6" height="22" rx="2" fill="#3b2a10"/><rect x="27" y="13" width="6" height="22" rx="2" fill="#3b2a10"/>');

/** 彩點骰子。 */
export const TOY_ICON_DICE = wrap(
    '<rect x="10" y="10" width="28" height="28" rx="8" fill="#fff9ed" stroke="#2d1e15" stroke-width="3"/>' +
    '<circle cx="18" cy="18" r="3" fill="#ff7b72"/><circle cx="30" cy="18" r="3" fill="#38bdf8"/>' +
    '<circle cx="24" cy="24" r="3" fill="#ffd166"/><circle cx="18" cy="30" r="3" fill="#4ade80"/>' +
    '<circle cx="30" cy="30" r="3" fill="#c084fc"/>'
);

/** 皇冠（切換帽子）。 */
export const TOY_ICON_CROWN = wrap(
    '<path d="M10 32l-2-16 8 6 8-10 8 10 8-6-2 16z" fill="#ffd166" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="22" r="3" fill="#ff7b72"/>'
);

/** 貼紙冊（書本 + 星星）。 */
export const TOY_ICON_STICKER_BOOK = wrap(
    '<rect x="11" y="9" width="24" height="30" rx="4" fill="#fff9ed" stroke="#2d1e15" stroke-width="3"/>' +
    '<path d="M11 15h8v24l-8-4z" fill="#ffd166"/>' +
    '<path d="M26 16l2 5 5 .5-4 3.5 1.3 5-4.3-2.8-4.3 2.8 1.3-5-4-3.5 5-.5z" fill="#ff9f45"/>'
);

/** 流星雨（發光星星 + 尾）。 */
export const TOY_ICON_METEOR = wrap(
    '<path d="M30 12l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd166" stroke="#2d1e15" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 34L22 24M8 30l6-6" stroke="#fff3b0" stroke-width="3" stroke-linecap="round"/>'
);

/** 世界球（小星球）。 */
export const TOY_ICON_WORLD = wrap(
    '<circle cx="24" cy="24" r="14" fill="#38bdf8" stroke="#2d1e15" stroke-width="3"/>' +
    '<path d="M12 20c6 3 12-4 18-1 2 1 4 3 5 5-2 8-9 13-17 11C12 33 9 27 12 20z" fill="#4ade80"/>'
);

/** 天氣球（雲 + 雪花）。 */
export const TOY_ICON_WEATHER = wrap(
    '<path d="M15 24a7 7 0 0113-3 6 6 0 11-1 12H16a6 6 0 01-1-9z" fill="#ffffff" stroke="#2d1e15" stroke-width="3"/>' +
    '<path d="M19 34v6M15 37l8 0M26 34v6M22 37h8" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round"/>'
);

/** 營火。 */
export const TOY_ICON_CAMPFIRE = wrap(
    '<path d="M24 10c6 8 6 12 3 16 4-1 5-4 5-7 4 5 3 14-8 17-11-3-12-12-8-17 0 3 1 6 5 7-3-4-3-8 3-16z" fill="#ff9f45" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M24 26c3 3 2 7-1 8-3-1-4-5-1-8z" fill="#ffd166"/>' +
    '<path d="M12 38l24-4M12 34l24 4" stroke="#8c4a2f" stroke-width="4" stroke-linecap="round"/>'
);

/**
 * 恐龍小頭像（彩色球用）。
 * @param {number} primary
 * @param {number} secondary
 * @param {number} accent
 * @returns {string}
 */
export function toyDinoIcon(primary, secondary, accent) {
    return wrap(
        '<path d="M11 31c0-7 5-12 12-12 3 0 6 1 8 3 2-2 5-3 8-3v7c-2 0-4 1-5 2 1 2 2 3 2 5 0 7-5 11-12 11S11 38 11 31z" fill="' + hexToCss(primary) + '" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<circle cx="20" cy="28" r="2.6" fill="#2d1e15"/><circle cx="30" cy="28" r="2.6" fill="#2d1e15"/>' +
        '<ellipse cx="25" cy="34" rx="6" ry="4" fill="' + hexToCss(secondary) + '"/>' +
        '<path d="M37 20l4 3-4 3z" fill="' + hexToCss(accent) + '"/>'
    );
}

/**
 * 恐龍球完整圖示：依 `bodyType` 畫差異剪影，右下角疊加樂器徽章。
 * @param {any} dino 恐龍資料（含 bodyType／instrument／role／palette）
 * @returns {string}
 */
export function toyDinoBallIcon(dino) {
    const p = hexToCss(dino.palette.primary);
    const s = hexToCss(dino.palette.secondary);
    const a = hexToCss(dino.palette.accent);
    const body = dino.bodyType;
    const ink = 'stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"';
    let shape;
    if (body === "triceratops") {
        shape = '<path d="M13 32c0-8 6-13 13-13 6 0 11 4 12 10l-4-2-1 5c-2 5-7 8-13 8-4 0-7-3-7-8z" fill="' + p + '" ' + ink + '/>' +
            '<path d="M36 17l5-6 1 8z" fill="' + a + '" ' + ink + '/><path d="M29 18l3-7 3 7z" fill="' + s + '" ' + ink + '/>' +
            '<circle cx="24" cy="29" r="2.4" fill="#2d1e15"/>';
    } else if (body === "stego") {
        shape = '<path d="M11 33c0-8 6-13 13-13 4 0 7 1 10 3l8-3-3 8c1 2 1 4 1 5 0 6-6 9-13 9s-16-3-16-9z" fill="' + p + '" ' + ink + '/>' +
            '<path d="M17 21l3-7 4 6 4-7 4 7 4-6 2 8z" fill="' + a + '" ' + ink + '/>' +
            '<circle cx="22" cy="29" r="2.4" fill="#2d1e15"/>';
    } else if (body === "ptera") {
        shape = '<path d="M24 22c-2-5-8-8-14-7 3 4 3 8 6 11 2 2 5 3 8 2z" fill="' + s + '" ' + ink + '/>' +
            '<path d="M24 22c2-5 8-8 14-7-3 4-3 8-6 11-2 2-5 3-8 2z" fill="' + s + '" ' + ink + '/>' +
            '<ellipse cx="24" cy="27" rx="8" ry="9" fill="' + p + '" ' + ink + '/>' +
            '<path d="M32 24l7 2-7 3z" fill="' + a + '" ' + ink + '/><circle cx="22" cy="25" r="2.2" fill="#2d1e15"/>';
    } else if (body === "brachio") {
        shape = '<path d="M12 35c0-6 5-10 11-10l6-14c1-2 4-2 4 0l-4 15c4 1 7 4 7 9z" fill="' + p + '" ' + ink + '/>' +
            '<circle cx="30" cy="12" r="4.5" fill="' + p + '" ' + ink + '/><circle cx="31" cy="11" r="1.8" fill="#2d1e15"/>' +
            '<ellipse cx="20" cy="34" rx="10" ry="4" fill="' + s + '"/>';
    } else if (body === "mushroom") {
        shape = '<path d="M12 26c0-8 5-13 12-13s12 5 12 13z" fill="' + a + '" ' + ink + '/>' +
            '<rect x="19" y="26" width="10" height="11" rx="4" fill="' + p + '" ' + ink + '/>' +
            '<circle cx="19" cy="20" r="2" fill="#fffaf0"/><circle cx="28" cy="18" r="2.4" fill="#fffaf0"/>';
    } else if (body === "cloud") {
        shape = '<path d="M11 30a5 5 0 015-8 7 7 0 0113-2 6 6 0 018 6 5 5 0 01-2 9z" fill="' + p + '" ' + ink + '/>' +
            '<circle cx="20" cy="27" r="2.2" fill="#2d1e15"/><circle cx="28" cy="27" r="2.2" fill="#2d1e15"/>' +
            '<path d="M22 31c1 1 3 1 4 0" fill="none" stroke="#2d1e15" stroke-width="2" stroke-linecap="round"/>';
    } else if (body === "penguin" || body === "seal") {
        shape = '<ellipse cx="24" cy="28" rx="11" ry="12" fill="' + p + '" ' + ink + '/>' +
            '<ellipse cx="24" cy="31" rx="6" ry="8" fill="#fffaf0"/>' +
            '<circle cx="20" cy="23" r="2.2" fill="#2d1e15"/><circle cx="28" cy="23" r="2.2" fill="#2d1e15"/>' +
            '<path d="M21 26h6l-3 4z" fill="' + a + '"/>';
    } else if (body === "rex") {
        shape = '<path d="M11 33c0-8 6-13 13-13 4 0 7 1 9 3l6-4-2 8c1 2 1 4 1 5 0 6-6 9-13 9s-14-2-14-8z" fill="' + p + '" ' + ink + '/>' +
            '<path d="M17 28h12M22 24v8" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/>' +
            '<circle cx="21" cy="26" r="2.2" fill="#2d1e15"/>';
    } else {
        // mumu：圓潤小恐龍
        shape = '<path d="M11 31c0-7 5-12 12-12 3 0 6 1 8 3 2-2 5-3 8-3v7c-2 0-4 1-5 2 1 2 2 3 2 5 0 7-5 11-12 11S11 38 11 31z" fill="' + p + '" ' + ink + '/>' +
            '<circle cx="20" cy="28" r="2.6" fill="#2d1e15"/><circle cx="30" cy="28" r="2.6" fill="#2d1e15"/>' +
            '<ellipse cx="25" cy="34" rx="6" ry="4" fill="' + s + '"/><path d="M37 20l4 3-4 3z" fill="' + a + '"/>';
    }
    const badge = instrumentBadge(dino.instrument);
    return wrap(shape + badge);
}

/**
 * 右下角樂器徽章（高對比圓形底＋樂器圖示）。
 * @param {string} instrument
 * @returns {string}
 */
function instrumentBadge(instrument) {
    const cx = 36, cy = 36, r = 10;
    let icon;
    if (instrument === "wood-drum") icon = '<ellipse cx="36" cy="33" rx="5" ry="2.2" fill="#fff9ed"/><path d="M31 33v4c0 1 2 2 5 2s5-1 5-2v-4" fill="#ff7b72"/>';
    else if (instrument === "soft-bass") icon = '<circle cx="36" cy="34" r="4" fill="#4ade80"/><rect x="35" y="37" width="2" height="6" fill="#2d1e15"/>';
    else if (instrument === "harp") icon = '<path d="M32 40c0-6 4-8 8-8" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/><path d="M34 40v-5M37 40v-6" stroke="#bae6fd" stroke-width="1.5"/>';
    else if (instrument === "music_box") icon = '<path d="M36 31l1.4 3 3 .4-2.2 2 .6 3-2.8-1.6-2.8 1.6.6-3-2.2-2 3-.4z" fill="#c084fc"/>';
    else icon = '<rect x="32" y="33" width="9" height="3" rx="1.2" fill="#ffd166"/><rect x="33" y="36" width="7" height="3" rx="1.2" fill="#ff9f45"/>';
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fff9ed" stroke="#2d1e15" stroke-width="2"/>' + icon;
}

/**
 * 帽子圓球圖示。
 * @param {string} id 帽子 id
 * @param {number} primary
 * @param {number} accent
 * @returns {string}
 */
/**
 * 世界球圖示：依生態主題顯示不同場景。
 * @param {string} themeId
 * @returns {string}
 */
export function toyWorldIcon(themeId) {
    if (themeId === "dino-valley") {
        return wrap('<circle cx="24" cy="24" r="16" fill="#d8e6c4" stroke="#2d1e15" stroke-width="3"/><path d="M17 32l7-16 7 16z" fill="#4a9d5f" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/><rect x="22" y="28" width="4" height="6" rx="1.5" fill="#8c4a2f"/>');
    }
    if (themeId === "crystal-bay") {
        return wrap('<circle cx="24" cy="24" r="16" fill="#d9f2ff" stroke="#2d1e15" stroke-width="3"/><path d="M24 10l6 10-6 16-6-16z" fill="#bae6fd" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 20h12" stroke="#c084fc" stroke-width="2.5"/>');
    }
    return wrap('<circle cx="24" cy="24" r="16" fill="#e8f1fb" stroke="#2d1e15" stroke-width="3"/><path d="M13 30l11-9 11 9v5H13z" fill="#ffd166" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/><path d="M9 30l15-11 15 11" fill="none" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/><rect x="21" y="27" width="6" height="8" rx="2" fill="#c084fc"/>');
}

/**
 * 天氣球圖示。
 * @param {string} weatherId
 * @returns {string}
 */
export function toyWeatherIcon(weatherId) {
    if (weatherId === "aurora") {
        return wrap('<circle cx="24" cy="24" r="16" fill="#102046" stroke="#2d1e15" stroke-width="3"/><path d="M11 22c6-7 18-7 26 0" fill="none" stroke="#7dd3fc" stroke-width="4" stroke-linecap="round"/><path d="M12 28c6-5 18-5 24 0" fill="none" stroke="#c084fc" stroke-width="3" stroke-linecap="round"/><circle cx="15" cy="15" r="1.6" fill="#fff"/>');
    }
    if (weatherId === "starfall") {
        return wrap('<circle cx="24" cy="24" r="16" fill="#1b2550" stroke="#2d1e15" stroke-width="3"/><path d="M31 11l2.4 5.2 5.2 2.4-5.2 2.4L31 26l-2.4-5-5.2-2.4 5.2-2.4z" fill="#fff3b0"/><path d="M12 32l12-9M14 37l10-7" stroke="#ffd166" stroke-width="2.5" stroke-linecap="round"/>');
    }
    return wrap('<circle cx="24" cy="24" r="16" fill="#e8f1fb" stroke="#2d1e15" stroke-width="3"/><path d="M24 10v28M12 24h24M16 16l16 16M32 16L16 32" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="24" r="4" fill="#ffffff" stroke="#2d1e15" stroke-width="2"/>');
}

/**
 * 營地道具球圖示。
 * @param {string} propId
 * @returns {string}
 */
export function toyPropIcon(propId) {
    if (propId === "star-tree") {
        return wrap('<rect x="22" y="32" width="4" height="8" fill="#8c4a2f"/><path d="M24 8l9 14h-5l7 10H13l7-10h-5z" fill="#4ade80" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 15l1.6 3.4 3.4.4-2.5 2.4.7 3.4-3.2-1.8-3.2 1.8.7-3.4-2.5-2.4 3.4-.4z" fill="#ffd166"/>');
    }
    if (propId === "dino-egg") {
        return wrap('<path d="M24 8c8 0 13 11 13 19a13 13 0 01-26 0c0-8 5-19 13-19z" fill="#fff0c2" stroke="#2d1e15" stroke-width="3"/><path d="M18 24l4 3-3 4 5 2-3 4 6 2" fill="none" stroke="#ff9f45" stroke-width="2.5" stroke-linecap="round"/>');
    }
    if (propId === "lantern") {
        return wrap('<path d="M17 16h14v4H17z" fill="#8c4a2f"/><rect x="14" y="20" width="20" height="18" rx="6" fill="#ffd166" stroke="#2d1e15" stroke-width="3"/><path d="M24 24v10M20 24v10M28 24v10" stroke="#fff3b0" stroke-width="2"/><path d="M21 12h6" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/>');
    }
    return wrap('<path d="M24 10c6 8 6 12 3 16 4-1 5-4 5-7 4 5 3 14-8 17-11-3-12-12-8-17 0 3 1 6 5 7-3-4-3-8 3-16z" fill="#ff9f45" stroke="#2d1e15" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 26c3 3 2 7-1 8-3-1-4-5-1-8z" fill="#ffd166"/>');
}

/**
 * 聲部小圖章（樂器造型）。
 * @param {string} role
 * @returns {string}
 */
export function toyRoleIcon(role) {
    if (role === "beat") {
        return wrap('<ellipse cx="24" cy="18" rx="12" ry="5" fill="#fff9ed" stroke="#2d1e15" stroke-width="2.5"/><path d="M12 18v9c0 3 5 5 12 5s12-2 12-5v-9" fill="#ff7b72" stroke="#2d1e15" stroke-width="2.5"/><path d="M15 14l6-8M33 14l-6-8" stroke="#2d1e15" stroke-width="2.5" stroke-linecap="round"/>');
    }
    if (role === "bass") {
        return wrap('<circle cx="24" cy="20" r="9" fill="#4ade80" stroke="#2d1e15" stroke-width="3"/><rect x="22" y="27" width="4" height="13" fill="#2d1e15"/><circle cx="24" cy="18" r="2.4" fill="#2d1e15"/>');
    }
    if (role === "harmony") {
        return wrap('<path d="M13 36c-3-10 4-20 11-24M35 36c3-10-4-20-11-24" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/><path d="M17 36c-1-8 3-14 7-18M31 36c1-8-3-14-7-18" fill="none" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>');
    }
    if (role === "sparkle") {
        return wrap('<path d="M24 10l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#c084fc" stroke="#2d1e15" stroke-width="2" stroke-linejoin="round"/><path d="M24 32v6" stroke="#2d1e15" stroke-width="3" stroke-linecap="round"/>');
    }
    return wrap('<rect x="10" y="14" width="28" height="8" rx="3" fill="#ffd166" stroke="#2d1e15" stroke-width="2.5"/><rect x="13" y="24" width="22" height="7" rx="3" fill="#ff9f45" stroke="#2d1e15" stroke-width="2.5"/><rect x="16" y="33" width="16" height="6" rx="3" fill="#ff7b72" stroke="#2d1e15" stroke-width="2.5"/>');
}

export function toyHatIcon(id, primary, accent) {
    const p = hexToCss(primary);
    const a = hexToCss(accent);
    if (id === "crown") {
        return wrap('<path d="M10 34l-2-16 8 6 8-10 8 10 8-6-2 16z" fill="' + p + '" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="24" r="3" fill="' + a + '"/>');
    }
    if (id === "party") {
        return wrap('<path d="M16 36L24 10l8 26z" fill="' + p + '" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="10" r="4" fill="' + a + '"/>');
    }
    if (id === "star-band") {
        return wrap('<path d="M10 30a14 14 0 0128 0" fill="none" stroke="' + p + '" stroke-width="5"/><path d="M24 12l2.4 5 5.4.6-4 3.6 1.2 5.2-5-2.8-5 2.8 1.2-5.2-4-3.6 5.4-.6z" fill="' + a + '"/>');
    }
    if (id === "sunglasses") {
        return wrap('<rect x="8" y="20" width="13" height="9" rx="4" fill="' + p + '"/><rect x="27" y="20" width="13" height="9" rx="4" fill="' + p + '"/><rect x="20" y="22" width="8" height="3" fill="' + p + '"/><path d="M11 22h3M30 22h3" stroke="' + a + '" stroke-width="2"/>');
    }
    if (id === "santa") {
        return wrap('<path d="M12 36l16-24 10 24z" fill="' + p + '" stroke="#2d1e15" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="12" r="4.5" fill="' + a + '"/><rect x="10" y="33" width="28" height="6" rx="3" fill="' + a + '"/>');
    }
    return wrap('<rect x="22" y="26" width="4" height="12" fill="' + a + '"/><circle cx="24" cy="18" r="5" fill="' + p + '"/><circle cx="18" cy="14" r="5" fill="' + p + '"/><circle cx="30" cy="14" r="5" fill="' + p + '"/><circle cx="24" cy="11" r="5" fill="' + p + '"/><circle cx="24" cy="18" r="4" fill="#ffd166"/>');
}
