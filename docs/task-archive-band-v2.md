# 木木的桌角恐龍合奏團（Mumu's Star-Song Band）— Steam 熱銷級原子施工表 (`./task.md`)

## 📊 【上市產品成熟度驗收儀表板】
- **當前輪次**：Round 2 修正已推送（commit `1bc8178`），待實機 `?v=band2` 截圖目視最終簽核
- **最新總分**：**自動化檢查全過（96 / 96），待實機截圖目視給分**（目標 `>= 9.0 / 10.0` 且所有維度 `>= 1.7`）
- **實機 `?v=band1` 揪出並已於 `1bc8178` 修復的問題**：
  1. `src/styles/band.css` `.band-error { display: flex }` 蓋掉 `[hidden]` 導致錯誤卡誤遮全螢幕 → 已補 `[hidden] { display: none !important; }`。
  2. 多層 `backdrop-filter: blur()` 壓在 WebGL 上導致瀏覽器渲染進程卡死 → 已移除改用純淨半透明玻璃，並節流 `spawnEggProgress` 重繪。
  3. `StageScene.groundY()` 過低使恐龍被 `BandDock` 遮住 → 已抬高至 `h - max(255, h * 0.36)` 並收緊 `BandDock` 高度。
  4. `bamboo-beat`（竹節鼓）與 `moss-bass`（苔苔）缺翻譯 Key → 已於 4 語系補齊並納入 `verify-band-release.mjs` 紅線。
- **目標定位**：**選項 D（目標 9.1 / 10.0）**——桌面底部伴遊 × 即時多軌 Lo-Fi 混音 × 食譜收集式恐龍音樂箱庭（對標《Rusty's Retirement》×《Spirit City》×《Incredibox》）
- **核心設計規範**：必須嚴格遵守 `./docs/DESIGN_SYSTEM.md`
- **舊版封存紀錄**：`./docs/task-archive-phaser-v1.md`
- **總施工量**：6 個階段、共 **24 個原子步驟**（建議每輪讓低階模型依序執行 **1–2 個步驟**，通過驗收指令後立刻打勾 `[x]` 再進下一步）


### ✅ 最新自動驗收摘要（2026-12-09）
| 驗收閘門 | 指令 | 結果 |
|---|---|---|
| 型別 + Lint + 潔淨度 | `npm run check` | **0 errors / 0 warnings**（tsc --noEmit ✅、ESLint 9 ✅、sweep 124 檔 ✅）|
| 音訊引擎單元測試 | `node tools/test-band-audio.mjs` | **21 passed / 0 failed**（排隊對拍、Solo/Mute、Shuffle 聲部平衡、BPM 夾緊、資料完整性）|
| UI 層煙霧測試（jsdom） | `node tools/test-band-ui.mjs` | **46 passed / 0 failed**（Dock / 環境抽屜 / 圖鑑 / 番茄鐘 / 成就卡 / RWD & 無障礙 / 窄條穿透 IPC 契約）|
| 上市紅線自動驗收 | `node tools/verify-band-release.mjs` | **29 通過 / 0 失敗**（7 條紅線全數 PASS）|
| Electron 語法檢查 | `node --check electron/main.cjs electron/preload.cjs electron/steam.cjs` | **全部通過** |

**2026-12-09 接續核對**：24 項步驟皆為 `[?]`，無待實作或退回項目；`tools/_probe.js` 已不存在。移除語系來源重複的 `starCatch.hint`，重新產生 237 keys × 4 語系後，`npm run check && npm run test:band` 再次全過（96/96）；Electron 三檔逐一語法檢查通過。三種比例截圖、完整實機操作與 Electron 原生互動仍待驗收，本輪未執行 commit/push。

**本輪新增／修改檔案**
- 新增：`electron/preload.cjs`、`electron/steam.cjs`、`src/band/platform/steam-bridge.js`、`src/band/data/achievements.js`（30 項）、`src/band/systems/achievement-tracker.js`、`src/band/data/demo-mode.js`、`electron-builder.yml`、`docs/STEAM_LAUNCH_CHECKLIST.md`、`tools/verify-band-release.mjs`、`tools/test-band-ui.mjs`
- 修改：`package.json`（新增 `test:band` / `desktop` / `pack:mac` / `pack:win` / `pack:linux` / `gen:locales`）、`src/band/globals.d.ts`（桌面橋接 API 完整型別）、`src/band/scenes/StageScene.js`（補上天空區滑鼠穿透回報）、`eslint.config.js`（新增 `electron/**/*.cjs` CommonJS 規則）、`service-worker.js`（`mumu-band-v1` 預快取清單對齊）、`index.html`（對齊 `band.css` class 命名與 meta）、`src/styles/band.css`（補齊錯誤卡 / 離線提示 / 頁尾 / Demo 引導卡樣式）、`src/band/main.js`（成就追蹤器 + Steam 橋接串接）、`src/band/ui/BandDock.js`（修正聲部篩選膠囊未掛載缺陷 + 成就統計）、`src/band/ui/EnvironmentPanel.js`（Demo 鎖定 + 語系寫入存檔 + 成就統計）、`src/band/ui/PomodoroWidget.js`、`src/band/systems/gameplay-wiring.js`

**Round 1.1 補充修正（背景 subagent 完成後對帳）**
- 對帳結果：背景 subagent 的 `electron/preload.cjs` 寫入未落地於磁碟（磁碟仍為主 agent 版本），因此無檔案衝突；主 agent 版本 API 涵蓋率更完整（多出 `isSteamAvailable` / `reportPointerRegion` / `onMusicToggle`）。
- 修補真實缺陷：Step 5.1 要求「前景滑鼠滑過透明天空時開啟 `setIgnoreMouseEvents(true, { forward: true })`」——原本 `main.cjs` 已註冊 `pointer-region` handler、preload 已暴露 API，但**渲染端完全沒有呼叫端**，天空穿透實際上從未生效。
- 補上 `StageScene.onPointerMove` / `onPointerOut`：以席位熱區、道具熱區與恐龍 44px 半徑判定「天空 vs 可互動」，指標離開畫布（移到底部 DOM 工具列）時立即恢復可點擊。
- 新增回歸測試 9 項：主行程↔preload↔場景三段 IPC channel 逐一對齊（零孤兒、零未用），`steam-bridge` 依賴的桌面 API 全數由 preload 提供。

**Round 2 待辦（總監實機目視）**
1. 三種視窗比例實機截圖：`1280x720` 全視窗 / `1280x280` 桌角窄條 / `390x844` 手機預覽（零裁切、零重疊、零 404、零 Console 報錯）。
2. 完整核心迴圈操作：拖曳 6 隻不同聲部恐龍對拍合奏 → 切換 3 生態與 3 軌白噪音 → 番茄鐘與流星抓拍 → 食譜孵化新恐龍 → 圖鑑與 4 語系切換 → 產生並重新匯入合奏分享碼。
3. Electron 桌角窄條模式實機：置頂、天空區滑鼠穿透、系統匣選單、Tray 暫停音樂。
4. Demo 模式（`?demo=1`）驗證願望清單引導卡與鎖定行為。

---

## 🤖 低階模型按表操課鐵律（執行每一步前必讀）
1. **嚴格單步推進**：每次只處理最前面尚未打勾 `[ ]` 的步驟；嚴禁跳步、嚴禁偷改其他步驟已定義好的檔名與匯出函式名稱。
2. **介面契約零偏差**：本文件每個步驟標註的 **匯出符號（Exports）與資料欄位** 為強契約，後續步驟會直接 `import`，必須逐字一致。
3. **Phaser 3 與音訊三大防雷**：
   - `Phaser.GameObjects.Container` 內所有子元件必用**相對座標 `(0, 0)`**（禁止傳世界座標 `(x, y)`）。
   - Phaser `Text` 字型必寫 `font: "700 20px ..."`（禁止把簡寫塞進 `fontFamily`）。
   - 固定在視窗上的 Phaser HUD 必加 `.setScrollFactor(0)`；Web Audio 必於首次使用者互動時 `ctx.resume()`。
4. **潔淨代碼紅線**：
   - 嚴禁使用 Unicode Emoji 作為遊戲 UI 圖示（全部改用 SVG 或 Phaser `Graphics`）。
   - 嚴禁在 `src/` 留下 `console.log`、`TODO`、`Lorem ipsum` 或未處理的 `Promise` 拒絕。
   - 嚴禁啟動、掃描或關閉任何本地伺服器 Port（尤其是 `:8787`）。
5. **強制驗收閘門**：每個步驟寫完後，**必須執行該步驟指定的驗收指令**，全部通過（0 errors / 0 warnings）才更新狀態（於 Cursor `/ux-review` 閉環標記 `[?]` 等待驗收；若獨立按表操課則標記 `[x]`）。

---

## Phase 1｜專案地基與資料契約（Steps 1.1 – 1.4）

- [?] **Step 1.1 — 建立核心設定、調性、生態與營地常數**
  - **目標檔案**：`[新增] src/band/data/config.js`
  - **匯出契約**：`BPM_DEFAULT`（`90`）、`BPM_MIN`（`75`）、`BPM_MAX`（`110`）、`STEPS_PER_BAR`（`4`）、`BARS_PER_LOOP`（`4`）、`TOTAL_STEPS`（`16`）、`STAGE_SLOTS`（`6`）、`SCALE_NOTES`（`["C5","D5","E5","G5","A5","C6"]`）、`BASS_NOTES`（`["C3","D3","E3","G3","A3"]`）、`ROLE_COLORS`（5 聲部色碼，對齊 `docs/DESIGN_SYSTEM.md`）、`THEMES`（3 生態：`snow-night`、`dino-valley`、`crystal-bay`，各含背景圖路徑 `assets/scenes/{christmas,valley,ice-age}.webp` 與配色）、`WEATHERS`（`snow`、`aurora`、`starfall`）、`PROPS`（`campfire`、`star-tree`、`dino-egg`、`lantern`）。
  - **實作細節**：純 ESM 模組，加完整 JSDoc 型別註解以通過 `tsc --noEmit`（`checkJs: true`）。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 1.2 — 建立 24 隻星聲恐龍圖鑑與食譜資料庫**
  - **目標檔案**：`[新增] src/band/data/dinos.js`
  - **匯出契約**：`DINOS`（長度嚴格為 `24` 的唯讀陣列）、`getDinoById(id)`、`getDefaultUnlockedIds()`（回傳 6 個預設解鎖 ID）。
  - **資料欄位契約（每隻必備）**：
    - `id`（唯一小寫字串，如 `"mumu-marimba"`）
    - `role`（`"beat" | "bass" | "melody" | "harmony" | "sparkle"`，24 隻需均勻覆蓋 5 種聲部）
    - `instrument`（`"wood-drum" | "soft-bass" | "marimba" | "harp" | "music_box"`）
    - `pattern`（長度嚴格為 `16` 的陣列，元素為 `null` 或合法音符字串，如 `"C5"` / `"kick"` / `"snare"` / `"hat"` / `"C3"`；預設 6 隻同時播放時必須和諧不打架）
    - `bodyType`（`"mumu" | "triceratops" | "stego" | "brachio" | "rex" | "ptera" | "penguin" | "seal" | "mushroom" | "cloud"`）
    - `palette`（`{ primary: number, secondary: number, accent: number, belly: number }`，16 進位色碼）
    - `rarity`（`"common" | "rare" | "legendary"`）
    - `unlockedByDefault`（僅 6 隻為 `true`，覆蓋 5 聲部各至少 1 隻；其餘 18 隻為 `false`）
    - `recipe`（`null` 或 `{ theme?: string, weather?: string, prop?: string, requiredRoles: string[], minSlots: number, lureSeconds: number }`，**必須確保每條食譜都能由現有生態/天氣/道具與已解鎖鏈結達成，不可死鎖**）
  - **驗收閘門**：`npm run check && node -e "import('./src/band/data/dinos.js').then(m => { if (m.DINOS.length !== 24) throw new Error('need 24'); if (m.getDefaultUnlockedIds().length !== 6) throw new Error('need 6 default'); console.log('DINOS OK:', m.DINOS.length); })"`

- [?] **Step 1.3 — 建立 4 語系在地化引擎與完整語系檔（繁中／簡中／英／日）**
  - **目標檔案**：`[新增] src/band/i18n/i18n.js`、`[新增] src/band/i18n/locales/zh-TW.json`、`[新增] src/band/i18n/locales/zh-CN.json`、`[新增] src/band/i18n/locales/en.json`、`[新增] src/band/i18n/locales/ja.json`
  - **匯出契約（`i18n.js`）**：`SUPPORTED_LOCALES`（`["zh-TW","zh-CN","en","ja"]`）、`initI18n(preferredLocale?)`、`setLocale(locale)`、`getLocale()`、`t(key, vars?)`、`onLocaleChange(cb)`（回傳取消訂閱函式）。
  - **實作細節**：
    - 涵蓋所有 UI 按鈕、3 生態、3 天氣、4 道具、5 聲部、番茄鐘、圖鑑、成就標題與 24 隻恐龍名稱／小故事／食譜線索 Key。
    - `t(key, vars)` 支援 `{count}` 等佔位符替換；遺失 Key 時回退 `en` 再回退 `zh-TW`，絕不回傳 `undefined`。
    - 四份 JSON 必須擁有完全一致的 Key 集合。
  - **驗收閘門**：`npm run check && node -e "import fs from 'node:fs'; const langs=['zh-TW','zh-CN','en','ja']; const maps=langs.map(l=>JSON.parse(fs.readFileSync('src/band/i18n/locales/'+l+'.json','utf8'))); const base=Object.keys(maps[0]).sort().join(','); for(let i=1;i<maps.length;i++){ if(Object.keys(maps[i]).sort().join(',')!==base) throw new Error('Key mismatch in '+langs[i]); } console.log('I18N KEYS OK:', Object.keys(maps[0]).length);"`

- [?] **Step 1.4 — 建立存檔管理器與合奏分享碼編解碼器**
  - **目標檔案**：`[新增] src/band/state/save-manager.js`
  - **匯出契約**：`createDefaultSave()`、`loadSave(storage?)`、`writeSave(state, storage?)`、`encodeBandCode(snapshot)`、`decodeBandCode(code)`、`STORAGE_KEY`（`"mumu_band_save_v1"`）。
  - **資料結構契約（Save v1）**：`{ version: 1, locale: string, theme: string, weather: string, prop: string, bpm: number, slots: (string|null)[], unlockedDinos: string[], stardust: number, focusMinutes: number, pomodorosDone: number, starCatchBestCombo: number, achievements: string[], volumes: { master: number, music: number, fire: number, snow: number, rain: number }, barMode: boolean }`。
  - **實作細節**：
    - `slots` 長度固定為 `6`；`loadSave` 讀到壞損 JSON 或缺欄位時必須安全合併預設值，絕不拋錯。
    - `encodeBandCode` 將 `{ theme, weather, prop, bpm, slots }` 壓縮編碼為帶前綴 `"MUMU1-"` 的 URL-safe Base64 字串；`decodeBandCode` 嚴格驗證格式與合法 ID，無效時回傳 `null`。
  - **驗收閘門**：`npm run check && node -e "import('./src/band/state/save-manager.js').then(m => { const s=m.createDefaultSave(); const code=m.encodeBandCode({theme:s.theme,weather:s.weather,prop:s.prop,bpm:s.bpm,slots:['mumu-marimba',null,null,null,null,null]}); const dec=m.decodeBandCode(code); if(!dec || dec.slots[0]!=='mumu-marimba') throw new Error('roundtrip failed'); console.log('SAVE & CODE OK:', code); })"`

---

## Phase 2｜Beat-Synced 多軌 Lo-Fi 音樂與白噪音引擎（Steps 2.1 – 2.4）

- [?] **Step 2.1 — 建立 Web Audio 精準節拍排程時鐘（Lookahead Clock）**
  - **目標檔案**：`[新增] src/band/audio/clock.js`
  - **匯出契約**：`createBeatClock(audioCtx, options?)` 回傳物件 `{ start(), stop(), isPlaying(), setBpm(bpm), getBpm(), getCurrentStep(), getStepProgress(), onStep(cb), onBar(cb), destroy() }`。
  - **實作細節**：
    - 使用經典 Web Audio lookahead 演算法：`setInterval(..., 25)` 預先排程未來 `100ms` 內所有步驟（`scheduleAheadTime = 0.1`），確保每拍間隔 `stepDuration = 60 / bpm / 2`（八分音符網格，每循環 16 步 = 2 小節 4/4 拍或 4 拍×4 格）完全不漂移。
    - `onStep(cb)` 傳遞 `({ step, bar, time, duration })`，`onBar(cb)` 於每小節起點（`step % 4 === 0`）觸發。
    - 嚴禁假設瀏覽器已有 `AudioContext`（若傳入 `null` 需支援無聲降級以供 Node 測試）。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 2.2 — 建立真實採樣＋溫暖 Lo-Fi 合成樂器播放器與防破音主總線**
  - **目標檔案**：`[新增] src/band/audio/sampler.js`
  - **匯出契約**：`createInstrumentSampler(audioCtx)` 回傳 `{ preload(), trigger(instrument, note, time, velocity?), setMasterVolume(v), setMusicVolume(v), setMuted(bool), getMasterNode(), destroy() }`。
  - **實作細節**：
    - 主總線鏈路：`musicGain -> BiquadFilterNode(lowpass, 7200Hz 暖化) -> DynamicsCompressorNode(threshold -14, ratio 4) -> masterGain -> audioCtx.destination`，確保 6 軌齊鳴絕不爆音。
    - 透過 `fetch` + `audioCtx.decodeAudioData` 載入現有 18 檔真實樂器 MP3（`assets/audio/instruments/{marimba,music_box,harp}/{C5,D5,E5,G5,A5,C6}.mp3`），單檔失敗時自動切換為柔音正弦＋三角波包絡後備聲部，絕不報錯。
    - 為 `wood-drum`（`kick` 溫暖低頻擊鼓、`snare` 柔和刷鼓、`hat` 輕木沙錘）與 `soft-bass`（`C3–A3` 暖低通圓潤貝斯）實作精準 `time` 排程合成器。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 2.3 — 建立 3 軌環境白噪音混音器（營火／柔雪風／夜雨）**
  - **目標檔案**：`[新增] src/band/audio/ambience.js`
  - **匯出契約**：`createAmbienceMixer(audioCtx, destinationNode)` 回傳 `{ start(), stop(), setChannelVolume(channel, value), getVolumes(), setMuted(bool), destroy() }`，其中 `channel` 為 `"fire" | "snow" | "rain"`、`value` 範圍 `0..1`。
  - **實作細節**：
    - 使用預生成 3 秒循環粉紅／棕色噪音 `AudioBuffer` 搭配不同 `BiquadFilterNode`：
      - `fire`：低頻暖轟（lowpass 320Hz）＋隨機輕微高頻噼啪脈衝。
      - `snow`：緩慢 LFO 調變的柔風帶通（bandpass 480Hz）。
      - `rain`：溫柔細雨濾波（bandpass 1600Hz + highshelf -6dB）。
    - 音量調整一律用 `gain.setTargetAtTime(v, now, 0.08)` 平滑淡變，零爆音卡嗒聲。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 2.4 — 建立 6 槽位合奏控制器（排隊對拍進場）與音訊單元測試**
  - **目標檔案**：`[新增] src/band/audio/band-mixer.js`、`[新增] tools/test-band-audio.mjs`
  - **匯出契約（`band-mixer.js`）**：`createBandMixer(options?)` 回傳 `{ unlock(), start(), stop(), isPlaying(), setBpm(bpm), assignSlot(slotIndex, dinoId), clearSlot(slotIndex), swapSlots(a, b), toggleMuteSlot(slotIndex), toggleSoloSlot(slotIndex), shuffleBand(unlockedIds), getSlotsState(), getAmbience(), setMasterVolume(v), setMusicVolume(v), onBeatVisual(cb), onNoteVisual(cb), destroy() }`。
  - **實作細節**：
    - **Quantize-to-Next-Bar**：呼叫 `assignSlot(slotIndex, dinoId)` 且音樂播放中時，槽位先進入 `status: "queued"`，等到下一次 `onBar` 觸發才切換為 `status: "active"` 並開始發聲；若尚未播放則直接 `active`。
    - `shuffleBand(unlockedIds)` 智慧挑選 4–5 隻不同聲部（至少含 1 `beat` + 1 `bass` + 1 `melody`）填入槽位，保證一鍵隨機永遠好聽。
    - `tools/test-band-audio.mjs` 在 Node 環境使用 Mock `AudioContext` 驗證：槽位排隊對拍進場、Solo/Mute 邏輯、Shuffle 聲部平衡、BPM 邊界值夾緊。
  - **驗收閘門**：`npm run check && node tools/test-band-audio.mjs` 全數通過。

---

## Phase 3｜統一繪本風分層恐龍與雙模式箱庭舞台（Steps 3.1 – 3.5）

- [?] **Step 3.1 — 建立統一繪本風分層恐龍渲染工廠（`DinoPuppet`）**
  - **目標檔案**：`[新增] src/band/graphics/DinoPuppet.js`
  - **匯出契約**：`export default class DinoPuppet extends Phaser.GameObjects.Container`，建構子 `(scene, x, y, dinoData, options?)`；公開方法：`onBeat(step)`、`playNoteAnim(colorHex)`、`setMood("idle"|"queued"|"playing"|"sleeping")`、`setDragging(isDragging)`、`destroy()`。
  - **實作細節**：
    - **絕對禁止傳世界座標給子元件**：所有 `Graphics`、`Ellipse`、`Circle`、`Container` 子物件必須建立於相對座標 `(0, 0)`。
    - 以統一粗柔暖棕描邊（`0x2d1e15`，線寬 `3`）＋柔和陰影與高光繪製 10 種 `bodyType` 造型（頭冠／背板／長頸／羽翼／小斗篷／蘑菇傘／雲朵身）與 5 種專屬樂器配件（木箱鼓、低音琴、馬林巴、小豎琴、星光八音盒）。
    - 內建自動眨眼計時器（每 2.4–5 秒眨眼一次）、節拍同步彈跳（Squash & Stretch）、發音時噴出 4–6 顆聲部色星光粒子、`queued` 狀態顯示旋轉倒數虛線光環。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 3.2 — 建立新架構入口、載入畫面與雙視窗模式切換骨架**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/main.js`（L55–65、L147–151、L188–195）：
       - 啟動時必須還原存檔中的 `save.slots` 到 `mixer`；若 6 席全空（新玩家首次進入），自動預載 3 隻預設解鎖恐龍（涵蓋 `beat`、`bass`、`melody`）到席位 `1、2、3`，並套用 `save.volumes.{fire,snow,rain}` 到 `mixer.getAmbience()`，讓首屏打開立刻生機勃勃！
       - 每次 `app.syncSlots()` 必須把 `mixer.getSlotsState().map((s) => s.dinoId)` 寫回 `app.save.slots` 並呼叫 `app.persist()`，確保重整後樂團配置 100% 保留。
       - 暴露 `app.spendStardustToBoost()`（扣 60 星塵並呼叫 `app.wiring.getLure().boostProgress(30)`，餘額不足回傳 `false`）與 `app.summonMeteorShower()`（呼叫 `app.wiring.startStarCatch()`）。
    2. `index.html`（L35、L105）：
       - 移除未使用的 `<script src="./src/vendor/howler.min.js"></script>`（`src/band/` 全採原生 Web Audio），將 `twitter:image:alt` 改為 `"木木的桌角恐龍合奏團主視覺"`。
       - 確認 `#app-footer` 在 `src/styles/band.css` 不與底部 `BandDock` 重疊（改為極簡低調右上角或環境面板底部資訊，避免壓住操作列）。
  - **目標檔案**：`[新增] src/band/main.js`、`[新增] src/band/scenes/BootBandScene.js`、`[新增] src/styles/band.css`、`[修改] index.html`
  - **實作細節**：
    - `index.html` 改載入 `src/styles/band.css` 與 `<script type="module" src="./src/band/main.js"></script>`（保留本地 `src/vendor/phaser.min.js`，零外部 CDN），並包含 `#band-ui-root` DOM 疊層容器與 `#game-error` 友善恢復卡。
    - `BootBandScene` 預載 3 張生態背景（`christmas.webp`、`valley.webp`、`ice-age.webp`）並顯示暖金星空進度條，載完平順轉入 `StageScene`。
    - `src/band/main.js` 建立全域 `bandApp` 單例（串接 `saveManager`、`i18n`、`bandMixer`），綁定全域 `error` 與 `unhandledrejection` 顯示恢復卡，並支援 `setBarMode(boolean)` 切換全視窗模式與 260px 底部透明窄條模式（加上 `body.bar-mode` 樣式）。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 3.3 — 建立主箱庭舞台場景（3 生態、3 天氣、6 演奏席位拖放與營地彩蛋）**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/scenes/StageScene.js`（L26–65、L547–573）：
       - `create()` 初始化時從 `window.bandApp?.save` 讀取 `theme`、`weather`、`prop`、`barMode`，並在結尾呼叫 `window.bandApp?.syncSlots?.()` 立即渲染已存檔／預設樂團。
       - **修復 `barMode` 透明天空（L549）**：
         ```js
         // Before:
         this.cameras.main.setBackgroundColor(this.barMode ? 0x000000 : 0x0c1c3e);
         // After:
         this.cameras.main.setBackgroundColor(this.barMode ? "rgba(0,0,0,0)" : "#0c1c3e");
         if (this.bg) this.bg.setVisible(!this.barMode);
         if (this.bgNext) this.bgNext.setVisible(!this.barMode);
         ```
       - **修復背景等比 `cover` 縮放（L562–563）**：不可用 `setDisplaySize(w, h)` 拉扁圖片！改為依貼圖原始寬高計算 `const scale = Math.max(w / sw, h / sh); img.setPosition(w / 2, h / 2).setScale(scale);`。
    2. **修復手機 `390×844` 6 席重疊（L123–142）**：當 `w < 640` 時，將 6 個席位排成錯落兩排（前排 3 席、後排 3 席，水平間距 `>= 96px`）並將 `DinoPuppet` 縮放設為 `0.78`，桌機維持單排弧形。
    3. **修復真實拖放與席位互動（L455–464、L581–602）**：
       - 在 `StageScene` 的 `canvas`（`this.game.canvas`）綁定 HTML5 `dragover`（`e.preventDefault()` + 高亮目標席位）與 `drop`（換算 canvas 座標並呼叫 `findSlotAt(x, y)`，未命中最近席位則自動找最近席位，emit `"slot-drop"`），讓從 `BandDock` 拖曳恐龍卡片放上舞台 100% 生效！
       - 在 `syncSlots()` 建立 `DinoPuppet` 時設定 `puppet.setData("dinoId", dino.id); puppet.setData("slotIndex", i); this.input.setDraggable(puppet);`，拖曳場上恐龍到另一席位時 emit `"slot-swap"`（呼叫 `mixer.swapSlots(from, to)`），拖到舞台外遠處則清除席位（`clearSlot`）。
       - 點擊空席位時觸發 `onSlotClick` 自動填入下一隻可用恐龍（不再對空席位無效 toggleMute）；右鍵點擊（或按住/點恐龍頭上小 `×`）可移除該席位恐龍。
    4. **加入夜空「流星召喚星」可點擊物件**：在舞台右上夜空繪製一顆呼吸閃爍的暖金五角星（熱區 `>= 56×56px`），點擊即觸發 `window.bandApp?.summonMeteorShower?.()`。
  - **目標檔案**：`[新增] src/band/scenes/StageScene.js`
  - **匯出契約**：`export default class StageScene extends Phaser.Scene`（key: `"StageScene"`）；公開方法：`setTheme(themeId)`、`setWeather(weatherId)`、`setProp(propId)`、`syncSlots(slotsState)`、`spawnEggProgress(progress, dinoId)`、`hatchEggCelebration(dinoData)`、`setBarMode(isBarMode)`。
  - **實作細節**：
    - 背景採 `cover` 滿版自適應，切換生態時以平滑淡入淡出過渡；`barMode = true` 時隱藏不透明天空底色（`transparent: true`）只保留雪地前景、恐龍與發光粒子。
    - 地面配置 **6 個弧形發光演奏席位（Slot 0–5）**，每個席位熱區 `>= 72×72px`：支援點擊空位或從底部 `BandDock` 拖曳恐龍放下上場、場上直接拖曳交換席位、右鍵或點角標靜音／退場。
    - 中央／側邊擺設可互動營地道具（點營火迸出溫暖火星、點星光樹搖落雪粉與清脆星鈴、點恐龍蛋微震發光）。
    - 嚴格實作 `handleResize` 重新計算背景、雪地與 6 個席位座標，桌機 `1280×720`、窄條 `1280×260`、手機 `390×844` 零重疊零裁切。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 3.4 — 建立底部樂手列、快捷合奏工具列與分享碼彈窗（`BandDock`）**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/ui/BandDock.js`（L443–460）：修正 `openShareModal()` 記憶體洩漏——將 `onKey` 存於模組變數 `shareKeyHandler`，並在 `closeShareModal()` 中確實 `document.removeEventListener("keydown", shareKeyHandler)`。
    2. `src/band/ui/BandDock.js`（L474）：當 `ctx.wiring?.isStarCatchActive?.()` 為 `true` 時，**不要攔截 `Space` 去暫停音樂**，讓 `Space` 專心給流星抓拍使用！
    3. `src/band/ui/BandDock.js`（L110–176）：工具列補上「召喚流星（抓拍挑戰）」按鈕（呼叫 `ctx.summonMeteorShower?.()`），讓滑鼠與手機玩家不需背 `C` 快捷鍵也能隨時開玩流星抓拍。
    4. `src/band/ui/BandDock.js`（L282–289）：`place()` 放上樂手時若音樂尚未開始，自動啟動 `mixer.start()` 並同步更新播放鈕狀態（點擊恐龍即刻有聲音、零困惑！）。
  - **目標檔案**：`[新增] src/band/ui/BandDock.js`
  - **匯出契約**：`export function createBandDock(rootEl, ctx)` 回傳 `{ render(), setVisible(bool), destroy() }`。
  - **實作細節**：
    - 緊湊毛玻璃底欄（在 `barMode` 時可收合為一顆迷你浮動展開鈕，完全不遮擋桌角視野）。
    - 頂部提供 5 聲部篩選膠囊（全部／節奏／低音／旋律／和聲／星鈴）＋工具按鈕：播放/暫停（`Space`）、隨機好聽合奏（Shuffle）、一鍵清場、分享／匯入合奏碼彈窗、切換底部窄條模式、開啟圖鑑／環境面板。
    - 樂手卡片使用統一 SVG 頭像＋聲部色條，支援滑鼠點擊快速填補空位**及**指標拖曳至舞台任意席位；未解鎖顯示神秘鎖定槽提示去圖鑑看線索。
    - 所有按鈕 `min-width: 44px; min-height: 44px`，完整支援 `:hover`、`:active`、`:focus-visible` 與鍵盤數字鍵 `1–6` 快速靜音對應席位。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 3.5 — 建立環境白噪音、生態主題與設定抽屜面板（`EnvironmentPanel`）**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/ui/EnvironmentPanel.js`（L17、L183）：匯入 `IS_STEAM_DEMO`，**僅在 `IS_STEAM_DEMO === true` 時才 `sec.append(demoLockedCard())`**！正式版絕不可出現「Demo 模式鎖定」卡片：
       ```js
       // Before:
       sec.append(demoLockedCard());
       // After:
       if (IS_STEAM_DEMO) sec.append(demoLockedCard());
       ```
    2. `src/band/ui/EnvironmentPanel.js`（L399–404）：切語系重繪 `render()` 時必須同步更新 `header` 內的標題（`t("env.title")`）與關閉鈕（`t("env.close")`），避免切換成 EN / JA 後抽屜標題仍卡在中文。
  - **目標檔案**：`[新增] src/band/ui/EnvironmentPanel.js`
  - **匯出契約**：`export function createEnvironmentPanel(rootEl, ctx)` 回傳 `{ open(), close(), toggle(), isOpen(), render(), destroy() }`。
  - **實作細節**：
    - 右側滑出毛玻璃抽屜（`Esc` 或點遮罩關閉），包含：
      1. 3 張生態主題切換卡（聖誕雪夜／恐龍谷／冰晶極光灣）
      2. 3 種天氣切換（飄雪／極光／流星雨）＋ 4 種營地道具切換（直接影響食譜引誘！）
      3. 音量混音區：主音量、樂團音樂、營火聲、雪風聲、夜雨聲 5 條獨立滑桿＋BPM 速度條（`75–110`）
      4. 4 語系即時切換鈕（繁中／簡中／EN／日本語）
    - 所有變更即時生效並防抖（300ms）寫入 `saveManager`。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

---

## Phase 4｜長時數黏著系統：番茄鐘、食譜引誘圖鑑與流星抓拍（Steps 4.1 – 4.4）

- [?] **Step 4.1 — 建立番茄鐘專注計時與星塵掛機收益系統**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/ui/PomodoroWidget.js`（L107、L152、L169–173）：
       - 顯示星塵數字必須同步真實存檔 `ctx.save.stardust`（而非僅顯示 timer 本地累加的 `state.stardust`）：每當 `timer` 累積星塵增量時即時加進 `ctx.save.stardust`，並於介面顯示 `Math.floor(ctx.save.stardust)`，讓抓流星／番茄鐘獎勵立即反映在左上角膠囊！
       - 移除硬編碼中文 `" 分"`，改用 `t("pomo.minUnit")`（於 4 語系 JSON 補齊 `pomo.minUnit`：`分` / `分` / `min` / `分`）。
       - 在展開面板或膠囊旁加入「撒星粉加速孵蛋（-60 星塵）」按鈕（呼叫 `ctx.spendStardustToBoost()`），讓星塵具備完整消耗與加速回饋閉環！
  - **目標檔案**：`[新增] src/band/systems/focus-timer.js`、`[新增] src/band/ui/PomodoroWidget.js`
  - **匯出契約（`focus-timer.js`）**：`createFocusTimer(options)` 回傳 `{ start(minutes?), pause(), reset(), setPreset(workMin, breakMin), getState(), onTick(cb), onComplete(cb), destroy() }`。
  - **實作細節**：
    - 提供 3 組快捷預設（`15/3`、`25/5`、`45/10`）與 1 分鐘快速試玩選項（方便驗收）。
    - 舞台播放音樂時，每秒累積星塵（每多 1 隻演奏恐龍加成 `+20%`）；完成一次番茄鐘額外獎勵 `+120` 星塵，觸發舞台恐龍集體歡呼跳躍＋柔美慶祝和弦，並累計 `focusMinutes` 與 `pomodorosDone`。
    - `PomodoroWidget` 呈現於左上角迷你膠囊（不擋畫面），點開可切換預設與暫停。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 4.2 — 建立「食譜式恐龍引誘引擎」與孵化演出串接**
  - **目標檔案**：`[新增] src/band/systems/recipe-lure.js`
  - **匯出契約**：`createRecipeLure(options)` 回傳 `{ tick(deltaSeconds, worldState), boostProgress(seconds), getActiveTarget(), getUnlockableMatches(worldState), destroy() }`。
  - **實作細節**：
    - 根據目前 `worldState`（`{ theme, weather, prop, activeRoles, activeCount, unlockedDinos }`）比對所有未解鎖恐龍的 `recipe`。
    - 命中條件時自動鎖定最稀有的匹配恐龍為引誘目標，於 `StageScene` 顯示發光恐龍蛋與孵化進度環；當累積秒數達 `recipe.lureSeconds`（或由流星抓拍加速完成），解鎖該恐龍、寫入存檔、觸發 `hatchEggCelebration` 並彈出新夥伴加入提示卡。
    - 若玩家使用 `stardust` 點擊「撒下星粉加速（花費 60 星塵）」，可立即呼叫 `boostProgress(30)` 縮短等待，讓星塵具備真實經濟循環！
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 4.3 — 建立 24 隻星聲恐龍圖鑑彈窗（`CodexModal`）**
  - **目標檔案**：`[新增] src/band/ui/CodexModal.js`
  - **匯出契約**：`export function createCodexModal(rootEl, ctx)` 回傳 `{ open(), close(), toggle(), render(), destroy() }`。
  - **實作細節**：
    - 羊皮紙質感置中卡片彈窗（`Esc` 關閉、響應式網格 2–4 欄），頂部顯示收集進度條 `X / 24` 與聲部篩選。
    - **已解鎖恐龍**：顯示完整繪本色卡 SVG 預覽、名稱、聲部標籤、簡短療癒角色小故事、以及「試聽獨奏」與「一鍵上場」按鈕。
    - **未解鎖恐龍**：顯示柔和星光剪影、稀有度標記、以及對應的**食譜線索提示**（例如：「在聖誕雪夜點起營火，並讓節奏與旋律一起響起…」），驅動玩家主動實驗搭配。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step 4.4 — 建立與主樂團同步的「流星抓拍」主動節奏小挑戰**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. `src/band/systems/gameplay-wiring.js`（L190–194、L222–243）：
       - **修復永遠打不開的致命邏輯反轉**：
         ```js
         // Before:
         if (event.key === "c" || event.key === "C") {
             if (!starCatch || starCatch.isActive()) return;
             event.preventDefault();
             startStarCatch();
         }
         // After:
         if (event.key === "c" || event.key === "C") {
             if (starCatch && starCatch.isActive()) return;
             event.preventDefault();
             startStarCatch();
         }
         ```
       - 在 `attach()` 監聽 `stage.input.on("pointerdown", ...)`（當 `starCatch && starCatch.isActive()` 時呼叫 `starCatch.handleTap()`），並監聽 `stage.events.on("slot-swap", ...)` 呼叫 `mixer.swapSlots` 與 `stage.events.on("slot-clear", ...)` 呼叫 `mixer.clearSlot`。
       - 在回傳物件加上 `isStarCatchActive: () => Boolean(starCatch && starCatch.isActive())`。
    2. `src/band/systems/StarCatchMiniGame.js`（L81–98、L130–167）：
       - **修復流星到達時間與判定拍點錯位 1 秒的致命數學 Bug**：
         ```js
         // Before:
         const targetMs = startMs + (i + 2) * beatMs;
         const delay = Math.max(0, targetMs - this.nowMs());
         this.scene.time.delayedCall(delay, () => this.spawnMeteor(targetMs, i));
         // After:
         const travel = Math.max(420, beatMs * 1.5);
         const targetMs = startMs + (i + 3) * beatMs;
         const spawnDelay = Math.max(0, targetMs - travel - this.nowMs());
         this.scene.time.delayedCall(spawnDelay, () => {
             if (this.destroyed || !this.active) return;
             this.spawnMeteor(targetMs, i, travel);
         });
         ```
       - `spawnMeteor(targetMs, index, travel)` 使用傳入的 `travel` 作為 tween `duration`，確保流星正好在 `targetMs` 瞬間飛抵星環正中心！同時 `hintText` 使用 `t("starCatch.hint")`（於 4 語系 JSON 補齊）且加 `setScrollFactor(0)`。
  - **目標檔案**：`[新增] src/band/systems/StarCatchMiniGame.js`
  - **匯出契約**：`export default class StarCatchMiniGame`，建構子 `(scene, bandMixer, callbacks)`；公開方法：`triggerShower(beatsCount?)`、`handleTap()`、`isActive()`、`destroy()`。
  - **實作細節**：
    - 每隔 2–4 分鐘（或玩家點擊夜空閃爍的「流星召喚星」主動開啟），在夜空降下 8 顆**嚴格對齊主樂團 90 BPM 拍點**的流星。
    - 流星飛入發光星環時，玩家按 `Space` 或點擊畫面任意空處抓星：
      - 誤差 `<= 110ms`：`Perfect`（+15 星塵、連擊 +1、金色星爆＋孵化加速 6 秒）
      - 誤差 `<= 220ms`：`Good`（+8 星塵、連擊 +1、銀藍微光＋孵化加速 3 秒）
      - 漏接：流星溫柔化成雪花飄散，**完全不懲罰、不扣血、不中斷音樂**。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

---

## Phase 5｜Steam 桌面原生封裝、成就系統與跨平台打包（Steps 5.1 – 5.4）

- [?] **Step 5.1 — 建立 Electron 桌面伴遊外殼（透明底條置頂＋點擊穿透＋系統托盤）**
  - **目標檔案**：`[新增] electron/main.cjs`、`[新增] electron/preload.cjs`
  - **實作細節**：
    - 建立主 `BrowserWindow` 載入本地 `index.html`（`contextIsolation: true`、`nodeIntegration: false`）。
    - 透過 `preload.cjs` 安全暴露 `window.mumuDesktop` API：`setBarMode(enabled)`、`setAlwaysOnTop(enabled)`、`setIgnoreMouseEvents(ignore)`、`openExternal(url)`、`isDesktop: true`。
    - 切換 `setBarMode(true)` 時：將視窗重設為螢幕工作區底部滿寬 × `280px` 高、`transparent: true`、`frame: false`、`alwaysOnTop: true`；前景滑鼠滑過透明天空時通知主行程開啟 `setIgnoreMouseEvents(true, { forward: true })`，滑回恐龍或底部工具列時立即恢復可點擊。
    - 加入系統托盤（Tray）選單：切換全視窗／桌角底條、暫停／播放音樂、結束程式。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings，且 `node --check electron/main.cjs && node --check electron/preload.cjs` 通過。

- [?] **Step 5.2 — 建立 Steamworks 橋接層（含無 Steam 離線安全降級）**
  - **目標檔案**：`[新增] electron/steam.cjs`、`[新增] src/band/platform/steam-bridge.js`
  - **匯出契約（`steam-bridge.js`）**：`createSteamBridge()` 回傳 `{ isAvailable(), unlockAchievement(id), setRichPresence(key, value), saveCloud(filename, jsonStr), loadCloud(filename), openStorePage(appId) }`。
  - **實作細節**：
    - `electron/steam.cjs` 嘗試動態載入可選依賴 `steamworks.js`（讀取 `process.env.STEAM_APP_ID || 480`）；未安裝或未啟動 Steam 客戶端時完全靜默降級回傳 `{ available: false }`，絕不阻塞開機。
    - `preload.cjs` 同步橋接 IPC `steam:unlock`、`steam:cloud-read`、`steam:cloud-write`、`steam:presence`；純瀏覽器模式自動優雅降級無報錯。
  - **驗收閘門**：`npm run check && node --check electron/steam.cjs` 通過。

- [?] **Step 5.3 — 建立 30 項 Steam 成就清單、追蹤器與金邊通知卡**
  - **目標檔案**：`[新增] src/band/data/achievements.js`、`[新增] src/band/systems/achievement-tracker.js`、`[新增] src/band/ui/AchievementToast.js`
  - **匯出契約**：`ACHIEVEMENTS`（長度嚴格為 `30` 的陣列，涵蓋合奏、收集、番茄鐘、流星抓拍、分享碼、彩蛋與全圖鑑里程碑）、`createAchievementTracker(saveManager, steamBridge, onUnlock)`。
  - **實作細節**：
    - 每項成就具備 `{ id, titleKey, descKey, iconKind, check(stats) }`。
    - 達成新成就時寫入存檔、通知 `steamBridge.unlockAchievement(id)`、並由 `AchievementToast` 在螢幕頂部優雅滑出 3.2 秒暖金通知卡（支援多筆排隊不重疊）。
  - **驗收閘門**：`npm run check && node -e "import('./src/band/data/achievements.js').then(m => { if(m.ACHIEVEMENTS.length!==30) throw new Error('need 30 achievements'); console.log('ACHIEVEMENTS OK:', m.ACHIEVEMENTS.length); })"`

- [?] **Step 5.4 — 配置跨平台打包腳本、Service Worker 與專案依賴設定**
  - **目標檔案**：`[新增] electron-builder.yml`、`[修改] package.json`、`[修改] service-worker.js`、`[修改] eslint.config.js`
  - **實作細節**：
    - `package.json` 保留既有檢查腳本並新增：`"test:band": "node tools/test-band-audio.mjs && node tools/verify-band-release.mjs"`、`"desktop": "electron electron/main.cjs"`、`"pack:mac": "electron-builder --mac"`、`"pack:win": "electron-builder --win"`（註：`electron` 與 `electron-builder` 標註為可選安裝指引，避免未裝桌面套件時弄壞 `npm run check`）。
    - `electron-builder.yml` 設定 `appId: "com.mumugame.starsongband"`、`productName: "Mumu's Star-Song Band"`、打包 `index.html`、`src/**`、`assets/**`、`electron/**`（排除 `docs/**`、`tools/**`、`src/js/**` 舊版遺留）。
    - `service-worker.js` 升級 `CACHE_NAME = "mumu-band-v1"` 並將 `PRECACHE` 對齊所有新版 `src/band/**` 與 `assets/scenes/**`、`assets/audio/instruments/**` 零缺檔。
    - `eslint.config.js` 加入 `electron/**/*.cjs` 規則（`sourceType: "commonjs"`, `globals.node`）。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

---

## Phase 6｜全自動品質驗收與 Steam 上市衝刺（Steps 6.1 – 6.3）

- [?] **Step 6.1 — 建立全自動商業級驗收腳本（食譜可達性／多語系／無禁詞／存檔測試）**
  - **目標檔案**：`[新增] tools/verify-band-release.mjs`
  - **實作細節**：
    - 自動化檢查以下 7 條上市紅線，任一失敗回傳非 0 退出碼：
      1. 24 隻恐龍資料完整，透過模擬「從 6 隻起始恐龍出發迭代解鎖」證明 **24/24 隻皆可 100% 合法解鎖（零食譜死鎖）**。
      2. 30 項成就 ID 唯一且皆有對應 4 語系翻譯 Key。
      3. `zh-TW`、`zh-CN`、`en`、`ja` 四份語系檔 Key 100% 對齊且無空字串。
      4. 掃描 `src/band/` 全目錄：零 `console.log`、零 `TODO`、零 `Lorem ipsum`、零 Unicode Emoji、零外部 `http(s)://` CDN 腳本。
      5. 掃描 `src/band/` 所有 Phaser `add.container(` 呼叫附近確認無世界座標誤植風險，以及零 `fontFamily: font(` 錯誤用法。
      6. `save-manager` 存檔損毀復原與 `encodeBandCode` / `decodeBandCode` 壓力測試通過。
      7. `service-worker.js` `PRECACHE` 列表所有檔案於磁碟 100% 存在（0 缺檔）。
  - **驗收閘門**：`npm run check && npm run test:band` 全數通過。

- [?] **Step 6.2 — 建立 Steam Next Fest 免費 Demo 開關與商店頁上市檢查清單**
  - **目標檔案**：`[新增] src/band/data/demo-mode.js`、`[新增] docs/STEAM_LAUNCH_CHECKLIST.md`
  - **匯出契約（`demo-mode.js`）**：`IS_STEAM_DEMO`（預設 `false`，可透過 `?demo=1` 或環境開關切換）、`DEMO_ALLOWED_THEMES`（`["snow-night"]`）、`DEMO_MAX_DINOS`（`10`）、`isFeatureLockedInDemo(kind, id)`、`STEAM_WISHLIST_URL`。
  - **實作細節**：
    - 在 Demo 模式下，鎖定的生態與進階恐龍顯示友善「正式版解鎖・立即加入 Steam 願望清單」引導卡，絕不直接卡死或報錯。
    - `docs/STEAM_LAUNCH_CHECKLIST.md` 條列 Steamworks 商店膠囊圖尺寸（Main/Header/Small/Library Capsule）、4 語系商店文案模板、15 秒預告片分鏡腳本（展示拖放疊軌＋底部桌角伴遊模式）與定價建議（NT\$168–228 / \$6.99–9.99）。
  - **驗收閘門**：`npm run check && npm run test:band` 全數通過。

- [?] **Step 6.3 — 最終全流程總驗收（靜態＋自動化＋實機截圖目視檢查）**
  - **總監退回修正單（Round 1 → Round 2）**：
    1. 刪除殘留臨時測試檔 `tools/_probe.js`。
    2. 確認新增的 i18n Key（`pomo.minUnit`、`pomo.boostBtn`、`dock.starCatch`、`starCatch.hint` 等）在 4 語系 JSON（`zh-TW`、`zh-CN`、`en`、`ja`）與對應 `.js` 檔（或執行 `npm run gen:locales`）100% 同步補齊。
    3. 擴充 `tools/test-band-ui.mjs` 補上對「正式版不顯示 Demo 鎖定卡」、「切語系更新抽屜標題」、「星塵顯示同步 `save.stardust`」、「流星抓拍 `targetMs - travel` 時序正確」的回歸斷言，並跑過 `npm run check && npm run test:band`（0 errors / 0 warnings）。
  - **目標檔案**：`[更新] task.md`（填寫最終驗收分數與摘要）
  - **實作細節**：
    1. 執行 `npm run check && npm run test:band`，確認 0 errors / 0 warnings。
    2. 實機驗證三大畫面比例：`1280×720` 全視窗、`1280×280` 桌角窄條模式、`390×844` 手機預覽——確認零裁切、零重疊、零 Console 報錯、零 404。
    3. 實機操作完整核心迴圈：拖曳 6 隻不同聲部恐龍上場對拍合奏 → 切換 3 生態與 3 軌白噪音 → 開啟番茄鐘與流星抓拍 → 觸發食譜孵化新恐龍 → 開啟圖鑑與 4 語系切換 → 產生並重新匯入合奏分享碼。
  - **驗收閘門**：全部 6 階段 24 步驟打勾 `[x]`，總評分達 **>= 9.0 / 10.0** 即可封裝上傳 Steamworks！
