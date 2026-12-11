/**
 * 12 秒零文字 Cold Open 開場導演（《白皮書 §二.1》）。
 *
 * 四段時序，全程零文字、純圖形演技：
 * 0–3s 營地水晶蛋＋木木打瞌睡；3–6s 藍色旋風捲走星星＋心跳低音；
 * 6–9s 木木驚醒敲鼓；9–12s 金色音波飛向蛋、蛋微笑跳動，交棒給引導小手。
 *
 * 匯出：`playColdOpen(scene, { toySfx, onDone })` → `{ skip(), destroy() }`
 */

/** 各段起訖（毫秒）。 */
const PHASES = [0, 3000, 6000, 9000, 12000];

/**
 * 播放開場。
 * @param {any} scene Phaser 場景
 * @param {{ toySfx?: any, onDone?: () => void }} [options]
 * @returns {any}
 */
export function playColdOpen(scene, options) {
    if (!scene || !scene.add) return { skip: () => {}, destroy: () => {} };
    const opts = options || {};
    const sfx = opts.toySfx || null;
    const w = scene.scale.width;
    const h = scene.scale.height;
    const groundY = typeof scene.groundY === "function" ? scene.groundY() : h * 0.68;
    const depth = 60;

    const layer = scene.add.container(0, 0).setDepth(depth);
    const dim = scene.add.rectangle(0, 0, w, h, 0x0a1230, 0.72).setOrigin(0);
    const eggGfx = scene.add.graphics();
    const mumuGfx = scene.add.graphics();
    const starLayer = scene.add.container(0, 0);
    const waveGfx = scene.add.graphics();
    layer.add([dim, eggGfx, mumuGfx, starLayer, waveGfx]);

    const eggX = Math.max(90, w * 0.28);
    const eggY = groundY - 46;
    const mumuX = w * 0.46;
    const mumuY = groundY - 58;

    /** 畫水晶蛋。 */
    const drawEgg = (glow) => {
        eggGfx.clear();
        eggGfx.setPosition(eggX, eggY);
        if (glow) {
            eggGfx.fillStyle(0xfff3b0, 0.2);
            eggGfx.fillCircle(0, 0, 52);
        }
        eggGfx.lineStyle(3, 0x2d1e15, 1);
        eggGfx.fillStyle(0xfff0c2, 1);
        eggGfx.fillEllipse(0, 0, 56, 70);
        eggGfx.strokeEllipse(0, 0, 56, 70);
        eggGfx.fillStyle(0xffd166, 1);
        eggGfx.fillCircle(-8, -8, 4);
        eggGfx.fillCircle(10, 6, 3);
        eggGfx.fillCircle(-2, 20, 2.5);
        eggGfx.fillStyle(0xffffff, 0.7);
        eggGfx.fillEllipse(-10, -16, 12, 18);
    };

    /** 畫木木（sleeping / awake / drum）。 */
    const drawMumu = (mode) => {
        mumuGfx.clear();
        mumuGfx.setPosition(mumuX, mumuY);
        mumuGfx.lineStyle(3, 0x2d1e15, 1);
        mumuGfx.fillStyle(0x8fd3f4, 1);
        mumuGfx.fillRoundedRect(-26, -6, 52, 50, 22);
        mumuGfx.strokeRoundedRect(-26, -6, 52, 50, 22);
        mumuGfx.fillStyle(0xfffaf0, 1);
        mumuGfx.fillEllipse(0, 20, 28, 22);
        // 眼睛
        if (mode === "sleep") {
            mumuGfx.lineStyle(3, 0x2d1e15, 1);
            mumuGfx.lineBetween(-14, -28, -4, -28);
            mumuGfx.lineBetween(4, -28, 14, -28);
        } else {
            mumuGfx.fillStyle(0x2d1e15, 1);
            mumuGfx.fillCircle(-9, -30, 4);
            mumuGfx.fillCircle(9, -30, 4);
        }
        // 耳朵（驚醒時下垂）
        mumuGfx.fillStyle(0x8fd3f4, 1);
        if (mode === "wake") {
            mumuGfx.fillTriangle(-22, -40, -8, -40, -20, -20);
            mumuGfx.fillTriangle(22, -40, 8, -40, 20, -20);
        } else {
            mumuGfx.fillTriangle(-20, -36, -6, -36, -16, -12);
            mumuGfx.fillTriangle(20, -36, 6, -36, 16, -12);
        }
        // 鼓棒
        if (mode === "drum") {
            mumuGfx.lineStyle(4, 0x8c4a2f, 1);
            mumuGfx.lineBetween(16, -4, 34, -26);
            mumuGfx.fillStyle(0xffd166, 1);
            mumuGfx.fillCircle(35, -28, 5);
        }
    };

    drawEgg(true);
    drawMumu("sleep");
    // 打瞌睡呼吸
    const sleepTween = scene.tweens.add({ targets: mumuGfx, y: mumuY - 3, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    // 0–3s：柔和八音盒搖籃曲動機（3 秒旋風一到立即中斷）
    /** @type {any[]} */
    const lullabyTimers = [];
    let lullabyOn = true;
    if (sfx && typeof sfx.starDing === "function") {
        const notes = [0, 1, 2, 3, 4];
        for (let i = 0; i < notes.length; i++) {
            lullabyTimers.push(scene.time.delayedCall(i * 560, () => {
                if (lullabyOn && layer.active) sfx.starDing(notes[i]);
            }));
        }
    }
    /**
     * 立即停止搖籃曲。
     * @returns {void}
     */
    const stopLullaby = () => {
        lullabyOn = false;
        for (const timer of lullabyTimers) { try { timer.remove(false); } catch { /* 已觸發 */ } }
        lullabyTimers.length = 0;
    };

    /** 建立一顆星星。 */
    const makeStar = (x, y) => {
        const star = scene.add.star(0, 0, 5, 4, 9, 0xfff3b0, 1);
        star.setPosition(x, y);
        starLayer.add(star);
        return star;
    };

    /** 第 2 段：旋風捲走星星（搖籃曲突止，只留心跳低音）。 */
    const phaseTwo = () => {
        stopLullaby();
        if (sfx && typeof sfx.whirlwind === "function") sfx.whirlwind();
        if (sfx && typeof sfx.heartbeat === "function") {
            sfx.heartbeat();
            scene.time.delayedCall(1200, () => { if (layer.active && typeof sfx.heartbeat === "function") sfx.heartbeat(); });
        }
        // 旋風曲線
        const swirl = scene.add.graphics();
        layer.add(swirl);
        swirl.lineStyle(5, 0x7dd3fc, 0.75);
        swirl.beginPath();
        swirl.moveTo(eggX - 40, eggY - 90);
        for (let i = 0; i <= 40; i++) {
            const a = (i / 40) * Math.PI * 5;
            swirl.lineTo(eggX - 40 + Math.cos(a) * (10 + i * 1.6), eggY - 90 + Math.sin(a) * (10 + i * 1.1));
        }
        swirl.strokePath();
        scene.tweens.add({ targets: swirl, alpha: 0, x: 160, duration: 2600, ease: "Sine.easeIn" });

        for (let i = 0; i < 24; i++) {
            const star = makeStar(eggX + Phaser.Math.Between(-26, 26), eggY - Phaser.Math.Between(0, 40));
            const targetX = Phaser.Math.Between(40, w - 40);
            const targetY = Phaser.Math.Between(20, Math.floor(h * 0.4));
            scene.tweens.add({
                targets: star,
                x: targetX,
                y: targetY,
                angle: Phaser.Math.Between(180, 540),
                alpha: 0,
                delay: 260 + i * 60,
                duration: 900,
                ease: "Cubic.easeOut",
                onComplete: () => { if (star.active) star.destroy(); }
            });
        }
        // 蛋被吹走的驚嚇
        scene.tweens.add({ targets: eggGfx, angle: { from: -6, to: 6 }, duration: 120, yoyo: true, repeat: 3 });
    };

    /** 第 3 段：驚醒找鼓棒敲兩下。 */
    const phaseThree = () => {
        sleepTween.stop();
        drawMumu("wake");
        scene.tweens.add({ targets: mumuGfx, y: mumuY - 12, duration: 160, yoyo: true, ease: "Quad.easeOut" });
        scene.time.delayedCall(500, () => {
            if (!layer.active) return;
            drawMumu("drum");
            if (sfx && typeof sfx.boing === "function") sfx.boing();
            scene.tweens.add({ targets: mumuGfx, x: mumuX - 6, duration: 110, yoyo: true, onComplete: () => {
                if (!layer.active) return;
                if (sfx && typeof sfx.thump === "function") sfx.thump();
                scene.tweens.add({ targets: mumuGfx, x: mumuX + 6, duration: 110, yoyo: true, onComplete: () => {
                    if (layer.active && typeof sfx.thump === "function") sfx.thump();
                } });
            } });
        });
    };

    /** 第 4 段：金色音波飛向蛋，蛋微笑跳動。 */
    const phaseFour = () => {
        if (sfx && typeof sfx.eggCrack === "function") sfx.eggCrack();
        waveGfx.clear();
        waveGfx.lineStyle(4, 0xffd166, 0.9);
        const startX = mumuX + 20;
        const startY = mumuY - 20;
        for (let i = 0; i < 3; i++) {
            waveGfx.strokeCircle(startX, startY, 10 + i * 10);
        }
        scene.tweens.add({ targets: waveGfx, x: eggX - startX, y: eggY - startY, alpha: 0, duration: 1400, ease: "Sine.easeIn" });
        scene.tweens.add({ targets: eggGfx, y: eggY - 10, duration: 180, yoyo: true, repeat: 3, ease: "Quad.easeOut" });
        // 蛋冒出笑臉
        scene.time.delayedCall(1300, () => {
            if (!layer.active) return;
            eggGfx.lineStyle(3, 0x2d1e15, 1);
            eggGfx.beginPath();
            eggGfx.arc(0, 8, 10, 0.15, Math.PI - 0.15, false);
            eggGfx.strokePath();
            eggGfx.fillStyle(0x2d1e15, 1);
            eggGfx.fillCircle(-10, -8, 3);
            eggGfx.fillCircle(10, -8, 3);
        });
    };

    scene.time.delayedCall(PHASES[1], () => { if (layer.active) phaseTwo(); });
    scene.time.delayedCall(PHASES[2], () => { if (layer.active) phaseThree(); });
    scene.time.delayedCall(PHASES[3], () => { if (layer.active) phaseFour(); });

    let finished = false;
    /** 收尾交棒。 */
    const finish = () => {
        if (finished) return;
        finished = true;
        try {
            const app = typeof window !== "undefined" ? window.bandApp : null;
            if (app && app.save) {
                app.save.introSeen = true;
                if (typeof app.persist === "function") app.persist();
            }
            if (scene && typeof scene.showOnboardingHand === "function") scene.showOnboardingHand();
        } catch { /* 忽略 */ }
        scene.tweens.add({ targets: layer, alpha: 0, duration: 420, onComplete: () => {
            layer.destroy();
            if (typeof opts.onDone === "function") { try { opts.onDone(); } catch { /* 忽略 */ } }
        } });
    };
    const timer = scene.time.delayedCall(PHASES[4], finish);

    return {
        skip: () => { stopLullaby(); if (timer) timer.remove(false); finish(); },
        destroy: () => { stopLullaby(); if (timer) timer.remove(false); if (layer.active) layer.destroy(); }
    };
}
