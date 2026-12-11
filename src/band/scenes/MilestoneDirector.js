/**
 * 四幕派對高潮導演（《白皮書 §二.2》）。
 *
 * 每集滿 6 / 12 / 18 / 24 隻恐龍時，自動播放一段 12 秒無字慶祝安可秀：
 * - 第一幕（6）：七彩魔法營火＋派對帽旋轉副歌，翻牌開啟【恐龍谷】。
 * - 第二幕（12）：極光布幕＋低重力翻跟斗＋流星雨，開啟【冰晶極光灣】與進階道具。
 * - 第三幕（18）：聚光燈接力輪秀＋彩虹彩帶，解鎖金色皇冠。
 * - 終幕（24）：全體謝幕合唱＋恐龍形五聲音階煙火，永久解鎖「迪斯可星光球」。
 *
 * 匯出：`MILESTONE_COUNTS`、`getPendingMilestone(count, seen)`、
 * `applyMilestoneRewards(save, count)`、`playMilestone(scene, count, { toySfx, onDone })`。
 * 演出全程只使用相對座標容器與純 Graphics，零文字。
 */

/** 四幕門檻。 */
export const MILESTONE_COUNTS = [6, 12, 18, 24];

/** 五聲音階色票（C 大調五聲）。 */
const PENTA_COLORS = [0xffd166, 0xff7b72, 0x4ade80, 0x38bdf8, 0xc084fc];

/**
 * 依恐龍總數取得已解鎖生態（初始僅 `snow-night`）。
 * @param {number} count
 * @returns {string[]}
 */
export function getUnlockedThemes(count) {
    const n = Number(count) || 0;
    const themes = ["snow-night"];
    if (n >= 6) themes.push("dino-valley");
    if (n >= 12) themes.push("crystal-bay");
    return themes;
}

/**
 * 依恐龍總數取得已解鎖道具（6 隻前僅基礎營地道具）。
 * @param {number} count
 * @returns {string[]}
 */
export function getUnlockedProps(count) {
    const n = Number(count) || 0;
    const props = ["campfire", "dino-egg"];
    if (n >= 12) props.push("star-tree", "lantern");
    return props;
}

/**
 * 取得下一幕尚未看過的里程碑（無則回傳 0）。
 * @param {number} unlockedCount
 * @param {Iterable<number>} [seen]
 * @returns {number}
 */
export function getPendingMilestone(unlockedCount, seen) {
    const n = Number(unlockedCount) || 0;
    const seenSet = new Set(Array.isArray(seen) ? seen.map(Number) : seen ? Array.from(seen).map(Number) : []);
    for (const count of MILESTONE_COUNTS) {
        if (n >= count && !seenSet.has(count)) return count;
    }
    return 0;
}

/**
 * 套用里程碑獎勵（場景／道具解鎖）並記錄已演出。
 * @param {any} save
 * @param {number} count
 * @returns {{ theme: string|null, milestone: number }}
 */
export function applyMilestoneRewards(save, count) {
    const n = Number(count) || 0;
    if (!save) return { theme: null, milestone: 0 };
    if (!Array.isArray(save.milestonesSeen)) save.milestonesSeen = [];
    if (!Array.isArray(save.unlockedThemes)) save.unlockedThemes = ["snow-night"];
    let theme = null;
    if (n >= 6 && !save.unlockedThemes.includes("dino-valley")) {
        save.unlockedThemes.push("dino-valley");
        theme = "dino-valley";
    }
    if (n >= 12 && !save.unlockedThemes.includes("crystal-bay")) {
        save.unlockedThemes.push("crystal-bay");
        theme = "crystal-bay";
    }
    if (n > 0 && !save.milestonesSeen.includes(n)) save.milestonesSeen.push(n);
    return { theme, milestone: n };
}

/**
 * 是否已解鎖迪斯可星光球（終幕永久玩具）。
 * @param {any} save
 * @returns {boolean}
 */
export function hasDiscoBall(save) {
    return Boolean(save && Array.isArray(save.milestonesSeen) && save.milestonesSeen.includes(24));
}

/**
 * 播放一幕慶祝安可秀（12 秒，全程零文字）。
 * @param {any} scene Phaser 場景
 * @param {number} count 6 / 12 / 18 / 24
 * @param {{ toySfx?: any, onDone?: () => void }} [options]
 * @returns {any} `{ skip(), destroy() }`
 */
export function playMilestone(scene, count, options) {
    const noop = { skip: () => {}, destroy: () => {} };
    if (!scene || !scene.add) return noop;
    const n = MILESTONE_COUNTS.includes(Number(count)) ? Number(count) : 6;
    const opts = options || {};
    const sfx = opts.toySfx || null;
    const w = scene.scale.width;
    const h = scene.scale.height;
    const groundY = typeof scene.groundY === "function" ? scene.groundY() : h * 0.68;
    const layer = scene.add.container(0, 0).setDepth(80);
    const dim = scene.add.rectangle(0, 0, w, h, 0x0a1230, 0.4).setOrigin(0);
    dim.setInteractive();
    const art = scene.add.graphics();
    layer.add([dim, art]);
    // 過場期間鎖定舞台輸入，防止幼兒拖恐龍卡在半空
    if (scene && typeof scene.setInputLocked === "function") scene.setInputLocked(true);
    else if (scene && scene.input && typeof scene.input.enabled !== "undefined") scene.input.enabled = false;

    /** 播放擬聲（缺方法時靜默）。 */
    const play = (name, arg) => {
        if (sfx && typeof sfx[name] === "function") {
            try {
                sfx[name](arg);
            } catch {
                // 音效失敗不影響演出
            }
        }
    };

    /** 迸出彩色粒子。 */
    const confetti = (originX, originY, amount, spread) => {
        for (let i = 0; i < amount; i++) {
            const dot = scene.add.circle(originX, originY, 3 + Math.random() * 3, PENTA_COLORS[i % PENTA_COLORS.length], 0.95).setDepth(82);
            layer.add(dot);
            scene.tweens.add({
                targets: dot,
                x: originX + (Math.random() - 0.5) * spread,
                y: originY - 60 - Math.random() * 180,
                angle: Math.random() * 360,
                alpha: 0,
                duration: 900 + Math.random() * 900,
                ease: "Cubic.easeOut",
                onComplete: () => { if (dot.active) dot.destroy(); }
            });
        }
    };

    // 開場：舞台地毯旋轉＋音樂盒副歌
    play("hatchFanfare");
    play("boing");
    const disc = scene.add.graphics();
    layer.add(disc);
    const spin = scene.tweens.add({ targets: disc, angle: 360, duration: 2400, repeat: -1, ease: "Linear" });
    const drawDisc = () => {
        disc.clear();
        disc.setPosition(w / 2, groundY + 10);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            disc.fillStyle(PENTA_COLORS[i % PENTA_COLORS.length], 0.5);
            disc.fillEllipse(Math.cos(a) * 70, Math.sin(a) * 18, 48, 16);
        }
        disc.fillStyle(0xfff3b0, 0.8);
        disc.fillCircle(0, 0, 18);
    };
    drawDisc();

    const partyHats = () => {
        const puppets = Array.isArray(scene.puppets) ? scene.puppets.filter(Boolean) : [];
        for (const puppet of puppets) {
            if (typeof puppet.setHat === "function") puppet.setHat("party");
            if (typeof puppet.pokeGiggle === "function") puppet.pokeGiggle();
        }
        return puppets;
    };

    /** 六：七彩魔法營火。 */
    const actSix = () => {
        const fire = scene.add.graphics().setDepth(81);
        layer.add(fire);
        fire.setPosition(w * 0.09, groundY - 14);
        const flames = scene.tweens.addCounter({
            from: 0, to: 1, duration: 240, repeat: 12, yoyo: true,
            onUpdate: (tw) => {
                const v = tw.getValue();
                fire.clear();
                for (let i = 0; i < 5; i++) {
                    fire.fillStyle(PENTA_COLORS[i], 0.55 + v * 0.3);
                    fire.fillTriangle(-18 + i * 6, 18, -2 + i * 6, 18, -10 + i * 6, -12 - v * 22);
                }
            }
        });
        scene.time.delayedCall(3200, () => { flames.stop(); fire.destroy(); });
        partyHats();
        confetti(w / 2, groundY - 120, 36, w);
        // 木牌翻面：開啟恐龍谷
        const sign = scene.add.graphics().setDepth(82);
        layer.add(sign);
        sign.setPosition(w * 0.5, groundY - 36);
        sign.fillStyle(0x8c4a2f, 1);
        sign.fillRoundedRect(-38, -18, 76, 36, 8);
        sign.lineStyle(3, 0x2d1e15, 1);
        sign.strokeRoundedRect(-38, -18, 76, 36, 8);
        scene.tweens.add({ targets: sign, scaleX: { from: 1, to: 0.05 }, duration: 500, delay: 1800, yoyo: true, onYoyo: () => { sign.clear(); sign.fillStyle(0x4ade80, 1); sign.fillRoundedRect(-38, -18, 76, 36, 8); sign.lineStyle(3, 0x2d1e15, 1); sign.strokeRoundedRect(-38, -18, 76, 36, 8); sign.fillStyle(0x3f624d, 1); sign.fillTriangle(-18, 10, 18, 10, 0, -12); } });
    };

    /** 十二：極光布幕＋低重力翻跟斗＋流星雨。 */
    const actTwelve = () => {
        const aurora = scene.add.graphics().setDepth(80);
        layer.add(aurora);
        const drawAurora = (offset) => {
            aurora.clear();
            for (let i = 0; i < 4; i++) {
                aurora.fillStyle([0x7dd3fc, 0x4ade80, 0xc084fc, 0x38bdf8][i], 0.14);
                aurora.beginPath();
                aurora.moveTo(0, h * 0.12 + i * 18);
                for (let x = 0; x <= w; x += 24) {
                    aurora.lineTo(x, h * 0.12 + i * 18 + Math.sin((x + offset + i * 40) / 90) * 22);
                }
                aurora.lineTo(w, 0);
                aurora.lineTo(0, 0);
                aurora.closePath();
                aurora.fillPath();
            }
        };
        drawAurora(0);
        const auroraTween = scene.tweens.addCounter({ from: 0, to: 200, duration: 1600, repeat: 5, onUpdate: (tw) => drawAurora(tw.getValue()) });
        const puppets = Array.isArray(scene.puppets) ? scene.puppets.filter(Boolean) : [];
        for (const [i, puppet] of puppets.entries()) {
            if (!puppet || !puppet.active) continue;
            scene.tweens.add({ targets: puppet, y: puppet.y - 40 - (i % 3) * 12, angle: 360 * (i % 2 === 0 ? 1 : -1), duration: 2600, yoyo: true, repeat: 1, ease: "Sine.easeInOut", onComplete: () => { if (puppet.active) puppet.setAngle(0); } });
        }
        for (let i = 0; i < 14; i++) {
            scene.time.delayedCall(300 + i * 160, () => {
                if (!layer.active) return;
                const star = scene.add.star(Math.random() * w, -20, 5, 4, 9, 0xfff3b0, 1).setDepth(81);
                layer.add(star);
                scene.tweens.add({ targets: star, y: h * 0.8, alpha: 0, duration: 1200, ease: "Sine.easeIn", onComplete: () => star.destroy() });
            });
        }
        scene.time.delayedCall(3600, () => auroraTween.stop());
        play("starDing", 3);
    };

    /** 十八：雙人聚光燈接力＋彩虹彩帶。 */
    const actEighteen = () => {
        const puppets = Array.isArray(scene.puppets) ? scene.puppets.filter(Boolean) : [];
        const live = puppets.filter((p) => p && p.active);
        // 每次取相鄰兩隻同時打光，輪替接力
        for (let i = 0; i < live.length; i += 2) {
            const duo = [live[i], live[i + 1]].filter(Boolean);
            scene.time.delayedCall(i * 360, () => {
                if (!layer.active) return;
                for (const [j, puppet] of duo.entries()) {
                    if (!puppet.active) continue;
                    if (typeof puppet.setSpotlight === "function") {
                        puppet.setSpotlight(true);
                        scene.time.delayedCall(700, () => { if (puppet.active) puppet.setSpotlight(false); });
                    }
                    if (typeof puppet.playNoteAnim === "function") puppet.playNoteAnim(PENTA_COLORS[(i + j) % PENTA_COLORS.length]);
                    play("starDing", i + j);
                    confetti(puppet.x, puppet.y - 40, 6, 100);
                }
            });
        }
        for (let i = 0; i < 5; i++) {
            const ribbon = scene.add.graphics().setDepth(81);
            layer.add(ribbon);
            const color = PENTA_COLORS[i];
            ribbon.lineStyle(6, color, 0.8);
            ribbon.beginPath();
            ribbon.moveTo(-20, 0);
            for (let x = 0; x <= w + 40; x += 30) ribbon.lineTo(x, Math.sin(x / 60 + i) * 14);
            ribbon.strokePath();
            ribbon.setPosition(0, h * 0.18 + i * 26);
            scene.tweens.add({ targets: ribbon, x: 80, alpha: 0, duration: 2600, delay: i * 120, ease: "Sine.easeIn" });
        }
    };

    /** 終幕：謝幕合唱＋恐龍形五聲煙火＋迪斯可星光球。 */
    const actFinale = () => {
        const puppets = Array.isArray(scene.puppets) ? scene.puppets.filter(Boolean) : [];
        for (const [i, puppet] of puppets.entries()) {
            if (!puppet || !puppet.active) continue;
            scene.time.delayedCall(i * 220, () => {
                if (!layer.active || !puppet.active) return;
                if (typeof puppet.pokeGiggle === "function") puppet.pokeGiggle();
                if (typeof puppet.playNoteAnim === "function") puppet.playNoteAnim(PENTA_COLORS[i % PENTA_COLORS.length]);
            });
        }
        // 迪斯可星光球
        const ball = scene.add.graphics().setDepth(82);
        layer.add(ball);
        ball.setPosition(w - 96, 96);
        ball.fillStyle(0xdfe9fb, 1);
        ball.fillCircle(0, -18, 8);
        ball.fillStyle(0xc084fc, 1);
        ball.fillCircle(0, 0, 22);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ball.fillStyle(PENTA_COLORS[i % 5], 0.95);
            ball.fillCircle(Math.cos(a) * 12, Math.sin(a) * 12, 3);
        }
        ball.lineStyle(3, 0x2d1e15, 1);
        ball.strokeCircle(0, 0, 22);
        scene.tweens.add({ targets: ball, angle: 360, duration: 2000, repeat: -1 });
        // 恐龍形五聲音階煙火
        const firework = scene.add.graphics().setDepth(83);
        layer.add(firework);
        const fx = w * 0.66;
        const fy = h * 0.3;
        firework.setPosition(fx, fy);
        const shape = [
            { x: -34, y: 6 }, { x: -22, y: -18 }, { x: -6, y: -8 }, { x: 6, y: -22 },
            { x: 22, y: -12 }, { x: 36, y: 2 }, { x: 16, y: 12 }, { x: -16, y: 12 }
        ];
        for (const [i, p] of shape.entries()) {
            scene.time.delayedCall(200 + i * 90, () => {
                if (!layer.active) return;
                const spark = scene.add.star(fx, fy, 5, 3, 7, PENTA_COLORS[i % PENTA_COLORS.length], 1).setDepth(83);
                layer.add(spark);
                play("starDing", i);
                scene.tweens.add({ targets: spark, x: fx + p.x * 3, y: fy + p.y * 3, alpha: 0, scale: 0.4, duration: 1100, ease: "Cubic.easeOut", onComplete: () => spark.destroy() });
            });
        }
        play("fireworkPop");
        confetti(w / 2, h * 0.5, 60, w * 1.2);
    };

    const runners = { 6: actSix, 12: actTwelve, 18: actEighteen, 24: actFinale };
    const runner = runners[n];
    if (runner) runner();

    let finished = false;
    /** 收尾：淡出並交棒。 */
    const finish = () => {
        if (finished) return;
        finished = true;
        if (scene && typeof scene.setInputLocked === "function") scene.setInputLocked(false);
        else if (scene && scene.input) scene.input.enabled = true;
        try {
            if (scene && scene.puppets) {
                for (const puppet of scene.puppets) {
                    if (puppet && puppet.active && typeof puppet.setHat === "function") {
                        const hats = (typeof window !== "undefined" && window.bandApp && window.bandApp.save && window.bandApp.save.dinoHats) || {};
                        puppet.setHat(hats[puppet.dino && puppet.dino.id] || null);
                    }
                }
            }
        } catch {
            // 忽略
        }
        spin.stop();
        scene.tweens.add({
            targets: layer, alpha: 0, duration: 480,
            onComplete: () => {
                layer.destroy();
                if (typeof opts.onDone === "function") {
                    try { opts.onDone(); } catch { /* 忽略 */ }
                }
            }
        });
    };
    const timer = scene.time.delayedCall(12000, finish);

    return {
        skip: () => { if (timer) timer.remove(false); finish(); },
        destroy: () => { if (timer) timer.remove(false); spin.stop(); if (scene && typeof scene.setInputLocked === "function") scene.setInputLocked(false); if (layer.active) layer.destroy(); }
    };
}
