/**
 * 全域型別宣告（供 `tsc --noEmit` 檢查 `src/band/**`）。
 */

/** Electron 桌面橋接 API（純瀏覽器環境不存在）。 */
interface MumuDesktopBridge {
    /** 是否為 Electron 桌面外殼環境。 */
    isDesktop: boolean;
    /** 切換桌角窄條模式。 */
    setBarMode(enabled: boolean): Promise<unknown>;
    /** 切換視窗置頂。 */
    setAlwaysOnTop(enabled: boolean): Promise<unknown>;
    /** 切換滑鼠事件穿透（`forward` 讓穿透區仍能收到 move 事件）。 */
    setIgnoreMouseEvents(ignore: boolean, options?: { forward?: boolean }): Promise<unknown>;
    /** 以系統預設瀏覽器開啟外部連結。 */
    openExternal(url: string): Promise<unknown>;
    /** 回報指標所在區域（`"sky"` / `"interactive"`），主行程據此切換穿透。 */
    reportPointerRegion(region: string): void;
    /** Steam 是否可用。 */
    isSteamAvailable(): Promise<unknown>;
    /** 解鎖 Steam 成就。 */
    unlockAchievement(id: string): Promise<unknown>;
    /** 設定 Steam Rich Presence。 */
    setRichPresence(key: string, value: string): Promise<unknown>;
    /** 寫入 Steam Cloud。 */
    saveCloud(filename: string, payload: string): Promise<unknown>;
    /** 讀取 Steam Cloud。 */
    loadCloud(filename: string): Promise<unknown>;
    /** 訂閱主行程音樂切換事件，回傳取消訂閱函式。 */
    onMusicToggle(callback: (payload: unknown) => void): () => void;
}

interface Window {
    mumuDesktop?: MumuDesktopBridge;
    bandApp?: any;
    __mumuGame?: any;
}
