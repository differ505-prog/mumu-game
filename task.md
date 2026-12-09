# 木木恐龍玩具音樂屋（Mumu's Dino Music Toybox）— 學齡前 4–6 歲 Steam 上市驗收總表 (`./task.md`)

## 📊 【上市產品成熟度驗收儀表板】
- **當前輪次**：Round 3（實機雙端眼驗結案 ✅）
- **最終總分**：**9.25 / 10.0**（目標 `>= 9.0`，五維度全數 `>= 1.80 >= 1.70`）
- **上市紅線狀態**：✅ **0 項紅線**（0 Console 報錯、0 HTTP 4xx/5xx、主畫面 `innerText === ""` 嚴格零文字、0 死路、0 殘留佔位字、0 貼紙溢位、桌機/手機雙端零裁切）
- **線上實測網址**：`https://differ505-prog.github.io/mumu-game/?v=toybox4`（commit `e45ac8d`）
- **自動化閘門**：`npm run check`（0 errors / 0 warnings）＋ `npm run test:band`（**88 / 88 PASS**：音訊 21 + 學齡前零文字 UI 33 + 上市紅線 34）
- **歸檔紀錄**：完整 10 步細節與歷史版本已歸檔至 `./docs/task-archive.md` 與 `./docs/task-archive-band-v2.md`

## 📈 五維度實機眼驗評分明細（滿分 10.0）
| 維度 | 得分 | 滿分 | 關鍵實機證據 |
| --- | --- | --- | --- |
| 1. 核心價值與業務閉環 | **1.85** | 2.0 | 首屏零字即玩、80% 大舞台、中央聚光燈獨奏、6 頂可拖曳變裝帽、常駐發光恐龍蛋＋打勾圖案泡泡、500ms 寬鬆接星、24 貼紙冊 |
| 2. 視覺工藝與品牌信任感 | **1.85** | 2.0 | 暖棕繪本粗描邊分層恐龍＋極光雪屋／恐龍谷／冰晶灣插畫＋奶油圓球托盤＋零幽靈道具（對標 *Toca Band* × *Pok Pok*） |
| 3. 微互動與多端適配體驗 | **1.90** | 2.0 | 節拍 Squash & Stretch、戳恐龍咯咯笑＋彩泡、桌機 `1280×720` 與手機 `390×844`（雙層托盤＋居中聚光燈）零裁切、貼紙卡 `0/68` 溢位、手把星星游標 |
| 4. 極端邊界與防呆韌性 | **1.85** | 2.0 | 3 秒長按家長鎖單擊不誤開、存檔損毀自動復原＋200 筆分享碼壓測、SW `mumu-toybox-v2` `no-cache` 驗證＋0 缺檔、零 `backdrop-filter` |
| 5. 商業細節與上市合規度 | **1.80** | 2.0 | 主畫面嚴格 0 字全球無語言門檻、家長鎖內 4 語系＋5 音量滑桿＋Demo 願望清單閘門＋隱私聲明、完整 SEO/OG/CSP 與 Electron/Steam 打包組態 |
| **總分** | **9.25** | **10.0** | **✅ 達標放行（>= 9.0 且所有維度 >= 1.7）** |

---

## ✅ 10 步學齡前零文字改造結案清單（Steps T1 – T10）

- [x] **Step T1** — 學齡前趣味擬聲庫（`toy-sfx.js`）＋ 6 款恐龍變裝帽（`hats.js`）＋ `save-manager.js` `dinoHats` 持久化
- [x] **Step T2** — 升級 `DinoPuppet.js`（6 款帽子層、聚光燈狂歡舞、戳了咯咯笑＋彩泡、水平節拍光環）
- [x] **Step T3** — 重構 `StageScene.js`（80% 開放大舞台、中央金色聚光燈獨奏位、單一道具顯示、手機 390px 兩排居中聚光燈與縮放即時對齊）
- [x] **Step T4** — 看圖孵蛋泡泡系統（`EggBubbleView.js`）＋ 最接近配方推薦常駐顯示（`recipe-lure.js`）
- [x] **Step T5** — 100% 零文字大圓球底部托盤（`ToyDock.js`＋`toy-icons.js`＋手機 2 層無裁切 RWD）
- [x] **Step T6** — 左上角 3 顆無字世界玩具球（`WorldToysBar.js`）＋ 右上角 3 秒長按防誤觸家長鎖（`ParentGate.js`）
- [x] **Step T7** — 24 張無字恐龍貼紙收集冊（`StickerBookModal.js`，實機 68 徽章 `0` 溢位）
- [x] **Step T8** — 學齡前 500ms 寬鬆零文字接星（`StarCatchMiniGame.js`）＋ Steam Deck 手把星星游標（`gamepad-cursor.js`）
- [x] **Step T9** — 串接 `main.js`、`index.html`、`service-worker.js`（`mumu-toybox-v2` + `no-cache` ETag 驗證 + 0 缺檔）
- [x] **Step T10** — 88/88 自動化驗證（`test-band-audio` 21 + `test-band-ui` 33 + `verify-band-release` 34）＋ 雙端實機截圖眼驗結案

---

## 🚀 上市後續待辦（Steam 發行實務，非程式碼缺陷）
- 錄製 15 秒實機遊玩預告片與 5 張 1920×1080 商店截圖（參考 `./docs/STEAM_LAUNCH_CHECKLIST.md`）
- 於 Steamworks 申請正式 AppID 並以 `npm run desktop` / `electron-builder` 打包 Windows & macOS 安裝檔
