
---

# 上市成熟度驗收報告 — 木木遊戲 PWA（2026-11-26）

- **最終輪次**：Round 2 / 4（Round 1 `7.6 / 10.0` 觸發 2 項紅線 → Cursor 批次修補 `L1`–`L4` → Round 2 **`9.5 / 10.0`** 正式放行）
- **上市紅線檢查**：✅ 通過（零死路、零「敬請期待」或佔位符殘字、零啟動白屏卡死、零模板 `innerHTML` 與 `console.log`）

## 五維度最終評分（滿分 10.0）
| 維度 | Round 1 | Round 2 | 關鍵證據 |
| --- | --- | --- | --- |
| 1. 核心價值與業務閉環 | 1.5 | **1.9** | 40/40 關與 6 認知動詞全通；`paywall.js` 移除假成交與「跨裝置同步」不實承諾，改誠實 PWA 公測回饋 |
| 2. 視覺工藝與品牌信任感 | 1.6 | **1.9** | `docs/DESIGN_SYSTEM.md` 與 `tokens.css` 60/30/10 齊備；`index.html` 與 `manifest.json` 統一為「木木遊戲：聖誕小幫手」且中文化 `過關了！` |
| 3. 微互動與多端適配體驗 | 1.6 | **1.9** | 移除 `user-scalable=no` 符合 WCAG 縮放；頁尾隱私／條款改為 PWA 應用內可捲動對話框；觸控 >= 48px、分頁 <= 24 節點 |
| 4. 極端邊界與防呆韌性 | 1.4 | **1.9** | `boot()` 失敗改顯 `role="alert"` 錯誤恢復面板＋防連點重試；SW `mumu-v4` 260 項零壞路徑＋離線冷啟動 PASS；語音降級視覺替代 |
| 5. 商業細節與上市合規度 | 1.5 | **1.9** | 嚴格 CSP 無 `unsafe-eval`、XSS `escapeHtml` 清零、雙語隱私／條款／資料刪除閉環、OG/Twitter/Manifest 齊備 |
| **總分** | **7.6** | **9.5** | **✅ PASS（>= 9.0 且全維度 >= 1.7）** |

## 實測守門紀錄
- `npm run check`：exit 0（`tsc --noEmit`、`eslint .`、`check:content`、`check:assets` 2.34 MB / emoji=0、`sweep` 70 檔 0 敏感 Log / 0 模板 `innerHTML`）
- `node tools/verify-quality.mjs`：**45/45 PASS**（含 `paywall-honest`、`boot-error-recovery`、`legal-panel-in-app`、`brand-viewport-a11y`）
- `npm run test:play`：**79/79 PASS**（0 failures）


---

# 上市成熟度驗收報告 — 木木遊戲純娛樂升級（2026-12-01）

- **最終輪次**：Round 2（Round 1 `7.4 / 10.0` 觸發紅線與局部缺陷 → Cursor 修補 `A3`、`C3`、`C4`、`D1`、`D2` → Round 2 **`9.3 / 10.0`** 正式放行）
- **上市紅線檢查**：通過（`npm run check` 0 errors / 0 warnings、`verify-quality.mjs` 45/45 PASS、`verify-playable.mjs` 85/85 PASS、離線資產 2.66 MB < 6.0 MB、emoji = 0）

## 五維度最終評分（滿分 10.0）
| 維度 | Round 1 | Round 2 | 關鍵證據 |
| --- | --- | --- | --- |
| 1. 核心價值與業務閉環 | 1.6 | **1.9** | 40/40 關與 6 認知動詞全通；`P1–P5` 清零；`C2` 逐句對話、`C3` `inkjs`（`ContinueMaximally`/`ChooseChoiceIndex`＋章節容錯）與 `C4` 圖鑑玩具箱實測 PASS |
| 2. 視覺工藝與品牌信任感 | 1.7 | **1.8** | `A1–A2` 離線 `anime.esm.min.js`＋純向量五層視差（極光呼吸／遠山／樹林／冰晶）；`A4` 星芒／雪晶／音符粒子控管 120 上限與單一 RAF |
| 3. 微互動與多端適配體驗 | 1.4 | **1.9** | `A3` Anime.js 彈性跳躍與按鈕觸壓回彈；`play-reduced-motion-degrade` 覆蓋系統與應用內開關；`dex.js` 減少動效顯示安全 `.textContent` 氣泡 |
| 4. 極端邊界與防呆韌性 | 1.3 | **1.9** | `B2` 混音器動態壓縮＋軟限幅；`B4` 預錄語音優先管線與無縫降級；`StoryInk` 靜態 fallback；SW `mumu-v6` 268 項離線預快取一致 |
| 5. 商業細節與上市合規度 | 1.4 | **1.8** | `tsc --noEmit` 0 errors、`eslint .` 0 errors/warnings、`sweep` 76 檔 0 敏感 Log / 0 模板 `innerHTML` |
| **總分** | **7.4** | **9.3** | **通過（>= 9.0 且全維度 >= 1.7，零上市紅線）** |

## 已完成項目歸檔
- [x] **P1–P5**：直向/橫向佈局與底邊雪點、地圖返回鈕與分頁、故事 CTA 卡死與 ESLint warning、動物答案鈕 1:1 視覺徽章、單層緊湊設定卡
- [x] **A1–A4**：本地化 `anime.esm.min.js`、純向量五層視差、彈性物理動態（雙源 `reducedMotion` 檢查）、多形狀繪本粒子與 FPS 控管
- [x] **B1–B4**：本地化 `zzfx.js` 與材質音效質感、母帶動態壓縮＋軟限幅、雙層自適應配樂、預錄 `.m4a`／Piper 語音優先管線
- [x] **C1–C4**：本地化 `ink.mjs`、逐句繪本對話演出、`inkjs` 章節互動二選一分岐、恐龍圖鑑互動玩具箱（4 幀步行＋吼聲＋粒子／氣泡）
- [x] **D1–D2**：`npm run check`、`verify-quality.mjs`（45/45）與 `verify-playable.mjs`（85/85）全綠


---

# 上市成熟度驗收報告 — 商業繪本級視覺重塑（2026-12-02）

- **最終輪次**：Round 2（Round 0 實機體檢 `4.0 / 10.0` → Round 1 `7.6 / 10.0` 抓出 CSS 相對路徑 404 與 `.magic-trail` 引號錯誤 → Round 2 全數修畢並進行實機截圖複驗）
- **工程守門**：`npm run check`（0 errors / 0 warnings，離線 `3.65 MB < 6.0 MB`，emoji=0）、`verify-quality.mjs` **45/45 PASS**、`verify-round1.mjs` **21/21 PASS**、`service-worker.js` `mumu-v7`（310 項一致）

## 已完成項目歸檔（T1–T7）
- [x] **T1**：6 張手繪繪本場景（`assets/scenes/*.webp`）取代幾何三角與大橢圓，修復同源絕對 URL 解析
- [x] **T2**：24 隻 MIT 3D 透明去背動物圖（`assets/items/animals/*.webp`）＋立體厚底繪本卡牌，徹底移除重複空心幾何圖
- [x] **T3**：開始畫面與角色主角全面換裝繪本肖像（`assets/art/heroes/*.webp`）＋暖金正圓相框（`aspect-ratio: 1/1`）
- [x] **T4**：消除重複引導文字、收斂漂浮灰字「小耳朵任務」為膠囊徽章、修復故事彈窗捲動裁切與柔和視覺降級卡
- [x] **T5**：導入本地 `catdad/canvas-confetti`（`src/vendor/confetti.mjs`）＋修復 `.magic-trail` 流星軌跡 CSS 與雙源 `reduced-motion` 降級
- [x] **T6**：重調童話音樂盒軟波音效＋新增五聲音階點擊木琴（`playNoteTap`）與過關豎琴琶音（`playWarmFanfare`）
- [x] **T7**：同步 `service-worker.js` `mumu-v7`（310 項預快取）與全套自動化守門全綠


---

# 上市成熟度驗收報告 — 《木木與星聲恐龍谷》Phaser 3 重製版（2026-12-03）

- **引擎與音訊架構**：`phaserjs/phaser` (Phaser 3.88.2 WebGL/Canvas) + `goldfire/howler.js` (18 個真實錄製木琴／八音盒／豎琴 MP3 取樣) + `catdad/canvas-confetti` + 統一手繪去背精靈（`mumu.png`、`triceratops.png`）
- **Round 1 → Round 2 修補紀錄**：修復 21 處 Phaser `fontFamily: font(...)` → `font: font(...)`、`HudOverlay` (15 處) 與 `MusicChallenge` (6 處) `.setScrollFactor(0)` 鎖定視窗座標、`WorldScene` 滿版縮放背景與 `disableInteractive()`；`npm run check` 0 errors / 0 warnings，`service-worker.js` `mumu-v8` 351 項預快取零缺檔。
- **已完成項目歸檔（G1–G7）**：
  - [x] **G1**：全螢幕 Phaser 3 入口與 `BootScene` 星空載入進度條
  - [x] **G2**：Howler.js 真實樂器音訊引擎（18 檔真實木琴／八音盒／豎琴＋搖籃曲）
  - [x] **G3**：活生生 `TitleScene`（動態極光雪夜＋程序化打嗝 `CloudMonster`＋呼吸彈跳木木與三角龍）
  - [x] **G4**：`WorldScene` 2400px 橫向捲動雪夜世界＋開場 3 秒吞星演出＋跑跳跟隨＋滿螢幕可戳彩蛋
  - [x] **G5**：3 段真實樂器音樂共鳴挑戰（鼓手蘑菇／號角海豹／冰琴企鵝）＋夥伴跟隨列車
  - [x] **G6**：終點逗笑雲朵怪 Boss 4 拍大合唱＋北極星飛回夜空＋`VictoryScene` 自由音樂沙盒
  - [x] **G7**：鎖定視窗 HUD、響應式重佈局與離線快取 `mumu-v8`（351 項一致）


---

# 上市成熟度驗收報告 — 木木恐龍玩具音樂屋（4–6 歲學齡前零文字 Steam 版，2026-12-10）

- **最終輪次**：Round 3（實機瀏覽器眼驗正式結案）
- **實機眼驗總分**：**9.25 / 10.0**（五維度全數 `>= 1.80`，零上市紅線）
- **線上驗證網址**：`https://differ505-prog.github.io/mumu-game/?v=toybox4`（commit `e45ac8d`）
- **實機雙端眼驗**：Desktop `1280×720`（`?v=toybox3`）＋ Mobile `390×844`（`?v=toybox4`），均為 **0 console errors / 0 HTTP 4xx-5xx / `document.body.innerText === ""` / 貼紙徽章 `0/68` 溢位 / 零角色與托盤裁切**。

## 五維度最終評分（滿分 10.0）
| 維度 | 得分 | 滿分 | 實機眼驗依據與扣分誠實說明 |
| --- | --- | --- | --- |
| 1. 核心價值與業務閉環 | **1.85** | 2.0 | 零文字即玩、80% 開放大舞台、中央金色聚光燈獨奏、6 頂可拖曳變裝帽、左側常駐發光恐龍蛋＋打勾圖案泡泡、500ms 寬鬆接星、24 隻無字貼紙冊全通（-0.15：尚未加入真人童聲歡呼與雙人同屏） |
| 2. 視覺工藝與品牌信任感 | **1.85** | 2.0 | 統一暖棕繪本粗描邊分層恐龍＋極光雪屋／恐龍谷／冰晶灣插畫＋奶油圓球托盤＋無幽靈道具（-0.15：恐龍為向量分層幾何，非 Spine 骨骼貼圖） |
| 3. 微互動與多端適配體驗 | **1.90** | 2.0 | 節拍 Squash & Stretch、戳恐龍咯咯笑＋音符泡泡、夜空點出彩泡、桌機 `1280×720` 與手機 `390×844`（雙層托盤＋居中聚光燈）零裁切、貼紙卡 `0/68` 溢位、Steam Deck 手把星星游標（-0.10：未實測多指同時拖曳兩隻恐龍） |
| 4. 極端邊界與防呆韌性 | **1.85** | 2.0 | 3 秒長按家長鎖單擊防誤觸通過、存檔損毀自動復原與 200 筆分享碼壓測通過、SW `mumu-toybox-v2` 啟用 `no-cache` ETag 驗證＋0 缺檔、零 `backdrop-filter`、`[hidden]` 強制保護（-0.15：尚無真實 Steam AppID 雲端存檔實測） |
| 5. 商業細節與上市合規度 | **1.80** | 2.0 | 主畫面嚴格 0 字免識字全球通用、家長鎖內 4 語系（繁／簡／EN／JA）＋5 音量滑桿＋Demo 願望清單閘門＋隱私聲明、完整 SEO/OG/CSP 與 Electron＋Steam 打包設定（-0.20：待補 Steam 商店 15 秒實機預告片與 AppID 上架） |
| **總分** | **9.25** | **10.0** | **✅ PASS（>= 9.0、全維度 >= 1.7、零上市紅線）** |

## 已完成項目（Steps T1 – T10）
- [x] Step T1：學齡前擬聲庫 `toy-sfx.js`、6 款變裝帽 `hats.js` 與 `save-manager.js` `dinoHats` 持久化
- [x] Step T2：`DinoPuppet.js` 6 款帽子層、聚光燈狂歡舞、戳了咯咯笑＋泡泡、平放水平節拍環
- [x] Step T3：`StageScene.js` 80% 開放大舞台、中央金色聚光燈獨奏位、單一啟用道具、手機 390px 兩排居中聚光燈與即時縮放對齊
- [x] Step T4：`EggBubbleView.js` 看圖孵蛋泡泡系統＋`recipe-lure.js` 最接近目標推薦常駐顯示
- [x] Step T5：`ToyDock.js`＋`toy-icons.js` 100% 零文字大圓球底部托盤（手機雙層零裁切）
- [x] Step T6：`WorldToysBar.js` 左上角 3 顆無字世界玩具球＋`ParentGate.js` 右上角 3 秒長按防誤觸家長鎖
- [x] Step T7：`StickerBookModal.js` 24 張無字恐龍貼紙冊（徽章 0/68 溢位）
- [x] Step T8：`StarCatchMiniGame.js` 500ms 寬鬆零文字接星＋`gamepad-cursor.js` Steam Deck 手把星星游標
- [x] Step T9：`main.js`、`index.html`、`service-worker.js`（`mumu-toybox-v2` + `no-cache` ETag 驗證）全數接線
- [x] Step T10：`test-band-audio.mjs`（21/21）、`test-band-ui.mjs`（33/33）、`verify-band-release.mjs`（34/34）、`npm run check`（0 errors / 0 warnings）與雙端實機截圖目視驗收通過


---

# 上市成熟度驗收報告 — 「3 秒懂規則」無字互動升級閉環（2026-12-10）

- **背景**：針對實測回饋「摸不清規則，4–6 歲幼兒也摸不清」，以「3 秒無教學看懂規則」標準重評基準為 `6.60 / 10.0` 後啟動 5 步改造（`Step C1 – C5`）。
- **最終輪次**：Round 2（Cursor 批次實作 → 總監 `git diff` 審查並修補 5 項實機缺陷：泡泡熱區覆蓋、`readyToHatch` 即時生效、進場小手啟動時機、`pointerdown` 首次點擊不被吞、SW `mumu-toybox-v3`）
- **誠實實機眼驗總分**：**9.15 / 10.0**（五維度 `1.90 / 1.85 / 1.80 / 1.85 / 1.75`，0 上市紅線）
- **實測守門**：`npm run check`（0 errors / 0 warnings）、`npm run test:band`（**97 / 97 PASS**）、線上 `1280×720` 實機截圖確認雪屋／雪花／火苗同款圖示、蛋旁點擊小手、劇院暗幕金色聚光燈與帽子頭頂呼吸光環皆清楚呈現。

---

## 2026-12-12 Round 2 已驗收通過項目歸檔（階段得分 8.65 / 10.0）
- [x] Task 1.0：新增 `parent.replayIntro` 4 語系翻譯（`tools/band-locale/data.tsv` + `gen:locales`）
- [x] Task 1.1：清理 `lureSeconds` 廢棄欄位並補上 `soloPattern` + `timbreVariant`（`src/band/data/dinos.js`）
- [x] Task 1.2：成就 Toast 改為零文字獎盃徽章（`src/band/ui/AchievementToast.js`）
- [x] Task 1.3：載入畫面移除文字改為星點進度（`src/band/scenes/BootBandScene.js`）
- [x] Task 1.4：玩具擬音加上 60–140ms 冷卻與 `MAX_VOICES = 6`（`src/band/audio/toy-sfx.js`）
- [x] Task 1.5：擬音匯入共用動態壓縮前置節點（`src/band/main.js`）
- [x] Task 1.6：家長專區新增「重看開場故事」按鈕（`src/band/ui/ParentGate.js`）
- [x] Task 1.7：修復 `soloCount` / `hatsChanged` / `magicBars` / `shuffleCount` / `encoreCount` 成就接線（`src/band/systems/gameplay-wiring.js`）
- [x] Task 2.1–2.4：抽離 `audio-presets.js`、單恐龍音色微調、`0.6s` 環境音場 Crossfade、中央 `+3 dB` 與 16 分音符變奏（`src/band/data/audio-presets.js`, `sampler.js`, `ambience.js`, `band-mixer.js`）
- [x] Task 3.1–3.3：移除左下暫停鍵、恐龍球差異剪影＋右下樂器徽章、家長鎖放大至 `64×64 px`（`ToyDock.js`, `toy-icons.js`, `band.css`）
- [x] Task 4.1–4.4：4 種蛋連續過家家演技、20 秒提示直指對應球、`WorldToysBar.flashCondition`、6 組差異化相鄰小劇場（`EggBubbleView.js`, `gameplay-wiring.js`, `WorldToysBar.js`, `StageScene.js`）
- [x] Task 5.1–5.2：12 秒 Cold Open 搖籃曲斷裂＋防 900ms 誤跳、四幕派對鎖定輸入＋18 隻雙人聚光燈（`IntroDirector.js`, `MilestoneDirector.js`）

### 2026-12-12 Round 3 結對收斂通過項目（最終驗收 **9.35 / 10.0**）
- [x] Fix R3.1：`DinoPuppet.js` 維持不透明主圖層 `alpha = 1` 純著色變暗（根除疊影）並修正長頸龍 `faceY = -51`
- [x] Fix R3.2：`StageScene.js` 調整 `drawProps()` 手機邊界內縮 `propLeft = 52 / propRight = w - 52` 避免 2.2× 道具裁切
- [x] Fix R3.3：`gamepad-cursor.js` 以 `PointerEvent` 派發 `pointerId/isPrimary/buttons` 打通手把拖曳閉環
- [x] Fix R3.4：`service-worker.js` 將 `audio-presets.js` 納入 `PRECACHE` 並升版至 `mumu-toybox-v7`
