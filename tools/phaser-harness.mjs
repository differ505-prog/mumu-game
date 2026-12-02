/**
 * Phaser 3 可玩性測試骨架。
 *
 * 目的：提供一個**不依賴瀏覽器**的最小 Phaser 執行環境，
 * 讓驗收腳本得以實際「跑」本專案的場景邏輯（而非僅做靜態字串比對）。
 *
 * 提供：
 *   createPhaserEnv()   建立模擬的 Phaser 全域（含 GameObjects／Scene／Tween 最小實作）
 *   loadGameModule()   以 vm 載入 src/game/** 的 ES module
 *   makeScene()        建立一個假的 Scene 實例並跑 create()
 *   flush()            推進 microtask 佇列
 *
 * 設計限制：
 * - 僅模擬本專案實際使用的 Phaser API 子集（場景、容器、圓形、文字、
 *   精靈、圖形、補間、輸入、攝影機）。
 * - 不追求像素級真實渲染；重點在於「場景建立流程不拋錯」與
 *   「關鍵物件確實被建立」兩項可驗收契約。
 */

import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, "..");

/* ------------------------------------------------------------------ */
/* 最小 Phaser 模擬                                                    */
/* ------------------------------------------------------------------ */

/**
 * Phaser 顯示物件的基底類別（mock）。
 *
 * 本專案的實體皆以 `extends Phaser.GameObjects.Container` 撰寫，
 * 故此處必須提供可被 extends 的**真實類別**。
 */
class MockGameObject {
    /**
     * @param {string} type
     */
    constructor(type) {
        this.type = type;
        this.x = 0;
        this.y = 0;
        this.width = 100;
        this.height = 100;
        this.alpha = 1;
        this.visible = true;
        this.depth = 0;
        this.scaleX = 1;
        this.scaleY = 1;
        this.rotation = 0;
        this.text = "";
        this.texture = { key: "" };
        this.list = [];
        this.data = new Map();
        this.angle = 0;
        this.flipX = false;
        this.flipY = false;
        this.originX = 0.5;
        this.originY = 0.5;
        this.tint = 0xffffff;
        this.interactive = false;
        /** 物理 body（Phaser 在啟用 arcade physics 時注入）。 */
        this.body = {
            velocity: { x: 0, y: 0 },
            acceleration: { x: 0, y: 0 },
            allowGravity: true,
            immovable: false,
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            setAllowGravity(v) { this.allowGravity = v; return this; },
            setImmovable(v) { this.immovable = v; return this; },
            setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; return this; },
            setVelocityX(x) { this.velocity.x = x; return this; },
            setVelocityY(y) { this.velocity.y = y; return this; },
            setAccelerationY(y) { this.acceleration.y = y; return this; },
            setDragX() { return this; },
            setDragY() { return this; },
            setBounce() { return this; },
            setSize() { return this; },
            setOffset() { return this; },
            setCollideWorldBounds() { return this; },
            setMaxVelocity() { return this; },
            updateFromGameObject() { return this; }
        };
    }

    setPosition(x, y) { this.x = x; this.y = y; return this; }
    setOrigin(x, y) { this.originX = x; this.originY = y; return this; }
    setScale(x, y) { this.scaleX = x; this.scaleY = y ?? x; return this; }
    setDepth(d) { this.depth = d; return this; }
    setAlpha(a) { this.alpha = a; return this; }
    setVisible(v) { this.visible = v; return this; }
    setSize(w, h) { this.width = w; this.height = h; return this; }
    setDisplaySize(w, h) { this.width = w; this.height = h; return this; }
    setText(t) { this.text = t; return this; }
    setColor(c) { this.textColor = c; return this; }
    setStrokeStyle() { return this; }
    setFillStyle() { return this; }
    setInteractive() { this.interactive = true; return this; }
    setData(k, v) { this.data.set(k, v); return this; }
    getData(k) { return this.data.get(k); }
    setTint(t) { this.tint = t; return this; }
    setTexture(t) { this.texture = { key: t }; return this; }
    setFlipX(v) { this.flipX = v; return this; }
    setFlipY(v) { this.flipY = v; return this; }
    setName() { return this; }
    setScrollFactor() { return this; }
    setOriginToCenter() { return this; }
    setTextStyle() { return this; }
    clear() { return this; }
    fillStyle() { return this; }
    lineStyle() { return this; }
    fillRect() { return this; }
    fillCircle() { return this; }
    fillEllipse() { return this; }
    fillTriangle() { return this; }
    fillPoints() { return this; }
    fillRoundedRect() { return this; }
    fillGradientStyle() { return this; }
    lineBetween() { return this; }
    strokeRect() { return this; }
    strokeCircle() { return this; }
    strokeEllipse() { return this; }
    strokeTriangle() { return this; }
    strokePoints() { return this; }
    strokePath() { return this; }
    beginPath() { return this; }
    closePath() { return this; }
    moveTo() { return this; }
    lineTo() { return this; }
    fillPath() { return this; }
    arc() { return this; }
    slice() { return this; }
    save() { return this; }
    restore() { return this; }
    translateCanvas() { return this; }
    scaleCanvas() { return this; }
    rotateCanvas() { return this; }
    setBlendMode() { return this; }
    setAngle() { return this; }
    setRotation() { return this; }
    play() { return this; }
    stop() { return this; }
    destroy() { this.destroyed = true; return this; }
    on() { return this; }
    once() { return this; }
    off() { return this; }
    emit() { return this; }
    add() { this.list.push(...arguments); return this; }
    remove() { return this; }
    setPadding() { return this; }
    setWordWrapWidth() { return this; }
    setShadow() { return this; }
    setLetterSpacing() { return this; }
    setResolution() { return this; }
    setActive() { return this; }
    setVelocity() { return this; }
    setVelocityX() { return this; }
    setVelocityY() { return this; }
    setGravityY() { return this; }
    setBounce() { return this; }
    setCollideWorldBounds() { return this; }
    setImmovable() { return this; }
    setAllowGravity() { return this; }
    setAccelerationY() { return this; }
    setDragX() { return this; }
    setDragY() { return this; }
    setMaxVelocity() { return this; }
    setSizeToFrame() { return this; }
    setCrop() { return this; }
    setMask() { return this; }
    clearMask() { return this; }
    setPipeline() { return this; }
    setPostPipeline() { return this; }
    getBounds() { return { x: this.x, y: this.y, width: this.width, height: this.height }; }
    getBody() { return { velocity: { x: 0, y: 0 }, allowGravity: true, x: this.x, y: this.y }; }
    fadeIn() { return this; }
    fadeOut() { return this; }
    fadeFrom() { return this; }
    flash() { return this; }
    shake() { return this; }
    pan() { return this; }
    zoomTo() { return this; }
    zoom() { return this; }
    scrollX(v) { if (v !== undefined) this._scrollX = v; return this._scrollX ?? 0; }
    scrollY(v) { if (v !== undefined) this._scrollY = v; return this._scrollY ?? 0; }
    setBounds() { return this; }
    setViewport() { return this; }
    setZoom() { return this; }
    setBackgroundColor() { return this; }
    centerOn() { return this; }
    startFollow() { return this; }
    stopFollow() { return this; }
    getWorldPoint(x, y) { return { x, y }; }
}

/**
 * 建立一個 Phaser 顯示物件的最小模擬。
 * @param {string} type
 * @returns {any}
 */
function makeGameObject(type) {
    return new MockGameObject(type);
}

/**
 * 建立模擬的 Phaser 全域物件。
 * @returns {any}
 */
function createPhaserGlobal() {
    const tweens = {
        add(config) {
            const targets = Array.isArray(config.targets) ? config.targets : [config.targets];
            const tween = {
                config,
                targets,
                isPlaying: true,
                isComplete: false,
                stop() { this.isPlaying = false; this.isComplete = true; return this; },
                complete() { this.isComplete = true; return this; },
                pause() { return this; },
                resume() { return this; },
                setProgress() { return this; },
                update() {}
            };
            return tween;
        },
        addCounter() { return { value: 0, start: 0 }; },
        killAll() {},
        killTweensOf() {}
    };

    const scene = {
        add: {
            container() {
                const c = makeGameObject("Container");
                c.list = [];
                c.add = function (...items) { c.list.push(...items); return c; };
                c.remove = function (...items) {
                    c.list = c.list.filter((i) => !items.includes(i));
                    return c;
                };
                return c;
            },
            circle() { return makeGameObject("Circle"); },
            ellipse() { return makeGameObject("Ellipse"); },
            rectangle() { return makeGameObject("Rectangle"); },
            triangle() { return makeGameObject("Triangle"); },
            star() { return makeGameObject("Star"); },
            polygon() { return makeGameObject("Polygon"); },
            line() { return makeGameObject("Line"); },
            arc() { return makeGameObject("Arc"); },
            text() { return makeGameObject("Text"); },
            image() { return makeGameObject("Image"); },
            sprite() { return makeGameObject("Sprite"); },
            graphics() { return makeGameObject("Graphics"); },
            zone() { return makeGameObject("Zone"); },
            particleEmitter() { return makeGameObject("ParticleEmitter"); },
            particles() { return makeGameObject("ParticleEmitter"); },
            tileSprite() { return makeGameObject("TileSprite"); },
            group() { return makeGameObject("Group"); },
            renderTexture() { return makeGameObject("RenderTexture"); },
            camera() { return makeGameObject("Camera"); },
            existing(obj) { return obj; },
            removeExisting() {},
            factory() { return { type: "Factory" }; }
        },
        tweens,
        time: {
            delayedCall(delay, cb) {
                return { delay, callback: cb, isActive: true, remove() { this.isActive = false; } };
            },
            addEvent() { return { remove() {} }; }
        },
        input: {
            keyboard: {
                addKey() { return { isDown: false, on() {}, off() {} }; },
                addKeys() { return {}; },
                on() {},
                off() {},
                createCursorKeys() {
                    return {
                        left: { isDown: false }, right: { isDown: false },
                        up: { isDown: false }, down: { isDown: false }
                    };
                }
            },
            on() {},
            off() {},
            once() {}
        },
        cameras: {
            main: makeGameObject("Camera")
        },
        scale: {
            width: 1280,
            height: 800,
            on() {},
            off() {},
            events: { on() {}, off() {}, emit() {} }
        },
        registry: {
            data: new Map(),
            get(k) { return this.data.get(k); },
            set(k, v) { this.data.set(k, v); return this; },
            has(k) { return this.data.has(k); },
            remove(k) { this.data.delete(k); }
        },
        events: { on() {}, off() {}, once() {}, emit() {} },
        load: {
            image() {},
            audio() {},
            spritesheet() {},
            atlas() {},
            on() {},
            once() {},
            start() {}
        },
        textures: {
            exists() { return true; },
            get() {
                return {
                    getFrameNames: () => [],
                    getSourceImage: () => ({ width: 256, height: 256 }),
                    setFilter() { return this; }
                };
            }
        },
        anims: { create() {}, play() {}, exists() { return false; } },
        sound: { add() {}, play() {} },
        game: { canvas: { width: 1280, height: 800 } },
        physics: {
            arcade: {
                staticGroup() { return makeGameObject("Group"); },
                group() { return makeGameObject("Group"); }
            },
            add: {
                image() { return makeGameObject("Image"); },
                sprite() { return makeGameObject("Sprite"); },
                existing(obj) { return obj; },
                group() { return makeGameObject("Group"); },
                staticGroup() { return makeGameObject("Group"); },
                collider() { return { destroy() {} }; },
                overlap() { return { destroy() {} }; }
            },
            world: {
                setBounds() {},
                setGravityY() {},
                bounds: { width: 2400, height: 800 }
            }
        },
        sys: { events: { on() {}, off() {}, once() {}, emit() {} } },
        make: {
            graphic() { return makeGameObject("Graphics"); },
            colorStyle() { return { setFillStyle() {}, setStrokeStyle() {} }; }
        },
        children: { remove() {} }
    };

    const Phaser = {
        AUTO: "AUTO",
        WEBGL: "WEBGL",
        CANVAS: "CANVAS",
        Scale: { RESIZE: "RESIZE", FIT: "FIT", ENVELOP: "ENVELOP", CENTER_BOTH: "CENTER_BOTH", NONE: "NONE" },
        Math: {
            Between(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },
            FloatBetween(min, max) { return Math.random() * (max - min) + min; },
            Clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
            Distance: { Between(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); } },
            DegToRad(d) { return (d * Math.PI) / 180; },
            RadToDeg(r) { return (r * 180) / Math.PI; }
        },
        Geom: {
            Circle: class Circle {
                constructor(x, y, radius) { this.x = x; this.y = y; this.radius = radius; }
                static Contains() { return false; }
            },
            Rectangle: class Rectangle {
                constructor(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; }
            },
            Point: class Point { constructor(x, y) { this.x = x; this.y = y; } }
        },
        Ease: new Proxy({}, { get: () => ({ easeInOut: 0 }) }),
        Curves: { getLinear: () => ({ getPoint: () => ({ x: 0, y: 0 }) }) },
        Display: { Color: { GetColor() { return 0xffffff; } } },
        Input: { Keyboard: { KeyCodes: new Proxy({}, { get: (_, k) => k }) } },
        Utils: { String: { UpperCase: (s) => s.toUpperCase() } },
        VERSION: "3.88.2"
    };

    /*
     * 基底類別：本專案的場景／實體皆以 `extends Phaser.Scene` 或
     * `extends Phaser.GameObjects.Container` 撰寫，故 mock 必須提供
     * **可被 extends 的實值建構子**，否則類別定義階段即會拋錯。
     */
    Phaser.Scene = class Scene {
        /**
         * 場景基底類別：建構時將 harness 注入的 mock scene 欄位複製到 this。
         *
         * 真實 Phaser 由 SceneManager 於場景建立後注入各子系統；
         * 本 mock 以「模組層級的 currentScene」模擬同一行為：
         * harness 先掛上 env.scene，再 new 出實例，基底類別便能取用
         * add / scale / cameras / registry 等子系統。
         *
         * @param {{ key?: string }} [config]
         */
        constructor(config) {
            const src = Phaser.__currentScene;
            if (src) {
                for (const key of Object.keys(src)) {
                    if (key === "sys" || key === "scene" || key === "sceneKey" || key === "key") continue;
                    this[key] = src[key];
                }
                this.sys = src.sys;
                this.scene = src;
                this.sceneKey = src.sceneKey;
            }
            if (config && config.key) {
                this.sceneKey = config.key;
                if (this.sys) this.sys.settings = { key: config.key };
            }
        }

        /** 建立場景生命週期方法（由子類別覆寫）。 */
        init() {}
        preload() {}
        create() {}
        update() {}
        shutdown() {}
    };

    Phaser.GameObjects = {
        Container: class Container extends MockGameObject {
            /**
             * @param {any} scene
             * @param {number} x
             * @param {number} y
             * @param {any[]} [children]
             */
            constructor(scene, x, y, children) {
                super("Container");
                this.scene = scene;
                this.x = x || 0;
                this.y = y || 0;
                this.list = children ? [...children] : [];
                /**
                 * 加入子物件。
                 * @param {...any} items
                 * @returns {any}
                 */
                this.add = (...items) => {
                    this.list.push(...items);
                    return this;
                };
                /**
                 * 移除子物件。
                 * @param {...any} items
                 * @returns {any}
                 */
                this.remove = (...items) => {
                    this.list = this.list.filter((i) => !items.includes(i));
                    return this;
                };
            }
        },
        GameObject: class GameObject extends MockGameObject {},
        Image: class Image extends MockGameObject {},
        Sprite: class Sprite extends MockGameObject {},
        Text: class Text extends MockGameObject {},
        Graphics: class Graphics extends MockGameObject {},
        Zone: class Zone extends MockGameObject {},
        Circle: class Circle extends MockGameObject {},
        Rectangle: class Rectangle extends MockGameObject {},
        Triangle: class Triangle extends MockGameObject {},
        Ellipse: class Ellipse extends MockGameObject {},
        Star: class Star extends MockGameObject {},
        Polygon: class Polygon extends MockGameObject {},
        Line: class Line extends MockGameObject {},
        Arc: class Arc extends MockGameObject {},
        Group: class Group extends MockGameObject {}
    };

    return { Phaser, scene };
}

/* ------------------------------------------------------------------ */
/* Howler 模擬                                                         */
/* ------------------------------------------------------------------ */

/**
 * 建立模擬的 Howler 全域。
 * @returns {any}
 */
function createHowlerGlobal() {
    const played = [];
    const howlProto = {
        play() { played.push(this._src); return 1; },
        stop() {},
        pause() {},
        volume() { return this; },
        fade() { return this; },
        loop() { return this; },
        once() { return this; },
        on() { return this; },
        unload() {},
        seek() { return this; }
    };

    const Howl = function (config) {
        Object.assign(this, howlProto);
        this._src = (config && config.src) || [];
        this._volume = config && config.volume !== undefined ? config.volume : 1;
    };

    const Howler = {
        mute(flag) { Howler._muted = flag; return Howler; },
        volume() { return 1; },
        _muted: false,
        ctx: {
            state: "running",
            resume() { Howler.ctx.state = "running"; return Promise.resolve(); },
            suspend() { Howler.ctx.state = "suspended"; }
        }
    };

    return { Howl, Howler, played };
}

/* ------------------------------------------------------------------ */
/* 環境建立                                                            */
/* ------------------------------------------------------------------ */

/**
 * 建立模擬的遊戲環境。
 * @returns {any}
 */
export function createPhaserEnv() {
    const { Phaser, scene } = createPhaserGlobal();
    const { Howl, Howler, played } = createHowlerGlobal();

    // 追蹤 interval／timeout handle，以便測試結束後清除（避免行程無法退出）
    /** @type {any[]} */
    const timers = [];

    const win = {
        Phaser,
        Howl,
        Howler,
        device: { touch: false, platform: "desktop" },
        addEventListener() {},
        removeEventListener() {},
        matchMedia: () => ({
            matches: false,
            media: "",
            addEventListener() {},
            removeEventListener() {}
        }),
        localStorage: {
            _d: new Map(),
            getItem(k) { return this._d.has(k) ? this._d.get(k) : null; },
            setItem(k, v) { this._d.set(k, String(v)); },
            removeItem(k) { this._d.delete(k); },
            clear() { this._d.clear(); }
        },
        requestAnimationFrame: (cb) => setImmediate(() => cb(Date.now())),
        cancelAnimationFrame: () => {},
        setTimeout: (fn, delay) => {
            const id = setTimeout(fn, delay);
            timers.push(id);
            return id;
        },
        clearTimeout: (id) => clearTimeout(id),
        setInterval: (fn, delay) => {
            const id = setInterval(fn, delay);
            // unref：避免計時器阻止 Node 行程結束
            if (typeof id.unref === "function") id.unref();
            timers.push(id);
            return id;
        },
        clearInterval: (id) => clearInterval(id),
        performance: { now: () => Date.now() }
    };
    win.window = win;
    win.self = win;
    win.globalThis = win;

    return {
        window: win,
        Phaser,
        Howl,
        Howler,
        scene,
        played,
        errors: [],
        warnings: [],
        timers,
        dispose() {
            this.errors.length = 0;
            this.warnings.length = 0;
            // 清除所有殘留計時器，確保測試結束後行程可正常退出
            for (const t of this.timers) {
                clearInterval(t);
                clearTimeout(t);
            }
            this.timers.length = 0;
        }
    };
}

/**
 * 以 vm 載入 src/game/** 的 ES module。
 *
 * Phaser 檔案為純 ESM；vm.SourceTextModule 需 --experimental-vm-modules。
 * 所有模組共用**同一個 context**，並以 module cache 避免重複連結。
 *
 * @param {string} relPath 相對於專案根目錄
 * @param {any} env createPhaserEnv() 的結果
 * @returns {Promise<any>}
 */
export async function loadGameModule(relPath, env) {
    const abs = path.join(ROOT, relPath);
    const normalized = path.relative(ROOT, abs).split(path.sep).join("/");

    if (typeof vm.SourceTextModule === "function") {
        if (!env.__ctx) {
            env.__ctx = vm.createContext(env.window);
            env.__mods = new Map();
        }
        if (env.__mods.has(normalized)) return env.__mods.get(normalized);

        const code = fs.readFileSync(abs, "utf8");
        const mod = new vm.SourceTextModule(code, {
            context: env.__ctx,
            identifier: normalized
        });
        env.__mods.set(normalized, mod);

        await mod.link(async (specifier) => {
            const depPath = path.join(path.dirname(relPath), specifier);
            // linker 回傳值必須是 Module 實例（非 namespace）
            await loadGameModule(depPath, env);
            return env.__mods.get(path.relative(ROOT, path.join(ROOT, depPath)).split(path.sep).join("/"));
        });
        await mod.evaluate();
        return mod.namespace;
    }

    // 退回路徑：將 mock 掛到 globalThis 供動態 import 的模組使用
    /** @type {any} */
    const g = globalThis;
    const prevPhaser = g.Phaser;
    const prevHowl = g.Howl;
    const prevHowler = g.Howler;
    g.Phaser = env.Phaser;
    g.Howl = env.Howl;
    g.Howler = env.Howler;
    try {
        return await import(`file://${abs}`);
    } finally {
        g.Phaser = prevPhaser;
        g.Howl = prevHowl;
        g.Howler = prevHowler;
    }
}

/**
 * 建立一個假的 Scene 實例，綁定環境中的 Phaser mock。
 * @param {any} env
 * @param {string} name
 * @returns {any}
 */
export function makeScene(env, name = "TestScene") {
    const scene = env.scene;
    scene.sys = {
        game: { config: { roundPixels: false } },
        events: { on() {}, off() {}, once() {}, emit() {} },
        settings: {}
    };
    scene.scene = scene;
    scene.sceneKey = name;
    scene.key = name;
    // 讓 Phaser.Scene 基底類別於建構時取得本 mock scene 的子系統
    env.Phaser.__currentScene = scene;
    return scene;
}

/**
 * 推進 microtask 佇列，讓 async 流程得以推進。
 * @param {number} [times]
 */
export async function flush(times = 20) {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setImmediate(resolve));
    }
}
