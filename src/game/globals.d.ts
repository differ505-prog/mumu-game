/**
 * Global runtime type declarations for vendored Phaser 3 and Howler.js UMD scripts.
 *
 * 設計說明：
 * - Phaser / Howler 皆以 UMD 全域腳本載入，型別以 `any` 近似（避免引入 @types 依賴）。
 * - `Phaser` 同時被當作「值」與「型別命名空間」使用（例如 `Phaser.Scene`），
 *   故以 `declare namespace Phaser { ... }` 提供最小可用成員。
 * - 命名空間內所有成員皆為 `any`，確保對 Phaser 3.88 實際 API 零阻礙。
 */

declare namespace Phaser {
    /** 場景基底類別。 */
    type Scene = any;
    /** 場景管理器。 */
    type SceneManager = any;
    /** 顯示物件基底類別。 */
    type GameObjects = any;
    /** 物理引擎。 */
    type Physics = any;
    /** 輸入控制器。 */
    type Input = any;
    /** 幾何工具。 */
    type Geom = any;
    /** 數學工具。 */
    type Math = any;
    /** 緩動函式庫。 */
    type Ease = any;
    /** 渲染器。 */
    type Renderer = any;
    /** 音效管理。 */
    type Sound = any;
    /** 場景物件（Phaser 3.60+）。 */
    type GameObjects3 = any;
    /** 色彩工具。 */
    type Display = any;
    /** 邊界工具。 */
    type Scale = any;
    /** 鍵盤物件。 */
    type Input2 = any;
    /** 補間動畫。 */
    type Tweens = any;
    /** 時間軸事件。 */
    type Time = any;
    /** 粒子發射器。 */
    type GameObjects4 = any;
}

declare const Phaser: any;

declare const Howl: any;
declare const Howler: any;

interface Window {
    /** 遊戲實例（僅供除錯檢視，不輸出 console）。 */
    __mumuGame?: any;
}
