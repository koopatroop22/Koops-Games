// ============================================================================
// 5. GAME STATE, MAIN OBJECTIVES, OPTIONAL PERKS, SURRENDER & SUB-VENT GLOBALS
// ============================================================================
let scene, camera, renderer;
let levelGroup = null;
let sharedTextures = null;
let coverColliders = [];
let spatialColliderBuckets = new Map();
let pooledPointLights = [];
let ceilingLightCoords = [];
let exitBeaconLight, exitRingMesh, exitRimMesh, exitLiftPlatform, exitLiftDoorLeft, exitLiftDoorRight, exitShaftWell;
let exitPosition = new THREE.Vector3();

let doors = [];
let lockers = [];
let tableHideSpots = [];
let pickups = [];
let guards = [];
let droppedWeapons = [];
let securityCameras = [];
let CCTV_TERMINALS = [];
let cctvAccessUnlocked = false;
const cctvState = { active: false, camera: null, selectedIndex: 0, yaw: 0, pitch: 0 };
let watchtowers = [];
let decoys = [];
let drinkPickups = [];
const drinkCanBodyGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.31, 10);
const drinkCanBandGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10);
const drinkCanLidGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.025, 10);
const drinkCanBodyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.28 });
const drinkCanLidMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 });
const drinkCanEmptyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.55 });
const drinkCanBandMats = [0x34d399, 0x38bdf8, 0xfb7185, 0xfbbf24].map(color => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.18, metalness: 0.2, roughness: 0.45 }));
let soundWaves = [];
let tracers = [];
let fxBursts = [];

let pendingLiftArrivalTransition = false;
let lastCompletedLevelNumber = 1;
let lastCompletedWasStory = true;

let holoMapGroup = null;
let holoPlayerMarker = null;
let holoPlayerForward = null;
let holoGuardMarkers = [];
let holoMainObjMarkers = [];
let holoMapActive = false;

const lockpickState = {
    active: false,
    targetDoor: null,
    tumblerIndex: 0,
    totalTumblers: 3,
    pickAngle: 0,
    sweetSpotCenter: 0.25,
    sweetSpotWidth: 0.16,
    tension: 0,
    holdingPick: false,
    moveLeft: false,
    moveRight: false,
    feedbackText: 'Align pick angle with sweet spot, then hold tension.',
    flashTimer: 0,
    flashColor: 'cyan',
    hardMode: false
};

const levelObjectivesState = {
    mainCompleted: 0,
    mainRequired: 2,
    liftUnlocked: false,
    objectives: [],
    perks: {
        shadowStride: false,
        ductOverclock: false,
        tacticalEdge: false,
        cctvAccess: false
    },
    shieldCharges: 0,
    sideRoomsSwept: 0,
    ventReconReached: false,
    tacticalActionDone: false
};

const gameState = {
    phase: 'START',
    subfloorIndex: 0,
    floorElevation: 0,
    enemyWeapon: 'PISTOL',
    heldDrinkCan: null,
    drinkAnimation: null,
    drinkPickupTarget: null,
    drinkSpeedTimer: 0,
    drinkNotice: '',
    drinkNoticeTimer: 0,
    drinkCameraTilt: 0,
    drinkCameraDip: 0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    staminaExhausted: false,
    isCrouching: false,
    isSprinting: false,
    flashlightOn: false,
    cameraHeight: 1.72,
    yaw: -Math.PI / 2,
    pitch: 0,
    noiseLevel: 0,
    maxDetection: 0,
    damageTaken: 0,
    raidActive: false,
    raidTimer: 0,
    raidMaxTime: 10.0,
    decoysAvailable: 3,
    maxDecoys: 3,
    decoyRechargeTimer: 0,
    decoyRechargeDuration: 6.0,
    stunAmmo: 0,
    maxStunAmmo: 5,
    stunCooldown: 0,
    cloakTimer: 0,
    radarBoost: false,
    elapsedTime: 0,
    raidsTriggered: 0,
    decoysThrown: 0,
    itemsCollected: 0,
    takedownsCount: 0,
    surrendersCount: 0,
    stepTimer: 0,
    heartbeatTimer: 0,
    shakeIntensity: 0,
    spawnAnimTimer: 0,
    spawnAnimDuration: 1.15,
    cellDoorAnimTimer: 0,
    cellDoorAnimDuration: 0.95,
    liftAnimating: false,
    liftAnimTimer: 0,
    liftAnimDuration: 2.4,
    arrivalLiftOpening: false,
    arrivalLiftTimer: 0,
    arrivalLiftDuration: 1.55,
    arrivedViaLift: false,

    inVent: false,
    activeVentGrateId: null,
    activeVentDuctId: null,
    ventDuctT: 0,
    ventTravelDir: 1,
    ventCondition: 'STILL AIR',
    ventMovingFast: false,
    ventTransitionTimer: 0,
    ventTransitionDuration: 0.52,
    ventTransitionMode: null,
    nearestVentGrate: null,
    activeVentCamAlert: null,

    playerTakedownAnimTimer: 0,
    playerTakedownAnimDuration: 0.42,
    playerTakedownTargetPos: null,

    nearestDoor: null,
    nearestLocker: null,
    nearestMainObjective: null,
    nearestCctvTerminal: null,
    nearestTakedownGuard: null,
    nearestDroppedWeapon: null,
    activeLocker: null,
    lockerTransitionMode: null,
    lockerTransitionTimer: 0,
    lockerTransitionDuration: 0.78,
    lockerAnimProgress: 0,

    surrendered: false,
    surrenderTimer: 0,
    surrenderDuration: 3.4,
    surrenderGuard: null,
    surrenderDetainPending: false,
    takedownYieldWindow: false,
    pendingTakedownGuard: null,
    pendingTakedownReason: '',

    beingTakenDown: false,
    takedownAnimTimer: 0,
    takedownAnimDuration: 1.65,
    takedownAttackerGuard: null,
    takedownStartPos: new THREE.Vector3(),
    takedownFloorPos: new THREE.Vector3(),
    takedownStartYaw: 0,
    takedownReason: 'TAKEN DOWN BY SECURITY',

    isDraggingLook: false,
    lastPointerX: 0,
    lastPointerY: 0,
    touchMoveForward: false,
    touchSwimUp: false,
    touchSwimDown: false,
    pointerLockSupported: true,

    activeThoughtGuardId: null,
    activeThoughtText: '',
    activeThoughtTag: ''
};

const keys = {};
let toastTimeout = null;
let playerFlashlight = null;

function isCoopRoomActive() {
    return coopRoomSnapshot?.status === 'playing' && Boolean(coopCurrentUid);
}

function getCoopMateUid() {
    if (!coopRoomSnapshot || !coopCurrentUid) return null;
    return coopCurrentUid === coopRoomSnapshot.hostUid
        ? coopRoomSnapshot.guestUid || null
        : coopRoomSnapshot.hostUid || null;
}

function setCoopMessage(message, isError = false) {
    const el = document.getElementById('coop-room-message');
    if (!el) return;
    el.textContent = message || '';
    el.className = `mt-1 text-[9px] font-mono-tech ${isError ? 'text-rose-300' : 'text-emerald-300'}`;
}

function updateRunModifierUI() {
    document.querySelectorAll('.run-modifier-btn').forEach((button) => {
        const selected = isRunModifierActive(button.dataset.modifier);
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        button.style.borderColor = selected ? '#38bdf8' : '';
        button.style.backgroundColor = selected ? 'rgba(8, 47, 73, 0.6)' : '';
    });

    const summary = document.getElementById('run-modifier-summary');
    if (summary) {
        const labels = selectedRunModifiers.map((id) => RUN_MODIFIER_CONFIGS[id]?.label).filter(Boolean);
        summary.textContent = labels.length ? labels.join(' + ') : 'NONE SELECTED';
    }
}

function readCoopConfig() {
    const seedInput = document.getElementById('seed-input');
    const seed = (seedInput?.value || currentSeedString).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'SP-4821';
    return {
        size: selectedMazeSize,
        seed,
        mode: selectedGamemode,
        weapon: selectedEnemyWeapon,
        modifiers: selectedRunModifiers.slice()
    };
}

function applyCoopConfig(config) {
    if (!config) return;
    coopApplyingRoomConfig = true;
    selectedMazeSize = [11, 17, 23, 29].includes(Number(config.size)) ? Number(config.size) : 17;
    selectedGamemode = GAMEMODE_CONFIGS[config.mode] ? config.mode : 'STANDARD';
    selectedEnemyWeapon = ['PISTOL', 'ASSAULT_RIFLE', 'MINIGUN'].includes(config.weapon) ? config.weapon : 'PISTOL';
    selectedRunModifiers = Array.isArray(config.modifiers)
        ? Array.from(new Set(config.modifiers.filter(id => RUN_MODIFIER_CONFIGS[id])))
        : [];
    currentSeedString = String(config.seed || 'SP-4821').slice(0, 12);

    document.querySelectorAll('.size-opt-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', Number(btn.dataset.size) === selectedMazeSize);
    });
    document.querySelectorAll('.mode-opt-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.mode === selectedGamemode);
    });
    document.querySelectorAll('.weapon-opt-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.weapon === selectedEnemyWeapon);
    });
    updateRunModifierUI();

    const seedInput = document.getElementById('seed-input');
    if (seedInput) seedInput.value = currentSeedString;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const desc = document.getElementById('gamemode-desc');
    if (desc) desc.textContent = cfg.desc;
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.textContent = cfg.isStory ? `DEPLOY LEVEL ${storyProgress.storyCurrentLevel}/10` : `ENTER ${cfg.label} FACILITY`;
    const weaponChallenge = document.getElementById('weapon-selector')?.parentElement;
    weaponChallenge?.classList.toggle('hidden', Boolean(cfg.isSewers));
    coopApplyingRoomConfig = false;
}

function updateCoopRoomUI(room) {
    const roomPanel = document.getElementById('coop-room-panel');
    const statusEl = document.getElementById('coop-room-status');
    const soloStart = document.getElementById('start-btn');
    const coopStart = document.getElementById('coop-start-btn');
    const lobbyControls = ['coop-create-btn', 'coop-join-btn', 'coop-player-name', 'coop-room-code'];
    const activeRoom = Boolean(room && coopCurrentUid);
    const host = activeRoom && room.hostUid === coopCurrentUid;
    const members = room?.players || {};
    const guest = room?.guestUid ? members[room.guestUid] : null;
    const hostPlayer = members[room?.hostUid];

    if (roomPanel) roomPanel.classList.toggle('hidden', !activeRoom);
    if (soloStart) soloStart.classList.toggle('hidden', activeRoom);
    lobbyControls.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', activeRoom);
    });
    if (statusEl) {
        statusEl.textContent = !activeRoom ? (window.ShadowProtocolOnline?.available ? 'READY' : 'OFFLINE')
            : room.status === 'lobby' ? (host ? 'HOST LOBBY' : 'JOINED LOBBY')
            : room.status === 'playing' ? 'EXFIL IN PROGRESS'
            : room.status.toUpperCase();
    }

    const codeLabel = document.getElementById('coop-room-code-label');
    if (codeLabel) codeLabel.textContent = activeRoom ? room.code : '';
    const playersEl = document.getElementById('coop-player-list');
    if (playersEl && activeRoom) {
        const hostLabel = `${hostPlayer?.name || 'Host'}${hostPlayer?.connected === false ? ' • OFFLINE' : ''}`;
        const guestLabel = guest
            ? `${guest.name || 'Operative 2'}${guest.connected === false ? ' • OFFLINE' : ''}`
            : 'Waiting for operative 2...';
        playersEl.textContent = `${hostLabel}  //  ${guestLabel}`;
    }
    const hint = document.getElementById('coop-config-hint');
    if (hint && activeRoom) {
        hint.textContent = room.status === 'lobby'
            ? (host ? 'Host controls seed, map size, mode, and guard weapon below. Co-op is one sector.' : 'Host is choosing the layout, mode, and guard weapon. Co-op is one sector.')
            : 'Both operatives must reach the unlocked extraction together. [E] revives a nearby downed teammate.';
    }

    document.querySelectorAll('.mode-opt-btn, .size-opt-btn, .weapon-opt-btn').forEach((el) => {
        el.disabled = activeRoom && (!host || room.status !== 'lobby');
        el.classList.toggle('opacity-50', el.disabled);
    });
    ['seed-input', 'randomize-seed-btn'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
            el.disabled = activeRoom && (!host || room.status !== 'lobby');
            el.classList.toggle('opacity-50', el.disabled);
        }
    });
    if (coopStart) {
        coopStart.classList.toggle('hidden', !activeRoom || room.status !== 'lobby' || !host);
        coopStart.disabled = !guest || guest.connected === false || !hostPlayer || hostPlayer.connected === false;
    }
}

function updateCoopRemoteActor(dt = 1 / 60) {
    const alert = document.getElementById('coop-alert');
    if (!levelGroup || !isCoopRoomActive()) {
        if (coopRemoteActor) coopRemoteActor.visible = false;
        alert?.classList.add('hidden');
        return;
    }
    const mateUid = getCoopMateUid();
    coopRemotePlayer = mateUid ? coopRoomSnapshot.players?.[mateUid] || null : null;
    if (!coopRemotePlayer || typeof coopRemotePlayer.x !== 'number' || typeof coopRemotePlayer.z !== 'number') {
        if (coopRemoteActor) coopRemoteActor.visible = false;
        alert?.classList.add('hidden');
        return;
    }
    const isNewActor = !coopRemoteActor;
    if (isNewActor) {
        coopRemoteActor = new THREE.Group();
        const suit = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x075985, emissiveIntensity: 0.45, roughness: 0.62, metalness: 0.28 });
        const visor = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x78350f, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.5 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.38, 1.15, 8), suit);
        body.position.y = 0.9;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), visor);
        head.position.y = 1.65;
        coopRemoteActor.add(body, head);
        levelGroup.add(coopRemoteActor);
    }
    const remoteEyeY = Number(coopRemotePlayer.y);
    const targetY = Math.max(0, (Number.isFinite(remoteEyeY) ? remoteEyeY : 1.72) - 1.72) +
        (coopRemotePlayer.state === 'downed' ? 0.35 : 0);
    const targetYaw = Number(coopRemotePlayer.yaw) || 0;
    const targetRotationX = coopRemotePlayer.state === 'downed' ? -Math.PI / 2 : 0;
    if (isNewActor) {
        coopRemoteActor.position.set(coopRemotePlayer.x, targetY, coopRemotePlayer.z);
        coopRemoteActor.rotation.set(targetRotationX, targetYaw, 0);
    } else {
        const smoothing = 1 - Math.exp(-COOP_REMOTE_SMOOTHING * Math.min(Math.max(dt, 0), 0.1));
        coopRemoteActor.position.x += (coopRemotePlayer.x - coopRemoteActor.position.x) * smoothing;
        coopRemoteActor.position.y += (targetY - coopRemoteActor.position.y) * smoothing;
        coopRemoteActor.position.z += (coopRemotePlayer.z - coopRemoteActor.position.z) * smoothing;
        const yawDelta = Math.atan2(Math.sin(targetYaw - coopRemoteActor.rotation.y), Math.cos(targetYaw - coopRemoteActor.rotation.y));
        coopRemoteActor.rotation.x += (targetRotationX - coopRemoteActor.rotation.x) * smoothing;
        coopRemoteActor.rotation.y += yawDelta * smoothing;
    }
    coopRemoteActor.visible = coopRemotePlayer.connected !== false;
    const alertText = alert?.firstElementChild;
    const mateDown = coopRemotePlayer.state === 'downed' && gameState.phase === 'PLAYING';
    alert?.classList.toggle('hidden', !mateDown);
    if (mateDown && alertText) {
        const distance = camera.position.distanceTo(new THREE.Vector3(
            coopRemotePlayer.x,
            Number.isFinite(remoteEyeY) ? remoteEyeY : 1.72,
            coopRemotePlayer.z
        ));
        alertText.textContent = distance <= COOP_REVIVE_RADIUS ? '[E] REVIVE YOUR TEAMMATE' : 'TEAMMATE DOWN // MOVE CLOSER';
    }
}

function applyCoopRoomSnapshot(event) {
    const previousStatus = coopRoomSnapshot?.status;
    coopRoomSnapshot = event.detail.room || null;
    coopCurrentUid = event.detail.uid || null;
    if (!coopRoomSnapshot) {
        coopRemotePlayer = null;
        updateCoopRoomUI(null);
        return;
    }

    updateCoopRoomUI(coopRoomSnapshot);
    applyCoopConfig(coopRoomSnapshot.config);
    updateCoopRemoteActor();
    const flags = coopRoomSnapshot.world?.objectives || {};
    Object.keys(flags).forEach((index) => {
        const node = MAIN_OBJECTIVE_NODES[Number(index)];
        if (flags[index] === true && node && !node.completed) activateMainObjectiveNode(node, false);
    });

    if (coopRoomSnapshot.status === 'playing' && previousStatus !== 'playing' && gameState.phase === 'START') {
        launchGameWithCurrentSettings(true);
    }
    if (coopRoomSnapshot.status === 'failed' && gameState.phase !== 'START' && gameState.phase !== 'COOP_FAILED') {
        failCoopMission('OPERATIVE DOWN // SQUAD LOST');
    }
    const mateUid = getCoopMateUid();
    if (coopRoomSnapshot.status === 'playing' && mateUid && coopRoomSnapshot.players?.[mateUid]?.connected === false) {
        failCoopMission('TEAMMATE CONNECTION LOST');
        window.ShadowProtocolOnline?.failRoom().catch((error) => setCoopMessage(error.message, true));
    }

    const ownRequest = coopRoomSnapshot.requests?.[coopCurrentUid];
    const teammateRequest = mateUid ? coopRoomSnapshot.requests?.[mateUid] : null;
    if (isCoopRoomActive() && gameState.phase === 'COOP_DOWNED' && teammateRequest?.targetUid === coopCurrentUid && mateUid) {
        const mate = coopRoomSnapshot.players?.[mateUid];
        if (mate && camera.position.distanceTo(new THREE.Vector3(mate.x, Number(mate.y) || 1.72, mate.z)) <= COOP_REVIVE_RADIUS) {
            completeCoopRevive();
        }
    } else if (ownRequest && coopRoomSnapshot.players?.[ownRequest.targetUid]?.state === 'active') {
        window.ShadowProtocolOnline?.clearReviveRequest().catch((error) => setCoopMessage(error.message, true));
    }
}

function publishCoopConfig() {
    if (!coopRoomSnapshot || coopRoomSnapshot.status !== 'lobby' || coopRoomSnapshot.hostUid !== coopCurrentUid || coopApplyingRoomConfig) return;
    window.ShadowProtocolOnline?.updateConfig(readCoopConfig()).catch((error) => setCoopMessage(error.message, true));
}

function updateCoopDowned(dt) {
    if (gameState.phase !== 'COOP_DOWNED') return;
    if (coopRemotePlayer?.state === 'downed') {
        failCoopMission('BOTH OPERATIVES DOWN // SQUAD LOST');
        window.ShadowProtocolOnline?.failRoom().catch((error) => setCoopMessage(error.message, true));
        return;
    }
    coopDownedRemaining = Math.max(0, coopDownedRemaining - dt);
    const subtitle = document.getElementById('death-subtitle');
    if (subtitle) subtitle.textContent = `REVIVE WINDOW ${Math.ceil(coopDownedRemaining)}s // TEAMMATE: GET CLOSE AND PRESS [E]`;
    if (coopDownedRemaining <= 0) {
        failCoopMission('REVIVE WINDOW EXPIRED // SQUAD LOST');
        window.ShadowProtocolOnline?.failRoom().catch((error) => setCoopMessage(error.message, true));
    }
}

function failCoopMission(reason) {
    if (gameState.phase === 'COOP_FAILED') return;
    gameState.phase = 'COOP_FAILED';
    gameState.isSprinting = false;
    gameState.touchMoveForward = false;
    gameState.touchSwimUp = false;
    gameState.touchSwimDown = false;
    safeExitPointerLock();
    document.getElementById('hud').classList.add('hidden');
    const screen = document.getElementById('death-screen');
    const title = document.getElementById('death-title');
    const subtitle = document.getElementById('death-subtitle');
    title.textContent = 'SQUAD LOST';
    subtitle.textContent = reason;
    screen.classList.add('flex');
    screen.style.pointerEvents = 'auto';
    screen.style.opacity = '1';
    setTimeout(() => {
        if (gameState.phase !== 'COOP_FAILED') return;
        screen.style.opacity = '0';
        screen.style.pointerEvents = 'none';
        screen.classList.remove('flex');
        document.getElementById('hud').classList.remove('hidden');
        returnToStartMenu();
    }, 2600);
}

function completeCoopRevive() {
    if (gameState.phase !== 'COOP_DOWNED') return;
    gameState.phase = 'PLAYING';
    gameState.hp = Math.min(gameState.maxHp, Math.max(1, Math.round(gameState.maxHp * 0.35)));
    gameState.beingTakenDown = false;
    gameState.isSprinting = false;
    gameState.takedownYieldWindow = false;
    coopDownedRemaining = 0;
    cutsceneState.active = false;
    if (isSewersLevel) {
        sewerOxygen = Math.max(sewerOxygen, SEWER_OXYGEN_MAX * 0.5);
        sewerAirDamageTimer = 0;
    }
    camera.position.y = gameState.floorElevation + gameState.cameraHeight;
    camera.rotation.set(gameState.pitch, gameState.yaw, 0);
    document.getElementById('death-screen').style.opacity = '0';
    document.getElementById('death-screen').style.pointerEvents = 'none';
    document.getElementById('death-screen').classList.remove('flex');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('death-title').textContent = 'YOU DIED';
    document.getElementById('death-subtitle').textContent = 'Neural Link Severed // Reinitializing Clone...';
    window.ShadowProtocolOnline?.setPlayerState('active', gameState.hp).catch((error) => setCoopMessage(error.message, true));
    startCutscene('REVIVE', 'NEURAL LINK RESTORED // OPERATIVE STABLE');
    showPickupToast('OPERATIVE REVIVED', 'Back in action with partial vitals');
    updateHUD();
}

function tryReviveCoopMate() {
    if (!isCoopRoomActive() || coopRemotePlayer?.state !== 'downed') return false;
    const distance = camera.position.distanceTo(new THREE.Vector3(
        coopRemotePlayer.x,
        Number(coopRemotePlayer.y) || 1.72,
        coopRemotePlayer.z
    ));
    if (distance > COOP_REVIVE_RADIUS) {
        showPickupToast('REVIVE OUT OF RANGE', 'Move closer to your downed teammate');
        return true;
    }
    window.ShadowProtocolOnline?.requestRevive(getCoopMateUid()).then(() => {
        showPickupToast('REVIVE REQUEST SENT', 'Stabilizing teammate...');
    }).catch((error) => setCoopMessage(error.message, true));
    return true;
}

function isCoopMateAtExtraction() {
    if (!isCoopRoomActive() || !coopRemotePlayer || coopRemotePlayer.state === 'downed' || coopRemotePlayer.connected === false) return false;
    const mateFloorY = (Number(coopRemotePlayer.y) || 1.72) - 1.72;
    return Math.hypot(coopRemotePlayer.x - exitPosition.x, coopRemotePlayer.z - exitPosition.z, mateFloorY - exitPosition.y) < 3.5;
}

function publishCoopPlayerState(dt) {
    if (!isCoopRoomActive()) return;
    coopPublishTimer += dt;
    if (coopPublishTimer < COOP_SYNC_INTERVAL || coopPublishInFlight) return;
    coopPublishTimer = 0;
    const state = gameState.phase === 'COOP_DOWNED' ? 'downed'
        : gameState.phase === 'WON' ? 'escaped'
        : gameState.phase === 'PLAYING' ? 'active'
        : null;
    if (!state) return;
    const online = window.ShadowProtocolOnline;
    if (!online) return;
    coopPublishInFlight = true;
    online.publishState({
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: gameState.yaw,
        pitch: gameState.pitch,
        hp: gameState.hp,
        state
    }).catch((error) => setCoopMessage(error.message, true))
        .finally(() => { coopPublishInFlight = false; });
}

// ============================================================================
// 5B. REQUIRED MAIN OBJECTIVES & OPTIONAL PERKS ENGINE
// ============================================================================
function initLevelObjectives() {
    const meta = getStoryLevelMeta(currentFloorLevel);
    const totalNodes = MAIN_OBJECTIVE_NODES.length;
    gameState.storyObjectiveTask = null;
    gameState.storySecurityOverride = false;
    levelObjectivesState.mainCompleted = 0;
    levelObjectivesState.mainRequired = totalNodes;
    levelObjectivesState.liftUnlocked = totalNodes === 0;

    const availableRooms = SIDE_ROOMS.length;
    const roomTarget = Math.min(2, Math.max(1, availableRooms));

    levelObjectivesState.sideRoomsSwept = 0;
    levelObjectivesState.ventReconReached = false;
    levelObjectivesState.tacticalActionDone = false;
    levelObjectivesState.shieldCharges = 0;
    levelObjectivesState.perks = {
        shadowStride: false,
        ductOverclock: false,
        tacticalEdge: false,
        cctvAccess: Boolean(cctvAccessUnlocked)
    };

    levelObjectivesState.objectives = [
        {
            id: 'side_room_sweep',
            title: 'SIDE ROOM SWEEP',
            desc: `Loot ${roomTarget} side room${roomTarget > 1 ? 's' : ''} (3x3/5x3/5x5)`,
            perkName: 'PERK // SHADOW STRIDE',
            perkEffect: '+22% move/crouch speed, -25% noise, +25 max stamina',
            current: 0,
            target: roomTarget,
            completed: false
        },
        {
            id: 'sub_vent_recon',
            title: 'SUB-VENT RECON',
            desc: 'Crawl sub-vent (-2.25m) to paired hatch or past Vent Cam',
            perkName: 'PERK // DUCT OVERCLOCK',
            perkEffect: '+35% vent speed, 50% slower vent cam, +2 Stun & +1 Decoy',
            current: 0,
            target: 1,
            completed: false
        },
        {
            id: 'tactical_edge_op',
            title: 'TACTICAL OPERATIVE',
            desc: 'Land 1 takedown, deploy Sonic Decoy, or surrender [G]',
            perkName: 'PERK // TACTICAL EDGE',
            perkEffect: '+25 HP + 1-Hit Shield buffer + 30% faster decoy recharge',
            current: 0,
            target: 1,
            completed: false
        },
        {
            id: 'cctv_access',
            title: 'SECURITY UPLINK',
            desc: cctvAccessUnlocked ? 'CCTV feeds are already linked for this run' : 'Activate the marked relay terminal in a side room',
            perkName: 'PERK // CCTV ACCESS',
            perkEffect: 'Unlocks live security feeds [K]; cycle cameras with [A]/[D]',
            current: cctvAccessUnlocked ? 1 : 0,
            target: 1,
            completed: Boolean(cctvAccessUnlocked)
        }
    ];

    if (!CCTV_TERMINALS.length && !cctvAccessUnlocked) {
        levelObjectivesState.objectives.pop();
    }

    if (isSewersLevel) {
        levelObjectivesState.objectives = [{
            id: 'sewer_air_route',
            title: 'AIR POCKET ROUTE',
            desc: 'Reach 2 different marked air pockets',
            perkName: 'PERK // SHADOW STRIDE',
            perkEffect: '+22% movement speed and +25 max stamina',
            current: 0,
            target: 2,
            completed: false
        }];
    }

    updateLiftLockVisuals();
    MAIN_OBJECTIVE_NODES.forEach(updateMainObjectiveMarker);
    renderObjectivesHUD();
    void meta;
}

function updateLiftLockVisuals() {
    const unlocked = levelObjectivesState.liftUnlocked;
    const hexColor = unlocked ? 0x10b981 : 0xef4444;
    if (exitRingMesh) exitRingMesh.material.color.setHex(hexColor);
    if (exitRimMesh) exitRimMesh.material.color.setHex(hexColor);
    if (exitBeaconLight) {
        exitBeaconLight.color.setHex(hexColor);
        exitBeaconLight.intensity = unlocked ? 2.8 : 1.7;
    }
    if (SEWER_DATA?.exitGate?.lockLamp) SEWER_DATA.exitGate.lockLamp.material.color.setHex(unlocked ? 0x34d399 : 0xef4444);
}

function getStoryObjectivePrerequisites(node) {
    return (node.missionStep?.requires || [])
        .map(id => MAIN_OBJECTIVE_NODES.find(other => other.missionStep?.id === id))
        .filter(other => !other || !other.completed);
}

function isMainObjectiveReady(node) {
    return Boolean(node && !node.completed && getStoryObjectivePrerequisites(node).length === 0);
}

function getMainObjectiveMarkerColor(node) {
    return node.completed ? '#10b981' : isMainObjectiveReady(node) ? '#f43f5e' : '#f59e0b';
}

function updateMainObjectiveMarker(node) {
    const color = parseInt(getMainObjectiveMarkerColor(node).slice(1), 16);
    for (const marker of [node.ledMesh, node.ringMesh, node.beaconMesh]) {
        if (marker?.material?.color) marker.material.color.setHex(color);
    }
}

function getMainObjectivePrompt(node) {
    const task = gameState.storyObjectiveTask;
    if (task?.node === node) {
        const seconds = Math.max(0, task.duration - task.elapsed);
        return `${node.verb.toUpperCase()} // ${Math.ceil(seconds * 10) / 10}s // STAY NEAR`;
    }
    const missing = getStoryObjectivePrerequisites(node);
    if (missing.length) return `${node.code} LOCKED // COMPLETE ${missing.map(other => other?.code || 'PREREQUISITE').join(' + ')}`;
    if (node.missionStep?.crouch && !gameState.isCrouching) return `${node.code} // CROUCH FIRST, THEN [E]`;
    return `[E] ${node.verb.toUpperCase()} ${node.code}${node.missionStep?.duration ? ' // STAY NEAR' : ''}`;
}

function cancelStoryObjectiveTask(reason = 'Move back to the marked objective and press [E] again.') {
    if (!gameState.storyObjectiveTask) return;
    gameState.storyObjectiveTask = null;
    showPickupToast('OBJECTIVE INTERRUPTED', reason);
    renderObjectivesHUD();
}

function isNearStoryObjective(node, radius = 2.25) {
    return node && (node.floor || 0) === gameState.subfloorIndex
        && Math.hypot(camera.position.x - node.worldPos.x, camera.position.z - node.worldPos.z) < radius;
}

function beginMainObjectiveInteraction(node) {
    if (!node || node.completed) return false;
    if (!node.missionStep) {
        activateMainObjectiveNode(node);
        return true;
    }
    if (!isMainObjectiveReady(node)) {
        showPickupToast('OBJECTIVE LOCKED', getMainObjectivePrompt(node));
        return false;
    }
    if (!isNearStoryObjective(node) || gameState.inVent || gameState.activeLocker !== null || gameState.surrendered) {
        return false;
    }
    if (node.missionStep.crouch && !gameState.isCrouching) {
        showPickupToast('APPROACH CAUTIOUSLY', 'Crouch to handle the sealed research sample safely.');
        return false;
    }
    const duration = node.missionStep.duration || 0;
    if (duration <= 0) {
        activateMainObjectiveNode(node);
        return true;
    }
    if (gameState.storyObjectiveTask) return false;
    gameState.storyObjectiveTask = { node, duration, elapsed: 0, lastHp: gameState.hp, progressBucket: 0 };
    showPickupToast(node.verb.toUpperCase(), `Stay within reach for ${duration}s. Damage interrupts the operation.`);
    renderObjectivesHUD();
    return true;
}

// Called by the regular interaction loop. The timer runs only during gameplay,
// never while paused, after resuming a different floor, or in a vent/locker.
function updateStoryObjectiveTask(dt) {
    const task = gameState.storyObjectiveTask;
    if (!task) return;
    const node = task.node;
    if (node.completed || !MAIN_OBJECTIVE_NODES.includes(node)) {
        gameState.storyObjectiveTask = null;
        renderObjectivesHUD();
        return;
    }
    if (gameState.phase !== 'PLAYING') return;
    if (gameState.hp < task.lastHp) {
        cancelStoryObjectiveTask('Damage interrupted the operation. Find cover and retry.');
        return;
    }
    task.lastHp = gameState.hp;
    if (!isNearStoryObjective(node) || !isMainObjectiveReady(node) || gameState.inVent ||
        gameState.activeLocker !== null || gameState.surrendered || gameState.beingTakenDown ||
        gameState.liftAnimating || (node.missionStep?.crouch && !gameState.isCrouching)) {
        cancelStoryObjectiveTask();
        return;
    }
    task.elapsed += Math.max(0, dt);
    if (task.elapsed + 1e-8 >= task.duration) {
        gameState.storyObjectiveTask = null;
        activateMainObjectiveNode(node);
        return;
    }
    const bucket = Math.floor(task.elapsed / task.duration * 10);
    if (bucket !== task.progressBucket) {
        task.progressBucket = bucket;
        renderObjectivesHUD();
    }
}

function activateMainObjectiveNode(node, syncOnline = true) {
    if (!node || node.completed || (syncOnline && !isMainObjectiveReady(node))) return;
    node.completed = true;
    if (gameState.storyObjectiveTask?.node === node) gameState.storyObjectiveTask = null;
    if (node.missionStep?.effect === 'securityOverride') gameState.storySecurityOverride = true;
    if (node.itemMesh) node.itemMesh.visible = false;
    if (node.releaseGate) {
        node.releaseGate.rotation.y = -Math.PI / 2;
        // The freed operative is visibly standing beside their open cell,
        // indicating the safe transfer step is now available.
        if (node.captiveMesh) node.captiveMesh.position.set(0.68, 0.22, 0.04);
    }
    for (const markerNode of MAIN_OBJECTIVE_NODES) updateMainObjectiveMarker(markerNode);
    if (syncOnline && isCoopRoomActive()) {
        window.ShadowProtocolOnline?.completeObjective(MAIN_OBJECTIVE_NODES.indexOf(node)).catch((error) => setCoopMessage(error.message, true));
    }
    levelObjectivesState.mainCompleted = MAIN_OBJECTIVE_NODES.filter(n => n.completed).length;
    recordAchievementEvent('objective');

    if (node.ledMesh) {
        node.ledMesh.material.color.setHex(0x10b981);
    }
    if (node.ringMesh) {
        node.ringMesh.material.color.setHex(0x10b981);
    }
    if (node.beaconMesh) {
        node.beaconMesh.material.color.setHex(0x10b981);
    }

    spawnFxBurst(node.worldPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x10b981, 12);
    emitSoundWave(node.worldPos, node.missionStep?.mode === 'collect' ? 2.5 : 7.5, false);

    if (levelObjectivesState.mainCompleted >= levelObjectivesState.mainRequired) {
        levelObjectivesState.liftUnlocked = true;
        updateLiftLockVisuals();
        sound.playLiftUnlockedFanfare();
        showPickupToast(
            isSewersLevel ? 'DRAINAGE VALVES OPEN' : 'EXTRACTION LIFT UNLOCKED!',
            isSewersLevel
                ? 'The outfall bulkhead is powered. Reach the exit stairs and press [E] to climb out.'
                : isOutdoorLevel
                ? (node.missionStep ? 'Evacuation signal confirmed — head to the green Escape Gate!' : 'All watchtower locks released — head to the green Escape Gate!')
                : node.missionStep ? `${node.missionStep.completion}. Board the green lift.` : `All ${levelObjectivesState.mainRequired} main objectives complete — board the green Lift!`
        );
        startCutscene('OBJECTIVE', isSewersLevel ? 'FLOW CONTROL RESTORED // OUTFALL ROUTE OPEN' : 'OBJECTIVES VERIFIED // EXTRACTION ROUTE OPEN');
    } else {
        sound.playMainObjectiveNode();
        const rem = levelObjectivesState.mainRequired - levelObjectivesState.mainCompleted;
        const next = MAIN_OBJECTIVE_NODES.filter(isMainObjectiveReady).map(n => n.code).join(' + ');
        showPickupToast(
            node.missionStep?.completion || `${node.code} ACTIVATED`,
            node.missionStep && next ? `NEXT: ${next}` : `${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired} complete — ${rem} more required to unlock lift`
        );
    }

    renderObjectivesHUD();
    updateHUD();
}

function grantLevelPerk(perkKey) {
    if (levelObjectivesState.perks[perkKey]) return;
    levelObjectivesState.perks[perkKey] = true;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;

    if (perkKey === 'shadowStride') {
        gameState.maxStamina += 25;
        gameState.stamina = Math.min(gameState.maxStamina, gameState.stamina + 25);
        sound.playPerkUnlockedChord();
        showPickupToast(
            'PERK UNLOCKED // SHADOW STRIDE',
            '+22% move/crouch speed, -25% footstep noise & +25 max stamina!'
        );
    } else if (perkKey === 'ductOverclock') {
        if (!cfg.noCombat) gameState.stunAmmo = Math.min(gameState.maxStunAmmo, gameState.stunAmmo + 2);
        gameState.decoysAvailable = Math.min(gameState.maxDecoys, gameState.decoysAvailable + 1);
        syncStunPistolUI();
        updateDecoyUI();
        sound.playPerkUnlockedChord();
        showPickupToast(
            'PERK UNLOCKED // DUCT OVERCLOCK',
            cfg.noCombat
                ? '+35% vent crawl speed, halved vent cam rate & +1 Decoy!'
                : '+35% vent crawl speed, halved vent cam rate, +2 Stun & +1 Decoy!'
        );
    } else if (perkKey === 'tacticalEdge') {
        gameState.maxHp += 25;
        gameState.hp = Math.min(gameState.maxHp, gameState.hp + 25);
        levelObjectivesState.shieldCharges = Math.max(levelObjectivesState.shieldCharges, 1);
        if (gameState.decoyRechargeTimer > 0) {
            gameState.decoyRechargeTimer *= 0.7;
        }
        sound.playPerkUnlockedChord();
        showPickupToast(
            'PERK UNLOCKED // TACTICAL EDGE',
            '+25 HP, 1-Hit Shield buffer & -30% decoy recharge cooldown!'
        );
    } else if (perkKey === 'cctvAccess') {
        cctvAccessUnlocked = true;
        showPickupToast(
            'PERK UNLOCKED // CCTV ACCESS',
            'Security feeds online. Press [K] to view cameras and [A]/[D] to switch feeds.'
        );
    }

    renderObjectivesHUD();
    updateHUD();
}

function advanceOptionalObjective(objId, amount = 1) {
    const obj = levelObjectivesState.objectives.find(o => o.id === objId);
    if (!obj || obj.completed) return;

    obj.current = Math.min(obj.target, obj.current + amount);
    if (obj.current >= obj.target) {
        obj.completed = true;
        if (objId === 'side_room_sweep') {
            grantLevelPerk('shadowStride');
        } else if (objId === 'sewer_air_route') {
            grantLevelPerk('shadowStride');
        } else if (objId === 'sub_vent_recon') {
            grantLevelPerk('ductOverclock');
            recordAchievementEvent('vent-route');
        } else if (objId === 'tactical_edge_op') {
            grantLevelPerk('tacticalEdge');
        } else if (objId === 'cctv_access') {
            grantLevelPerk('cctvAccess');
        }
    }
    renderObjectivesHUD();
}

function renderStoryMissionChecklist() {
    const list = document.getElementById('story-mission-checklist');
    if (!list) return;
    const mission = getActiveStoryMission();
    list.classList.toggle('hidden', !mission);
    if (!mission) {
        list.innerHTML = '';
        return;
    }
    list.innerHTML = MAIN_OBJECTIVE_NODES.map(node => {
        const missing = getStoryObjectivePrerequisites(node);
        const task = gameState.storyObjectiveTask?.node === node ? gameState.storyObjectiveTask : null;
        const status = node.completed ? 'DONE' : missing.length ? 'LOCKED' : task ? `${Math.round(task.elapsed / task.duration * 100)}%` : 'NEXT';
        const color = node.completed ? 'text-emerald-300' : missing.length ? 'text-amber-300' : 'text-cyan-200';
        const instruction = node.completed ? node.missionStep?.completion : missing.length
            ? 'Requires ' + missing.map(other => other?.code || 'prerequisite').join(' + ')
            : node.verb + (node.missionStep?.crouch ? ' (crouch)' : '') + (node.missionStep?.duration ? ` · stay nearby ${node.missionStep.duration}s` : '');
        return `<div class="rounded border border-slate-700/60 bg-slate-950/70 px-1.5 py-1"><div class="flex items-center justify-between gap-1"><span class="${color} truncate" title="${node.code}">${node.code}</span><span class="${color} shrink-0">${status}</span></div><div class="text-[9px] text-slate-400">${instruction || ''}</div></div>`;
    }).join('');
}

function renderObjectivesHUD() {
    const meta = getStoryLevelMeta(currentFloorLevel);
    const mission = getActiveStoryMission();
    const mainTagEl = document.getElementById('main-obj-type-tag');
    const mainBadgeEl = document.getElementById('main-obj-progress-badge');
    const chapterTitleEl = document.getElementById('hud-chapter-title');

    if (mainTagEl) {
        mainTagEl.textContent = levelObjectivesState.liftUnlocked
            ? (isSewersLevel ? 'FLOODGATE OPEN // EXIT STAIRS' : 'LIFT UNLOCKED // EXTRACT NOW')
            : `REQUIRED // ${isSewersLevel ? 'DRAIN VALVES' : mission?.label || meta.mainLabel}`;
        mainTagEl.className = levelObjectivesState.liftUnlocked
            ? 'text-emerald-300 truncate'
            : 'text-rose-300 truncate';
    }

    if (mainBadgeEl) {
        mainBadgeEl.textContent = `${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired}`;
        mainBadgeEl.className = levelObjectivesState.liftUnlocked
            ? 'px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-400/50 shrink-0'
            : 'px-1.5 py-0.2 rounded bg-rose-950 text-rose-200 border border-rose-500/40 shrink-0';
    }

    if (chapterTitleEl) {
        chapterTitleEl.textContent = levelObjectivesState.liftUnlocked
            ? (isSewersLevel ? 'Floodgate unlocked! Reach the outfall stairs.' : isOutdoorLevel ? 'Extraction Gate open! Reach the green gate to escape.' : 'Lift unlocked! Reach the green extraction lift.')
            : (isSewersLevel ? 'Turn all 3 drainage valves to unlock the outfall door.' : mission?.summary || meta.objective);
    }

    renderStoryMissionChecklist();

    const listEl = document.getElementById('optional-objectives-list');
    const countBadge = document.getElementById('opt-obj-count-badge');
    const perksStrip = document.getElementById('active-perks-strip');

    const completedCount = levelObjectivesState.objectives.filter(o => o.completed).length;
    if (countBadge) {
        countBadge.textContent = `${completedCount}/${levelObjectivesState.objectives.length} PERKS`;
        countBadge.className = completedCount === levelObjectivesState.objectives.length
            ? 'px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-400/50'
            : 'px-1.5 py-0.2 rounded bg-slate-900 text-cyan-300 border border-cyan-500/30';
    }

    if (listEl) {
        listEl.innerHTML = levelObjectivesState.objectives.map(obj => {
            const done = obj.completed;
            const statusText = done ? 'DONE' : `${obj.current}/${obj.target}`;
            return `
                <div class="flex items-center justify-between gap-1.5 rounded px-1.5 py-1 ${done ? 'bg-emerald-950/35 border border-emerald-500/35' : 'bg-slate-900/75 border border-slate-800/90'}">
                    <div class="min-w-0">
                        <div class="text-[9px] font-mono-tech font-bold ${done ? 'text-emerald-300' : 'text-amber-200'} truncate">
                            <span class="text-[8px] px-1 py-0.1 rounded bg-slate-950/80 text-slate-400 mr-1">OPT</span>${obj.title}
                        </div>
                        <div class="text-[9px] text-slate-300 leading-tight truncate">${done ? obj.perkName : obj.desc}</div>
                    </div>
                    <span class="text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded shrink-0 ${done ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-slate-950 text-cyan-300 border border-slate-700'}">${statusText}</span>
                </div>
            `;
        }).join('');
    }

    if (perksStrip) {
        const tags = [];
        if (levelObjectivesState.perks.shadowStride) {
            tags.push('<span class="px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-400/40 font-bold">SHADOW STRIDE</span>');
        }
        if (levelObjectivesState.perks.ductOverclock) {
            tags.push('<span class="px-1.5 py-0.5 rounded bg-sky-950/90 text-sky-300 border border-sky-400/40 font-bold">DUCT OVERCLOCK</span>');
        }
        if (levelObjectivesState.perks.tacticalEdge) {
            tags.push('<span class="px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-200 border border-amber-400/40 font-bold">TACTICAL EDGE</span>');
        }
        if (levelObjectivesState.perks.cctvAccess) {
            tags.push('<span class="px-1.5 py-0.5 rounded bg-cyan-950/90 text-cyan-200 border border-cyan-400/40 font-bold">CCTV ACCESS</span>');
        }
        if (tags.length === 0) {
            perksStrip.innerHTML = '<span class="italic text-slate-500">No optional perks active yet — complete optional tasks for level perks.</span>';
        } else {
            perksStrip.innerHTML = tags.join('');
        }
    }
}
