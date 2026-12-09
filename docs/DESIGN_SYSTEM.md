# 木木恐龍玩具音樂屋（Mumu's Dino Music Toybox）— 學齡前 4–6 歲 Steam 商業級設計系統 (`docs/DESIGN_SYSTEM.md`)

> 本文件為執行 `./task.md` 的唯一視覺、音訊、互動與防呆準則。目標定位：**Steam 全球親子／Steam Deck 熱銷標準（9.0 / 10.0）—— 100% 零遊戲內文字、對標 *Toca Band* × *Pok Pok* 的學齡前互動恐龍音樂玩具屋**。

---

## 1. 學齡前 4–6 歲五大鐵律（違反任一條即退回）
1. **遊戲主畫面零文字（Zero-Text Gameplay）**：
   - 嚴禁在遊戲主畫面出現中英日說明文字、專有名詞（節奏／低音／和聲／BPM／番茄鐘／分享碼）、段落故事或頂部文字法律頁尾。
   - **唯一允許文字的位置**：藏於右上角「家長鎖（長按 3 秒圓環進度）」開啟後的**家長專區（Parent Gate Modal）**（音量滑桿、語言、Steam 願望清單、隱私與版本資訊）。
2. **超大玩具級觸控熱區（`>= 68×68px`）**：
   - 所有小孩會按的圓球玩具鈕、恐龍托盤頭像、舞台席位、帽子、恐龍蛋與流星，熱區一律 `>= 68×68px`（流星更需 `>= 100×100px`），支援滑鼠、觸控螢幕、鍵盤與手把。
3. **80% 開放大舞台**：
   - 底部托盤必須精簡為**單排大圓球拖曳列（高度 `<= 120px`）**，把超過 80% 畫面留給明亮手繪世界與放大 1.35 倍的可愛恐龍。
4. **看圖就懂（Visual Affordance Over Text）**：
   - 孵蛋條件直接用 **2–3 個圖案氣泡**（例如 `[營火圖示] + [鼓圖示]`）浮在恐龍蛋上方，達成的條件立刻發金光打勾，完全不寫字。
   - 拖起恐龍時，可放下的席位與中央**金色聚光燈獨奏位**自動呼吸放大發光引導落點。
5. **零失敗、零懲罰、滿屏笑點（Toyetic Joy）**：
   - 沒有倒數失敗、沒有扣分、沒有任何報錯術語；戳任何恐龍都會咯咯笑／跳躍／噴泡泡、戳天空可切換晝夜或下音符雨、給恐龍戴搞笑帽子會有俏皮音效。

## 2. 色彩體系（明亮溫暖繪本玩具感，告別深沉成人暗藍）
- **世界生態背景（3 大繪本場景沿用）**：
  - 雪夜營火村 `snow-night`（`assets/scenes/christmas.webp`）
  - 恐龍果園谷 `dino-valley`（`assets/scenes/valley.webp`）
  - 冰晶泡泡灣 `crystal-bay`（`assets/scenes/ice-age.webp`）
- **玩具圓球與貼紙冊色彩**：
  - 奶油糖白底：`#fff9ed`（深暖棕粗描邊 `#2d1e15`、寬 `3px`）
  - 暖金聚光燈：`#ffd166` / `#ff9f45`
  - 5 大聲部色彩（直接畫在恐龍圓球外框，不寫聲部文字）：鼓 `#ff7b72`、低音 `#4ade80`、旋律 `#ffd166`、和聲 `#38bdf8`、星鈴 `#c084fc`。

## 3. 音訊與俏皮擬聲規範
- **沿用 90 BPM C 大調五聲對拍引擎**（`src/band/audio/{clock,sampler,ambience,band-mixer}.js`）：怎麼拖放都永遠對拍好聽、6 軌齊鳴經主壓縮器不破音。
- **補齊學齡前趣味擬聲庫（`src/band/audio/toy-sfx.js`）**：
  - 純 Web Audio 合成俏皮童趣音效（零外部依賴、零延遲）：恐龍咯咯笑（giggle）、Q 彈啵啵跳（boing）、戴帽子咻啵聲（hatPop）、蛋殼喀嚓裂開（eggCrack）、歡呼驚喜和弦（hatchFanfare）、接星閃耀音（starDing）、營火／搖樹叮噹聲（propChime）。

## 4. 效能與程式碼防呆紅線
- **零 `backdrop-filter: blur(...)`**：嚴禁在 WebGL 畫布上使用毛玻璃濾鏡，避免低階機／無頭瀏覽器合成卡頓。
- **保留 `[hidden] { display: none !important; }`** 避免隱藏恢復卡誤顯。
- **Phaser 3 鐵律**：`Container` 子元件一律用相對座標 `(0, 0)`；Text 必寫 `font: "700 20px ..."`；固定 HUD 必加 `.setScrollFactor(0)`。
- **零禁詞**：`src/band/` 內零 `console.log`、零 `TODO`、零 `Lorem ipsum`、零 Unicode Emoji（所有圖示使用乾淨彩色 SVG 或 Phaser `Graphics`）。
