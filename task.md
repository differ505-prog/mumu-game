# 《木木恐龍玩具音樂屋》商業上市級驗收單 (`./task.md`)

## 📊 【上市產品成熟度驗收儀表板】
- **最終輪次**：Round 3（**正式通過上市驗收**，歷次紀錄已歸檔至 [docs/task-archive.md](./docs/task-archive.md)）
- **最終評分**：**9.35 / 10.0**（零上市紅線、五維度全數 `>= 1.85`、主畫面 100% 零文字）
  - 1. 核心價值與業務閉環 `1.90`
  - 2. 視覺工藝與品牌信任感 `1.85`
  - 3. 微互動與多端適配體驗 `1.85`
  - 4. 極端邊界與防呆韌性 `1.85`
  - 5. 商業細節與上市合規度 `1.90`
- **靜態與回歸驗證**：`npm run check` (`tsc` / `eslint` / `sweep`) ＋ `npm run test:band`（音訊 21 + UI 61 + 上市紅線 35 = **117/117 通過**）

---

## ✅ Round 3 最終驗收清單（全數 `[x]`）

- [x] **Fix R3.1**：根除 `DinoPuppet.setDimmed` 半透明圖層疊影並修正長頸龍眼睛高度（`src/band/graphics/DinoPuppet.js`）
- [x] **Fix R3.2**：修正手機版 2.2× 放大營地道具貼邊裁切（`src/band/scenes/StageScene.js`）
- [x] **Fix R3.3**：將手把拖曳事件升級為 `PointerEvent` 相容（`src/band/systems/gamepad-cursor.js`）
- [x] **Fix R3.4**：補齊離線快取 `audio-presets.js` 並升版快取鍵至 `mumu-toybox-v7`（`service-worker.js`）
