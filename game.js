/* --------------------------------------------------
   '물고기 모으는 날' - 게임 코어 로직 (game.js)
-------------------------------------------------- */

// --- 1. 게임 상태 정의 및 초기값 ---
const gameState = {
    // 플레이어 기본 정보
    level: 1,
    exp: 0,
    nextExp: 100,

    // 소지 재화
    fishCake: 0,       // 어묵 (일반 화폐)
    clam: 0,           // 조개 (희귀 화폐)
    legendaryBait: 0,  // 전설의 미끼 (0~5개)
    pearlStone: 0,     // 진주암 (고급 화폐)

    // 장비 업그레이드 레벨
    rodLevel: 1,       // 낚싯대 강화도
    reelLevel: 1,      // 릴 속도 (입질 대기시간 단축)
    bobberLevel: 1,    // 행운의 찌 (전투 시간 증가)

    // 구역 설정
    currentLocation: 'surface', // 'surface', 'gravity', 'deepsea'
    
    // 보유 스킨 및 장착 상태
    skins: {
        costumes: ['costume-default'],
        rafts: ['raft-default']
    },
    equippedCostume: 'costume-default',
    equippedRaft: 'raft-default',

    // 괴수 도감 (처치 횟수)
    encyclopedia: {
        mackerel: 0,
        jellyfish: 0,
        whale: 0,
        kraken: 0
    }
};

// 상수 설정 및 데이터 정의
const FISH_DATA = {
    mackerel: {
        id: 'mackerel',
        name: '네온 고등어',
        grade: 'normal',
        baseHp: 8,
        xpReward: 5,
        color: '#06b6d4'
    },
    jellyfish: {
        id: 'jellyfish',
        name: '안티그래비티 해파리',
        grade: 'rare',
        baseHp: 35,
        xpReward: 20,
        color: '#10b981'
    },
    whale: {
        id: 'whale',
        name: '심해의 거신 고래',
        grade: 'boss',
        baseHp: 180,
        xpReward: 100,
        color: '#d946ef'
    },
    kraken: {
        id: 'kraken',
        name: '보이드 크라켄',
        grade: 'legendary',
        baseHp: 850,
        xpReward: 500,
        color: '#f59e0b'
    }
};

// 업그레이드 설정
const UPGRADE_LIMITS = {
    rod: 999,
    reel: 10,  // 대기 시간 단축은 최대 10레벨까지 제한
    bobber: 20
};

// 현재 게임 실행 중 상태
let currentPlayState = 'idle'; // 'idle', 'casting', 'waiting', 'bite', 'battle'
let castingProgress = 0;
let castingDirection = 1;
let castingPerfectBonus = 1;
let castingInterval = null;

let biteTimer = null;
let battleTimer = null;

let battleFish = null;
let battleHp = 0;
let battleMaxHp = 0;
let battleTimeLeft = 10;

// Canvas 관련 변수
let canvas, ctx;
let bubbles = [];
let animTime = 0;
let rippleRadius = 0;
let fishAnimAngle = 0;
let castLineProgress = 0; // 0~1 낚싯줄 늘어나는 애니메이션
let rodWiggleTime = 0;

// 멘토 레온 조언 대사 모음
const LEON_QUOTES = {
    idle: [
        "하은아, 물방울 속을 노려보자. 저기에 맛있는 물고기들이 살고 있단다.",
        "조개를 모으면 기술실에서 다른 코스튬이나 기갑보드로 바꿔 입을 수 있지.",
        "진주암은 우주의 물리 법칙을 바꾸는 힘이 있어. 얻기만 하면 성장 속도가 몇 배는 빨라져!",
        "낚싯대를 강화할수록 공격력이 곱절로 강해진단다. 레온 삼촌의 기술력을 믿으렴!"
    ],
    casting: [
        "게이지의 녹색 구간에 맞추어 타이밍 좋게 릴을 잡아당기거라!",
        "서두르지 말고 침착하게 눈으로 쫓으렴. 완벽한 캐스팅은 추가 데미지를 준단다."
    ],
    waiting: [
        "조용히... 물소리에 집중하거라.",
        "찌가 물방울 중앙에 자리를 잡았으니 이제 입질을 기다리면 된단다."
    ],
    bite: [
        "지금이다! 찌가 빨려 들어간다! 어서 화면을 탭해서 낚아채라!",
        "기회는 순식간에 지나간다! 어서 낚아라!"
    ],
    battle: [
        "녀석의 저항이 심하구나! 화면을 빠르게 탭(클릭)해서 데미지를 주어라!",
        "힘내라 하은아! 물고기의 체력이 얼마 남지 않았다!",
        "낚싯줄이 터지지 않게 빠르게 릴링을 하거라!"
    ],
    success: [
        "역시 내 제자로구나! 훌륭한 수확이다.",
        "어묵이 꽤 모였으니 장비를 점검하러 가보는 건 어떻겠니?",
        "레벨이 올랐으니 더 깊은 수로도 탐사할 수 있을 게다."
    ],
    fail: [
        "아쉽구나. 녀석의 힘이 너무 강했어.",
        "낚싯대 공격력이 모자란 것 같구나. 어묵을 모아 강화를 해보자.",
        "행운의 찌를 개조하면 싸우는 시간을 늘릴 수 있을 게다."
    ]
};

// --- 2. 초기 로드 및 이벤트 리스너 설정 ---
document.addEventListener("DOMContentLoaded", () => {
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d");
    
    // Canvas 크기 설정
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // 저장된 데이터 로드
    loadGame();

    // UI 동기화
    updateHUD();
    syncLocations();
    syncUpgradeTab();
    syncShopTab();
    syncEncyclopedia();

    // DOM 이벤트 리스너 등록
    setupEventListeners();

    // Canvas 배경 파티클 생성
    createBackgroundParticles();

    // 60FPS 애니메이션 루프 시작
    requestAnimationFrame(gameLoop);

    // 첫 안내 대사
    showLeonDialogue(LEON_QUOTES.idle[0]);
});

function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
}

// --- 3. UI 동기화 및 공식 적용 ---
function updateHUD() {
    document.getElementById("player-level").textContent = gameState.level;
    document.getElementById("player-exp").textContent = formatNumber(gameState.exp);
    document.getElementById("player-next-exp").textContent = formatNumber(gameState.nextExp);
    
    // 경험치 바 업데이트
    const expPercent = Math.min(100, (gameState.exp / gameState.nextExp) * 100);
    document.getElementById("exp-bar-fill").style.width = `${expPercent}%`;

    // 재화 바 업데이트
    document.getElementById("res-fish-cake").textContent = formatNumber(gameState.fishCake);
    document.getElementById("res-clam").textContent = formatNumber(gameState.clam);
    document.getElementById("res-legendary-bait").textContent = gameState.legendaryBait;
    document.getElementById("res-pearl-stone").textContent = formatNumber(gameState.pearlStone);

    // 공식 데이터 업데이트
    document.getElementById("formula-lvl").textContent = gameState.level;
    document.getElementById("formula-pearl").textContent = gameState.pearlStone;
    document.getElementById("formula-rod").textContent = gameState.rodLevel;
    
    const dmg = calculateClickDamage();
    document.getElementById("formula-total-dmg").textContent = formatNumber(dmg);

    // 보스 레이드 소환 버튼 체크
    const btnSummon = document.getElementById("btn-summon-boss");
    btnSummon.querySelector("span").textContent = `보스 레이드 개시 (${gameState.legendaryBait}/5)`;
    if (gameState.legendaryBait >= 5) {
        btnSummon.classList.remove("locked");
        btnSummon.removeAttribute("disabled");
    } else {
        btnSummon.classList.add("locked");
        btnSummon.setAttribute("disabled", "true");
    }
}

// 공격력 공식 적용: Level * (1 + pearlStones * 0.05) ** rodLevel
function calculateClickDamage() {
    const base = 1 + gameState.pearlStone * 0.05;
    const powerMultiplier = Math.pow(base, gameState.rodLevel);
    // 캐스팅 퍼펙트 보너스 적용
    return Math.max(1, Math.floor(gameState.level * powerMultiplier * castingPerfectBonus));
}

// 레벨당 요구 경험치: 100 * 1.5 ** (level - 1)
function getNextLevelExp(lvl) {
    return Math.floor(100 * Math.pow(1.5, lvl - 1));
}

function gainExp(amount) {
    // 진주암의 압도적인 성장 효과: 1개당 x2.5배 곱연산
    const multiplier = Math.pow(2.5, gameState.pearlStone);
    const finalExp = Math.floor(amount * multiplier);
    
    gameState.exp += finalExp;
    
    // 레벨업 체크 루프
    while (gameState.exp >= gameState.nextExp) {
        gameState.exp -= gameState.nextExp;
        gameState.level++;
        gameState.nextExp = getNextLevelExp(gameState.level);
        triggerLevelUpEffects();
    }
    
    updateHUD();
    syncLocations(); // 레벨업 시 지역 해금 여부 변경될 수 있음
}

function triggerLevelUpEffects() {
    showLeonDialogue(`축하한다 하은아! 레벨이 올라 ${gameState.level}레벨이 되었구나! 공격력이 크게 상승했다.`);
    
    // 레벨업 스플래시 파티클 연출용 ripple
    rippleRadius = 1;
    
    // HTML 데미지 팝업처럼 레벨업 텍스트 추가
    spawnFloatingText("LEVEL UP!", canvas.width / 2, canvas.height / 2, "#d946ef");
    saveGame();
}

// --- 4. 이벤트 핸들러 및 낚시 게임 흐름 ---
function setupEventListeners() {
    // 탭 전환 이벤트
    const tabBtns = document.querySelectorAll(".tab-btn");
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            const tabId = btn.getAttribute("data-tab");
            document.querySelectorAll(".tab-pane").forEach(pane => {
                pane.classList.remove("active");
            });
            document.getElementById(tabId).classList.add("active");
        });
    });

    // 스킨 상점 서브 탭 전환
    const subTabBtns = document.querySelectorAll(".sub-tab-btn");
    subTabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            subTabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            const subType = btn.getAttribute("data-sub");
            if (subType === "costume") {
                document.getElementById("skin-costume-list").classList.remove("hidden");
                document.getElementById("skin-raft-list").classList.add("hidden");
            } else {
                document.getElementById("skin-costume-list").classList.add("hidden");
                document.getElementById("skin-raft-list").classList.remove("hidden");
            }
        });
    });

    // 지역 카드 선택 이벤트
    const locCards = document.querySelectorAll(".location-card");
    locCards.forEach(card => {
        card.addEventListener("click", () => {
            if (card.classList.contains("locked")) return;
            if (currentPlayState !== "idle") {
                showLeonDialogue("지금은 낚시가 진행 중이란다. 한 판이 끝나고 다른 구역으로 이동하자꾸나.");
                return;
            }
            
            locCards.forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            gameState.currentLocation = card.getAttribute("data-location");
            
            showLeonDialogue(`탐사 목표지를 ${getLocationKoreanName(gameState.currentLocation)}(으)로 변경했다. 낚시를 시작해보자!`);
            saveGame();
        });
    });

    // 강화 클릭 이벤트
    document.getElementById("btn-upgrade-rod").addEventListener("click", () => purchaseUpgrade('rod'));
    document.getElementById("btn-upgrade-reel").addEventListener("click", () => purchaseUpgrade('reel'));
    document.getElementById("btn-upgrade-bobber").addEventListener("click", () => purchaseUpgrade('bobber'));

    // 스킨 상점 클릭 이벤트 위임
    document.querySelectorAll(".skin-card").forEach(card => {
        card.addEventListener("click", (e) => {
            const skinId = card.getAttribute("data-skin-id");
            const type = card.getAttribute("data-type");
            const cost = parseInt(card.getAttribute("data-cost")) || 0;

            if (card.classList.contains("equipped")) return; // 이미 장착 완료

            if (card.classList.contains("owned")) {
                // 이미 보유 중이면 바로 장착
                equipSkin(type, skinId);
            } else {
                // 미보유 시 조개로 구매 시도
                if (gameState.clam >= cost) {
                    gameState.clam -= cost;
                    gameState.skins[type + 's'].push(skinId);
                    card.classList.add("owned");
                    equipSkin(type, skinId);
                    showLeonDialogue(`기술실에서 조개 ${cost}개를 지불하고 스킨을 가공해냈단다! 정말 잘 어울려.`);
                    saveGame();
                } else {
                    showLeonDialogue(`조개가 모자라구나. 중력 균열에서 안티그래비티 해파리를 낚아 조개를 더 수집해보렴.`);
                }
            }
        });
    });

    // 전설 보스 소환 버튼
    document.getElementById("btn-summon-boss").addEventListener("click", () => {
        if (gameState.legendaryBait < 5) return;
        if (currentPlayState !== 'idle') {
            showLeonDialogue("지금은 수중 전투 중이거나 낚시 찌를 던진 상태란다.");
            return;
        }

        gameState.legendaryBait -= 5;
        updateHUD();
        saveGame();

        startBossRaid();
    });

    // 캐스팅 게이지 버튼 터치/클릭
    document.getElementById("btn-cast-reel").addEventListener("click", () => {
        if (currentPlayState === 'casting') {
            stopCastingGauge();
        }
    });

    // Canvas 클릭 / 터치 이벤트 -> 낚시 액션
    canvas.addEventListener("mousedown", (e) => {
        const rect = canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        handleCanvasClick(clickX, clickY);
    });
}

function getLocationKoreanName(loc) {
    switch (loc) {
        case 'surface': return '표면 수로';
        case 'gravity': return '중력 균열';
        case 'deepsea': return '심해 핵';
        default: return '표면 수로';
    }
}

// 낚시 전반 흐름 제어
function handleCanvasClick(x, y) {
    if (currentPlayState === 'idle') {
        // 대기 상태에서 화면 클릭 시 찌 던지기 시작
        startCasting();
    } else if (currentPlayState === 'waiting') {
        // 아직 물고기가 안 물었을 때 클릭
        showLeonDialogue("찌를 물리고 있으니 조금만 더 차분히 기다려보자꾸나.");
    } else if (currentPlayState === 'bite') {
        // 입질 상태에서 빠른 터치 성공 -> 전투 시작
        enterBattleState();
    } else if (currentPlayState === 'battle') {
        // 전투 중 클릭 시 데미지 가함
        inflictDamage(x, y);
    }
}

// --- 5. 낚시 단계별 상세 로직 ---

// 1) 캐스팅 게이지 시작
function startCasting() {
    currentPlayState = 'casting';
    castingProgress = 0;
    castingDirection = 1;
    castingPerfectBonus = 1;
    
    document.getElementById("casting-overlay").classList.remove("hidden");
    showLeonDialogue(LEON_QUOTES.casting[Math.floor(Math.random() * LEON_QUOTES.casting.length)]);

    // 찌가 날아가는 애니메이션 초기화
    castLineProgress = 0;

    // 캐스팅 게이지 루프
    if (castingInterval) clearInterval(castingInterval);
    castingInterval = setInterval(() => {
        castingProgress += 2.5 * castingDirection;
        if (castingProgress >= 100) {
            castingProgress = 100;
            castingDirection = -1;
        } else if (castingProgress <= 0) {
            castingProgress = 0;
            castingDirection = 1;
        }
        document.getElementById("casting-gauge-fill").style.height = `${castingProgress}%`;
    }, 20);
}

// 2) 캐스팅 게이지 중지 (찌 던지기 완료)
function stopCastingGauge() {
    clearInterval(castingInterval);
    document.getElementById("casting-overlay").classList.add("hidden");

    // 게이지 성공 판정 구간: 55% ~ 95%
    // 이 구간에 오면 Perfect 캐스팅 보너스 (데미지 1.5배)
    if (castingProgress >= 55 && castingProgress <= 95) {
        castingPerfectBonus = 1.5;
        spawnFloatingText("PERFECT CAST!", canvas.width / 2, canvas.height / 2 - 50, "#00f0ff");
    } else {
        castingPerfectBonus = 1.0;
    }

    currentPlayState = 'waiting';
    showLeonDialogue(LEON_QUOTES.waiting[Math.floor(Math.random() * LEON_QUOTES.waiting.length)]);

    // 낚싯줄 투하 시각 연출 트리거
    let lineTimer = setInterval(() => {
        castLineProgress += 0.08;
        if (castLineProgress >= 1) {
            castLineProgress = 1;
            clearInterval(lineTimer);
            
            // 찌가 도달한 후 입질 대기 시작
            scheduleBite();
        }
    }, 30);
}

// 3) 입질 대기 및 타이머 예약
function scheduleBite() {
    if (currentPlayState !== 'waiting') return;

    // 대기시간 기본 5초 -> 릴 강화당 0.4초 단축 (최소 1.4초)
    const baseWait = 5.0;
    const reduction = (gameState.reelLevel - 1) * 0.4;
    const finalWait = Math.max(1.4, baseWait - reduction) * 1000;
    
    // 무작위 변조 추가 (+- 20%)
    const randomModifier = (Math.random() * 0.4 + 0.8);
    const finalDelay = finalWait * randomModifier;

    biteTimer = setTimeout(() => {
        triggerBite();
    }, finalDelay);
}

// 4) 입질 발생! 느낌표 경고 및 반응 시간 체크
function triggerBite() {
    if (currentPlayState !== 'waiting') return;
    
    currentPlayState = 'bite';
    document.getElementById("bite-alert").classList.remove("hidden");
    showLeonDialogue(LEON_QUOTES.bite[Math.floor(Math.random() * LEON_QUOTES.bite.length)]);

    // 1초 이내에 탭 안하면 도망감
    biteTimer = setTimeout(() => {
        fishFled();
    }, 1000);
}

// 5) 입질 성공하여 배틀(전투) 돌입
function enterBattleState() {
    clearTimeout(biteTimer);
    document.getElementById("bite-alert").classList.add("hidden");

    currentPlayState = 'battle';
    showLeonDialogue(LEON_QUOTES.battle[Math.floor(Math.random() * LEON_QUOTES.battle.length)]);

    // 현재 해역에 맞는 물고기 설정
    let fishKey = 'mackerel';
    if (gameState.currentLocation === 'gravity') fishKey = 'jellyfish';
    if (gameState.currentLocation === 'deepsea') fishKey = 'whale';

    setupBattleFish(fishKey);
}

// 전설 보스 레이드 단독 시작 함수
function startBossRaid() {
    currentPlayState = 'battle';
    showLeonDialogue("시공의 틈이 강하게 진동하며 전설의 보스 '보이드 크라켄'이 강림했다! 하은아, 온 힘을 다하거라!");
    
    // 캐스팅 애니메이션 즉시 스킵 후 바로 전투
    castLineProgress = 1;
    setupBattleFish('kraken');
}

function setupBattleFish(fishKey) {
    const data = FISH_DATA[fishKey];
    battleFish = data;

    // 밸런스 조정: 레벨과 구역에 따른 동적 체력 보정
    // 보스 및 전설은 더 강한 저항
    let hpMultiplier = 1;
    if (data.grade === 'rare') hpMultiplier = 1.2;
    if (data.grade === 'boss') hpMultiplier = 1.6;
    if (data.grade === 'legendary') hpMultiplier = 2.5;

    // 낚싯대 강화 상태에 맞추어 보스 체력 스케일링 (플레이어의 파워 인플레이션 대응)
    const playerEstimatedDmg = calculateClickDamage();
    
    // 기본 체력과 플레이어 예상 공격력 중 적절히 비례해 전투 시간 조율
    let computedHp = data.baseHp;
    if (data.grade === 'boss' || data.grade === 'legendary') {
        computedHp = Math.max(data.baseHp, playerEstimatedDmg * 15);
    } else {
        computedHp = Math.max(data.baseHp, playerEstimatedDmg * 4);
    }

    battleMaxHp = Math.floor(computedHp * (0.9 + Math.random() * 0.2));
    battleHp = battleMaxHp;

    // 제한 시간 기본 10초 + 행운의 찌 보너스(레벨당 1초 증가)
    battleTimeLeft = 10 + (gameState.bobberLevel - 1);

    // 오버레이 UI 반영
    document.getElementById("battle-fish-grade").className = `grade-badge ${data.grade}`;
    document.getElementById("battle-fish-grade").textContent = data.grade;
    document.getElementById("battle-fish-name").textContent = data.name;
    document.getElementById("battle-fish-hp").textContent = formatNumber(battleHp);
    document.getElementById("battle-fish-max-hp").textContent = formatNumber(battleMaxHp);
    document.getElementById("hp-bar-fill").style.width = "100%";
    document.getElementById("battle-time-left").textContent = battleTimeLeft.toFixed(1);

    document.getElementById("battle-overlay").classList.remove("hidden");

    // 전투 타이머 시작 (100ms 단위로 갱신하여 긴박감 조성)
    if (battleTimer) clearInterval(battleTimer);
    battleTimer = setInterval(() => {
        battleTimeLeft -= 0.1;
        if (battleTimeLeft <= 0) {
            battleTimeLeft = 0;
            clearInterval(battleTimer);
            battleTimeOut();
        }
        document.getElementById("battle-time-left").textContent = Math.max(0, battleTimeLeft).toFixed(1);
    }, 100);
}

// 6) 공격 및 데미지 전달
function inflictDamage(x, y) {
    if (currentPlayState !== 'battle' || battleHp <= 0) return;

    // 공격력 계산 및 체력 감소
    const dmg = calculateClickDamage();
    battleHp = Math.max(0, battleHp - dmg);

    // 흔들림 효과 애니메이션 시간 추가
    rodWiggleTime = 8;

    // UI 동기화
    document.getElementById("battle-fish-hp").textContent = formatNumber(battleHp);
    const percent = (battleHp / battleMaxHp) * 100;
    document.getElementById("hp-bar-fill").style.width = `${percent}%`;

    // 데미지 플로팅 텍스트 팝업 (Perfect인 경우 색상 및 크기 변화)
    const isPerfect = castingPerfectBonus > 1.0;
    const color = isPerfect ? "#22d3ee" : "#ef4444";
    const prefix = isPerfect ? "⚡ " : "";
    spawnFloatingText(`${prefix}${formatNumber(dmg)}`, x, y, color);

    // 물결 리플 애니메이션
    rippleRadius = 1;

    // 처치 완료 체크
    if (battleHp <= 0) {
        clearInterval(battleTimer);
        document.getElementById("battle-overlay").classList.add("hidden");
        catchSuccess();
    }
}

// 7) 낚시 성공 리워드 지급
function catchSuccess() {
    currentPlayState = 'idle';
    castLineProgress = 0;

    const fish = battleFish;
    let rewardText = "";
    
    // 리워드 계산 및 지급
    let fishCakeEarned = 0;
    let clamEarned = 0;
    let baitEarned = 0;
    let pearlEarned = 0;

    if (fish.grade === 'normal') {
        fishCakeEarned = Math.floor(5 + Math.random() * 11) * gameState.level;
        gameState.fishCake += fishCakeEarned;
        gameState.encyclopedia.mackerel++;
        rewardText = `어묵 ${formatNumber(fishCakeEarned)}개`;
    } else if (fish.grade === 'rare') {
        fishCakeEarned = Math.floor(30 + Math.random() * 31) * gameState.level;
        clamEarned = Math.floor(1 + Math.random() * 3);
        gameState.fishCake += fishCakeEarned;
        gameState.clam += clamEarned;
        gameState.encyclopedia.jellyfish++;
        rewardText = `어묵 ${formatNumber(fishCakeEarned)}개, 조개 ${clamEarned}개`;
    } else if (fish.grade === 'boss') {
        fishCakeEarned = Math.floor(150 + Math.random() * 151) * gameState.level;
        baitEarned = 1;
        gameState.fishCake += fishCakeEarned;
        gameState.legendaryBait = Math.min(5, gameState.legendaryBait + baitEarned);
        gameState.encyclopedia.whale++;
        rewardText = `어묵 ${formatNumber(fishCakeEarned)}개, 전설의 미끼 1개`;
    } else if (fish.grade === 'legendary') {
        pearlEarned = 1;
        gameState.pearlStone += pearlEarned;
        gameState.encyclopedia.kraken++;
        rewardText = `★ 진주암 1개 ★`;
    }

    // 경험치 획득
    gainExp(fish.xpReward);

    // 팝업 안내 및 대사
    showLeonDialogue(`낚시 성공! [${fish.name}]을(를) 획득하여 ${rewardText}를 확보했단다. 장하구나!`);
    spawnFloatingText("SUCCESS!", canvas.width / 2, canvas.height / 2 - 30, "#10b981");

    updateHUD();
    syncEncyclopedia();
    saveGame();
}

// 8) 도망가거나 대기 시간 초과
function fishFled() {
    clearTimeout(biteTimer);
    document.getElementById("bite-alert").classList.add("hidden");
    
    currentPlayState = 'idle';
    castLineProgress = 0;
    
    showLeonDialogue(LEON_QUOTES.fail[Math.floor(Math.random() * LEON_QUOTES.fail.length)]);
    spawnFloatingText("FLED...", canvas.width / 2, canvas.height / 2 - 30, "#64748b");
}

function battleTimeOut() {
    document.getElementById("battle-overlay").classList.add("hidden");
    
    currentPlayState = 'idle';
    castLineProgress = 0;
    
    showLeonDialogue("물고기가 물속 깊은 곳으로 달아나 버렸다. 릴 속도가 부족한 건 아니었는지 점검해보자.");
    spawnFloatingText("ESCAPE!", canvas.width / 2, canvas.height / 2 - 30, "#ef4444");
}

// --- 6. 장비 및 상점 업그레이드 트랜잭션 ---

function purchaseUpgrade(type) {
    if (currentPlayState !== 'idle') {
        showLeonDialogue("지금은 낚시 기어를 손볼 때가 아니란다. 물고기를 낚은 후에 업그레이드하자.");
        return;
    }

    let currentLvl = 1;
    let cost = 0;

    if (type === 'rod') {
        currentLvl = gameState.rodLevel;
        cost = Math.floor(10 * Math.pow(1.6, currentLvl - 1));
    } else if (type === 'reel') {
        currentLvl = gameState.reelLevel;
        cost = Math.floor(20 * Math.pow(1.8, currentLvl - 1));
    } else if (type === 'bobber') {
        currentLvl = gameState.bobberLevel;
        cost = Math.floor(15 * Math.pow(1.7, currentLvl - 1));
    }

    if (currentLvl >= UPGRADE_LIMITS[type]) {
        showLeonDialogue("해당 기어는 이미 한계치까지 개조가 끝났단다.");
        return;
    }

    if (gameState.fishCake >= cost) {
        gameState.fishCake -= cost;
        
        if (type === 'rod') {
            gameState.rodLevel++;
            showLeonDialogue(`낚싯대를 강화했다! 릴링 시 가하는 데미지가 더욱 파괴적으로 상승했단다.`);
        } else if (type === 'reel') {
            gameState.reelLevel++;
            showLeonDialogue(`릴의 회전 윤활유를 발랐다! 다음 입질까지 기다리는 시간이 더 짧아졌어.`);
        } else if (type === 'bobber') {
            gameState.bobberLevel++;
            showLeonDialogue(`행운의 특제 찌로 개조했다! 낚시 시 버틸 수 있는 제어 한계 시간이 1초 늘어났단다.`);
        }

        updateHUD();
        syncUpgradeTab();
        saveGame();
    } else {
        showLeonDialogue(`어묵이 부족하구나. 일반 물고기들을 낚아 어묵을 더 확보해오렴.`);
    }
}

function syncUpgradeTab() {
    // 낚싯대 동기화
    document.getElementById("rod-level").textContent = `Lv.${gameState.rodLevel}`;
    const rodCost = Math.floor(10 * Math.pow(1.6, gameState.rodLevel - 1));
    document.getElementById("rod-upgrade-cost").textContent = formatNumber(rodCost);

    // 릴 속도 동기화
    document.getElementById("reel-level").textContent = `Lv.${gameState.reelLevel}`;
    const reelCost = Math.floor(20 * Math.pow(1.8, gameState.reelLevel - 1));
    document.getElementById("reel-upgrade-cost").textContent = formatNumber(reelCost);
    const waitSec = (5.0 - (gameState.reelLevel - 1) * 0.4).toFixed(1);
    document.getElementById("reel-wait-sec").textContent = waitSec;
    if (gameState.reelLevel >= UPGRADE_LIMITS.reel) {
        const btn = document.getElementById("btn-upgrade-reel");
        btn.classList.add("maxed");
        btn.querySelector(".up-cost").innerHTML = "MAX";
        btn.querySelector(".up-action").textContent = "완료";
    }

    // 찌 속도 동기화
    document.getElementById("bobber-level").textContent = `Lv.${gameState.bobberLevel}`;
    const bobberCost = Math.floor(15 * Math.pow(1.7, gameState.bobberLevel - 1));
    document.getElementById("bobber-upgrade-cost").textContent = formatNumber(bobberCost);
    document.getElementById("bobber-time-add").textContent = gameState.bobberLevel - 1;
}

// 스킨 동기화 및 가공
function equipSkin(type, skinId) {
    if (type === 'costume') {
        gameState.equippedCostume = skinId;
    } else if (type === 'raft') {
        gameState.equippedRaft = skinId;
    }

    syncShopTab();
    saveGame();
}

function syncShopTab() {
    // 코스튬 목록 갱신
    document.querySelectorAll("#skin-costume-list .skin-card").forEach(card => {
        const id = card.getAttribute("data-skin-id");
        card.className = "skin-card";
        
        if (gameState.skins.costumes.includes(id)) {
            card.classList.add("owned");
            if (gameState.equippedCostume === id) {
                card.classList.add("equipped");
                card.querySelector(".btn-skin-action").textContent = "장착 완료";
            } else {
                card.querySelector(".btn-skin-action").textContent = "장착하기";
            }
        } else {
            card.querySelector(".btn-skin-action").textContent = "구매하기";
        }
    });

    // 방주 목록 갱신
    document.querySelectorAll("#skin-raft-list .skin-card").forEach(card => {
        const id = card.getAttribute("data-skin-id");
        card.className = "skin-card";
        
        if (gameState.skins.rafts.includes(id)) {
            card.classList.add("owned");
            if (gameState.equippedRaft === id) {
                card.classList.add("equipped");
                card.querySelector(".btn-skin-action").textContent = "장착 완료";
            } else {
                card.querySelector(".btn-skin-action").textContent = "장착하기";
            }
        } else {
            card.querySelector(".btn-skin-action").textContent = "구매하기";
        }
    });
}

function syncLocations() {
    // 5레벨 이상 중력 균열 잠금해제
    const locGravity = document.getElementById("loc-gravity");
    if (gameState.level >= 5) {
        locGravity.classList.remove("locked");
        const overlay = locGravity.querySelector(".loc-lock-overlay");
        if (overlay) overlay.style.display = "none";
    }

    // 12레벨 이상 심해 핵 잠금해제
    const locDeepsea = document.getElementById("loc-deepsea");
    if (gameState.level >= 12) {
        locDeepsea.classList.remove("locked");
        const overlay = locDeepsea.querySelector(".loc-lock-overlay");
        if (overlay) overlay.style.display = "none";
    }
}

function syncEncyclopedia() {
    // 횟수가 1 이상이면 잠금해제
    if (gameState.encyclopedia.mackerel > 0) {
        const card = document.getElementById("enc-neon-mackerel");
        card.classList.remove("locked");
        document.getElementById("enc-count-mackerel").textContent = gameState.encyclopedia.mackerel;
    }
    if (gameState.encyclopedia.jellyfish > 0) {
        const card = document.getElementById("enc-gravity-jellyfish");
        card.classList.remove("locked");
        document.getElementById("enc-count-jellyfish").textContent = gameState.encyclopedia.jellyfish;
    }
    if (gameState.encyclopedia.whale > 0) {
        const card = document.getElementById("enc-colossus-whale");
        card.classList.remove("locked");
        document.getElementById("enc-count-whale").textContent = gameState.encyclopedia.whale;
    }
    if (gameState.encyclopedia.kraken > 0) {
        const card = document.getElementById("enc-void-kraken");
        card.classList.remove("locked");
        document.getElementById("enc-count-kraken").textContent = gameState.encyclopedia.kraken;
    }
}

// --- 7. 플로팅 데미지 텍스트 파티클 ---
function spawnFloatingText(text, x, y, color) {
    const parent = document.getElementById("canvas-container");
    const popup = document.createElement("div");
    popup.className = "damage-popup";
    popup.textContent = text;
    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;
    popup.style.color = color;
    
    // perfect 크기 등 추가 스타일링
    if (text.includes("PERFECT") || text.includes("LEVEL") || text.includes("SUCCESS")) {
        popup.style.fontSize = "1.8rem";
        popup.style.textShadow = `0 0 12px ${color}, 0 0 24px rgba(255, 255, 255, 0.5)`;
    }

    parent.appendChild(popup);

    // 애니메이션이 끝나면 리소스 삭제
    setTimeout(() => {
        popup.remove();
    }, 800);
}

// 멘토 대화 업데이트 함수
function showLeonDialogue(text) {
    const p = document.getElementById("dialogue-text");
    p.textContent = text;
}

// --- 8. HTML5 Canvas 렌더러 애니메이션 루프 ---

function createBackgroundParticles() {
    bubbles = [];
    const count = 35;
    for (let i = 0; i < count; i++) {
        bubbles.push({
            x: Math.random() * 800,
            y: Math.random() * 600,
            r: Math.random() * 3 + 1,
            speed: Math.random() * 0.4 + 0.1,
            opacity: Math.random() * 0.4 + 0.1
        });
    }
}

function gameLoop() {
    animTime += 16; // 대략 60fps
    fishAnimAngle += 0.02;

    // Canvas 배경 그리기
    drawGameScene();

    requestAnimationFrame(gameLoop);
}

function drawGameScene() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1) 배경 그라디언트
    let bgGrad = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 20, canvas.width/2, canvas.height/2, canvas.width*0.8);
    // 선택 구역에 따른 배경 무드 변화
    if (gameState.currentLocation === 'surface') {
        bgGrad.addColorStop(0, '#0d1e3d');
        bgGrad.addColorStop(1, '#05070c');
    } else if (gameState.currentLocation === 'gravity') {
        bgGrad.addColorStop(0, '#0a2f35');
        bgGrad.addColorStop(1, '#02070e');
    } else {
        bgGrad.addColorStop(0, '#210835');
        bgGrad.addColorStop(1, '#030308');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2) 떠다니는 배경 작은 물방울(버블) 렌더링
    bubbles.forEach(b => {
        // 화면 크기에 비례하여 매핑
        if (b.x > canvas.width) b.x = 0;
        b.y -= b.speed;
        if (b.y < 0) {
            b.y = canvas.height;
            b.x = Math.random() * canvas.width;
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(6, 182, 212, ${b.opacity})`;
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#06b6d4';
        ctx.fill();
        ctx.shadowBlur = 0; // 그림자 초기화
    });

    // 3) 파동 리플 렌더링 (레벨업 / 클릭 시)
    if (rippleRadius > 0) {
        rippleRadius += 4;
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2 - 30, rippleRadius, 0, Math.PI * 2);
        
        const alpha = Math.max(0, 1 - rippleRadius / 150);
        ctx.strokeStyle = `rgba(6, 182, 212, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        if (rippleRadius >= 150) {
            rippleRadius = 0;
        }
    }

    // 4) 중심: 부유하는 거대한 물방울 (반중력 생태계 핵심 비주얼)
    const bubbleX = canvas.width / 2;
    const bubbleY = canvas.height / 2 - 30;
    
    // 미세한 파동 흔들림 적용
    const wobble = Math.sin(animTime / 300) * 4;
    const bubbleRadius = 85 + wobble;

    // 물방울 그라디언트
    let bubbleGrad = ctx.createRadialGradient(
        bubbleX - bubbleRadius*0.2, bubbleY - bubbleRadius*0.3, bubbleRadius*0.1,
        bubbleX, bubbleY, bubbleRadius
    );
    bubbleGrad.addColorStop(0, 'rgba(103, 232, 249, 0.7)'); // 투명 하늘색
    bubbleGrad.addColorStop(0.5, 'rgba(6, 182, 212, 0.25)');
    bubbleGrad.addColorStop(0.9, 'rgba(8, 47, 73, 0.5)');
    bubbleGrad.addColorStop(1, 'rgba(6, 182, 212, 0.8)'); // 외곽선 네온블루

    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = 'rgba(6, 182, 212, 0.6)';
    ctx.beginPath();
    ctx.arc(bubbleX, bubbleY, bubbleRadius, 0, Math.PI * 2);
    ctx.fillStyle = bubbleGrad;
    ctx.fill();
    ctx.restore();

    // 5) 물방울 내부에 빛나는 하이라이트 유리 효과
    ctx.beginPath();
    ctx.arc(bubbleX - bubbleRadius * 0.3, bubbleY - bubbleRadius * 0.3, bubbleRadius * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fill();

    // 6) 방주(Raft) 및 캐릭터 하은 렌더링
    // 화면 크기에 맞게 왼쪽 아래에 배치
    const raftX = canvas.width * 0.18;
    const raftY = canvas.height * 0.75;
    
    // 캐릭터와 배의 상하 바운싱 애니메이션
    const bounceY = Math.sin(animTime / 400) * 3;
    drawRaft(raftX, raftY + bounceY);
    drawHaeun(raftX + 10, raftY - 20 + bounceY);

    // 7) 낚시찌 및 낚싯줄 렌더링
    const rodTipX = raftX + 50;
    const rodTipY = raftY - 50 + bounceY + (Math.sin(rodWiggleTime) * 3); // 낚싯대 흔들림 적용
    if (rodWiggleTime > 0) rodWiggleTime -= 0.5;

    // 찌 도달 위치 (물방울의 정중앙에 플로팅)
    const bobberX = bubbleX;
    const bobberY = bubbleY + Math.sin(animTime / 250) * 5; // 물방울 속에서 살짝 보빙

    if (castLineProgress > 0) {
        // 베지에 곡선으로 부드럽게 낚싯줄 그리기
        const currentBobberX = rodTipX + (bobberX - rodTipX) * castLineProgress;
        const currentBobberY = rodTipY + (bobberY - rodTipY) * castLineProgress;

        ctx.beginPath();
        ctx.moveTo(rodTipX, rodTipY);
        // 중간 제어점 설정으로 라인이 살짝 휘도록 연출
        const ctrlX = rodTipX + (currentBobberX - rodTipX) * 0.5;
        // 팽팽한 전투 상태에는 직선으로, 대기 시에는 곡선으로
        const ctrlY = currentPlayState === 'battle' ? 
            rodTipY + (currentBobberY - rodTipY) * 0.5 : 
            rodTipY + (currentBobberY - rodTipY) * 0.3 + 40; 
            
        ctx.quadraticCurveTo(ctrlX, ctrlY, currentBobberX, currentBobberY);
        ctx.strokeStyle = currentPlayState === 'battle' ? 'rgba(255, 70, 70, 0.75)' : 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = currentPlayState === 'battle' ? 2 : 1;
        ctx.stroke();

        // 찌 렌더링 (빨간색 & 흰색 동그라미)
        ctx.beginPath();
        ctx.arc(currentBobberX, currentBobberY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(currentBobberX, currentBobberY + 2, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
    }

    // 8) 물고기 애니메이션 렌더링 (물방울 내부)
    if (currentPlayState === 'waiting' || currentPlayState === 'bite') {
        // 대기 중: 검은 실루엣 형태로 순회
        drawFishSilhouette(bubbleX, bubbleY, bubbleRadius * 0.6);
    } else if (currentPlayState === 'battle' && battleFish) {
        // 전투 중: 밝게 빛나는 물고기 표현
        drawBattleFishActive(bubbleX, bubbleY, bubbleRadius * 0.65);
    }
}

// 스킨 사양이 적용된 방주 그리기
function drawRaft(x, y) {
    ctx.save();
    const skin = gameState.equippedRaft;

    if (skin === 'raft-default') {
        // 기본 뗏목: 갈색 통나무들
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        
        // 통나무 3개 포개어 그리기
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.roundRect(x - 45 + (i * 20), y, 22, 10, 4);
            ctx.fill();
            ctx.stroke();
        }
        // 뗏목 끈 묶음
        ctx.fillStyle = '#d97706';
        ctx.fillRect(x - 30, y + 2, 5, 6);
        ctx.fillRect(x + 15, y + 2, 5, 6);

    } else if (skin === 'raft-hover') {
        // 반중력 탐사 호버보드: 네온 기계 디자인
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#22d3ee';

        // 보드 프레임
        ctx.beginPath();
        ctx.moveTo(x - 50, y - 2);
        ctx.lineTo(x + 40, y - 2);
        ctx.lineTo(x + 50, y + 5);
        ctx.lineTo(x - 45, y + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 추진 부스터 노즐
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x - 55, y, 8, 4);

        // 추진 제트 불꽃 애니메이션
        const flameWidth = 5 + Math.random() * 8;
        let jetGrad = ctx.createLinearGradient(x - 55, y + 2, x - 55 - flameWidth, y + 2);
        jetGrad.addColorStop(0, 'white');
        jetGrad.addColorStop(0.5, '#06b6d4');
        jetGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = jetGrad;
        ctx.fillRect(x - 55 - flameWidth, y, flameWidth, 4);

    } else if (skin === 'raft-ship') {
        // 연합 강습 보트: 묵직한 전투함 형태
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 3;
        
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#818cf8';

        // 선두 및 몸체
        ctx.beginPath();
        ctx.moveTo(x - 55, y - 8);
        ctx.lineTo(x + 35, y - 8);
        ctx.lineTo(x + 55, y + 8);
        ctx.lineTo(x - 45, y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 쉴드 발광체 포트
        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.arc(x + 10, y, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    
    ctx.restore();
}

// 스킨 사양이 적용된 주인공 하은 그리기
function drawHaeun(x, y) {
    ctx.save();
    const skin = gameState.equippedCostume;

    // 1) 낚싯대 그리기 (어떤 복장이든 손에 쥐어야 함)
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 5);
    ctx.lineTo(x + 50, y - 50); // 낚싯대 긴 장대
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 낚싯대 그립
    ctx.beginPath();
    ctx.arc(x + 10, y + 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();

    // 2) 몸체 & 옷 그리기
    if (skin === 'costume-default') {
        // 기본 의상: 줄무늬 셔츠와 파란 치마
        ctx.fillStyle = '#1d4ed8'; // 파란 치마
        ctx.fillRect(x - 12, y + 10, 24, 12);

        // 줄무늬 셔츠 몸통
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 10, y - 4, 20, 14);
        ctx.fillStyle = '#ef4444'; // 빨간 줄무늬
        ctx.fillRect(x - 10, y + 1, 20, 2);
        ctx.fillRect(x - 10, y + 7, 20, 2);

    } else if (skin === 'costume-guard') {
        // 해상 보안 요원: 초록 방수 슈트
        ctx.fillStyle = '#065f46';
        ctx.fillRect(x - 14, y - 4, 28, 26);
        ctx.fillStyle = '#10b981'; // 엠블럼 벨트
        ctx.fillRect(x - 14, y + 8, 28, 4);

    } else if (skin === 'costume-gravity') {
        // 안티그래비티 기어: 네온 핑크가 감도는 블랙 슈트
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x - 14, y - 6, 28, 28);
        
        ctx.strokeStyle = '#d946ef';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 14, y - 6, 28, 28);
    }

    // 3) 오렌지색 긴 머리 (하은의 시그니처)
    ctx.fillStyle = '#f97316'; // 선명한 오렌지
    ctx.beginPath();
    ctx.arc(x, y - 10, 14, 0, Math.PI, true);
    ctx.fill();
    // 내려오는 오렌지 포니테일
    ctx.fillRect(x - 14, y - 10, 6, 20);

    // 4) 얼굴
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(x, y - 12, 9, 0, Math.PI * 2);
    ctx.fill();

    // 눈동자
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 5, y - 14, 2, 3);
    ctx.fillRect(x + 3, y - 14, 2, 3);

    // 5) 모자
    if (skin === 'costume-default') {
        // 모험가 챙 모자
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.ellipse(x, y - 18, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y - 20, 9, Math.PI, 0);
        ctx.fill();
    } else if (skin === 'costume-guard') {
        // 캡 모자
        ctx.fillStyle = '#047857';
        ctx.beginPath();
        ctx.arc(x, y - 20, 9, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(x, y - 22, 16, 3); // 앞 챙
    } else if (skin === 'costume-gravity') {
        // 사이버 헬멧 고글
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(x, y - 18, 11, Math.PI, 0);
        ctx.fill();
        // 발광 고글
        ctx.fillStyle = '#d946ef';
        ctx.fillRect(x - 8, y - 17, 16, 4);
    }

    ctx.restore();
}

// 대기 시간 물고기 궤적 그리기
function drawFishSilhouette(cx, cy, radius) {
    const angle = fishAnimAngle * 0.8;
    const fx = cx + Math.cos(angle) * radius * 0.7;
    const fy = cy + Math.sin(angle) * radius * 0.4;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle + Math.PI / 2);

    // 물고기 모양 단순 렌더링 (그림자 어두운 군청색)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 꼬리 지느러미
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-15, -4);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-15, 4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

// 전투 중 활성화된 물고기 그리기
function drawBattleFishActive(cx, cy, radius) {
    // 전투 도중에는 물고기가 찌 주위에서 빠르게 회전 및 반발 운동을 함
    const speedMultiplier = 2.5;
    const angle = fishAnimAngle * speedMultiplier;
    // 불규칙 난동 바운스
    const jitX = Math.sin(animTime / 80) * 12;
    const jitY = Math.cos(animTime / 90) * 12;

    const fx = cx + Math.cos(angle) * radius * 0.8 + jitX;
    const fy = cy + Math.sin(angle) * radius * 0.5 + jitY;

    ctx.save();
    ctx.translate(fx, fy);
    // 이동 방향에 맞춰 회전 각도 보정
    ctx.rotate(angle + Math.PI / 2 + Math.sin(animTime/100)*0.2);

    const fish = battleFish;
    ctx.shadowBlur = 15;
    ctx.shadowColor = fish.color;

    if (fish.id === 'mackerel') {
        // 슬림하고 날렵한 네온 고등어
        ctx.fillStyle = fish.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // 배 무늬 등 디테일선
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(3, -2);
        ctx.lineTo(-8, -4);
        ctx.moveTo(4, 2);
        ctx.lineTo(-7, 4);
        ctx.stroke();

        // 꼬리
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-24, -6);
        ctx.lineTo(-21, 0);
        ctx.lineTo(-24, 6);
        ctx.closePath();
        ctx.fill();

    } else if (fish.id === 'jellyfish') {
        // 안티그래비티 해파리 (머리 버섯모양 + 아래 구부러진 촉수)
        ctx.fillStyle = fish.color;
        ctx.beginPath();
        ctx.arc(0, -5, 12, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        
        // 투명 빛 반사
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(-6, -8, 4, 3);

        // 네온 촉수 다리들
        ctx.strokeStyle = fish.color;
        ctx.lineWidth = 2;
        for (let i = -8; i <= 8; i += 4) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.quadraticCurveTo(i + Math.sin(animTime/150)*4, 10, i + Math.cos(animTime/150)*3, 20);
            ctx.stroke();
        }

    } else if (fish.id === 'whale') {
        // 웅장한 거신 고래 (커다란 타원 + 넓은 꼬리)
        ctx.fillStyle = fish.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 배부분 네온 라인들
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, 8);
        ctx.quadraticCurveTo(5, 12, 18, 4);
        ctx.stroke();

        // 넓은 가슴 지느러미
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.lineTo(-10, 15);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();

        // 거대 꼬리
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.lineTo(-38, -12);
        ctx.lineTo(-34, 0);
        ctx.lineTo(-38, 12);
        ctx.closePath();
        ctx.fill();

    } else if (fish.id === 'kraken') {
        // 보이드 크라켄 (문어/오징어 모양 + 우주 차원 이펙트)
        ctx.fillStyle = fish.color;
        ctx.beginPath();
        ctx.ellipse(0, -10, 18, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 빛나는 눈
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-6, -10, 3, 0, Math.PI*2);
        ctx.arc(6, -10, 3, 0, Math.PI*2);
        ctx.fill();

        // 꿈틀거리는 문어 다리 촉수
        ctx.strokeStyle = fish.color;
        ctx.lineWidth = 3;
        for (let i = -12; i <= 12; i += 6) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.quadraticCurveTo(i + Math.sin(animTime/100)*8, 15, i + Math.cos(animTime/100)*6, 30);
            ctx.stroke();
        }
    }

    ctx.restore();
}

// --- 9. 로컬 스토리지 데이터 관리 (Save/Load) ---
function saveGame() {
    try {
        localStorage.setItem("antigravity_fishing_save", JSON.stringify(gameState));
    } catch (e) {
        console.error("저장에 실패했습니다.", e);
    }
}

function loadGame() {
    try {
        const saved = localStorage.getItem("antigravity_fishing_save");
        if (saved) {
            const parsed = JSON.parse(saved);
            
            // 안전하게 상태 복사 (신규 추가된 속성이 유실되지 않도록 머지)
            Object.assign(gameState, parsed);
            
            // 배열 머지 확인
            if (parsed.skins) {
                gameState.skins.costumes = parsed.skins.costumes || ['costume-default'];
                gameState.skins.rafts = parsed.skins.rafts || ['raft-default'];
            }
        }
    } catch (e) {
        console.error("불러오기에 실패했습니다. 기본값으로 시작합니다.", e);
    }
}

// 숫자를 천단위 콤마로 표시
function formatNumber(num) {
    return num.toLocaleString('ko-KR');
}
