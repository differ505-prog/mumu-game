/**
 * 遊戲循環接線（節拍視覺、食譜引誘、流星抓拍、鍵盤互動）。
 *
 * 獨立模組以保持 `main.js` 精簡；所有回呼皆包在 try/catch 中，
 * 單一功能失敗不得中斷整體遊戲。
 */

import { createRecipeLure } from "./recipe-lure.js";
import StarCatchMiniGame from "./StarCatchMiniGame.js";
import { getDinoById } from "../data/dinos.js";

/**
 * 建立遊戲接線。
 *
 * @param {any} app 應用程式脈絡
 * @returns {any}
 */
export function createGameplayWiring(app) {
    let stage = null;
    let starCatch = null;
    let lastFrame = 0;
    let lastBeaconAt = 0;
    let soloSpotlightDone = false;
    let attachAttempts = 0;
    /** @type {any} */
    let attachTimer = 0;

    /**
     * 取得目前世界中已上場的聲部。
     * @returns {string[]}
     */
    function activeRoles() {
        if (!app.mixer) return [];
        const roles = [];
        for (const slot of app.mixer.getSlotsState()) {
            if (!slot.dinoId || slot.status !== "active") continue;
            const dino = getDinoById(slot.dinoId);
            if (dino && !roles.includes(dino.role)) roles.push(dino.role);
        }
        return roles;
    }

    /**
     * 建立世界狀態快照。
     * @returns {any}
     */
    function worldState() {
        const slots = app.mixer ? app.mixer.getSlotsState() : [];
        return {
            theme: app.save ? app.save.theme : "snow-night",
            weather: app.save ? app.save.weather : "snow",
            prop: app.save ? app.save.prop : "campfire",
            activeRoles: activeRoles(),
            activeCount: slots.filter((s) => s.status === "active").length,
            unlockedDinos: app.save && Array.isArray(app.save.unlockedDinos) ? app.save.unlockedDinos : []
        };
    }

    /**
     * 恐龍孵化完成 → 寫入存檔 + 舞台慶祝 + 通知卡。
     * @param {any} dino
     * @returns {void}
     */
    function onHatch(dino) {
        if (!dino || !app.save) return;
        if (!Array.isArray(app.save.unlockedDinos)) app.save.unlockedDinos = [];
        if (!app.save.unlockedDinos.includes(dino.id)) {
            app.save.unlockedDinos.push(dino.id);
        }
        if (typeof app.persist === "function") app.persist();
        if (stage && typeof stage.hatchBubble === "function") {
            stage.hatchBubble(() => {
                if (stage && typeof stage.hatchEggCelebration === "function") stage.hatchEggCelebration(dino);
            });
        } else if (stage && typeof stage.hatchEggCelebration === "function") {
            stage.hatchEggCelebration(dino);
        }
        if (app.tracker) app.tracker.recordHatch(dino.id);
        if (app.toasts && typeof app.toasts.show === "function") {
            app.toasts.show({ titleKey: "dino." + dino.id + ".name", descKey: "recipe.hatched" });
        }
        if (app.toySfx && typeof app.toySfx.hatchFanfare === "function") app.toySfx.hatchFanfare();
        if (app.dock && typeof app.dock.render === "function") app.dock.render();
        if (app.stickerBook && typeof app.stickerBook.render === "function") app.stickerBook.render();
    }

    /**
     * 引誘進度回呼 → 舞台蛋進度環。
     * @param {any} info
     * @returns {void}
     */
    function onLureProgress(info) {
        if (!stage || typeof stage.spawnEggProgress !== "function") return;
        stage.spawnEggProgress(info.progress, info.dinoId);
    }

    const lure = createRecipeLure({
        onHatch,
        onProgress: onLureProgress,
        getUnlockedIds: () => (app.save && app.save.unlockedDinos) || []
    });

    /**
     * 流星抓拍獎勵回呼。
     * @param {any} result
     * @returns {void}
     */
    function onStarReward(result) {
        if (!result) return;
        if (app.save) {
            if (result.combo > (app.save.starCatchBestCombo || 0)) {
                app.save.starCatchBestCombo = result.combo;
            }
            if (typeof app.persist === "function") app.persist();
        }
        if (stage && typeof stage.dropCandy === "function") stage.dropCandy();
        if (app.tracker) {
            if (result.rating === "perfect") app.tracker.add("perfectHits", 1);
            if (result.combo > 0) app.tracker.set("bestCombo", result.combo);
        }
        if (app.toasts && typeof app.toasts.show === "function") {
            const key = result.rating === "perfect" ? "starCatch.perfect" : "starCatch.good";
            app.toasts.show({ titleKey: key, descKey: "starCatch.combo" });
        }
    }

    /**
     * 綁定所有遊戲事件。
     * @returns {void}
     */
    function attach() {
        stage = app.getStage ? app.getStage() : null;
        if (!stage) {
            // 舞台尚未就緒 → 稍後重試（最多 40 次 × 150ms）
            if (attachAttempts < 40) {
                attachAttempts++;
                attachTimer = setTimeout(attach, 150);
            }
            return;
        }
        if (!app.mixer) return;

        app.mixer.onBeatVisual((info) => {
            if (stage && typeof stage.onBeat === "function") stage.onBeat(info);
        });
        if (typeof app.mixer.onBar === "function") {
            app.mixer.onBar(() => {
                if (typeof app.syncSlots === "function") app.syncSlots();
            });
        }
        app.mixer.onNoteVisual((info) => {
            if (stage && typeof stage.onNote === "function") stage.onNote(info);
            if (info && app.tracker) app.tracker.add("notesPlayed", 1);
        });

        // 樂團規模里程碑（≥4 隻同時上場即解鎖 full-band）
        if (app.tracker) {
            const activeCount = app.mixer.getSlotsState().filter((s) => s.status === "active").length;
            app.tracker.set("maxBandSize", activeCount);
        }

        /**
     * 中央聚光位有恐龍演奏 → 累計 soloCount（只記一次）。
     * @returns {void}
     */
    function countSpotlight() {
        if (!app.tracker || !app.mixer || soloSpotlightDone) return;
        const slots = app.mixer.getSlotsState();
        const sp = slots[2];
        if (sp && sp.dinoId && sp.status === "active" && !sp.muted) {
            soloSpotlightDone = true;
            app.tracker.add("soloCount", 1);
        }
    }

    /**
     * 防卡關：依目前未達成條件精準閃金（生態／天氣／道具球、聲部恐龍球、或流星按鈕）。
     * @param {any} target
     * @param {any} world
     * @returns {void}
     */
    function flashUnmetCondition(target, world) {
        const dino = target && target.dinoId ? getDinoById(target.dinoId) : null;
        const recipe = dino && dino.recipe ? dino.recipe : null;
        if (recipe) {
            if (recipe.theme && world.theme !== recipe.theme) return onBubbleHint("theme:" + recipe.theme);
            if (recipe.weather && world.weather !== recipe.weather) return onBubbleHint("weather:" + recipe.weather);
            if (recipe.prop && world.prop !== recipe.prop) return onBubbleHint("prop:" + recipe.prop);
            const roles = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
            for (const role of roles) {
                if (!world.activeRoles.includes(role)) return onBubbleHint("role:" + role);
            }
        }
        // 嘴饞蛋：引導去抓流星軟糖（舞台流星按鈕在下一個 12 秒窗口呼吸發亮）
        if (target && target.dramaKind === "hungry") {
            if (stage && typeof stage.pulseMeteorStar === "function") stage.pulseMeteorStar();
            if (app.dock && typeof app.dock.flashHint === "function") app.dock.flashHint();
            return;
        }
        if (app.dock && typeof app.dock.flashHint === "function") app.dock.flashHint();
    }

    if (stage && stage.events) {
            stage.events.on("slot-drop", (payload) => {
                if (!payload || !app.mixer) return;
                app.mixer.assignSlot(payload.index, payload.dinoId);
                if (!app.mixer.isPlaying()) app.mixer.start();
                app.syncSlots();
                countSpotlight();
                if (app.dock && typeof app.dock.render === "function") app.dock.render();
            });
            stage.events.on("slot-swap", (payload) => {
                if (!payload || !app.mixer) return;
                if (typeof app.mixer.swapSlots === "function") {
                    app.mixer.swapSlots(payload.from, payload.to);
                }
                app.syncSlots();
                countSpotlight();
            });
            stage.events.on("slot-clear", (index) => {
                if (typeof index !== "number" || !app.mixer) return;
                app.mixer.clearSlot(index);
                app.syncSlots();
                if (app.dock && typeof app.dock.render === "function") app.dock.render();
            });
            stage.events.on("slot-click", (index) => {
                if (typeof index !== "number" || !app.mixer) return;
                const current = app.mixer.getSlotsState()[index];
                if (!current || !current.dinoId) {
                    const unlocked = app.save && Array.isArray(app.save.unlockedDinos) ? app.save.unlockedDinos : [];
                    const used = new Set(app.mixer.getSlotsState().map((s) => s.dinoId).filter(Boolean));
                    const nextId = unlocked.find((id) => !used.has(id)) || unlocked[0];
                    if (nextId) {
                        app.mixer.assignSlot(index, nextId);
                        if (!app.mixer.isPlaying()) app.mixer.start();
                        app.syncSlots();
                        if (app.dock && typeof app.dock.render === "function") app.dock.render();
                    }
                    return;
                }
                app.mixer.toggleMuteSlot(index);
                app.syncSlots();
            });
        }

        if (stage && stage.input) {
            stage.input.on("pointerdown", () => {
                if (starCatch && starCatch.isActive()) {
                    starCatch.handleTap();
                }
            });
        }

        // 每幀推進食譜引誘
        stage.events.on("update", (_time, delta) => {
            const dt = delta / 1000;
            lastFrame = dt;
            const world = worldState();
            // 4 歲小孩戳蛋 → 額外加速 5 秒
            if (typeof stage.consumeEggBoost === "function") {
                const boost = stage.consumeEggBoost();
                if (boost > 0) lure.boostProgress(boost);
            }
            lure.tick(dt, world);
            if (typeof stage.updateBubble === "function") {
                const target = lure.getActiveTarget() || (typeof lure.getSuggestedTarget === "function" ? lure.getSuggestedTarget(world) : null);
                stage.updateBubble(target, world);
                // 20 秒沒互動 → 精準閃亮目前未達成的道具／天氣／恐龍球（每 12 秒最多一次）
                if (target && target.needsHintBeacon === true) {
                    const now = Date.now();
                    if (now - lastBeaconAt >= 12000) {
                        lastBeaconAt = now;
                        flashUnmetCondition(target, world);
                    }
                }
            }
        });
        void lastFrame;

        // 戳蛋（且全部條件已達成）→ 連戳 3 下直接孵出
        stage.events.on("egg-poke", () => {
            const target = lure.getActiveTarget();
            if (!target) return;
            if (!eggConditionsMet(target, worldState())) return;
            const result = lure.tapReadyEgg();
            if (typeof stage.setEggCrackStage === "function") stage.setEggCrackStage(result.stage);
            if (result.stage > 0 && app.toySfx) app.toySfx.eggCrack();
            if (result.hatched && app.toySfx) app.toySfx.hatchFanfare();
        });

        // 點泡泡指路 → 對應玩具球閃金
        stage.events.on("bubble-hint", (icon) => {
            onBubbleHint(icon);
        });

        // 營火／提燈拖近蛋 → 暖心加速孵化
        stage.events.on("prop-warm-egg", () => {
            lure.boostProgress(5);
        });

        // 星星軟糖餵蛋 → 吃糖音效＋推進裂痕／嘴饞蛋吃飽孵化
        stage.events.on("candy-feed-egg", () => {
            const target = lure.getActiveTarget();
            if (!target) return;
            const ready = eggConditionsMet(target, worldState());
            const fed = Number(target.candiesFed) || 0;
            if (app.toySfx) app.toySfx.gulp(Math.min(fed + 1, 3));
            // 嘴饞蛋只要在同場景，餵糖也能吃飽（不必先湊齊全部條件）
            const hungry = target.dramaKind === "hungry";
            if (!ready && !hungry) return;
            const result = lure.feedCandy();
            if (typeof stage.setEggCrackStage === "function") stage.setEggCrackStage(result.stage);
            if (result.stage > 0 && app.toySfx) app.toySfx.eggCrack();
            if (result.hatched && app.toySfx) app.toySfx.hatchFanfare();
        });

        // 星星軟糖餵恐龍 → 8 小節魔法變聲期
        stage.events.on("candy-feed-dino", (index) => {
            if (typeof index !== "number" || !app.mixer) return;
            if (app.toySfx) app.toySfx.gulp(1);
            if (typeof app.mixer.setMagicSlot === "function") app.mixer.setMagicSlot(index, 8);
            const puppet = stage.puppets ? stage.puppets[index] : null;
            if (puppet && typeof puppet.setMagicAura === "function") {
                puppet.setMagicAura(true);
                stage.time.delayedCall(8 * (4 * 60000 / 90), () => { if (puppet.active) puppet.setMagicAura(false); });
            }
            if (app.save) {
                app.save.candiesFed = (Number(app.save.candiesFed) || 0) + 1;
                if (typeof app.persist === "function") app.persist();
            }
            if (app.tracker) {
                app.tracker.add("candiesFed", 1);
                app.tracker.add("magicBars", 8);
            }
        });

        // 流星抓拍：Space 鍵觸發抓取；`C` 召喚流星雨
        document.addEventListener("keydown", onKeyDown);
    }

    /**
     * 判斷引誘目標的食譜條件是否全部達成。
     * @param {any} targetInfo
     * @param {any} world
     * @returns {boolean}
     */
    function eggConditionsMet(targetInfo, world) {
        if (!targetInfo || !targetInfo.dinoId) return false;
        const dino = getDinoById(targetInfo.dinoId);
        const recipe = dino && dino.recipe ? dino.recipe : null;
        if (!recipe) return false;
        if (recipe.theme && world.theme !== recipe.theme) return false;
        if (recipe.weather && world.weather !== recipe.weather) return false;
        if (recipe.prop && world.prop !== recipe.prop) return false;
        const roles = Array.isArray(recipe.requiredRoles) ? recipe.requiredRoles : [];
        for (const role of roles) {
            if (!world.activeRoles.includes(role)) return false;
        }
        return world.activeCount >= (recipe.minSlots || 0);
    }

    /**
     * 泡泡指路：`theme:` / `weather:` / `prop:` → 世界球閃金；`role:` → 恐龍球閃金。
     * @param {string} icon
     * @returns {void}
     */
    function onBubbleHint(icon) {
        if (typeof icon !== "string") return;
        const [kind] = icon.split(":");
        if (app.toySfx) app.toySfx.boing();
        if ((kind === "theme" || kind === "weather" || kind === "prop") && app.worldBar && typeof app.worldBar.flashCondition === "function") {
            app.worldBar.flashCondition(kind, icon.slice(kind.length + 1));
            return;
        }
        if ((kind === "theme" || kind === "weather" || kind === "prop") && app.worldBar && typeof app.worldBar.highlightKind === "function") {
            app.worldBar.highlightKind(kind);
            return;
        }
        if (kind === "role" && app.dock && typeof app.dock.highlightRole === "function") {
            app.dock.highlightRole(icon.slice(5));
        }
    }

    /**
     * 鍵盤互動。
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    function onKeyDown(event) {
        const target = /** @type {any} */ (event.target);
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

        if (event.code === "Space" && starCatch && starCatch.isActive()) {
            event.preventDefault();
            starCatch.handleTap();
            return;
        }
        if (event.key === "c" || event.key === "C") {
            if (starCatch && starCatch.isActive()) return;
            event.preventDefault();
            startStarCatch();
        }
    }

    /**
     * 啟動一輪流星抓拍。
     * @returns {void}
     */
    function startStarCatch() {
        if (!stage) return;
        if (starCatch) starCatch.destroy();
        starCatch = new StarCatchMiniGame(stage, app.mixer, {
            onReward,
            onEnd: () => {
                if (app.save && typeof app.persist === "function") app.persist();
            }
        });
        starCatch.triggerShower();
    }

    /**
     * 流星抓拍獎勵轉接。
     * @param {any} result
     * @returns {void}
     */
    function onReward(result) {
        onStarReward(result);
    }

    return {
        /**
         * 啟動流星抓拍小挑戰。
         * @returns {void}
         */
        startStarCatch,
        /**
         * 是否正在進行流星抓拍。
         * @returns {boolean}
         */
        isStarCatchActive: () => Boolean(starCatch && starCatch.isActive()),
        /**
         * 取得引誘引擎。
         * @returns {any}
         */
        getLure: () => lure,
        /**
         * @returns {void}
         */
        destroy: () => {
            if (attachTimer) clearTimeout(attachTimer);
            document.removeEventListener("keydown", onKeyDown);
            lure.destroy();
            if (starCatch) starCatch.destroy();
        },
        attach
    };
}
