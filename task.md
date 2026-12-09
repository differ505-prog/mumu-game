# 木木恐龍玩具音樂屋（Mumu's Dino Music Toybox）— 學齡前 4–6 歲 Steam 商業級原子施工表 (`./task.md`)

## 📊 【上市產品成熟度驗收儀表板】
- **當前輪次**：Round 0（9.0 學齡前零文字改造方案啟動）
- **目標分數**：**>= 9.0 / 10.0**（所有維度 `>= 1.7`、零上市紅線、**遊戲主畫面零文字**）
- **產品定位**：**4–6 歲學齡前兒童可獨立暢玩的 Steam 親子互動恐龍音樂玩具屋**（對標 *Toca Band* × *Pok Pok*；零識字、超大熱區、看圖孵蛋、中央聚光燈獨奏、搞笑恐龍帽、家長長按 3 秒鎖、Steam Deck 手把友善）
- **核心設計規範**：必須嚴格遵守 `./docs/DESIGN_SYSTEM.md`
- **舊版封存紀錄**：`./docs/task-archive-band-v2.md`（成人番茄鐘版，核心音訊與恐龍資料沿用 70%）
- **總施工量**：**10 個原子步驟（Step T1 – T10）**，每步僅動 1–3 個檔案並附 CLI 驗收閘門，適合低階模型按表操課逐一落地。

---

## 🤖 低階模型按表操課鐵律（執行每一步前必讀）
1. **嚴格順序推進**：每次依序處理最前面未完成的 `[ ]` 步驟；嚴禁偷改既有已驗證的音訊底座（`clock.js`、`sampler.js`、`ambience.js`、`band-mixer.js`、`dinos.js`）的公開匯出契約。
2. **學齡前零文字紅線**：
   - 遊戲主畫面（未開家長鎖前）**嚴禁顯示任何中／英／日文字按鈕或說明段落**，所有互動按鈕僅顯示彩色 SVG 圖示（螢幕閱讀器仍保留 `aria-label`）。
   - 所有主畫面玩具鈕、恐龍圓球、帽子與席位觸控熱區一律 **`>= 68×68px`**（流星 `>= 100×100px`）。
3. **Phaser 3 與渲染效能防雷**：
   - `Phaser.GameObjects.Container` 內所有子元件必用**相對座標 `(0, 0)`**，嚴禁傳世界座標。
   - **嚴禁在 `src/styles/band.css` 使用 `backdrop-filter: blur(...)`**（會造成軟體 WebGL 卡頓）。
   - 必須保留 `[hidden] { display: none !important; }`；Phaser Text 字型必寫 `font: "700 20px ..."`。
4. **潔淨代碼紅線**：
   - 嚴禁使用 Unicode Emoji 作為遊戲 UI 圖示；`src/band/` 零 `console.log`、零 `TODO`、零 `Lorem ipsum`、零外部 CDN。
   - 嚴禁啟動、掃描或關閉任何本地伺服器 Port（尤其是 `:8787`）。
5. **強制驗收閘門**：每一步寫完後必須執行該步驗收指令至 **0 errors / 0 warnings** 才更新狀態（Cursor 閉環標記 `[?]`，獨立按表操課標記 `[x]`）。

---

## 🧱 10 步學齡前零文字改造原子清單（Steps T1 – T10）

- [?] **Step T1 — 建立學齡前趣味擬聲庫（`toy-sfx.js`）與 6 款恐龍變裝帽資料表（`hats.js`）**
  - **目標檔案**：`[新增] src/band/audio/toy-sfx.js`、`[新增] src/band/data/hats.js`、`[修改] src/band/state/save-manager.js`
  - **匯出契約**：
    - `toy-sfx.js`：`createToySfx(audioCtx, destinationNode?)` → `{ giggle(), boing(), hatPop(), eggCrack(), hatchFanfare(), starDing(combo?), propChime(kind), setMuted(bool) }`（若 `audioCtx` 為 `null` 則安全靜默無報錯）。
    - `hats.js`：`HATS`（長度嚴格為 `6`：`crown`、`party`、`star-band`、`sunglasses`、`santa`、`flower`，每項含 `{ id, primary, accent }`）、`getHatById(id)`。
    - `save-manager.js`：於 `createDefaultSave()` 新增 `dinoHats: {}`（記錄每隻恐龍戴的帽子 `dinoId -> hatId`）並在 `loadSave` 安全合併。
  - **實作細節**：純 Web Audio 合成溫柔童趣音效（滑音咯咯笑、彈簧啵啵聲、戴帽波啵聲、清脆蛋裂與五聲歡呼和弦），音量溫和絕不刺耳。
  - **驗收閘門**：`npm run check && node -e "import('./src/band/data/hats.js').then(m => { if(m.HATS.length!==6) throw new Error('need 6 hats'); console.log('HATS OK'); })"`

- [?] **Step T2 — 升級 `DinoPuppet.js`（放大 1.35×、6 款搞笑帽子層、聚光燈狂歡舞、戳了咯咯笑＋泡泡）**
  - **目標檔案**：`[修改] src/band/graphics/DinoPuppet.js`
  - **新增公開方法**：`setHat(hatId)`、`setSpotlight(enabled)`、`pokeGiggle()`。
  - **實作細節**：
    - 在 `build()` 中新增 `this.hatGfx` 與 `this.spotGfx`（**嚴格位於相對座標 `(0, 0)`**），置於頭部上方繪製 6 種 `HATS` 向量造型（皇冠／派對尖帽／星星髮箍／酷墨鏡／聖誕帽／小花朵）。
    - `setSpotlight(true)`：開啟溫暖金色聚光光束並把恐龍縮放提升至 `baseScale * 1.32`，`onBeat` 時改做更活潑的左右搖擺狂歡舞。
    - `pokeGiggle()`：觸發 Q 彈跳躍＋嘴角／臉頰發亮＋向上飄出 4–6 顆彩色半透明音符泡泡，讓 4 歲小孩狂戳恐龍都會笑出來。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T3 — 重構主舞台 `StageScene.js`：80% 開放大舞台＋中央金色聚光燈獨奏位＋滿屏可戳彩蛋**
  - **目標檔案**：`[修改] src/band/scenes/StageScene.js`
  - **實作細節**：
    - **80% 大舞台比例**：一般模式 `groundY()` 改為 `Math.max(240, h - Math.max(150, Math.round(h * 0.22)))`（只留給底部單排 `<= 116px` 圓球托盤），恐龍預設縮放放大至 `1.25`（手機 `0.95`），成為畫面絕對主角！
    - **中央聚光燈獨奏位（Slot 2）**：在舞台中央偏前繪製大型發光五角星地毯（熱區 `>= 84×84px`）；任何恐龍拖進 Slot 2 自動觸發 `puppet.setSpotlight(true)`＋舞台上方柔和金色光柱＋輕微星火。
    - **點擊與拖曳手感**：
      - 點擊舞台上任一恐龍 → 觸發 `puppet.pokeGiggle()`＋播放 `toySfx.giggle()`（不再只靜音，改為**長按或拖出舞台外**才退場，拖到另一席位即交換！）。
      - 支援從底部托盤拖曳「帽子」（`dataTransfer` `application/x-mumu-hat`）直接放到舞台恐龍頭上戴起（觸發 `toySfx.hatPop()`＋寫入 `save.dinoHats`）。
      - 點擊上方夜空空白處 → 迸出柔和發光彩色氣泡並播放 `toySfx.propChime("sky")`。
    - 保留 `barMode` 透明天空與等比 `cover` 背景縮放，以及 `handleResize` 全斷點防重疊。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T4 — 建立「看圖孵蛋」視覺泡泡系統（`EggBubbleView.js`）取代文字食譜**
  - **目標檔案**：`[新增] src/band/graphics/EggBubbleView.js`、`[修改] src/band/scenes/StageScene.js`、`[修改] src/band/systems/gameplay-wiring.js`
  - **匯出契約**：`export default class EggBubbleView extends Phaser.GameObjects.Container`，方法：`updateState(targetInfo, worldState)`、`wobble()`、`playHatch(onDone)`、`destroy()`。
  - **實作細節**：
    - 舞台左側草地／雪地擺一顆會呼吸微晃的發光大恐龍蛋（熱區 `>= 76×76px`），**全靠圖案溝通、零文字**：
      - 蛋上方浮出 **2–3 顆圓形圖示泡泡**（以純 Phaser `Graphics` 繪製生態圖示：雪花／大樹／水晶；道具圖示：火苗／星樹／蛋／提燈；樂器聲部圖示：鼓／貝斯／馬林巴／豎琴／鈴鐺）。
      - 每個條件達成時，該泡泡底色立刻亮起暖金色並加上綠色打勾圖示；全部條件達成後蛋開始加速搖晃與發光（進度環以 1% 節流重繪）。
      - 4 歲小孩直接戳恐龍蛋會發出 `toySfx.eggCrack()` 喀嚓搖晃並額外加速 `+5` 秒孵化，孵化完成噴出彩色氣球與 `toySfx.hatchFanfare()`！
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T5 — 打造 100% 零文字大圓球底部托盤（`ToyDock.js`＋`toy-icons.js`）**
  - **目標檔案**：`[新增] src/band/ui/toy-icons.js`、`[新增] src/band/ui/ToyDock.js`、`[修改] src/styles/band.css`
  - **匯出契約**：`createToyDock(rootEl, ctx)` → `{ render(), setVisible(bool), setMode("dinos"|"hats"), destroy() }`。
  - **實作細節**：
    - **零可見文字**：整個底部托盤嚴禁任何顯示給小孩看的文字標籤（僅保留 `aria-label` 無障礙屬性），高度壓在 `<= 116px`、奶油描邊圓潤玩具風格（無 `backdrop-filter`！）。
    - **左側 3 顆 `68×68px` 大圓球鈕**：
      1. 播放／暫停大按鈕（暖金圓球）
      2. 隨機合奏大骰子（彩點骰子 SVG）
      3. 恐龍／變裝帽切換鈕（皇冠 SVG，切換中間圓球列為「已解鎖恐龍」或「6 頂可拖曳帽子」）
    - **中間可橫向滑動大圓球列**：
      - 恐龍模式：每顆 `68×68px` 圓球依恐龍真實 `palette` 繪製可愛彩色小恐龍 SVG＋外框為聲部色環；點擊立即送上舞台（或已在場上則讓牠跳起笑），拖曳可精準放到舞台任意席位或聚光燈位！未解鎖不塞滿底欄，改由貼紙冊與孵蛋呈現，避免 4 歲小孩點到一堆鎖頭受挫！
      - 帽子模式：顯示 6 頂彩色帽子圓球＋ 1 顆「摘帽」圓球，支援拖曳到恐龍頭上或點一下幫中央聚光燈恐龍戴上！
    - **右側 2 顆 `68×68px` 大圓球鈕**：無字貼紙收集冊（書本星星 SVG）＋召喚大流星雨（發光星星 SVG）。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T6 — 建立左上角 3 顆無字世界玩具球（`WorldToysBar.js`）與右上角「家長長按 3 秒鎖」（`ParentGate.js`）**
  - **目標檔案**：`[新增] src/band/ui/WorldToysBar.js`、`[新增] src/band/ui/ParentGate.js`
  - **匯出契約**：
    - `createWorldToysBar(rootEl, ctx)` → `{ render(), destroy() }`
    - `createParentGate(rootEl, ctx)` → `{ open(), close(), isOpen(), render(), destroy() }`
  - **實作細節**：
    - **左上角 `WorldToysBar`（零文字）**：3 顆 `64×64px` 圓形圖案玩具球，點一下循環切換＋彈跳音效：
      1. 世界球（雪屋／恐龍谷樹／冰晶灣 SVG）
      2. 天氣球（雪花／極光波浪／流星 SVG）
      3. 營地道具球（營火／星光樹／恐龍蛋／小提燈 SVG）
    - **右上角 `ParentGate`（防誤觸家長鎖）**：
      - 平常只是一顆低調 `44×44px` 鎖頭齒輪圖示（零文字）。
      - 單擊僅輕微左右晃動提示「需長按」；**持續按住 3 秒**（SVG 圓環進度條填滿，`pointerdown` 開始、`pointerup`/`pointercancel` 取消）才開啟家長專區彈窗！
      - 家長專區內才顯示文字：主音量／音樂／營火／雪風／雨聲滑桿、4 語系切換（繁中／簡中／EN／日本語）、桌角窄條模式切換、Demo 願望清單鈕（僅 `IS_STEAM_DEMO === true` 顯示）、重設進度（二次確認）、隱私權／條款／版本號。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T7 — 建立無字「恐龍貼紙收集冊」（`StickerBookModal.js`）**
  - **目標檔案**：`[新增] src/band/ui/StickerBookModal.js`
  - **匯出契約**：`createStickerBookModal(rootEl, ctx)` → `{ open(), close(), toggle(), render(), destroy() }`。
  - **實作細節**：
    - 奶油白繪本大卡片，右上角超大 `64×64px` 圓形關閉鈕（`Esc` 或點背景亦可關）。
    - 頂部只顯示「星星圖示 ＋ 進度條 ＋ `6 / 24` 數字」（**零段落文字**）。
    - 24 張厚白邊貼紙卡網格：
      - **已解鎖**：依恐龍真實 `palette` 渲染的彩色貼紙＋樂器小圖章；點一下播放該恐龍專屬樂句＋`toySfx.giggle()`＋卡片彈跳發光，並附一顆大綠色「上場箭頭」圖示鈕！
      - **未解鎖**：可愛柔和剪影貼紙，下方用 **2–3 顆純圖案小徽章**（生態圖＋道具圖＋樂器圖）提示孵蛋配方，完全不需要讀字！
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T8 — 升級學齡前寬鬆接星（`StarCatchMiniGame.js`）與 Steam Deck／手把星星游標（`gamepad-cursor.js`）**
  - **目標檔案**：`[修改] src/band/systems/StarCatchMiniGame.js`、`[新增] src/band/systems/gamepad-cursor.js`
  - **匯出契約**：`createGamepadCursor(options)` → `{ start(), stop(), isConnected(), destroy() }`。
  - **實作細節**：
    - `StarCatchMiniGame.js` 學齡前化：
      - **移除所有文字提示（刪除 `"Space / Tap"` / `starCatch.hint` 文字）**，改用發光脈動的大星星目標環！
      - 流星放大 2 倍、熱區 **`>= 100×100px`**、判定窗放寬至 **`GOOD_MS = 500` / `PERFECT_MS = 260`**，並且每顆流星本身可**直接點擊接住**（同時支援按 `Space` 或手把 `A` 鍵），接住噴彩虹星塵＋`toySfx.starDing(combo)`＋立即加速恐龍蛋孵化！
    - `gamepad-cursor.js`：輪詢 `navigator.getGamepads()`（無手把時零開銷），左搖桿／十字鍵移動螢幕上大顆暖金發光星星游標，`A` 鍵模擬點擊、`X` 鍵隨機合奏、`Y` 鍵召喚流星雨，Steam Deck 玩家直接把機器交給 4 歲小孩就能玩！
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T9 — 串接學齡前新入口 `src/band/main.js`、`index.html`、`service-worker.js`**
  - **目標檔案**：`[修改] src/band/main.js`、`[修改] index.html`、`[修改] service-worker.js`
  - **實作細節**：
    - `src/band/main.js` 改用 `ToyDock`、`WorldToysBar`、`ParentGate`、`StickerBookModal`、`createToySfx`、`createGamepadCursor`（**移除** `PomodoroWidget`、`BandDock`、`EnvironmentPanel`、`CodexModal` 掛載，不再於主畫面顯示任何文字頁尾或番茄鐘）。
    - 首次啟動自動把 3 隻不同聲部新手恐龍放上舞台（含 1 隻站在中央聚光燈位），玩家點任意處立即解鎖音訊並開始播放柔美合奏。
    - `index.html` 標題與 Meta 更新為 `木木恐龍玩具音樂屋 | Mumu's Dino Music Toybox`，移除主畫面可見 `#app-footer`（隱私與版本資訊已收進 `ParentGate`）。
    - `service-worker.js` 升級 `CACHE_NAME = "mumu-toybox-v1"`，更新 `PRECACHE` 納入所有新增檔案且 0 缺檔。
  - **驗收閘門**：`npm run check` 通過 0 errors / 0 warnings。

- [?] **Step T10 — 更新自動化驗證＋「學齡前零文字紅線」測試與實機截圖總驗收**
  - **目標檔案**：`[修改] tools/test-band-ui.mjs`、`[修改] tools/verify-band-release.mjs`、`[修改] docs/STEAM_LAUNCH_CHECKLIST.md`
  - **實作細節**：
    - `tools/test-band-ui.mjs` 全面改測新學齡前 UI 並新增 **5 條學齡前專屬斷言**：
      1. **零文字紅線**：在 `ParentGate` 與 `StickerBookModal` 關閉時，主畫面 `#band-ui-root` 內所有可見文字節點（排除 `aria-label` 與隱藏元素）總字數 **嚴格等於 `0`**！
      2. **大熱區紅線**：`band.css` 定義 `--band-toy-size: 68px`（`>= 68px`）、零 `backdrop-filter`、保留 `[hidden] { display: none !important; }`。
      3. **家長鎖防誤觸**：單擊家長鎖按鈕**不可開啟**家長專區；持續按住 `>= 3000ms` 才開啟。
      4. **變裝帽與貼紙冊**：6 頂帽子與 24 張無字貼紙渲染正確且未解鎖卡片無段落文字。
      5. **寬鬆接星**：`StarCatchMiniGame.js` 零文字提示且判定窗 `>= 500ms`。
    - `tools/verify-band-release.mjs` 同步驗證 `HATS`（6 頂）、`toy-sfx.js`、24 隻恐龍食譜可達性、`service-worker.js` `mumu-toybox-v1` 0 缺檔。
    - `docs/STEAM_LAUNCH_CHECKLIST.md` 更新為針對 **Steam 親子／Steam Deck（Ages 4–6, Zero-Text）** 的商店文案、標籤（`Family Friendly`, `Cute`, `Music`, `Dinosaurs`, `No Reading Required`）與 15 秒實機預告片腳本。
  - **驗收閘門**：`npm run check && npm run test:band` 0 errors / 0 warnings 全數通過，並完成實機桌機 `1280×720` 與手機 `390×844` 截圖目視確認達 **>= 9.0 / 10.0**。
