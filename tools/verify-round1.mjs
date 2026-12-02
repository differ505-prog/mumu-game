/**
 * Phaser 3 商業繪本冒險重製驗收（G1–G7）。
 *
 * 目的：在瀏覽器實機截圖複驗之前，先以**靜態原始碼斷言**
 * 針對本輪七項改造逐條做可驗證的檢查。
 *
 * 設計說明：
 * - 本輪以 Phaser 3 全面重製（舊 HTML 表單介面已移除），
 *   故驗收方式由「JSDOM DOM 斷言」改為「Phaser 場景／模組原始碼與
 *   素材對照斷言」，以免對已不存在的 DOM 契約做無效斷言。
 * - 每項檢查皆對應 task.md 的 G1–G7 驗收標準。
 *
 * 執行：`node --experimental-vm-modules tools/verify-round1.mjs`
 */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 讀取專案檔案。 */
function readSrc(rel) {
    try {
        return readFileSync(join(ROOT, rel), "utf8");
    } catch {
        return "";
    }
}

/** 檔案是否存在。 */
function has(rel) {
    return existsSync(join(ROOT, rel));
}

/** 移除註解（避免註解內容造成假陽性）。 */
function stripComments(src) {
    return src
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
}

/** @type {{id:string, ok:boolean, detail:string}[]} */
const RESULTS = [];

/**
 * 記錄一條檢查結果。
 * @param {string} id
 * @param {boolean} ok
 * @param {string} detail
 */
function record(id, ok, detail) {
    RESULTS.push({ id, ok, detail });
}

/* ------------------------------------------------------------------ *
 * G1：全螢幕 Phaser 入口與 BootScene
 * ------------------------------------------------------------------ */
function checkG1() {
    const index = readSrc("index.html");
    const main = readSrc("src/game/main.js");
    const boot = readSrc("src/game/scenes/BootScene.js");
    const css = readSrc("src/styles/game.css");

    // index.html：全螢幕殼 + 本地 vendor 依序載入 + module 進入點
    const hasRoot = /id="game-root"/.test(index);
    const hasPhaser = /src="\.\/src\/vendor\/phaser\.min\.js"/.test(index);
    const hasHowler = /src="\.\/src\/vendor\/howler\.min\.js"/.test(index);
    const hasEntry = /type="module"\s+src="\.\/src\/game\/main\.js"/.test(index);

    // 零 CDN
    const noCdn = !/https?:\/\/(?!www\.w3\.org|fonts\.)/i.test(
        index.replace(/<meta[^>]*og:url[^>]*>/gi, "")
    );

    // 錯誤恢復卡 + 重新整理鈕
    const hasErrorCard = /id="game-error"/.test(index);
    const hasRetry = /id="game-error-retry"/.test(index);
    const hasNoscript = /<noscript>/.test(index);

    record("G1-html-shell", hasRoot && hasPhaser && hasHowler && hasEntry && noCdn,
        `root=${hasRoot} phaser=${hasPhaser} howler=${hasHowler} entry=${hasEntry} 零CDN=${noCdn}`);
    record("G1-error-recovery", hasErrorCard && hasRetry && hasNoscript,
        `錯誤卡=${hasErrorCard} 重整鈕=${hasRetry} noscript=${hasNoscript}`);

    // main.js：Phaser.Game 設定 + 四場景註冊
    const clean = stripComments(main);
    const hasAuto = /type:\s*Phaser\.AUTO/.test(clean);
    const hasResize = /mode:\s*Phaser\.Scale\.RESIZE/.test(clean);
    const hasCenter = /autoCenter:\s*Phaser\.Scale\.CENTER_BOTH/.test(clean);
    const hasPhysics = /default:\s*"arcade"/.test(clean);
    const noRoundPixels = /roundPixels:\s*false/.test(clean);

    const scenes = ["BootScene", "TitleScene", "WorldScene", "VictoryScene"];
    const registered = scenes.every((s) => new RegExp(`\\b${s}\\b`).test(clean));
    const imported = scenes.every((s) =>
        new RegExp(`import\\s+\\w+\\s+from\\s+"\\./scenes/${s}\\.js"`).test(clean)
    );

    record("G1-game-config", hasAuto && hasResize && hasCenter && hasPhysics && noRoundPixels,
        `AUTO=${hasAuto} RESIZE=${hasResize} CENTER_BOTH=${hasCenter} arcade=${hasPhysics} roundPixels:false=${noRoundPixels}`);
    record("G1-scenes-registered", registered && imported,
        `註冊=${registered} 匯入=${imported}（${scenes.join("/")}）`);

    // BootScene：預載素材 + 星空 + 進度條 + 淡入 TitleScene
    const bootClean = stripComments(boot);
    const loadsScenes = ["christmas", "valley", "ice-age"].every((k) =>
        new RegExp(`load\\.image\\(\\s*key\\s*,\\s*SCENE_ART\\[key\\]\\)`).test(bootClean)
        && /SCENE_ART\[key\]/.test(bootClean)
        && new RegExp(k).test(boot)
    );
    const loadsSprites = /for \(const key of SPRITE_KEYS\)/.test(bootClean)
        && /load\.image\(key, SPRITES\[key\]\)/.test(bootClean);
    const hasStarfield = /createStarfield/.test(bootClean);
    const hasProgress = /progressBar/.test(bootClean) && /load\.on\("progress"/.test(bootClean);
    const fadesToTitle = /scene\.start\("TitleScene"\)/.test(bootClean);
    const loadErrorSafe = /loaderror/.test(bootClean);

    record("G1-boot-precache", loadsScenes && loadsSprites,
        `場景=${loadsScenes} 精靈=${loadsSprites}`);
    record("G1-boot-ui", hasStarfield && hasProgress && fadesToTitle && loadErrorSafe,
        `星空=${hasStarfield} 進度條=${hasProgress} 淡入Title=${fadesToTitle} 載入失敗不阻塞=${loadErrorSafe}`);

    // CSS：全螢幕 + 安全區 + 錯誤卡
    const cssClean = stripComments(css);
    const fullScreen = /#game-root[\s\S]*?width:\s*100vw[\s\S]*?height:\s*100dvh/.test(cssClean);
    const overflowHidden = /overflow:\s*hidden/.test(cssClean);
    const safeArea = /env\(safe-area-inset/.test(cssClean);
    const reducedMotion = /prefers-reduced-motion/.test(cssClean);

    record("G1-css-shell", fullScreen && overflowHidden && safeArea && reducedMotion,
        `全螢幕=${fullScreen} 隱藏溢出=${overflowHidden} 安全區=${safeArea} 減少動效=${reducedMotion}`);

    // Round 1：Phaser 3 TextStyle 必須使用 font: 鍵（fontFamily: 會組出非法字串）
    const fontFiles = [
        "src/game/scenes/BootScene.js",
        "src/game/scenes/TitleScene.js",
        "src/game/scenes/VictoryScene.js",
        "src/game/scenes/WorldScene.js",
        "src/game/systems/MusicChallenge.js",
        "src/game/ui/ComicBubble.js",
        "src/game/ui/HudOverlay.js"
    ];
    let badFontFamily = 0;
    let goodFont = 0;
    for (const f of fontFiles) {
        const src = readSrc(f);
        badFontFamily += (src.match(/fontFamily:\s*font\(/g) || []).length;
        goodFont += (src.match(/font:\s*font\(/g) || []).length;
    }
    const anyFontFamilyLeft = fontFiles.some((f) => /fontFamily/.test(readSrc(f)));

    record("G1-font-style", badFontFamily === 0 && !anyFontFamilyLeft && goodFont >= 19,
        `fontFamily誤用=${badFontFamily} 殘留fontFamily=${anyFontFamilyLeft} font鍵=${goodFont}`);
}

/* ------------------------------------------------------------------ *
 * G2：Howler 真實樂器音訊引擎
 * ------------------------------------------------------------------ */
function checkG2() {
    const engine = readSrc("src/game/audio/sound-engine.js");
    const clean = stripComments(engine);

    // 18 檔真實樂器：3 樂器 × 6 音符
    const instruments = ["marimba", "music_box", "harp"];
    const notes = ["C5", "D5", "E5", "G5", "A5", "C6"];
    const consts = readSrc("src/game/constants.js");
    const hasInstrumentList = instruments.every((i) => new RegExp(`"${i}"`).test(consts));
    const hasNoteList = notes.every((n) => new RegExp(`"${n}"`).test(consts));
    const usesSrc = /instrumentSrc\(inst, note\)/.test(clean);
    const usesHowl = /new Howl\(/.test(clean);

    // 所有 mp3 檔案實際存在
    let filesOk = true;
    for (const inst of instruments) {
        for (const note of notes) {
            if (!has(`assets/audio/instruments/${inst}/${note}.mp3`)) filesOk = false;
        }
    }

    record("G2-instrument-assets", hasInstrumentList && hasNoteList && filesOk,
        `樂器清單=${hasInstrumentList} 音符清單=${hasNoteList} 18檔實體存在=${filesOk}`);

    // API 齊備
    const apis = ["playNote", "playMelody", "playBell", "playBubblePop",
        "playVictoryFanfare", "startAmbientLullaby", "toggleMute", "unlock"];
    const hasApi = apis.every((a) => new RegExp(`function ${a}\\s*\\(`).test(clean));

    record("G2-api", hasApi && usesHowl && usesSrc,
        `API=${hasApi} Howl=${usesHowl} 音檔路徑=${usesSrc}`);

    // 載入失敗安全降級（不得拋錯）
    const safeLoad = /onloaderror/.test(clean) && /onplayerror/.test(clean)
        && /try\s*\{/.test(clean);
    // 首次互動解鎖
    const unlock = /function unlock\(\)/.test(clean) && /ctx\.resume\(\)/.test(clean);
    // 靜音即時生效
    const mute = /Howler\.mute\(muted\)/.test(clean);
    // 環境搖籃曲用真實 music_box + harp
    const ambient = /music_box/.test(clean) && /harp/.test(clean)
        && /startAmbientLullaby/.test(clean);
    // 不得殘留 8-bit 方波 / TTS
    const noTts = !/speechSynthesis|SpeechSynthesisUtterance/.test(clean);
    const noSquare = !/square|sawtooth/i.test(clean);

    record("G2-robustness", safeLoad && unlock && mute && noTts && noSquare,
        `載入失敗降級=${safeLoad} 手勢解鎖=${unlock} 靜音即時=${mute} 無TTS=${noTts} 無8bit=${noSquare}`);
    record("G2-ambient", ambient, `環境搖籃曲使用真實樂器=${ambient}`);

    // main.js 必須在首次互動時解鎖
    const main = readSrc("src/game/main.js");
    const mainClean = stripComments(main);
    const unlockWired = /pointerdown/.test(mainClean) && /keydown/.test(mainClean)
        && /sound\.unlock\(\)/.test(mainClean);
    record("G2-unlock-wired", unlockWired, `首次互動解鎖=${unlockWired}`);
}

/* ------------------------------------------------------------------ *
 * G3：TitleScene 與 CloudMonster
 * ------------------------------------------------------------------ */
function checkG3() {
    const title = readSrc("src/game/scenes/TitleScene.js");
    const cloud = readSrc("src/game/entities/CloudMonster.js");
    const clean = stripComments(title);

    // 手繪場景滿版 + 粒子 + 極光
    const usesScene = /setTexture|this\.add\.image\(0, 0, "christmas"\)/.test(clean);
    const snowLayers = /createSnowfall/.test(clean) && /createStarlight/.test(clean);
    const aurora = /createAurora/.test(clean);
    const titleText = /木木與星聲恐龍谷/.test(title);
    const startBtn = /出發找星星/.test(title);
    const muteBtn = /updateMuteIcon/.test(clean);

    record("G3-title-scene", usesScene && snowLayers && aurora && titleText && startBtn && muteBtn,
        `場景=${usesScene} 飄雪/星光=${snowLayers} 極光=${aurora} 標題=${titleText} 主按鈕=${startBtn} 靜音鈕=${muteBtn}`);

    // CloudMonster：7 團雲球 + 眼睛 + 腮紅 + 星星 + 四種動畫
    const cloudClean = stripComments(cloud);
    const puffCount = (cloud.match(/\{\s*x:\s*-?[\d.]+,\s*y:\s*-?[\d.]+,\s*r:\s*[\d.]+\s*\}/g) || []).length;
    const hasSevenPuffs = puffCount === 7;
    const hasEyes = /leftEye/.test(cloudClean) && /rightEye/.test(cloudClean);
    const hasBlush = /blushL/.test(cloudClean) && /blushR/.test(cloudClean);
    const hasBellyStar = /starGlow/.test(cloudClean);
    const anims = ["startIdle", "hiccup", "giggle", "burpStar"];
    const hasAnims = anims.every((a) => new RegExp(`\\b${a}\\s*\\(`).test(cloudClean));

    record("G3-cloud-monster", hasSevenPuffs && hasEyes && hasBlush && hasBellyStar && hasAnims,
        `7團雲球=${hasSevenPuffs}(${puffCount}) 眼睛=${hasEyes} 腮紅=${hasBlush} 腹中星=${hasBellyStar} 動畫=${hasAnims}`);

    // 程序化繪製（不得依賴外部貼圖）
    const noExternalSprite = !/load\.image.*cloud/.test(cloudClean);
    record("G3-procedural", noExternalSprite, `程序化繪製=${noExternalSprite}`);
}

/* ------------------------------------------------------------------ *
 * G4：WorldScene 橫向世界與操作
 * ------------------------------------------------------------------ */
function checkG4() {
    const world = readSrc("src/game/scenes/WorldScene.js");
    const bubble = readSrc("src/game/ui/ComicBubble.js");
    const clean = stripComments(world);

    // 2400px 橫向世界 + 背景滿版鋪排（Round 1：3 張並排並依視窗高度縮放）+ 攝影機跟隨
    const width = readSrc("src/game/constants.js");
    const has2400 = /WORLD_WIDTH:\s*2400/.test(width);
    const dualBg = /for \(let i = 0; i < 3; i\+\+\)/.test(clean)
        && /i \* scaledW/.test(clean)
        && /const scale = worldH \/ \(sh \|\| 720\)/.test(clean)
        && /setScale\(scale\)/.test(clean);
    const follow = /startFollow\(this\.mumu,\s*true,\s*0\.08,\s*0\.08\)/.test(clean);
    const parallax = /setScrollFactor\(0\.25\)/.test(clean);
    // Round 1：世界高度與地面線依視窗高度自適應
    const responsive = /this\.worldHeight = Math\.max\(VIEW\.WORLD_HEIGHT, this\.h\)/.test(clean)
        && /this\.groundY = Math\.round\(Math\.min\(this\.h \* 0\.72, VIEW\.GROUND_Y\)\)/.test(clean)
        && /handleResize/.test(clean);

    record("G4-world", has2400 && dualBg && follow && parallax && responsive,
        `2400px=${has2400} 背景滿版=${dualBg} 攝影機跟隨=${follow} 視差=${parallax} 響應=${responsive}`);

    // 開場 3 秒劇情演出
    const hasIntro = /playIntro/.test(clean);
    const introPan = /cam\.pan\(this\.worldWidth - 420/.test(clean);
    const introHiccup = /this\.boss\.hiccup\(\)/.test(clean);
    const bubbleLines = /星星被吞了/.test(world) && /用音樂逗牠笑/.test(world);

    record("G4-intro", hasIntro && introPan && introHiccup && bubbleLines,
        `開場演出=${hasIntro} 鏡頭帶=${introPan} 打嗝=${introHiccup} 泡泡台詞=${bubbleLines}`);

    // 直覺操作：點擊雪地 + 鍵盤 + squash & stretch
    const clickMove = /pointerdown/.test(clean) && /pointer\.worldX/.test(clean);
    const keyMove = /ArrowLeft/.test(clean) && /ArrowRight/.test(clean)
        && /"a"/.test(clean) && /"d"/.test(clean);
    const squash = /scaleY:\s*\{\s*from:\s*0\.42,\s*to:\s*0\.48/.test(clean);
    const snowPuff = /spawnSnowPuff/.test(clean);
    const triFollow = /triTargetX/.test(clean);

    record("G4-controls", clickMove && keyMove && squash && snowPuff && triFollow,
        `點擊移動=${clickMove} 鍵盤移動=${keyMove} squash&stretch=${squash} 雪粉=${snowPuff} 三角龍跟隨=${triFollow}`);

    // ComicBubble：圓潤奶油白 + 深棕字 + 可跳過
    const bubbleClean = stripComments(bubble);
    const cream = /0xfdf6e6/.test(bubbleClean);
    const brown = /#3a2a18/.test(bubbleClean);
    const rounded = /fillRoundedRect/.test(bubbleClean);
    const skippable = /pointerdown[\s\S]*?this\.skip\(\)/.test(bubbleClean);
    const hasSkip = /skip\(\)/.test(bubbleClean);

    record("G4-comic-bubble", cream && brown && rounded && skippable && hasSkip,
        `奶油白=${cream} 深棕字=${brown} 圓角=${rounded} 可點擊跳過=${skippable}`);

    // 滿螢幕彩蛋：松樹+鈴鐺、彩蛋雪堆、恐龍蛋
    const tree = /prop-tree|sprites\/prop-tree/.test(world) || /"tree"/.test(world);
    const bell = /"bell"/.test(world);
    const mound = /createEasterEggs/.test(clean);
    const egg = /"egg"/.test(world);
    const hasBellSound = /playBell/.test(clean);
    const hasNoteBurst = /"note"/.test(world);

    record("G4-easter-eggs", tree && bell && mound && egg && hasBellSound && hasNoteBurst,
        `松樹=${tree} 鈴鐺=${bell} 彩蛋雪堆=${mound} 恐龍蛋=${egg} 敲響鈴聲=${hasBellSound} 彈出音符=${hasNoteBurst}`);
}

/* ------------------------------------------------------------------ *
 * G5：音樂魔法共鳴關卡
 * ------------------------------------------------------------------ */
function checkG5() {
    const world = readSrc("src/game/scenes/WorldScene.js");
    const mc = readSrc("src/game/systems/MusicChallenge.js");
    const clean = stripComments(world);
    const mcClean = stripComments(mc);

    // 3 位夥伴，樂器各異，旋律 2–4 音
    const critters = [
        { key: "mushroom", inst: "marimba", len: 3 },
        { key: "seal", inst: "music_box", len: 3 },
        { key: "penguin", inst: "harp", len: 4 }
    ];
    const allCritters = critters.every((c) => {
        const re = new RegExp(`key:\\s*"${c.key}"[\\s\\S]*?instrument:\\s*"${c.inst}"[\\s\\S]*?melody:\\s*\\[([^\\]]+)\\]`);
        const m = re.exec(world);
        if (!m) return false;
        const notes = m[1].split(",").length;
        return notes === c.len;
    });

    record("G5-critters", allCritters,
        `3 位夥伴（蘑菇/海豹/企鵝）與樂器旋律長度正確=${allCritters}`);

    // 音符指引光圈
    const hasHalo = /halo/.test(clean) && /"note"/.test(clean);
    record("G5-guide-halo", hasHalo, `頭頂跳動音符光圈=${hasHalo}`);

    // 走近或點擊皆可喚醒
    const canWake = /tryWakeCritter/.test(clean);
    const distanceGate = /distance > 200/.test(clean);
    const clickWake = /pointerdown[\s\S]*?tryWakeCritter/.test(clean);
    record("G5-wake", canWake && distanceGate && clickWake,
        `喚醒=${canWake} 距離限制=${distanceGate} 點擊喚醒=${clickWake}`);

    // Round 1：改為柔和平移（維持 zoom = 1），並補上 setScrollFactor(0) 鎖定螢幕座標
    const zoom = /cam\.pan\(\s*this\.critter\.x\s*,\s*targetY\s*,\s*420\s*,\s*"Sine\.easeInOut"\s*\)/.test(mcClean)
        && /const targetY = this\.scene\.scale\.height \/ 2/.test(mcClean);
    const noZoom = !/zoomTo\(\s*1\.16/.test(mcClean);
    const scrollLock = /setScrollFactor\(0\)/.test(mcClean);
    const worldCoord = /const startX = scrollX \+ entry\.x/.test(mcClean)
        && /const startY = scrollY \+ entry\.y/.test(mcClean);
    record("G5-zoom", zoom && noZoom && scrollLock && worldCoord,
        `柔和平移=${zoom} 已移除 zoomTo=${noZoom} 螢幕鎖定=${scrollLock} 世界座標換算=${worldCoord}`);

    // 3–4 顆魔法墊，hit area >= 68px
    const padCount = /melody\.slice\(0, 4\)/.test(mcClean);
    const padSize = /Math\.max\(68/.test(mcClean);
    const padStyle = /PAD_STYLE/.test(mcClean) && /symbol/.test(mcClean);
    record("G5-pads", padCount && padSize && padStyle,
        `3–4顆=${padCount} hit>=68px=${padSize} 顏色圖案=${padStyle}`);

    // 示範 → 玩家重現 → 對一音發射星光流
    const demo = /playDemonstration/.test(mcClean);
    const starStream = /emitStarStream/.test(mcClean);
    const realSound = /sound\.playNote\(this\.instrument/.test(mcClean);
    const wrongGentle = /shakeHead/.test(mcClean) && /不懲罰/.test(mc);

    record("G5-flow", demo && starStream && realSound && wrongGentle,
        `夥伴示範=${demo} 星光流=${starStream} 真實樂器=${realSound} 拍錯溫柔不懲罰=${wrongGentle}`);

    // 成功後加入跟隨列車 + 計數升級
    const joinTrain = /this\.followers\.push/.test(clean);
    const countUp = /this\.starsCollected \+= 1/.test(clean);
    const ribbon = /emitCelebrationRibbon/.test(clean);
    record("G5-join-train", joinTrain && countUp && ribbon,
        `加入列車=${joinTrain} 計數升級=${countUp} 星光彩帶=${ribbon}`);
}

/* ------------------------------------------------------------------ *
 * G6：終點 Boss 大合唱與 VictoryScene
 * ------------------------------------------------------------------ */
function checkG6() {
    const world = readSrc("src/game/scenes/WorldScene.js");
    const victory = readSrc("src/game/scenes/VictoryScene.js");
    const clean = stripComments(world);
    const vicClean = stripComments(victory);

    // Boss 位於世界右側
    const bossAtEnd = /this\.worldWidth - 180/.test(clean);
    const bossSleeping = /zzz/.test(clean);
    record("G6-boss", bossAtEnd && bossSleeping,
        `Boss位於世界右側=${bossAtEnd} 打瞌睡=${bossSleeping}`);

    // 未集滿 → 可愛打呼 + 泡泡提示
    const notEnough = /還差 \$\{3 - this\.starsCollected\} 位音樂夥伴/.test(world);
    const giggle = /this\.boss\.giggle\(\)/.test(clean);
    record("G6-not-enough", notEnough && giggle,
        `集滿提示=${notEnough} 可愛打呼=${giggle}`);

    // 大合唱：4 拍連點 → 雲朵怪 gigggle → 震動 → 吐星星
    const chorus = /startChorus/.test(clean);
    const fourBeats = /chorusTotal\s*=\s*4/.test(clean);
    const shake = /cameras\.main\.shake/.test(clean);
    const burp = /burpStar/.test(clean);
    const starToSky = /star\.y - 420/.test(clean);

    record("G6-finale", chorus && fourBeats && shake && burp && starToSky,
        `大合唱=${chorus} 4拍=${fourBeats} 震動=${shake} 吐星星=${burp} 星星飛回夜空=${starToSky}`);

    // Round 1：chorusBeat 改用 disableInteractive()（setInteractive(false) 為無效 API）
    // 且 chorusBeat / chorusText 以 setScrollFactor(0) 固定於螢幕下方中央
    const disableApi = /this\.chorusBeat\.disableInteractive\(\)/.test(clean);
    const noBadApi = !/setInteractive\(false\)/.test(clean);
    const chorusLock = /this\.chorusBeat = this\.add\.circle\(this\.scale\.width \/ 2/.test(clean)
        && /this\.chorusText = this\.add\.text\(\s*this\.scale\.width \/ 2/.test(clean)
        && /this\.chorusBeat\.setScrollFactor\(0\)/.test(clean)
        && /this\.chorusText[\s\S]*?setScrollFactor\(0\)/.test(clean);

    record("G6-chorus-api", disableApi && noBadApi && chorusLock,
        `disableInteractive=${disableApi} 已移除無效API=${noBadApi} 螢幕鎖定=${chorusLock}`);

    // VictoryScene：極光 + 煙火 + confetti + 隊伍合照
    const aurora = /createAurora/.test(vicClean);
    const fireworks = /createFireworks/.test(vicClean);
    const confetti = /vendor\/confetti\.mjs/.test(vicClean);
    const confettiSafe = /catch/.test(vicClean);
    const castPhoto = /createCast/.test(vicClean);
    const squad = /triceratops/.test(vicClean) && /penguin/.test(vicClean)
        && /mushroom/.test(vicClean) && /seal/.test(vicClean);

    record("G6-victory-scene", aurora && fireworks && confetti && confettiSafe && castPhoto && squad,
        `極光=${aurora} 煙火=${fireworks} confetti=${confetti} 降級=${confettiSafe} 合照=${castPhoto} 全員=${squad}`);

    // 雙按鈕
    const replay = /再玩一次/.test(vicClean);
    const sandbox = /換恐龍谷散步/.test(vicClean);
    const sandboxScenes = /SANDBOX/.test(vicClean) && /valley/.test(vicClean)
        && /ice-age/.test(vicClean);

    record("G6-two-buttons", replay && sandbox && sandboxScenes,
        `再玩一次=${replay} 換谷散步=${sandbox} 沙盒場景=${sandboxScenes}`);
}

/* ------------------------------------------------------------------ *
 * G7：HUD、響應適配與離線快取 mumu-v8
 * ------------------------------------------------------------------ */
function checkG7() {
    const hud = readSrc("src/game/ui/HudOverlay.js");
    const sw = readSrc("service-worker.js");
    const clean = stripComments(hud);

    // HUD：星星計數 + 指引箭頭 + 三顆按鈕
    const starCounter = /setStars/.test(clean) && /drawStarIcon/.test(clean);
    const arrow = /setArrowTarget/.test(clean) && /createArrow/.test(clean);
    const mute = /drawMuteIcon/.test(clean);
    const restart = /drawRestartIcon/.test(clean);
    const help = /drawHelpIcon/.test(clean);
    const helpPanel = /toggleHelp/.test(clean) && /closeHelp/.test(clean);

    record("G7-hud", starCounter && arrow && mute && restart && help && helpPanel,
        `星星計數=${starCounter} 指引箭頭=${arrow} 靜音=${mute} 重來=${restart} 說明=${help} 彈窗=${helpPanel}`);

    // 觸控熱區 >= 48px
    const hit48 = /const HIT = 48/.test(clean);
    // Esc 關閉說明
    const esc = /event\.key === "Escape"/.test(clean);
    // resize 重新佈局
    const resize = /scale\.on\("resize"/.test(clean);

    record("G7-hud-a11y", hit48 && esc && resize,
        `觸控>=48px=${hit48} Esc關閉=${esc} resize重排=${resize}`);

    // Round 1：所有 HUD 元件必須 setScrollFactor(0)，捲動攝影機後不得飛出螢幕
    const scrollLockCount = (clean.match(/setScrollFactor\(0\)/g) || []).length;
    const scrollLockOk = scrollLockCount >= 10;
    const lockedTargets = /this\.counterBg[\s\S]*?setScrollFactor\(0\)/.test(clean)
        && /this\.counterText[\s\S]*?setScrollFactor\(0\)/.test(clean)
        && /this\.arrow\.setScrollFactor\(0\)/.test(clean)
        && /this\.helpPanel\.setScrollFactor\(0\)/.test(clean);

    record("G7-hud-scroll-lock", scrollLockOk && lockedTargets,
        `setScrollFactor(0) 處數=${scrollLockCount} 關鍵元件=${lockedTargets}`);

    // Round 1：頁尾須極低調且 pointer-events: none，僅連結可點
    const footerCss = readSrc("src/styles/game.css");
    const footerCssClean = stripComments(footerCss);
    const footerPassive = /\.app-footer\s*\{[^}]*pointer-events:\s*none/s.test(footerCssClean);
    const footerLinkActive = /\.app-footer a[\s\S]*?pointer-events:\s*auto/.test(footerCssClean);

    record("G7-footer-passive", footerPassive && footerLinkActive,
        `頁尾不阻擋=${footerPassive} 連結可點=${footerLinkActive}`);

    // 雙端適配：1280×800 / 390×844 / 844×390
    const world = readSrc("src/game/scenes/WorldScene.js");
    const main = readSrc("src/game/main.js");
    const mainClean = stripComments(main);
    const resizeMode = /mode:\s*Phaser\.Scale\.RESIZE/.test(mainClean);
    const worldResize = /scale\.on\("resize"/.test(stripComments(world))
        || /this\.scale\.width/.test(world);
    const css = readSrc("src/styles/game.css");
    const cssClean = stripComments(css);
    const dvh = /100dvh/.test(cssClean);
    const shortScreen = /max-height:\s*480px/.test(cssClean);
    const safeArea = /env\(safe-area-inset/.test(cssClean);

    record("G7-responsive", resizeMode && worldResize && dvh && shortScreen && safeArea,
        `RESIZE=${resizeMode} 場景重排=${worldResize} dvh=${dvh} 短螢幕=${shortScreen} 安全區=${safeArea}`);

    // 離線快取 mumu-v8
    const cacheName = /CACHE_NAME\s*=\s*["']([^"']+)["']/.exec(sw)?.[1] || "";
    const isV8 = cacheName === "mumu-v8";

    const m = sw.match(/PRECACHE\s*=\s*\[([\s\S]*?)\n\];/);
    const list = m ? m[1]
        .split("\n").map((l) => l.trim())
        .filter((l) => l.startsWith('"./'))
        .map((l) => /"(\.\/[^"]*)"/.exec(l)?.[1] || "")
        .filter(Boolean) : [];
    const set = new Set(list);

    // 必須預快取的遊戲資產
    const required = [
        "./src/vendor/phaser.min.js",
        "./src/vendor/howler.min.js",
        "./src/game/main.js",
        "./src/game/constants.js",
        "./src/game/audio/sound-engine.js",
        "./src/game/scenes/BootScene.js",
        "./src/game/scenes/TitleScene.js",
        "./src/game/scenes/WorldScene.js",
        "./src/game/scenes/VictoryScene.js",
        "./src/game/entities/CloudMonster.js",
        "./src/game/systems/MusicChallenge.js",
        "./src/game/ui/ComicBubble.js",
        "./src/game/ui/HudOverlay.js",
        "./src/styles/game.css",
        "./assets/scenes/christmas.webp",
        "./assets/scenes/valley.webp",
        "./assets/scenes/ice-age.webp",
        "./assets/game/sprites/mumu.png",
        "./assets/game/sprites/triceratops.png",
        "./assets/game/sprites/critter-mushroom.png",
        "./assets/game/sprites/critter-seal.png",
        "./assets/game/sprites/critter-penguin.png",
        "./assets/game/sprites/prop-tree.png",
        "./assets/game/sprites/prop-bell.png",
        "./assets/game/sprites/prop-egg.png",
        "./assets/game/sprites/prop-star.png",
        "./assets/game/sprites/prop-note.png"
    ];
    const missing = required.filter((r) => !set.has(r));

    // 18 檔樂器 mp3 全部列入
    const instruments = ["marimba", "music_box", "harp"];
    const notes = ["C5", "D5", "E5", "G5", "A5", "C6"];
    let mp3Ok = true;
    for (const inst of instruments) {
        for (const note of notes) {
            if (!set.has(`./assets/audio/instruments/${inst}/${note}.mp3`)) mp3Ok = false;
        }
    }

    record("G7-cache-name", isV8, `CACHE_NAME=${cacheName}`);
    record("G7-precache-assets", missing.length === 0 && mp3Ok,
        `必要資產缺=${missing.length}${missing.length ? "：" + missing.join(", ") : ""}；18 檔 mp3 齊備=${mp3Ok}（共 ${list.length} 項）`);

    // 預快取清單與磁碟一致
    const missingOnDisk = list.filter((rel) => rel && !has(rel));
    record("G7-precache-disk", missingOnDisk.length === 0,
        `預快取缺檔=${missingOnDisk.length}${missingOnDisk.length ? "：" + missingOnDisk.join(", ") : ""}`);
}

/* ------------------------------------------------------------------ *
 * 主流程
 * ------------------------------------------------------------------ */
function main() {
    checkG1();
    checkG2();
    checkG3();
    checkG4();
    checkG5();
    checkG6();
    checkG7();

    for (const r of RESULTS) {
        process.stdout.write(`[${r.ok ? "PASS" : "FAIL"}] ${r.id.padEnd(22)} ${r.detail}\n`);
    }
    const failed = RESULTS.filter((r) => !r.ok);
    process.stdout.write(`\n通過 ${RESULTS.length - failed.length}/${RESULTS.length}，失敗 ${failed.length}\n`);
    process.exitCode = failed.length ? 1 : 0;
}

main();
