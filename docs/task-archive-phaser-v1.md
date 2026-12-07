# 木木與星聲恐龍谷 — Phaser 3 上市驗收總表 (`./task.md`)

## 📊 上市產品成熟度驗收儀表板
- **當前輪次**：Round 3（實機瀏覽器截圖驗收退回修正單）
- **最新總分**：**5.2 / 10.0**（目標 >= 9.0 / 10.0；實機瀏覽器測出 4 項上市紅線與 3 項視覺瑕疵）
- **各維度現況**：核心玩法互動 0.8/2.0｜視覺質感 1.1/2.0｜音訊與節奏 1.6/2.0｜結構與響應式 0.9/2.0｜商業打磨與穩定度 0.8/2.0
- **上市紅線（全數清零前絕不放行）**：
  1. `WorldScene.js:296,323,337`：`this.add.sprite` 無 Arcade Physics `.body`，進場直接拋 `Uncaught TypeError: this.mumu.setCollideWorldBounds is not a function` 黑屏崩潰。
  2. `TitleScene.js:339-378` / `VictoryScene.js:367-381` / `HudOverlay.js:284-299`：`Container` 子元件使用世界座標 `(x, y)` 而非相對座標 `(0, 0)`，導致開始按鈕、破關雙按鈕、右上角 3 顆 HUD 圖示全部被雙倍平移掉出螢幕外！
  3. `MusicChallenge.js:183`：夥伴示範結束後未重設 `this.stepIndex = 0`，導致玩家怎麼按都答錯（必死卡關 Softlock），且 `pulsePad(note, 0.5)` 縮小而非放大。
  4. `TitleScene.js` 視覺構圖瑕疵：雪地上有一條銳利橫切深藍矩形色塊、雲朵怪壓住標題字「谷 / Valley」、雲朵怪肚子星星被 `bodyGfx` 遮住、主角與三角龍重疊、`handleResize` 未重排 UI。

---

## 🔴 本輪退回修正單（Cursor 請一口氣全數落實，改完全數標記 `[?]`）

- [!] **R3-1. 修復 `WorldScene.js` 進場 Physics 崩潰黑屏與 Boss 合唱清理**
  - **目標檔案**：`src/game/scenes/WorldScene.js`
  - **具體修改要求**：
    1. 將 `createPlayer` (約 L296)、`createFollowerBase` (約 L323)、`createCritters` (約 L337) 的 `this.add.sprite(...)` 全部改為 `this.physics.add.sprite(...)`，確保 `.setCollideWorldBounds(true)` 與 `.body.setAllowGravity(false)` / `.body.setVelocityX(...)` 全部合法存在。
       ```js
       // Before:
       this.mumu = this.add.sprite(200, this.groundY, "mumu");
       this.tri = this.add.sprite(120, this.groundY, "triceratops");
       const sprite = this.add.sprite(cfg.x, this.groundY, cfg.sprite);
       // After:
       this.mumu = this.physics.add.sprite(200, this.groundY, "mumu");
       this.tri = this.physics.add.sprite(120, this.groundY, "triceratops");
       const sprite = this.physics.add.sprite(cfg.x, this.groundY, cfg.sprite);
       ```
    2. 在 `onChorusComplete()`（約 L1033）銷毀或淡出 `this.chorusBeat` 與 `this.chorusText`（避免北極星飛天時圓鈕殘留畫面），並在 `startChorus()` 的圓鈕中心加上 `star` 圖示讓玩家一眼知道這是節拍按鈕。

- [!] **R3-2. 修復 `MusicChallenge.js` 必死卡關 Softlock、去重魔法墊與示範放大動畫**
  - **目標檔案**：`src/game/systems/MusicChallenge.js`
  - **具體修改要求**：
    1. `playDemonstration()`（約 L180-187）在進入玩家回合前**必須重設 `this.stepIndex = 0;`**，否則 `this.melody[this.stepIndex]` 永遠是 `undefined`：
       ```js
       // Before:
       if (this.stepIndex >= this.melody.length) {
           this.scene.time.delayedCall(320, () => {
               this.awaitingPlayer = true;
               if (this.hint) this.hint.setText("換你來按！");
           });
           return;
       }
       // After:
       if (this.stepIndex >= this.melody.length) {
           this.scene.time.delayedCall(320, () => {
               if (!this.active) return;
               this.stepIndex = 0;
               this.awaitingPlayer = true;
               if (this.hint) this.hint.setText("換你來按！");
           });
           return;
       }
       ```
    2. `playDemonstration()`（約 L192）將 `this.pulsePad(note, 0.5);` 改為 `this.pulsePad(note, 1.28);`（示範時發光彈大而非縮小）。
    3. `createPads()`（約 L109）將 `const notes = this.melody.slice(0, 4);` 改為 `const notes = [...new Set(this.melody)].slice(0, 4);` 避免重複音符產生重疊按鍵。

- [!] **R3-3. 修復 `TitleScene.js` 開始按鈕掉出螢幕、移除銳利暗色條、修正構圖重疊與響應式重排**
  - **目標檔案**：`src/game/scenes/TitleScene.js`
  - **具體修改要求**：
    1. **修復開始按鈕 Container 相對座標（L339-378）**：`glow`、`btn`、`text` 必須建立於 `(0, 0)`，`lip` 建立於 `(0, 6)`，再放進 `this.add.container(cx, cy, [glow, lip, btn, text])`；同時加上 `useHandCursor: true`：
       ```js
       // Before:
       const text = this.add.text(cx, cy, label, ...).setOrigin(0.5);
       const glow = this.add.rectangle(cx, cy, w + 22, h + 22, COLOR.WARM, 0.3).setDepth(12);
       const btn = this.add.rectangle(cx, cy, w, h, COLOR.WARM, 1).setStrokeStyle(4, 0xffd75e, 0.95).setDepth(13);
       const lip = this.add.rectangle(cx, cy + 6, w, h, 0xb8860b, 1).setOrigin(0.5).setDepth(12.5);
       const container = this.add.container(cx, cy, [glow, lip, btn, text]);
       // After:
       const text = this.add.text(0, 0, label, { font: font(28), color: "#3a2a00" }).setOrigin(0.5);
       const w = text.width + padX * 2;
       const h = text.height + padY * 2;
       const glow = this.add.rectangle(0, 0, w + 24, h + 24, COLOR.WARM, 0.34);
       const lip = this.add.rectangle(0, 6, w, h, 0xb8860b, 1);
       const btn = this.add.rectangle(0, 0, w, h, COLOR.WARM, 1).setStrokeStyle(4, 0xfff3b0, 0.95);
       const container = this.add.container(cx, cy, [glow, lip, btn, text]);
       container.setSize(w, h);
       container.setDepth(20);
       container.setInteractive(
           new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
           Phaser.Geom.Rectangle.Contains
       );
       if (container.input) container.input.cursor = "pointer";
       ```
    2. **移除銳利橫切暗色塊（L78-82）**：刪除 `this.add.rectangle(this.w / 2, this.h, this.w, this.h * 0.42, COLOR.NIGHT, 0.42)`，改用柔軟的多層垂直漸層（以 `Phaser.Textures.CanvasTexture` 或 12 層遞增透明帶 `alpha: 0.0 -> 0.34` 平滑過渡，無任何銳利邊界線）。
    3. **防重疊商業級構圖（支援直向手機 390–640px 與橫向桌機 1280×720）**：
       - **標題**：字級 `const titleSize = Math.min(50, Math.max(28, Math.floor(this.w * 0.068)));`，Y 座標固定在 `this.h * 0.16`，副標在 `titleY + Math.max(36, titleSize * 0.92)`。
       - **打嗝雲朵怪**：放在 `(this.w * 0.5, this.h * 0.39)`（標題正下方、主按鈕正上方，**絕不壓住標題文字**），縮放 `Math.min(0.84, Math.max(0.62, this.w / 960))`。
       - **出發找星星主按鈕**：放在 `(this.w * 0.5, this.h * 0.60)`。
       - **木木與三角龍**：左右對稱站立於雪地 `groundY = this.h * 0.91`，`triceratops` 位於 `this.w * 0.24`（`setFlipX(false)`）、`mumu` 位於 `this.w * 0.76`，響應式縮放 `const actorScale = Math.min(0.42, Math.max(0.26, Math.min(this.w / 1700, this.h / 1800)));`，兩者與按鈕完全不重疊。
    4. **完整 `handleResize()`**：當 `Math.abs(newW - this.w) > 8 || Math.abs(newH - this.h) > 8` 時，使用 120ms debounce 呼叫 `this.scene.restart()`（若未正在切換至 `WorldScene`），確保直轉橫或視窗縮放時極光、飄雪、標題、雲朵怪、角色與主按鈕 100% 重新對齊。

- [!] **R3-4. 修復 `CloudMonster.js` 圖層順序讓肚子裡的發光星星清晰可見**
  - **目標檔案**：`src/game/entities/CloudMonster.js`
  - **具體修改要求**：
    - 目前 L56-67 先 `this.add(this.starGlow)` / `this.add(this.star)`，L97 才 `this.add([this.bodyGfx, ...])`，導致雲球本體完全蓋住肚子裡的星星！
    - 請改為**先 `this.add(this.bodyGfx)`**，再加入 `this.starGlow` 與 `this.star`（定位在肚子下方 `(0, 20)`，半透明微光 `starGlow alpha: 0.35`、`star alpha: 0.92`、`scale: 0.24`），最後再加入眼睛、腮紅、嘴巴，讓北極星在雲朵怪肚子裡閃閃發亮！

- [!] **R3-5. 修復 `HudOverlay.js` 右上角 3 顆 HUD 按鈕掉出螢幕的 Container 座標錯誤**
  - **目標檔案**：`src/game/ui/HudOverlay.js`
  - **具體修改要求**：
    - `createIconButton(x, y, size, kind, onClick)`（L282-302）中，`bg` 與 `iconGfx` 放進 `container(x, y, ...)` 前必須使用相對座標 `(0, 0)`：
      ```js
      // Before:
      const bg = this.scene.add.circle(x, y, size / 2, COLOR.NIGHT, 0.55);
      ...
      const iconGfx = this.scene.add.graphics();
      iconGfx.setScrollFactor(0);
      iconGfx.setPosition(x, y);
      // After:
      const bg = this.scene.add.circle(0, 0, size / 2, COLOR.NIGHT, 0.62);
      ...
      const iconGfx = this.scene.add.graphics();
      iconGfx.setScrollFactor(0);
      iconGfx.setPosition(0, 0);
      ```
    - 保留獨立的 `hit = this.scene.add.zone(x, y, size, size)` 在世界（螢幕 `scrollFactor(0)`）座標 `(x, y)`，並確認 `handleResize()` 時同步更新 `btn.setPosition(nx, ny)` 與 `hit.setPosition(nx, ny)`。

- [!] **R3-6. 修復 `VictoryScene.js` 破關雙按鈕掉出螢幕、柔和漸層背景與響應式重排**
  - **目標檔案**：`src/game/scenes/VictoryScene.js`
  - **具體修改要求**：
    1. `createButton(x, y, label, onClick)`（L362-387）：將 `text`、`glow`、`face` 改為建立在 `(0, 0)`，`lip` 建立在 `(0, 6)`，再放進 `this.add.container(x, y, [glow, lip, face, text])`，並加上 `if (container.input) container.input.cursor = "pointer";`。
    2. `createButtons()`（L321-352）：窄螢幕（`this.w < 580`）改為上下排列（`cy - 34` 與 `cy + 42`），寬螢幕左右並排（`cx - 145` 與 `cx + 145`），確保雙按鈕永不裁切。
    3. `createBackground()`（L63-66）：移除銳利深藍矩形塊，改為平滑垂直漸層；`handleResize()` 加上 120ms debounce `this.scene.restart()`（保留 `sandboxIndex` 透過 `scene.restart({ sandboxIndex: this.sandboxIndex })`）。

- [!] **R3-7. 強化 `main.js` 全域未捕獲錯誤防白屏並升級 `service-worker.js` 至 `mumu-v9`**
  - **目標檔案**：`src/game/main.js`、`service-worker.js`
  - **具體修改要求**：
    1. 在 `src/game/main.js` 的 `bootstrap()` 加入 `window.addEventListener("error", ...)` 與 `window.addEventListener("unhandledrejection", ...)`，若發生未捕獲錯誤則立即呼叫 `showErrorCard("遊戲遇到一點小狀況，請點一下重新整理再出發。")`（禁止使用 `console.log`）。
    2. 將 `service-worker.js` 的 `CACHE_NAME` 從 `"mumu-v8"` 升級為 `"mumu-v9"`，確保所有瀏覽器立即刷新至修正版。

---

## ✅ 驗證要求（Cursor 交付前必過）
1. 執行 `npm run check`（`tsc --noEmit && eslint . && sweep`）必須 **0 errors / 0 warnings**。
2. 所有 `[!]` 項目逐一落實並改為 `[?]`，嚴禁啟動或操作任何本地伺服器 Port。
