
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
