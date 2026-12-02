# 木木與星聲恐龍谷 — Phaser 3 上市驗收總表 (`./task.md`)

## 📊 上市產品成熟度驗收儀表板
- **當前輪次**：Round 2（已部署至外網進行實機瀏覽器截圖最終目視確認）
- **最新總分**：**待實機截圖目視確認**（目標 >= 9.0 / 10.0；`npm run check` 0 errors / 0 warnings、`SW mumu-v8` 351 項零缺檔）
- **上市紅線**：工程層已清零（`BAD_FONT=0`、`HudOverlay/MusicChallenge` 全數 `setScrollFactor(0)`、`WorldScene` 滿版縮放與 `disableInteractive()`）
- **完整歸檔**：詳見 `./docs/task-archive.md`

---

## ✅ 本輪已驗收項目（G1–G7）
- [x] **G1. 全螢幕 Phaser 3 入口與 `BootScene` 星空載入進度條（21 處 `font:` 修正完成）**
- [x] **G2. Howler.js 真實樂器音訊引擎（18 檔真實木琴／八音盒／豎琴＋搖籃曲）**
- [x] **G3. 活生生 `TitleScene`（動態極光雪夜＋打嗝雲朵怪＋立體開玩主視覺）**
- [x] **G4. `WorldScene` 2400px 橫向捲動雪夜世界＋開場 3 秒吞星演出＋滿螢幕彩蛋**
- [x] **G5. 3 段音樂魔法共鳴關卡（`setScrollFactor(0)` 鎖定視窗）＋夥伴跟隨列車**
- [x] **G6. 終點逗笑雲朵怪 Boss 大合唱高潮演出＋`VictoryScene` 自由沙盒**
- [x] **G7. 全螢幕 HUD（`setScrollFactor(0)` 鎖定視窗）、響應式重佈局與 `mumu-v8` 離線快取**
