# Steam 親子／學齡前上市檢查清單（Mumu's Dino Music Toybox）

## 1. 商店定位與定價（4–6 歲學齡前零識字剛需市場）
- **產品名稱**：木木恐龍玩具音樂屋（Mumu's Dino Music Toybox）
- **核心賣點**：100% 遊戲內零文字（No Reading Required）、無廣告、無內購、零失敗挫折、家長長按 3 秒鎖、Steam Deck 手把與觸控開箱即玩。
- **建議定價**：NT\$148–198 / \$4.99–6.99 USD（首週發售 -15% 衝願望單轉換）
- **Steam 核心標籤（Top 5）**：`Family Friendly`, `Cute`, `Music`, `Dinosaurs`, `Cozy`（搭配 `Controller`, `Touch-Friendly`, `Relaxing`）

## 2. 商店頁必備膠囊圖規格
- **Header Capsule**：`920 × 430 px`（明亮雪夜恐龍合奏＋中央金色聚光燈木木＋無雜訊大字標題）
- **Main Capsule**：`1232 × 706 px`
- **Small Capsule**：`462 × 174 px`
- **Library Capsule**：`600 × 900 px` / **Library Hero**：`3840 × 1240 px`

## 3. 15 秒首頁預告片分鏡腳本（專給 Steam 爸媽 3 秒下單）
1. **0–3s**：4 歲小朋友手點一下雪地，3 隻大恐龍立刻彈跳演奏暖心五聲旋律（畫面零文字、零選單）。
2. **3–7s**：把恐龍拖到中央**金色聚光燈星星位**，牠瞬間變大開燈光秀跳搞笑獨奏，再幫牠戴上皇冠與墨鏡。
3. **7–11s**：恐龍蛋頭上亮出「營火＋鼓」2 顆圖案泡泡，點亮營火後蛋殼喀嚓裂開蹦出新恐龍＋滿屏彩球！
4. **11–15s**：召喚超大流星雨隨便點都噴彩虹星塵，結尾出現標語：**"Zero Text. Zero Ads. Pure Musical Joy for Ages 4–6. Steam Deck Ready."**

## 4. Steam Next Fest 免費 Demo 開關（`src/band/data/demo-mode.js`）
- 啟用方式：`?demo=1` 或打包時將 `IS_STEAM_DEMO` 設為 `true`。
- 開放內容：完整雪夜營火村、10 隻恐龍、6 頂變裝帽、中央聚光燈與接大星星體驗；願望清單按鈕安全收納於右上角**家長長按 3 秒鎖**內，不干擾小朋友遊玩。

## 5. 上架前最後 5 項檢查
1. `npm run check && npm run test:band`（0 errors / 0 warnings，包含主畫面可見字數 === 0 紅線）。
2. Windows / macOS / Steam Deck（Proton 或原生 Linux）手把星星游標實機測試。
3. Steamworks 設定 30 項成就圖示與 Steam Cloud 存檔路徑。
4. 檢查所有 4 語系（繁中／簡中／英／日）家長專區與商店頁面簡介。
5. 錄製 5 張 1920×1080 無黑邊實機截圖（聚光燈獨奏、戴帽派對、看圖孵蛋、無字貼紙冊、大流星雨）。
