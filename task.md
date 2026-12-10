# 《木木恐龍玩具音樂屋》無字敘事重構 — 原子施工表 (`./task.md`)

## 📊 【上市產品成熟度驗收儀表板】
- **當前輪次**：Round 0（《尋找失落的星星樂章》白皮書導入，重構啟動）
- **規格聖經**：嚴格對照 [docs/STORY_BIBLE.md](./docs/STORY_BIBLE.md) 與 [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)
- **目標分數**：**>= 9.0 / 10.0**（五維度全數 `>= 1.7`、零上市紅線、**主畫面 100% 零文字**）

---

## 🤖 低階模型按表操課鐵律（每步必守，違者視為失敗）
1. **嚴格順序推進**：依序實作最前面的 `- [ ]` 步驟；**嚴禁保留番茄鐘或成人合奏碼程式碼**。
2. **「三零」紅線**：主畫面（未開家長鎖前）`#band-ui-root` 可見文字 **嚴格等於 0**；零 Game Over / 倒數壓力；鎖定 C 大調五聲音階 `90 BPM`。
3. **Phaser 3 與樣式鐵律**：`Phaser.GameObjects.Container` 內所有子元件僅用**相對座標 `(0, 0)`**；`band.css` **嚴禁使用 `backdrop-filter`**；必須保留 `[hidden] { display: none !important; }`。
4. **潔淨與版控紅線**：`src/band/` 零 `console.log`、零 `TODO`、零 `Lorem ipsum`、零 Unicode Emoji、零外部 CDN；任何新增 `.js` 檔必須同步寫入 `service-worker.js` `PRECACHE`。嚴禁啟動或關閉 `:8787` 等任何 Port。
5. **每步強驗證**：每完成一步即執行該步驗收指令至 `0 errors / 0 warnings`，再將 `- [ ]` 改為 `- [x]`（若為 Cursor 閉環改 `[?]`）。

---

## 🧱 10 步原子施工清單（Steps N1 – N10）

- [ ] **Step N1 — 清債：拔除番茄鐘與成人合奏碼，建立兒童向進度存檔、3 隻新手恐龍與兒童成就**
  - **目標檔案**：`[刪除] src/band/ui/PomodoroWidget.js`、`[刪除] src/band/ui/BandDock.js`、`[刪除] src/band/ui/EnvironmentPanel.js`、`[刪除] src/band/ui/CodexModal.js`、`[刪除] src/band/systems/focus-timer.js`；`[修改] src/band/data/dinos.js`、`[修改] src/band/state/save-manager.js`、`[修改] src/band/data/achievements.js`、`[修改] src/band/systems/achievement-tracker.js`、`[修改] tools/band-locale/data.tsv`、`[修改] service-worker.js`、`[修改] tools/test-band-audio.mjs`、`[修改] tools/verify-band-release.mjs`
  - **實作細節**：
    1. 刪除已廢棄成人番茄鐘／舊 UI 模組並移除 `PRECACHE` 對應項；`dinos.js` 改為預設解鎖 **3 隻**（`mumu-marimba`、`mumu-drum`、`pocket-bass`），確保 `cloud-harp`/`star-bell`/`frosty-marimba` 改在 `snow-night` 不用 `star-tree`/`lantern` 即可孵化，讓玩家真能從 3 隻玩到 **6 隻觸發第一幕**（同步更新 `test-band-audio.mjs` 與 `verify-band-release.mjs` 紅線 1f 與漸進解鎖測試）。
    2. `save-manager.js` 移除 `encodeBandCode`/`decodeBandCode`/`focusMinutes`/`pomodorosDone`/`stardust`；改為 `introSeen: false`、`candiesFed: 0`、`milestonesSeen: []`、`unlockedThemes: ["snow-night"]`、`dinoHats: {}`；同步更新 `verify-band-release.mjs` 紅線 6 改測新存檔防呆（不再測試 `encodeBandCode`）。
    3. `achievements.js` + `achievement-tracker.js` + `data.tsv` 全部替換為 24–30 項純兒童成就（含 `first-dong`、`little-spotlight`、`campfire-jam-6`、`aurora-float-12`、`spotlight-relay-18`、`star-patissier-10`、`hat-stylist-6`、`aurora-chorus-24` 等），移除所有 `pomodoro`/`focus`/`share`/`import`/`stardust` 與 `pomo.*`/`share.*`/`codex.*` 廢棄語系鍵，再執行 `npm run gen:locales`。
  - **驗收閘門**：`npm run gen:locales && npm run check && node tools/verify-band-release.mjs` 通過 0 錯（`src/band/` 搜尋 `pomodoro|BandCode|focusTimer` 為 `0` 筆）。

- [ ] **Step N2 — 升級擬聲庫（`toy-sfx.js`）＋ 廢除 45–95 秒被動等待孵蛋（`recipe-lure.js`）**
  - **目標檔案**：`[修改] src/band/audio/toy-sfx.js`、`[修改] src/band/systems/recipe-lure.js`
  - **實作細節**：
    1. `toy-sfx.js` 保留原匯出並新增無文字演技擬聲：`whirlwind()`（白噪音濾波掃頻風聲）、`heartbeat()`（低沉咚咚）、`slideWhistle(up?)`（拎起滑稽哨聲）、`thump()`（觸地軟膠低音鼓）、`shiver()`（冷到發抖牙齒喀喀聲）、`snore()`（呼呼低頻雙音）、`gulp(step)`（吃糖音階上揚吞嚥）、`fireworkPop()`（煙火綻放叮咚）。若 `audioCtx` 為 `null` 一律靜默無報錯。
    2. `recipe-lure.js` 廢除 `progress >= required` 自動倒數孵蛋！改為**情境戲劇狀態機**：
       - 為每隻未解鎖恐龍依 `recipe` 自動判定戲劇類型 `dramaKind`: `"cold"`（有營火/提燈或特定場景）、`"sleepy"`（需樂器聲部喚醒）、`"shy"`（需切換天氣）、`"hungry"`（極光／流星系或第 4 類嘴饞蛋，需吃滿 `3` 顆星星軟糖）。
       - 只有條件已達成（`readyToHatch === true`）後連戳 `3` 下（`tapReadyEgg()`）或對 `"hungry"` 蛋餵滿 `3` 顆星星軟糖（`feedCandy()`）才呼叫 `onHatch(dino)`！新增 `idleSeconds` 累計至 `>= 20` 回傳 `needsHintBeacon: true`。
  - **驗收閘門**：`npm run check && node tools/test-band-audio.mjs` 通過 0 錯。

- [ ] **Step N3 — 12 秒零文字開場動畫 Cold Open（`IntroDirector.js`）**
  - **目標檔案**：`[新增] src/band/scenes/IntroDirector.js`、`[修改] src/band/scenes/StageScene.js`、`[修改] src/band/main.js`、`[修改] service-worker.js`
  - **實作細節**：
    1. `IntroDirector.js` 匯出 `playColdOpen(scene, { toySfx, onDone })`：按《白皮書 §二.1》四段時序（總長 12s，**全程零文字**）演出：`0–3s` 營地溫暖結晶蛋＋木木打瞌睡；`3–6s` 藍色旋風粒子捲走 24 顆星星飛往夜空＋`toySfx.whirlwind()`＋`heartbeat()`；`6–9s` 木木驚醒垂耳找到鼓棒敲兩下＋`boing()`/`thump()`；`9–12s` 金色音波飛向左側蛋發出 `eggCrack()` 微笑跳動，結尾自動交棒給 `StageScene.showOnboardingHand()` 並寫入 `save.introSeen = true`。
    2. 點擊左上或家長重設進度後從頭播放一次；將 `./src/band/scenes/IntroDirector.js` 加入 `service-worker.js` `PRECACHE`。
  - **驗收閘門**：`npm run check && node tools/verify-band-release.mjs` 通過 0 錯。

- [ ] **Step N4 — 全場眼神追蹤（Social Gaze）＋ Q 彈物理軟膠手感（Squash & Stretch）**
  - **目標檔案**：`[修改] src/band/graphics/DinoPuppet.js`、`[修改] src/band/scenes/StageScene.js`
  - **實作細節**：
    1. `DinoPuppet.js` 新增 `setGazeTarget(worldX, worldY)`（`null` 回正）：計算容器與目標點向量，限制 `eyeL`/`eyeR`/`eyeHighlights` 在眼眶 `±3.5px` 內平滑偏移，營造全場齊刷刷仰頭看人的喜劇生命感。
    2. 新增 `setLifted(bool)`：拖曳拎起時 `scaleY = baseScale * 1.15, scaleX = baseScale * 0.88`＋輕微搖擺循環並播 `toySfx.slideWhistle(true)`；放下觸地時播 `toySfx.thump()` 並做一次 `scaleY: 0.82 -> 1`, `scaleX: 1.18 -> 1`（`Bounce.easeOut`）。
    3. `StageScene.js` 在 `update()` 依優先級決定凝視目標：**拖曳中恐龍 > 剛破殼恐龍 > 中央聚光位恐龍**，群播給所有場上恐龍。
  - **驗收閘門**：`npm run check` 通過 0 錯。

- [ ] **Step N5 — 中央聚光燈「人來瘋 16 分音符變奏」＋ 6 組相鄰夥伴互動小劇場**
  - **目標檔案**：`[修改] src/band/audio/band-mixer.js`、`[修改] src/band/graphics/DinoPuppet.js`、`[修改] src/band/scenes/StageScene.js`
  - **實作細節**：
    1. `band-mixer.js`：當恐龍站上中央聚光位（Slot 2）演奏時，除既有的 `+3 dB`（`1.22`）主角增益與側邊柔順外，動態把其偶數空拍補上五聲音階裝飾音（16 分／8 分花式 Solo Pattern 變奏），不改寫 `dinos.js` 原資料；同步使 `DinoPuppet.setSpotlight(true)` 改為陶醉微笑弧線眼＋噴愛心與金色音符粒子。
    2. `StageScene.js` 每滿 8 小節檢查相鄰席位是否命中《白皮書 §四.4》6 組好朋友組合（火系＋怕冷、`mumu-conductor`＋任一夥伴、雙睡眠系、`brachio`＋矮龍、雙鼓手、雙雲/和聲）：命中時兩隻恐龍靠攏演出小動畫（噴火花取暖／敬禮華彩／打哈欠愛心／摸頭跳躍噴星）＋對應擬聲。
  - **驗收閘門**：`npm run check && node tools/test-band-audio.mjs` 通過 0 錯。

- [ ] **Step N6 — 恐龍蛋「4 種演戲式過家家互動」與 20 秒呼吸提示燈**
  - **目標檔案**：`[修改] src/band/graphics/EggBubbleView.js`、`[修改] src/band/scenes/StageScene.js`、`[修改] src/band/systems/gameplay-wiring.js`、`[修改] src/band/ui/WorldToysBar.js`
  - **實作細節**：
    1. `EggBubbleView.js` 重構為《白皮書 §三.1》**單一漫畫思考氣泡**＋4 種戲劇演技：
       - `"cold"`：蛋殼結霜＋高頻微微發抖打噴嚏＋「小火苗／太陽」氣泡（玩家把可拖曳營火/提燈拖到蛋旁取暖，或切溫暖場景即暖融轉好）。
       - `"sleepy"`：蛋戴睡帽＋緩慢呼吸＋「特定樂器」氣泡（玩家放上對應聲部恐龍奏出音波飛過去震醒）。
       - `"shy"`：蛋縮在雪堆／草叢陰影後方露雙眼偷看＋「雪花／極光／流星」氣泡（切換天氣就滾出來微笑）。
       - `"hungry"`：蛋張小嘴咕嚕叫＋「發光星星軟糖」氣泡＋「吃飽分數 `0..3` 小星點」。
    2. 達成情境後右側出現跳動小手，連戳 3 下出現裂痕直接爆開破殼；若玩家同顆蛋停滯超過 **20 秒**（`needsHintBeacon`），自動讓對應世界球／樂器恐龍球／紫色流星鈕亮起柔和呼吸金光 `toy-ball--beacon` 引導。
  - **驗收閘門**：`npm run check` 通過 0 錯。

- [ ] **Step N7 — 「發光星星軟糖」實體雙重玩法（餵蛋打嗝 ＋ 恐龍 8 小節魔法變聲）**
  - **目標檔案**：`[修改] src/band/audio/sampler.js`、`[修改] src/band/audio/band-mixer.js`、`[修改] src/band/systems/StarCatchMiniGame.js`、`[修改] src/band/scenes/StageScene.js`、`[修改] src/band/systems/gameplay-wiring.js`
  - **實作細節**：
    1. `StarCatchMiniGame.js`：每接住 1 顆大流星，即在舞台草地上掉落 1 顆可拖曳發光的「**星星軟糖**」（場景最多同時保留 5 顆，超出自動吃掉最舊一顆免卡滿）。
    2. 玩家可拖曳星星軟糖到：
       - **左側恐龍蛋**：觸發 `toySfx.gulp(fedCount)`＋彩色音符小嗝，對 `"hungry"` 蛋吃滿 3 顆直接破殼孵化；一般蛋直接推進裂痕一段。
       - **舞台上任一恐龍**：恐龍打彩虹音符嗝，啟動 **8 小節「魔法變聲期」**（`DinoPuppet.setMagicAura(true)` 閃耀彩虹外框；`sampler.js` 對魔法狀態下的槽位改用太空合成器／水晶泛音音色演奏 8 小節後平滑恢復）。
  - **驗收閘門**：`npm run check && node tools/test-band-audio.mjs` 通過 0 錯。

- [ ] **Step N8 — 四幕派對高潮（6 / 12 / 18 / 24 隻）＋ 場景解鎖路牌 ＋ 迪斯可星光球**
  - **目標檔案**：`[新增] src/band/scenes/MilestoneDirector.js`、`[修改] src/band/scenes/StageScene.js`、`[修改] src/band/ui/WorldToysBar.js`、`[修改] src/band/main.js`、`[修改] service-worker.js`
  - **實作細節**：
    1. `WorldToysBar.js`：初始僅開放 `snow-night`（基礎道具 `campfire`/`dino-egg`）；`dino-valley` 需集滿 `6` 隻解鎖、`crystal-bay` 與進階道具（`star-tree`/`lantern`）需集滿 `12` 隻解鎖（未解鎖顯示小鎖標記但點了柔和彈跳並指向蛋不報錯）。務必確保前 `6` 隻在 `snow-night`、`7–12` 隻在 `snow-night`＋`dino-valley` 免進階道具即可全數解鎖，**分段可達性 0 死鎖**！
    2. `MilestoneDirector.js` 實作《白皮書 §二.2》4 幕 **12 秒無字慶祝安可秀**（集滿 6/12/18/24 且未演過時自動觸發，寫入 `save.milestonesSeen`）：
       - **6 隻（第一幕）**：七彩魔法營火＋全場戴派對帽旋轉副歌＋木牌翻面開啟【恐龍谷】。
       - **12 隻（第二幕）**：極光布幕＋恐龍低重力空中翻跟斗合奏＋降流星雨，開啟【冰晶極光灣】與星光樹/提燈。
       - **18 隻（第三幕）**：聚光燈接力輪秀 2 小節＋彩虹彩帶，解鎖金色皇冠特效。
       - **24 隻（終幕）**：24 恐龍輪番謝幕合唱＋夜空炸出**恐龍形狀五聲音階煙火**，並於主畫面永久出現右上「**迪斯可星光球**」按鈕（隨時點擊一鍵觸發七彩燈光＋煙火安可）。
    3. 將 `./src/band/scenes/MilestoneDirector.js` 加入 `service-worker.js` `PRECACHE`。
  - **驗收閘門**：`npm run check && node tools/verify-band-release.mjs` 通過 0 錯（證明 6/12/18/24 進度漸進解鎖 0 死鎖）。

- [ ] **Step N9 — 更新 Steam 上市商店文案、預告片分鏡與貼紙收集冊慶祝體驗**
  - **目標檔案**：`[修改] docs/STEAM_LAUNCH_CHECKLIST.md`、`[修改] src/band/ui/StickerBookModal.js`、`[修改] src/band/ui/ParentGate.js`
  - **實作細節**：
    1. `StickerBookModal.js`：與《Story Bible》對齊，未解鎖格依蛋的 4 種戲劇類型顯示一致純圖案線索（含發抖火苗／睡帽音符／躲貓貓天氣／星星軟糖），點擊右上或進度條旁無字里程碑圖章（6/12/18/24 星星）可重看已解鎖的派對安可秀！
    2. `ParentGate.js`：確認無任何番茄鐘或合奏碼文字殘留，保留音量 5 軌、4 語系、窄條模式、Demo 願望清單鈕、重設進度（含重置 `introSeen` / `milestonesSeen`）、隱私權與版本。
    3. `docs/STEAM_LAUNCH_CHECKLIST.md`：更新中英日主標語、三大家長買單理由、30 秒預告片腳本與 6–30 個新兒童向 Steam 成就列表。
  - **驗收閘門**：`npm run check` 通過 0 錯。

- [ ] **Step N10 — 全自動戲劇與「三零」紅線總驗收＋雙端實機截圖結案**
  - **目標檔案**：`[修改] tools/test-band-audio.mjs`、`[修改] tools/test-band-ui.mjs`、`[修改] tools/verify-band-release.mjs`、`[修改] service-worker.js`
  - **實作細節**：
    1. `service-worker.js` 升版至 `CACHE_NAME = "mumu-toybox-v4"` 並維持 `no-cache` ETag 驗證與 `PRECACHE` 0 缺檔。
    2. `test-band-audio.mjs` / `test-band-ui.mjs` 新增驗證：**Zero-Text**（主畫面 0 字）、**Zero-Debt**（全專案搜尋 `pomodoro` / `encodeBandCode` 為 0）、**Cold Open & 4-Act Milestones**（匯出與 6/12/18/24 解鎖無死鎖）、**4 種恐龍蛋戲劇互動＋星星軟糖餵蛋/8 小節變聲**、**Social Gaze & Squash/Stretch & 6 組相鄰彩蛋**、**家長 3 秒長按鎖**。
    3. 執行 `npm run check && npm run test:band` 至 **0 errors / 0 warnings** 全數通過，將 `./task.md` 狀態標為 `[?]` 交給總監進行桌面 `1280×720` 與手機 `390×844` 實機瀏覽器眼驗達標 `>= 9.0 / 10.0`。
  - **驗收閘門**：`npm run check && npm run test:band` 全部通過（`0 failed / 0 errors / 0 warnings`）。
