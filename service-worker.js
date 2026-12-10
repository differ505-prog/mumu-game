/**
 * 離線優先 Service Worker。
 *
 * - install：逐一快取 PRECACHE（單檔失敗不致整批失敗）
 * - activate：清除非 mumu-toybox-v3 快取
 * - fetch：導覽請求 network-first（失敗回退 ./index.html）；
 *   樣式／腳本（.css／.js）network-first（失敗回退快取）；
 *   其餘資源 cache-first 並背景更新
 */

const CACHE_NAME = "mumu-toybox-v3";

/** 預快取清單（Step 129：與磁碟實際檔案完全一致）。 */
const PRECACHE = [
    "./",
    "./index.html",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./icon-1024.png",
    "./src/styles/band.css",
    "./src/vendor/phaser.min.js",
    "./src/vendor/howler.min.js",
    "./src/band/audio/ambience.js",
    "./src/band/audio/audio-context.js",
    "./src/band/audio/band-mixer.js",
    "./src/band/audio/clock.js",
    "./src/band/audio/sampler.js",
    "./src/band/audio/toy-sfx.js",
    "./src/band/data/config.js",
    "./src/band/data/dinos.js",
    "./src/band/data/hats.js",
    "./src/band/graphics/DinoPuppet.js",
    "./src/band/graphics/EggBubbleView.js",
    "./src/band/data/achievements.js",
    "./src/band/data/demo-mode.js",
    "./src/band/platform/steam-bridge.js",
    "./src/band/systems/achievement-tracker.js",
    "./src/band/i18n/i18n.js",
    "./src/band/i18n/locales/en.js",
    "./src/band/i18n/locales/ja.js",
    "./src/band/i18n/locales/zh-CN.js",
    "./src/band/i18n/locales/zh-TW.js",
    "./src/band/main.js",
    "./src/band/scenes/BootBandScene.js",
    "./src/band/scenes/StageScene.js",
    "./src/band/state/save-manager.js",
    "./src/band/systems/StarCatchMiniGame.js",
    "./src/band/systems/focus-timer.js",
    "./src/band/systems/gamepad-cursor.js",
    "./src/band/systems/gameplay-wiring.js",
    "./src/band/systems/recipe-lure.js",
    "./src/band/ui/AchievementToast.js",
    "./src/band/ui/BandDock.js",
    "./src/band/ui/CodexModal.js",
    "./src/band/ui/EnvironmentPanel.js",
    "./src/band/ui/ParentGate.js",
    "./src/band/ui/PomodoroWidget.js",
    "./src/band/ui/StickerBookModal.js",
    "./src/band/ui/ToyDock.js",
    "./src/band/ui/WorldToysBar.js",
    "./src/band/ui/icons.js",
    "./src/band/ui/toy-icons.js",
    "./assets/scenes/christmas.webp",
    "./assets/scenes/forest.webp",
    "./assets/scenes/ice-age-christmas.webp",
    "./assets/scenes/ice-age.webp",
    "./assets/scenes/north.webp",
    "./assets/scenes/valley.webp",
    "./assets/audio/instruments/harp/A5.mp3",
    "./assets/audio/instruments/harp/C5.mp3",
    "./assets/audio/instruments/harp/C6.mp3",
    "./assets/audio/instruments/harp/D5.mp3",
    "./assets/audio/instruments/harp/E5.mp3",
    "./assets/audio/instruments/harp/G5.mp3",
    "./assets/audio/instruments/marimba/A5.mp3",
    "./assets/audio/instruments/marimba/C5.mp3",
    "./assets/audio/instruments/marimba/C6.mp3",
    "./assets/audio/instruments/marimba/D5.mp3",
    "./assets/audio/instruments/marimba/E5.mp3",
    "./assets/audio/instruments/marimba/G5.mp3",
    "./assets/audio/instruments/music_box/A5.mp3",
    "./assets/audio/instruments/music_box/C5.mp3",
    "./assets/audio/instruments/music_box/C6.mp3",
    "./assets/audio/instruments/music_box/D5.mp3",
    "./assets/audio/instruments/music_box/E5.mp3",
    "./assets/audio/instruments/music_box/G5.mp3"
];

/**
 * 安裝階段。
 * @param {ExtendableEvent} event
 */
self.addEventListener("install", (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // 逐一加入，避免單一檔案失敗導致整批 install 失敗
        await Promise.all(PRECACHE.map(async (url) => {
            try {
                await cache.add(new Request(url, { cache: "reload" }));
            } catch {
                // 該檔案可能不存在（例如尚未建立），略過即可
            }
        }));
        await self.skipWaiting();
    })());
});

/**
 * 啟用階段：清除舊快取。
 * @param {ExtendableEvent} event
 */
self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
        await self.clients.claim();
    })());
});

/**
 * 攔截請求。
 * @param {FetchEvent} event
 */
self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    // 導覽請求：network-first（強制 ETag 驗證，避免 GitHub Pages 10 分鐘 HTTP 快取滯留），失敗回退 index.html
    if (req.mode === "navigate") {
        event.respondWith((async () => {
            try {
                const fresh = await fetch(new Request(req, { cache: "no-cache" }));
                const cache = await caches.open(CACHE_NAME);
                cache.put("./index.html", fresh.clone());
                return fresh;
            } catch {
                const cache = await caches.open(CACHE_NAME);
                const cached = await cache.match("./index.html");
                if (cached) return cached;
                return new Response("Offline", { status: 503, statusText: "Offline" });
            }
        })());
        return;
    }

    /**
     * Z5：樣式／腳本採 network-first + no-cache 驗證 —— 回訪用戶首次開啟時
     * 直接吃到**最新版** CSS／JS（避免舊版 HTTP／SW 快取造成的版面錯亂）；
     * 離線時回退到快取內容，功能不中斷。
     */
    if (/\.(?:css|js)$/i.test(url.pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                const fresh = await fetch(new Request(req, { cache: "no-cache" }));
                if (fresh && fresh.ok) {
                    cache.put(req, fresh.clone());
                }
                return fresh;
            } catch {
                const cached = await cache.match(req);
                if (cached) return cached;
                return new Response("Offline", { status: 503, statusText: "Offline" });
            }
        })());
        return;
    }

    // 其他資源：cache-first 並背景更新
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req);

        const network = fetch(req).then((response) => {
            if (response && response.ok) {
                cache.put(req, response.clone());
            }
            return response;
        }).catch(() => null);

        if (cached) {
            // 背景更新，不阻塞回應
            network.catch(() => { });
            return cached;
        }

        const fresh = await network;
        if (fresh) return fresh;
        return new Response("Not found", { status: 404 });
    })());
});
