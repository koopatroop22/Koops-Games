// ============================================================================
// 14. CONTROLS, MENU SELECTION, STORY LEVEL PROGRESSION & ANIMATION LOOP
// ============================================================================
// Browser pointer-lock errors can be temporary (especially immediately after Escape).
// Never disable the API for the rest of the session because one request was denied.
let pointerLockWanted = false;
let pointerLockWasHeld = false;
let pointerLockPendingAt = null;
let pointerLockAttempt = 0;
let pointerUnlockPausedAt = -Infinity;

function canCaptureGameMouse() {
    return gameState.phase === 'PLAYING' && !lockpickState.active &&
        !cctvState.active && !gameState.beingTakenDown && !gameState.liftAnimating;
}

function handlePointerLockError() {
    pointerLockPendingAt = null;
    syncPointerStatusPill(document.pointerLockElement === renderer?.domElement);
}

function safeRequestPointerLock() {
    const canvas = renderer?.domElement;
    gameState.pointerLockSupported = typeof canvas?.requestPointerLock === 'function';
    if (!gameState.pointerLockSupported) {
        syncPointerStatusPill(false);
        return;
    }
    if (!canCaptureGameMouse()) return;
    pointerLockWanted = true;
    if (document.pointerLockElement === canvas) {
        syncPointerStatusPill(true);
        return;
    }
    // Async cutscenes, Escape and automatic respawns may not have a valid gesture.
    // The next explicit canvas or HUD click can try again.
    if (navigator.userActivation && !navigator.userActivation.isActive) {
        syncPointerStatusPill(false);
        return;
    }
    if (pointerLockPendingAt !== null && performance.now() - pointerLockPendingAt < 1000) return;
    pointerLockPendingAt = performance.now();
    const attempt = ++pointerLockAttempt;
    try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') {
            res.catch(() => {
                if (attempt === pointerLockAttempt) handlePointerLockError();
            });
        }
    } catch (err) {
        handlePointerLockError();
    }
}

function safeExitPointerLock() {
    pointerLockWanted = false;
    pointerLockWasHeld = false;
    pointerLockPendingAt = null;
    ++pointerLockAttempt;
    try {
        if (renderer?.domElement && document.pointerLockElement === renderer.domElement && document.exitPointerLock) {
            document.exitPointerLock();
        }
    } catch (err) {
        void err;
    }
}

function handlePointerLockChange() {
    const locked = document.pointerLockElement === renderer?.domElement;
    const unexpectedUnlock = !locked && pointerLockWasHeld && pointerLockWanted;
    pointerLockPendingAt = null;
    pointerLockWasHeld = locked;
    gameState.isDraggingLook = false;
    syncPointerStatusPill(locked);
    if (locked && (!pointerLockWanted || !canCaptureGameMouse())) {
        // A delayed acquisition must not capture the mouse over a menu or minigame.
        safeExitPointerLock();
    } else if (unexpectedUnlock && canCaptureGameMouse()) {
        // Some browsers consume Escape before the game's keydown handler sees it.
        pointerUnlockPausedAt = performance.now();
        pauseActiveGame();
    }
}

// ============================================================================
// CUSTOM LEVEL EDITOR CONTROLLER
// ============================================================================
const editorState = {
    size: 15,
    tool: '1',
    grid: [],
    guards: [],
    cameras: [],
    painting: false
};
let customLevelPlaytest = false;

function resetEditorGrid() {
    const s = editorState.size;
    editorState.grid = Array.from({ length: s }, (_, z) =>
        Array.from({ length: s }, (_, x) => (x === 0 || z === 0 || x === s - 1 || z === s - 1 ? 1 : 0))
    );
    editorState.grid[2][2] = 4; // Spawn
    editorState.grid[s - 3][s - 3] = 9; // Extraction
    editorState.guards = [{ gx: Math.floor(s / 2), gz: Math.floor(s / 2) }];
    editorState.cameras = [];
    renderEditorGrid();
}

function renderEditorGrid() {
    const canvas = document.getElementById('editor-grid-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const s = editorState.size;
    const cellPx = canvas.width / s;
    const colors = {
        0: '#0f172a', 1: '#334155', 2: '#d97706', 3: '#0891b2',
        4: '#10b981', 7: '#f97316', 9: '#e11d48'
    };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let z = 0; z < s; z++) {
        for (let x = 0; x < s; x++) {
            const v = editorState.grid[z][x];
            ctx.fillStyle = colors[v] || '#0f172a';
            ctx.fillRect(x * cellPx, z * cellPx, cellPx - 1, cellPx - 1);
        }
    }
    ctx.fillStyle = '#f87171';
    for (const g of editorState.guards) {
        ctx.beginPath();
        ctx.arc((g.gx + 0.5) * cellPx, (g.gz + 0.5) * cellPx, cellPx * 0.28, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = '#c084fc';
    for (const c of editorState.cameras) {
        ctx.fillRect((c.gx + 0.25) * cellPx, (c.gz + 0.25) * cellPx, cellPx * 0.5, cellPx * 0.5);
    }
}

function applyEditorToolAt(clientX, clientY) {
    const canvas = document.getElementById('editor-grid-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const gx = Math.floor(((clientX - rect.left) / rect.width) * editorState.size);
    const gz = Math.floor(((clientY - rect.top) / rect.height) * editorState.size);
    if (gx <= 0 || gz <= 0 || gx >= editorState.size - 1 || gz >= editorState.size - 1) return;

    if (editorState.tool === 'GUARD') {
        editorState.grid[gz][gx] = 0;
        if (!editorState.guards.some(g => g.gx === gx && g.gz === gz)) editorState.guards.push({ gx, gz });
    } else if (editorState.tool === 'CAM') {
        editorState.grid[gz][gx] = 0;
        if (!editorState.cameras.some(c => c.gx === gx && c.gz === gz)) editorState.cameras.push({ gx, gz });
    } else {
        const val = parseInt(editorState.tool, 10);
        if (val === 4 || val === 9) {
            for (let z = 0; z < editorState.size; z++) {
                for (let x = 0; x < editorState.size; x++) {
                    if (editorState.grid[z][x] === val) editorState.grid[z][x] = 0;
                }
            }
        }
        editorState.grid[gz][gx] = val;
        editorState.guards = editorState.guards.filter(g => g.gx !== gx || g.gz !== gz);
        editorState.cameras = editorState.cameras.filter(c => c.gx !== gx || c.gz !== gz);
    }
    renderEditorGrid();
}

function openLevelEditor() {
    const modal = document.getElementById('level-editor-modal');
    if (!modal) return;
    if (!editorState.grid.length) resetEditorGrid();
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    document.querySelectorAll('.ed-tool-btn').forEach(btn => {
        btn.onclick = () => {
            editorState.tool = btn.dataset.tool;
            document.querySelectorAll('.ed-tool-btn').forEach(b => b.classList.remove('border-sky-400', 'bg-slate-800'));
            btn.classList.add('border-sky-400', 'bg-slate-800');
        };
    });

    const canvas = document.getElementById('editor-grid-canvas');
    if (canvas && !canvas.dataset.bound) {
        canvas.dataset.bound = '1';
        canvas.addEventListener('mousedown', (e) => { editorState.painting = true; applyEditorToolAt(e.clientX, e.clientY); });
        canvas.addEventListener('mousemove', (e) => { if (editorState.painting) applyEditorToolAt(e.clientX, e.clientY); });
        window.addEventListener('mouseup', () => { editorState.painting = false; });
    }
}

function closeLevelEditor() {
    const modal = document.getElementById('level-editor-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function exportCustomLevel() {
    const name = (document.getElementById('editor-level-name')?.value || 'custom-level').trim();
    const payload = JSON.stringify({ name, size: editorState.size, grid: editorState.grid, guards: editorState.guards, cameras: editorState.cameras }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
}

function importCustomLevel() {
    const raw = prompt('Paste exported level JSON:');
    if (!raw) return;
    try {
        const data = JSON.parse(raw);
        const size = data.size === undefined ? data.grid?.length : data.size;
        const guards = data.guards === undefined ? [] : data.guards;
        const cameras = data.cameras === undefined ? [] : data.cameras;
        const validationError = getCustomLevelValidationError(size, data.grid, guards, cameras);
        if (validationError) throw new Error(validationError);
        editorState.size = size;
        editorState.grid = data.grid.map(row => row.slice());
        editorState.guards = guards.map(g => ({ gx: g.gx, gz: g.gz }));
        editorState.cameras = cameras.map(c => ({ gx: c.gx, gz: c.gz }));
        if (data.name && document.getElementById('editor-level-name')) {
            document.getElementById('editor-level-name').value = data.name;
        }
        renderEditorGrid();
    } catch (err) {
        alert('Invalid level JSON: ' + err.message);
    }
}

function getCustomLevelValidationError(size, grid, guards, cameras) {
    if (!Number.isInteger(size) || size < 5 || !Array.isArray(grid) || grid.length !== size) {
        return 'The map must be a square grid at least 5 cells wide.';
    }

    const validTiles = new Set([0, 1, 2, 3, 4, 7, 9]);
    let spawnCount = 0;
    let extractionCount = 0;
    for (const row of grid) {
        if (!Array.isArray(row) || row.length !== size) return 'Every map row must match the map width.';
        for (const tile of row) {
            if (!validTiles.has(tile)) return `Unsupported map tile: ${tile}.`;
            if (tile === 4) spawnCount++;
            if (tile === 9) extractionCount++;
        }
    }
    if (spawnCount !== 1) return 'Place exactly one player spawn.';
    if (extractionCount !== 1) return 'Place exactly one extraction point.';

    for (const [label, placements] of [['Guard', guards], ['Camera', cameras]]) {
        if (!Array.isArray(placements)) return `${label} placements must be an array.`;
        for (const placement of placements) {
            if (!placement || !Number.isInteger(placement.gx) || !Number.isInteger(placement.gz) ||
                placement.gx < 0 || placement.gz < 0 || placement.gx >= size || placement.gz >= size ||
                grid[placement.gz][placement.gx] !== 0) {
                return `${label} placements must be on open floor cells.`;
            }
        }
    }
    return null;
}

let editor3DPreviewRaf = 0;
let editor3DPreviewOriginalCameraFar = null;

function restoreEditorPreviewCameraFar() {
    if (!camera || editor3DPreviewOriginalCameraFar === null) return;
    camera.far = editor3DPreviewOriginalCameraFar;
    camera.updateProjectionMatrix();
    editor3DPreviewOriginalCameraFar = null;
}

function previewEditor3D() {
    const validationError = getCustomLevelValidationError(editorState.size, editorState.grid, editorState.guards, editorState.cameras);
    if (validationError) {
        alert(`Cannot preview this level: ${validationError}`);
        return;
    }
    CUSTOM_LEVEL_OVERRIDE = {
        size: editorState.size,
        grid: editorState.grid.map(r => r.slice()),
        guards: editorState.guards.slice(),
        cameras: editorState.cameras.slice()
    };
    closeLevelEditor();
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('flex');
    document.getElementById('hud').classList.add('hidden');
    const bar = document.getElementById('editor-3d-bar');
    if (bar) { bar.classList.remove('hidden'); bar.classList.add('flex'); }

    gameState.phase = 'EDITOR_3D';
    rebuildFacilityLevel(editorState.size, 'CUSTOM');
    editor3DPreviewOriginalCameraFar = camera.far;

    const center = ((editorState.size - 1) * CELL_SIZE) / 2;
    let angle = 0.6;
    const orbit = () => {
        if (gameState.phase !== 'EDITOR_3D') return;
        angle += 0.004;
        if (camera) {
            const verticalFov = THREE.MathUtils.degToRad(camera.fov);
            const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
            const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
            const mapDiagonal = editorState.size * CELL_SIZE * Math.SQRT2;
            const elevation = Math.PI / 5;
            const verticalSpan = mapDiagonal * Math.sin(elevation) + WALL_HEIGHT * Math.cos(elevation);
            const distance = Math.max(
                mapDiagonal / (2 * Math.tan(horizontalFov / 2)),
                verticalSpan / (2 * Math.tan(verticalFov / 2))
            ) * 2.2;
            camera.far = Math.max(camera.far, distance * 4);
            camera.updateProjectionMatrix();
            const horizontalRadius = distance * Math.cos(elevation);
            camera.position.set(center + Math.cos(angle) * horizontalRadius, distance * Math.sin(elevation), center + Math.sin(angle) * horizontalRadius);
            camera.lookAt(center, 0, center);
        }
        editor3DPreviewRaf = requestAnimationFrame(orbit);
    };
    editor3DPreviewRaf = requestAnimationFrame(orbit);
}

function exitEditor3DPreview() {
    cancelAnimationFrame(editor3DPreviewRaf);
    restoreEditorPreviewCameraFar();
    CUSTOM_LEVEL_OVERRIDE = null;
    const bar = document.getElementById('editor-3d-bar');
    if (bar) { bar.classList.add('hidden'); bar.classList.remove('flex'); }
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('start-screen').classList.add('flex');
    gameState.phase = 'MENU';
    openLevelEditor();
}

function playCustomLevel() {
    const validationError = getCustomLevelValidationError(editorState.size, editorState.grid, editorState.guards, editorState.cameras);
    if (validationError) {
        alert(`Cannot test-play this level: ${validationError}`);
        return;
    }
    cancelAnimationFrame(editor3DPreviewRaf);
    restoreEditorPreviewCameraFar();
    const bar = document.getElementById('editor-3d-bar');
    if (bar) { bar.classList.add('hidden'); bar.classList.remove('flex'); }
    CUSTOM_LEVEL_OVERRIDE = {
        size: editorState.size,
        grid: editorState.grid.map(r => r.slice()),
        guards: editorState.guards.slice(),
        cameras: editorState.cameras.slice()
    };
    customLevelPlaytest = true;
    closeLevelEditor();
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('flex');
    document.getElementById('hud').classList.remove('hidden');
    gameState.phase = 'PLAYING';
    rebuildFacilityLevel(editorState.size, 'CUSTOM');
    requestGamePointerLock();
}

function returnToCustomLevelEditor() {
    if (!customLevelPlaytest) return;
    safeExitPointerLock();
    sound.setRaidAlarm(false);
    CUSTOM_LEVEL_OVERRIDE = null;
    customLevelPlaytest = false;
    gameState.phase = 'MENU';
    document.getElementById('pause-screen').classList.add('hidden');
    document.getElementById('pause-screen').classList.remove('flex');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('start-screen').classList.add('flex');
    openLevelEditor();
}

function switchMenuCategory(cat) {
    const panel = document.querySelector('#start-screen > div');
    if (!panel) return;
    document.querySelectorAll('.menu-cat-btn').forEach(btn => {
        const active = btn.dataset.cat === cat;
        btn.classList.toggle('bg-cyan-600/30', active);
        btn.classList.toggle('border-cyan-400', active);
        btn.classList.toggle('text-cyan-200', active);
        btn.classList.toggle('bg-slate-900/80', !active);
        btn.classList.toggle('border-slate-700', !active);
        btn.classList.toggle('text-slate-300', !active);
    });
    const children = Array.from(panel.children);
    // Keep header (0), tabs (1), and bottom deploy/editor buttons always visible
    children.forEach((el, idx) => {
        if (idx <= 1 || el.id === 'start-btn' || el.id === 'open-editor-btn') return;
        const text = (el.textContent || '').toUpperCase();
        const isCoopOrBrief = text.includes('CO-OP') || text.includes('CONTROLS') || text.includes('PERKS');
        const isLoadout = text.includes('WEAPON') || text.includes('SECTOR SIZE') || text.includes('SEED');
        if (cat === 'modes') el.style.display = (!isCoopOrBrief && !isLoadout) ? '' : 'none';
        else if (cat === 'loadout') el.style.display = isLoadout ? '' : 'none';
        else if (cat === 'coop') el.style.display = isCoopOrBrief ? '' : 'none';
        if (el.style.display !== 'none') {
            el.classList.remove('menu-tab-enter');
            void el.offsetWidth;
            el.classList.add('menu-tab-enter');
        }
    });
}

window.addEventListener('DOMContentLoaded', () => setTimeout(() => switchMenuCategory('modes'), 50));

function recalibratePointerLock() {
    gameState.isDraggingLook = false;
    // Request directly inside the button's click, never after a timer or a forced unlock.
    requestGamePointerLock();
}

function requestGamePointerLock() {
    if (canCaptureGameMouse()) safeRequestPointerLock();
}

function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    return a + diff * Math.min(1, t);
}

function syncPointerStatusPill(locked) {
    const pill = document.getElementById('pointer-status-pill');
    if (!pill) return;
    if (locked) {
        pill.textContent = 'MOUSE LOCKED • [ESC] PAUSE / UNLOCK';
        pill.className = 'px-2 py-0.5 rounded bg-emerald-950/85 border border-emerald-500/40 text-[9px] font-mono-tech text-emerald-300';
    } else {
        pill.textContent = gameState.pointerLockSupported
            ? 'CLICK GAME OR RECALIBRATE TO LOCK • DRAG / [Q/R] TO LOOK'
            : 'DRAG MOUSE OR [Q/R] TO LOOK • MOUSE LOCK UNAVAILABLE';
        pill.className = 'px-2 py-0.5 rounded bg-slate-950/85 border border-cyan-500/30 text-[9px] font-mono-tech text-cyan-300';
    }
}

function pauseActiveGame() {
    if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating || lockpickState.active) return;
    closeCCTVView();
    gameState.phase = 'PAUSED';
    Object.keys(keys).forEach(code => { keys[code] = false; });
    gameState.isSprinting = false;
    gameState.isDraggingLook = false;
    gameState.touchMoveForward = false;
    gameState.touchSwimUp = false;
    gameState.touchSwimDown = false;
    safeExitPointerLock();
    sound.setRaidAlarm(false);
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pause-screen').classList.remove('hidden');
    document.getElementById('pause-screen').classList.add('flex');
    document.getElementById('return-editor-btn')?.classList.toggle('hidden', !customLevelPlaytest);
}

function resumeActiveGame(relock = true) {
    if (gameState.phase !== 'PAUSED') return;
    document.getElementById('pause-screen').classList.add('hidden');
    document.getElementById('pause-screen').classList.remove('flex');
    document.getElementById('hud').classList.remove('hidden');
    gameState.phase = 'PLAYING';
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    if (gameState.raidActive || cfg.permRaid) {
        sound.setRaidAlarm(true);
    }
    if (relock) requestGamePointerLock();
    else syncPointerStatusPill(document.pointerLockElement === renderer?.domElement);
}

function returnToStartMenu() {
    closeCCTVView();
    if (coopRoomSnapshot && window.ShadowProtocolOnline) {
        window.ShadowProtocolOnline.leaveRoom().catch((error) => setCoopMessage(error.message, true));
    }
    coopRoomSnapshot = null;
    coopCurrentUid = null;
    coopRemotePlayer = null;
    coopRemoteActor = null;
    CUSTOM_LEVEL_OVERRIDE = null;
    customLevelPlaytest = false;
    document.getElementById('return-editor-btn')?.classList.add('hidden');
    document.getElementById('sewer-water-overlay')?.classList.add('hidden');
    document.getElementById('sewer-oxygen-row')?.classList.add('hidden');
    const underwaterOverlay = document.getElementById('sewer-underwater-overlay');
    if (underwaterOverlay) {
        underwaterOverlay.style.opacity = '0';
        underwaterOverlay.classList.remove('is-underwater');
    }
    document.getElementById('water-entry-splash')?.classList.remove('play');
    sewerWasSubmerged = false;
    sewerEntryAnimationTimer = 0;
    holoMapActive = false;
    syncHoloMapBadge();
    closeLockpickMinigame(false);
    safeExitPointerLock();
    sound.setRaidAlarm(false);
    gameState.phase = 'START';
    gameState.beingTakenDown = false;
    gameState.liftAnimating = false;
    gameState.takedownYieldWindow = false;
    gameState.surrendered = false;
    gameState.isDraggingLook = false;
    gameState.touchMoveForward = false;
    gameState.touchSwimUp = false;
    gameState.touchSwimDown = false;
    updateSurrenderAndYieldBanner();

    const lowHpOver = document.getElementById('low-health-overlay');
    if (lowHpOver) {
        lowHpOver.style.opacity = '0';
        lowHpOver.classList.remove('is-active');
    }

    document.getElementById('pause-screen').classList.add('hidden');
    document.getElementById('pause-screen').classList.remove('flex');
    document.getElementById('win-screen').classList.add('hidden');
    document.getElementById('win-screen').classList.remove('flex');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('start-screen').classList.add('flex');

    refreshStoryUI();
    updateCoopRoomUI(null);
}

function launchGameWithCurrentSettings(fromCoopRoom = false) {
    if (coopRoomSnapshot && !fromCoopRoom) {
        setCoopMessage('Use the host START CO-OP button to deploy this room.', true);
        return;
    }
    CUSTOM_LEVEL_OVERRIDE = null;
    customLevelPlaytest = false;
    cctvAccessUnlocked = false;
    closeCCTVView();
    sound.init();
    const inputEl = document.getElementById('seed-input');
    const cleaned = (inputEl.value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    currentSeedString = cleaned || generateRandomSeedCode();
    inputEl.value = currentSeedString;

    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    currentFloorLevel = cfg.isStory && !fromCoopRoom ? storyProgress.storyCurrentLevel : 1;
    pendingLiftArrivalTransition = false;

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('flex');
    document.getElementById('win-screen').classList.add('hidden');
    document.getElementById('win-screen').classList.remove('flex');
    document.getElementById('pause-screen').classList.add('hidden');
    document.getElementById('pause-screen').classList.remove('flex');

    const launchLevel = () => {
        document.getElementById('hud').classList.remove('hidden');
        gameState.phase = 'PLAYING';
        gameState.enemyWeapon = selectedEnemyWeapon;
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        beginAchievementMission();
        startCutscene('WAKEUP', 'NEURAL LINK INITIALIZING... // SUBJECT AWAKE');
        requestGamePointerLock();
    };

    if (!fromCoopRoom && cfg.isStory && currentFloorLevel === 1) {
        // Build level first so the 32s prologue cutscene pans through the live 3D facility
        gameState.phase = 'PROLOGUE';
        gameState.enemyWeapon = selectedEnemyWeapon;
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        document.getElementById('hud').classList.add('hidden');
        showCampaignPrologue(launchLevel);
    } else if (cfg.sewerTheme) {
        gameState.phase = 'PROLOGUE';
        gameState.enemyWeapon = selectedEnemyWeapon;
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        document.getElementById('hud').classList.add('hidden');
        showSewersIntroCutscene(launchLevel);
    } else {
        launchLevel();
    }
}

function showSewersIntroCutscene(onComplete) {
    const screen = document.getElementById('prologue-screen');
    const titleEl = document.getElementById('prologue-title');
    const bodyEl = document.getElementById('prologue-body');
    const badgeEl = document.getElementById('prologue-step-badge');
    const progressEl = document.getElementById('prologue-progress-bar');
    const skipBtn = document.getElementById('prologue-skip-btn');
    if (!screen || !titleEl || !bodyEl || !skipBtn) {
        onComplete();
        return;
    }

    const DURATION = 15.0;
    const dialogue = [
        { at: 0.0, speaker: '[HANDLER // "VEX"]',  text: 'Dropping you into the Aegis Sub-Drainage Network. Watch your footing—the runoff down here is ankle-deep.' },
        { at: 4.5, speaker: '[OPERATIVE // YOU]',  text: 'Smells like rust and stagnant water... Flashlight is online. I am in.' },
        { at: 9.5, speaker: '[HANDLER // "VEX"]',  text: 'Aegis patrols still sweep these tunnels. Stay in the shadows, complete your objectives, and reach the extraction lift.' }
    ];

    const originPos = camera ? camera.position.clone() : new THREE.Vector3(0, 1.65, 0);
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let finished = false;

    const finish = () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        screen.classList.add('hidden');
        screen.classList.remove('flex');
        skipBtn.onclick = null;
        onComplete();
    };

    skipBtn.onclick = finish;
    screen.classList.remove('hidden');
    screen.classList.add('flex');

    const tick = (now) => {
        if (finished) return;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;

        // Rappel down from ceiling grate into the murky sewer corridor
        const t = Math.min(1, elapsed / DURATION);
        const dropEase = 1 - Math.pow(1 - Math.min(1, elapsed / 7.5), 3);
        if (camera) {
            const camY = THREE.MathUtils.lerp(WALL_HEIGHT - 0.35, 1.45, dropEase);
            camera.position.set(originPos.x + Math.sin(elapsed * 0.45) * 0.35, camY, originPos.z + Math.cos(elapsed * 0.35) * 0.35);
            camera.rotation.order = 'YXZ';
            camera.rotation.y = elapsed * 0.22;
            camera.rotation.x = THREE.MathUtils.lerp(-0.85, -0.05, dropEase);
            camera.rotation.z = Math.sin(elapsed * 0.8) * 0.03;
        }

        let activeLine = dialogue[0];
        for (let i = 0; i < dialogue.length; i++) {
            if (elapsed >= dialogue[i].at) activeLine = dialogue[i];
        }
        titleEl.textContent = activeLine.speaker;
        bodyEl.textContent = activeLine.text;

        const sec = Math.min(15, Math.floor(elapsed));
        if (badgeEl) badgeEl.textContent = `00:${String(sec).padStart(2, '0')} / 00:15`;
        if (progressEl) progressEl.style.width = `${Math.min(100, t * 100)}%`;

        if (elapsed >= DURATION) {
            finish();
            return;
        }
        rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
}

function showCampaignPrologue(onComplete) {
    const screen = document.getElementById('prologue-screen');
    const titleEl = document.getElementById('prologue-title');
    const bodyEl = document.getElementById('prologue-body');
    const badgeEl = document.getElementById('prologue-step-badge');
    const progressEl = document.getElementById('prologue-progress-bar');
    const skipBtn = document.getElementById('prologue-skip-btn');
    if (!screen || !titleEl || !bodyEl || !skipBtn) {
        onComplete();
        return;
    }

    const DURATION = 32.0;
    const dialogue = [
        { at: 0.0,  speaker: '[AEGIS PA SYSTEM]',   text: 'Containment Sub-Level 01. All unauthorized personnel report to Sector 04. Neural dampeners active.' },
        { at: 5.5,  speaker: '[HANDLER // "VEX"]',  text: 'Come in, Shadow-09... If you can hear this, the Aegis firewall just blinked. I am routing a surge into your cell grid.' },
        { at: 11.5, speaker: '[OPERATIVE // YOU]',  text: 'Signal is weak... my head feels like static. Where is the rest of Nightfall?' },
        { at: 17.5, speaker: '[HANDLER // "VEX"]',  text: 'Gone dark. You are the only operative left inside the Blacksite. Ten fortified sectors sit between you and the extraction lift.' },
        { at: 24.0, speaker: '[HANDLER // "VEX"]',  text: 'I have fractured your laser-grid lock. Stay out of their sightlines, use the vents, and get out alive. Initializing wake-up...' }
    ];

    const originPos = camera ? camera.position.clone() : new THREE.Vector3(0, 1.65, 0);
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let finished = false;

    const finish = () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        screen.classList.add('hidden');
        screen.classList.remove('flex');
        skipBtn.onclick = null;
        onComplete();
    };

    skipBtn.onclick = finish;
    screen.classList.remove('hidden');
    screen.classList.add('flex');

    const tick = (now) => {
        if (finished) return;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;

        // Smooth 32s cinematic camera drift inside the cell
        if (camera) {
            const sway = Math.sin(elapsed * 0.25) * 0.65;
            camera.position.set(originPos.x + sway, 1.15 + Math.sin(elapsed * 0.4) * 0.12, originPos.z + Math.cos(elapsed * 0.2) * 0.45);
            camera.rotation.order = 'YXZ';
            camera.rotation.y = elapsed * 0.14;
            camera.rotation.x = -0.06;
            camera.rotation.z = 0;
        }

        // Active dialogue beat
        let activeLine = dialogue[0];
        for (let i = 0; i < dialogue.length; i++) {
            if (elapsed >= dialogue[i].at) activeLine = dialogue[i];
        }
        titleEl.textContent = activeLine.speaker;
        bodyEl.textContent = activeLine.text;

        const sec = Math.min(32, Math.floor(elapsed));
        if (badgeEl) badgeEl.textContent = `00:${String(sec).padStart(2, '0')} / 00:32`;
        if (progressEl) progressEl.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

        if (elapsed >= DURATION) {
            finish();
            return;
        }
        rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
}

function setupControls() {
    window.addEventListener('shadowprotocol:room', applyCoopRoomSnapshot);
    window.addEventListener('shadowprotocol:error', (event) => {
        setCoopMessage(event.detail?.message || 'Co-op connection failed.', true);
    });
    window.addEventListener('shadowprotocol:online-ready', () => {
        const status = document.getElementById('coop-room-status');
        if (status && !coopRoomSnapshot) status.textContent = 'READY';
    });
    updateCoopRoomUI(null);
    document.getElementById('coop-room-status').textContent = window.ShadowProtocolOnline?.available ? 'READY' : 'OFFLINE';

    document.querySelectorAll('.size-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.size-opt-btn').forEach(b => b.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            selectedMazeSize = parseInt(btn.dataset.size, 10);
            publishCoopConfig();
        });
    });

    document.querySelectorAll('.mode-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.mode-opt-btn').forEach(b => b.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            selectedGamemode = btn.dataset.mode;
            const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
            document.getElementById('gamemode-desc').textContent = cfg.desc;
            const weaponChallenge = document.getElementById('weapon-selector')?.parentElement;
            weaponChallenge?.classList.toggle('hidden', Boolean(cfg.isSewers));
            const startBtn = document.getElementById('start-btn');
            if (startBtn) {
                startBtn.textContent = cfg.isStory
                    ? `DEPLOY LEVEL ${storyProgress.storyCurrentLevel}/10`
                    : `ENTER ${cfg.label} FACILITY`;
            }
            publishCoopConfig();
        });
    });

    document.querySelectorAll('.run-modifier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modifierId = btn.dataset.modifier;
            if (!RUN_MODIFIER_CONFIGS[modifierId]) return;
            selectedRunModifiers = isRunModifierActive(modifierId)
                ? selectedRunModifiers.filter(id => id !== modifierId)
                : [...selectedRunModifiers, modifierId];
            updateRunModifierUI();
            publishCoopConfig();
        });
    });
    updateRunModifierUI();

    document.querySelectorAll('.weapon-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.weapon-opt-btn').forEach(b => b.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            selectedEnemyWeapon = btn.dataset.weapon || 'PISTOL';
            publishCoopConfig();
        });
    });

    document.getElementById('reset-story-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        storyProgress = { storyCurrentLevel: 1, storyCompletedLevels: [] };
        saveStoryProgress(storyProgress);
        refreshStoryUI();
        const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
        if (cfg.isStory) {
            document.getElementById('start-btn').textContent = 'DEPLOY LEVEL 1/10';
        }
        showPickupToast('STORY PROGRESS RESET', 'Campaign reset to Level 1/10');
    });

    document.getElementById('fps-limit-select').addEventListener('change', (e) => {
        graphicsSettings.fpsCap = parseInt(e.target.value, 10) || 0;
    });

    document.getElementById('res-scale-select').addEventListener('change', (e) => {
        graphicsSettings.resScale = parseFloat(e.target.value) || 1.0;
        applyGraphicsSettings();
    });

    document.getElementById('shadows-select').addEventListener('change', (e) => {
        graphicsSettings.shadows = e.target.value === 'on';
        applyGraphicsSettings();
        if (levelGroup) {
            rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        }
    });

    document.getElementById('scanlines-select').addEventListener('change', (e) => {
        graphicsSettings.scanlines = e.target.value === 'on';
        applyGraphicsSettings();
    });

    document.getElementById('randomize-seed-btn').addEventListener('click', () => {
        currentSeedString = generateRandomSeedCode();
        document.getElementById('seed-input').value = currentSeedString;
        publishCoopConfig();
    });

    document.getElementById('seed-input').addEventListener('change', () => {
        currentSeedString = document.getElementById('seed-input').value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'SP-4821';
        document.getElementById('seed-input').value = currentSeedString;
        publishCoopConfig();
    });

    document.getElementById('coop-create-btn').addEventListener('click', async () => {
        const online = window.ShadowProtocolOnline;
        if (!online) {
            setCoopMessage('Firebase is unavailable. Check firebase-config.js and reload.', true);
            return;
        }
        try {
            setCoopMessage('Creating private room...');
            const config = readCoopConfig();
            currentSeedString = config.seed;
            document.getElementById('seed-input').value = config.seed;
            const code = await online.createRoom(config, document.getElementById('coop-player-name').value);
            document.getElementById('coop-room-code').value = code;
            setCoopMessage('Room created. Share the code with your teammate.');
        } catch (error) {
            setCoopMessage(error.message, true);
        }
    });

    document.getElementById('coop-join-btn').addEventListener('click', async () => {
        const online = window.ShadowProtocolOnline;
        if (!online) {
            setCoopMessage('Firebase is unavailable. Check firebase-config.js and reload.', true);
            return;
        }
        try {
            setCoopMessage('Joining room...');
            await online.joinRoom(
                document.getElementById('coop-room-code').value,
                document.getElementById('coop-player-name').value
            );
            setCoopMessage('Joined. Wait for the host to deploy.');
        } catch (error) {
            setCoopMessage(error.message, true);
        }
    });

    document.getElementById('coop-start-btn').addEventListener('click', async () => {
        try {
            const online = window.ShadowProtocolOnline;
            await online.updateConfig(readCoopConfig());
            await online.startGame();
        } catch (error) {
            setCoopMessage(error.message, true);
        }
    });

    document.getElementById('coop-leave-btn').addEventListener('click', () => {
        returnToStartMenu();
    });

    document.getElementById('start-btn').addEventListener('click', () => launchGameWithCurrentSettings(false));

    document.getElementById('resume-btn').addEventListener('click', resumeActiveGame);

    document.getElementById('restart-pause-btn').addEventListener('click', () => {
        pendingLiftArrivalTransition = false;
        cctvAccessUnlocked = false;
        closeCCTVView();
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('pause-screen').classList.remove('flex');
        document.getElementById('hud').classList.remove('hidden');
        gameState.phase = 'PLAYING';
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        requestGamePointerLock();
    });

    document.getElementById('new-maze-pause-btn').addEventListener('click', returnToStartMenu);

    const hudPauseBtn = document.getElementById('hud-pause-btn');
    if (hudPauseBtn) {
        hudPauseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            pauseActiveGame();
        });
    }

    const hud3dMapBtn = document.getElementById('hud-3dmap-btn');
    if (hud3dMapBtn) {
        hud3dMapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleHoloMap3D();
        });
    }

    const bannerSurrenderBtn = document.getElementById('banner-surrender-btn');
    if (bannerSurrenderBtn) {
        bannerSurrenderBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSurrenderAction();
        });
    }

    const touchFwdBtn = document.getElementById('act-btn-move-fwd');
    if (touchFwdBtn) {
        touchFwdBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); gameState.touchMoveForward = true; });
        touchFwdBtn.addEventListener('pointerup', () => { gameState.touchMoveForward = false; });
        touchFwdBtn.addEventListener('pointerleave', () => { gameState.touchMoveForward = false; });
    }
    const swimUpBtn = document.getElementById('act-btn-swim-up');
    if (swimUpBtn) {
        swimUpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); gameState.touchSwimUp = true; });
        swimUpBtn.addEventListener('pointerup', () => { gameState.touchSwimUp = false; });
        swimUpBtn.addEventListener('pointerleave', () => { gameState.touchSwimUp = false; });
        swimUpBtn.addEventListener('pointercancel', () => { gameState.touchSwimUp = false; });
    }
    document.getElementById('act-btn-interact')?.addEventListener('click', (e) => { e.stopPropagation(); handleInteractKey(); });
    document.getElementById('act-btn-surrender')?.addEventListener('click', (e) => { e.stopPropagation(); toggleSurrenderAction(); });
    const crawlBtn = document.getElementById('act-btn-crawl');
    crawlBtn?.addEventListener('pointerdown', (e) => {
        if (isPlayerInSwimmableWater() && !gameState.surrendered) {
            e.preventDefault();
            e.stopPropagation();
            gameState.touchSwimDown = true;
        }
    });
    const stopDive = () => { gameState.touchSwimDown = false; };
    crawlBtn?.addEventListener('pointerup', stopDive);
    crawlBtn?.addEventListener('pointerleave', stopDive);
    crawlBtn?.addEventListener('pointercancel', stopDive);
    crawlBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!isPlayerInSwimmableWater() && !gameState.inVent && gameState.activeLocker === null && !gameState.surrendered) {
            gameState.isCrouching = !gameState.isCrouching;
        }
    });
    document.getElementById('act-btn-stun')?.addEventListener('click', (e) => { e.stopPropagation(); fireStunPistol(); });
    document.getElementById('act-btn-decoy')?.addEventListener('click', (e) => { e.stopPropagation(); throwSelectedDistraction(); });

    const lpLeft = document.getElementById('lp-left-btn');
    const lpRight = document.getElementById('lp-right-btn');
    const lpPick = document.getElementById('lp-pick-btn');
    const lpCancel = document.getElementById('lp-cancel-btn');

    if (lpLeft) {
        lpLeft.addEventListener('pointerdown', (e) => { e.preventDefault(); lockpickState.moveLeft = true; });
        lpLeft.addEventListener('pointerup', () => { lockpickState.moveLeft = false; });
        lpLeft.addEventListener('pointerleave', () => { lockpickState.moveLeft = false; });
    }
    if (lpRight) {
        lpRight.addEventListener('pointerdown', (e) => { e.preventDefault(); lockpickState.moveRight = true; });
        lpRight.addEventListener('pointerup', () => { lockpickState.moveRight = false; });
        lpRight.addEventListener('pointerleave', () => { lockpickState.moveRight = false; });
    }
    if (lpPick) {
        lpPick.addEventListener('pointerdown', (e) => { e.preventDefault(); lockpickState.holdingPick = true; });
        lpPick.addEventListener('pointerup', () => { lockpickState.holdingPick = false; });
        lpPick.addEventListener('pointerleave', () => { lockpickState.holdingPick = false; });
    }
    if (lpCancel) {
        lpCancel.addEventListener('click', () => closeLockpickMinigame(false));
    }

    document.getElementById('next-maze-btn').addEventListener('click', () => {
        document.getElementById('win-screen').classList.add('hidden');
        document.getElementById('win-screen').classList.remove('flex');
        document.getElementById('hud').classList.remove('hidden');

        const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
        if (cfg.isStory) {
            if (lastCompletedLevelNumber >= 10) {
                pendingLiftArrivalTransition = false;
                storyProgress.storyCurrentLevel = 1;
                saveStoryProgress(storyProgress);
                refreshStoryUI();
                currentFloorLevel = 1;
            } else {
                pendingLiftArrivalTransition = true;
                currentFloorLevel = storyProgress.storyCurrentLevel;
            }
        } else {
            pendingLiftArrivalTransition = true;
            currentFloorLevel = Math.min(10, lastCompletedLevelNumber + 1);
            currentSeedString = generateRandomSeedCode();
            document.getElementById('seed-input').value = currentSeedString;
        }

        gameState.phase = 'PLAYING';
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        requestGamePointerLock();
    });

    document.getElementById('play-again-btn').addEventListener('click', () => {
        pendingLiftArrivalTransition = false;
        document.getElementById('win-screen').classList.add('hidden');
        document.getElementById('win-screen').classList.remove('flex');
        document.getElementById('hud').classList.remove('hidden');
        gameState.phase = 'PLAYING';
        rebuildFacilityLevel(selectedMazeSize, currentSeedString);
        requestGamePointerLock();
    });

    document.getElementById('win-menu-btn')?.addEventListener('click', returnToStartMenu);

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && e.repeat) return;
        if (lockpickState.active) {
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') lockpickState.moveLeft = true;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') lockpickState.moveRight = true;
            if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') lockpickState.holdingPick = true;
            if (e.code === 'Escape') closeLockpickMinigame(false);
            return;
        }

        keys[e.code] = true;
        if (e.code === 'Space' && isPlayerInSwimmableWater()) e.preventDefault();

        if (cctvState.active && e.code === 'Escape') {
            closeCCTVView();
            return;
        }

        if (e.code === 'Escape') {
            if (gameState.phase === 'PLAYING') {
                pauseActiveGame();
            } else if (gameState.phase === 'PAUSED' && performance.now() - pointerUnlockPausedAt > 300) {
                // Escape itself is not a reliable engagement gesture for pointer lock.
                resumeActiveGame(false);
            }
            return;
        }

        if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating) return;

        if (cctvState.active) {
            if (e.code === 'Escape' || e.code === 'KeyK') closeCCTVView();
            else if (e.code === 'KeyA' || e.code === 'ArrowLeft') cycleCCTVCamera(-1);
            else if (e.code === 'KeyD' || e.code === 'ArrowRight') cycleCCTVCamera(1);
            return;
        }

        if (e.code === 'KeyG') {
            toggleSurrenderAction();
        } else if (e.code === 'KeyH') {
            pickupDrinkCan();
        } else if (e.code === 'KeyB') {
            drinkHeldCan();
        } else if (e.code === 'KeyM') {
            toggleHoloMap3D();
        } else if (e.code === 'KeyK') {
            if (cctvState.active) closeCCTVView();
            else openCCTVView();
        } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
            if (!isPlayerInSwimmableWater() && !gameState.inVent && gameState.activeLocker === null && !gameState.surrendered) {
                gameState.isCrouching = !gameState.isCrouching;
                if (gameState.isCrouching) gameState.isSprinting = false;
            }
        } else if (e.code === 'KeyE' || e.code === 'KeyV') {
            handleInteractKey();
        } else if (e.code === 'KeyF') {
            throwSelectedDistraction();
        } else if (e.code === 'KeyX') {
            fireStunPistol();
        } else if (e.code === 'KeyT') {
            gameState.flashlightOn = !gameState.flashlightOn;
            sound.playFlashlightClick();
            showPickupToast(
                gameState.flashlightOn ? 'TACTICAL TORCH ON' : 'TACTICAL TORCH OFF',
                gameState.flashlightOn ? 'Beam increases guard sight range' : 'Low-profile dark mode'
            );
        }
    });

    window.addEventListener('keyup', (e) => {
        if (lockpickState.active) {
            if (e.code === 'KeyA' || e.code === 'ArrowLeft') lockpickState.moveLeft = false;
            if (e.code === 'KeyD' || e.code === 'ArrowRight') lockpickState.moveRight = false;
            if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') lockpickState.holdingPick = false;
            return;
        }
        keys[e.code] = false;
    });

    window.addEventListener('mousedown', (e) => {
        if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating || lockpickState.active) return;
        if (e.target && e.target.closest('button, input, select, a')) return;

        if (cctvState.active) {
            if (e.button === 0) {
                gameState.isDraggingLook = true;
                gameState.lastPointerX = e.clientX;
                gameState.lastPointerY = e.clientY;
            }
            return;
        }

        sound.init();

        if (e.button === 2) {
            // RMB: Use equipped gadget/weapon (Stun Pistol or Decoy)
            if (gameState.activeLocker === null && !gameState.inVent && !gameState.surrendered) {
                if (gameState.stunAmmo > 0) {
                    fireStunPistol();
                } else if (gameState.decoysAvailable > 0) {
                    throwDecoy();
                }
            }
            return;
        }

        if (e.button === 0) {
            // A recapture click should not also interact with a door or pickup.
            if (document.pointerLockElement !== renderer.domElement) {
                requestGamePointerLock();
                gameState.isDraggingLook = true;
                gameState.lastPointerX = e.clientX;
                gameState.lastPointerY = e.clientY;
                if (gameState.pointerLockSupported) return;
            }
            handleInteractKey();
        }
    });

    window.addEventListener('mouseup', () => {
        gameState.isDraggingLook = false;
    });

    window.addEventListener('mousemove', (e) => {
        if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating || lockpickState.active) return;

        const sensitivity = 0.0022;
        if (cctvState.active && gameState.isDraggingLook) {
            const dx = e.clientX - gameState.lastPointerX;
            const dy = e.clientY - gameState.lastPointerY;
            gameState.lastPointerX = e.clientX;
            gameState.lastPointerY = e.clientY;
            cctvState.yaw -= dx * sensitivity * 1.35;
            cctvState.pitch = Math.max(-0.72, Math.min(0.72, cctvState.pitch - dy * sensitivity * 1.35));
            return;
        }
        if (document.pointerLockElement === renderer.domElement) {
            gameState.yaw -= e.movementX * sensitivity;
            if (gameState.activeLocker === null && !gameState.inVent) {
                gameState.pitch -= e.movementY * sensitivity;
                gameState.pitch = Math.max(-1.35, Math.min(1.35, gameState.pitch));
            }
        } else if (gameState.isDraggingLook) {
            const dx = e.clientX - gameState.lastPointerX;
            const dy = e.clientY - gameState.lastPointerY;
            gameState.lastPointerX = e.clientX;
            gameState.lastPointerY = e.clientY;
            gameState.yaw -= dx * sensitivity * 1.35;
            if (gameState.activeLocker === null && !gameState.inVent) {
                gameState.pitch -= dy * sensitivity * 1.35;
                gameState.pitch = Math.max(-1.35, Math.min(1.35, gameState.pitch));
            }
        }
    });

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('pointerlockerror', handlePointerLockError);
    window.addEventListener('blur', () => {
        Object.keys(keys).forEach(code => { keys[code] = false; });
        gameState.isDraggingLook = false;
        gameState.isSprinting = false;
        gameState.touchMoveForward = false;
        gameState.touchSwimUp = false;
        gameState.touchSwimDown = false;
    });
}

function onWindowResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (cctvState.camera) {
        cctvState.camera.aspect = window.innerWidth / window.innerHeight;
        cctvState.camera.updateProjectionMatrix();
    }
    applyGraphicsSettings();
}

let lastFrameTime = performance.now();
let lastRenderTime = performance.now();
let fpsAccumTime = 0;
let fpsFrameCount = 0;
let liftCameraStart = null;

const cutsceneState = {
    active: false,
    type: null,
    timer: 0,
    duration: 2.2,
    startY: 1.65,
    startPitch: 0,
    targetPitch: 0,
    startRoll: 0,
    targetRoll: 0
};

function startCutscene(type, caption = '') {
    cutsceneState.active = true;
    cutsceneState.type = type;
    cutsceneState.timer = 0;

    const overlay = document.getElementById('cutscene-overlay');
    const topBar = document.getElementById('cutscene-bar-top');
    const botBar = document.getElementById('cutscene-bar-bottom');
    const capEl = document.getElementById('cutscene-caption');

    cutsceneState.startY = camera ? camera.position.y : 1.65;
    cutsceneState.startPitch = camera ? camera.rotation.x : (gameState.pitch || 0);
    cutsceneState.targetPitch = cutsceneState.startPitch;
    cutsceneState.startRoll = camera ? camera.rotation.z : 0;
    cutsceneState.targetRoll = 0;
    if (overlay) overlay.dataset.scene = type;

    if (type === 'WAKEUP') {
        cutsceneState.duration = 2.6;
        cutsceneState.startY = 0.52;
        cutsceneState.startRoll = 0.16;
        cutsceneState.targetRoll = 0;
        cutsceneState.targetPitch = gameState.pitch || 0;
        if (camera) {
            camera.position.y = 0.52;
            camera.rotation.z = 0.16;
            camera.rotation.x = cutsceneState.targetPitch + 0.24;
        }
        if (topBar && botBar) {
            topBar.style.height = '16vh';
            botBar.style.height = '16vh';
        }
    } else if (type === 'DEATH') {
        cutsceneState.duration = 1.85;
        cutsceneState.targetRoll = cutsceneState.startRoll + (Math.random() > 0.5 ? 1 : -1) * 0.58;
        cutsceneState.targetPitch = cutsceneState.startPitch + 0.16;
        if (topBar && botBar) {
            topBar.style.height = '16vh';
            botBar.style.height = '16vh';
        }
    } else if (type === 'DETAINED') {
        cutsceneState.duration = 1.5;
        cutsceneState.targetRoll = cutsceneState.startRoll + (Math.random() > 0.5 ? 1 : -1) * 0.2;
        cutsceneState.targetPitch = cutsceneState.startPitch + 0.1;
        if (topBar && botBar) {
            topBar.style.height = '12vh';
            botBar.style.height = '12vh';
        }
    } else if (type === 'REVIVE') {
        cutsceneState.duration = 1.05;
        cutsceneState.startRoll = (Math.random() - 0.5) * 0.16;
        cutsceneState.targetPitch = gameState.pitch || 0;
        if (camera) camera.rotation.z = cutsceneState.startRoll;
        if (topBar && botBar) {
            topBar.style.height = '8vh';
            botBar.style.height = '8vh';
        }
    } else if (type === 'OBJECTIVE') {
        cutsceneState.duration = 0.95;
        if (topBar && botBar) {
            topBar.style.height = '5vh';
            botBar.style.height = '5vh';
        }
    } else if (type === 'EXTRACTION') {
        cutsceneState.duration = 1.45;
        if (topBar && botBar) {
            topBar.style.height = '10vh';
            botBar.style.height = '10vh';
        }
    }

    if (overlay) overlay.style.opacity = '1';
    if (capEl) {
        capEl.textContent = caption;
        capEl.style.opacity = caption ? '1' : '0';
    }
}

function updateCutscene(dt) {
    if (!cutsceneState.active || !camera) return;
    cutsceneState.timer += dt;
    const t = Math.min(1, cutsceneState.timer / cutsceneState.duration);
    const ease = t * t * (3 - 2 * t);
    const fade = 1 - t;

    if (cutsceneState.type === 'WAKEUP') {
        const targetEye = typeof PLAYER_EYE_HEIGHT !== 'undefined' ? PLAYER_EYE_HEIGHT : 1.65;
        const breathing = Math.sin(cutsceneState.timer * 4.2) * 0.018 * fade;
        camera.position.y = THREE.MathUtils.lerp(cutsceneState.startY, targetEye, ease) + breathing;
        camera.rotation.x = THREE.MathUtils.lerp(cutsceneState.startPitch + 0.24, cutsceneState.targetPitch, ease);
        camera.rotation.z = THREE.MathUtils.lerp(cutsceneState.startRoll, 0, ease);
        if (t > 0.65) {
            const topBar = document.getElementById('cutscene-bar-top');
            const botBar = document.getElementById('cutscene-bar-bottom');
            if (topBar && botBar) {
                topBar.style.height = '0vh';
                botBar.style.height = '0vh';
            }
        }
    } else if (cutsceneState.type === 'DEATH') {
        const impactJitter = Math.sin(cutsceneState.timer * 24) * Math.exp(-cutsceneState.timer * 4) * 0.035;
        camera.position.y = THREE.MathUtils.lerp(cutsceneState.startY, 0.28, ease) + impactJitter;
        camera.rotation.x = THREE.MathUtils.lerp(cutsceneState.startPitch, cutsceneState.targetPitch, ease);
        camera.rotation.z = THREE.MathUtils.lerp(cutsceneState.startRoll, cutsceneState.targetRoll, ease);
    } else if (cutsceneState.type === 'DETAINED') {
        const impactJitter = Math.sin(cutsceneState.timer * 27) * Math.exp(-cutsceneState.timer * 6) * 0.045;
        camera.position.y = THREE.MathUtils.lerp(cutsceneState.startY, 0.48, ease) + impactJitter;
        camera.rotation.x = THREE.MathUtils.lerp(cutsceneState.startPitch, cutsceneState.targetPitch, ease);
        camera.rotation.z = THREE.MathUtils.lerp(cutsceneState.startRoll, cutsceneState.targetRoll, ease);
    } else if (cutsceneState.type === 'REVIVE') {
        camera.rotation.x = THREE.MathUtils.lerp(cutsceneState.startPitch, cutsceneState.targetPitch, ease);
        camera.rotation.z = THREE.MathUtils.lerp(cutsceneState.startRoll, 0, ease) + Math.sin(cutsceneState.timer * 18) * fade * 0.012;
    }

    if (t >= 1) {
        cutsceneState.active = false;
        if (cutsceneState.type === 'WAKEUP' || cutsceneState.type === 'REVIVE') {
            camera.rotation.z = 0;
            camera.rotation.x = gameState.pitch || 0;
        }
        const overlay = document.getElementById('cutscene-overlay');
        const topBar = document.getElementById('cutscene-bar-top');
        const botBar = document.getElementById('cutscene-bar-bottom');
        const capEl = document.getElementById('cutscene-caption');
        if (overlay) overlay.style.opacity = '0';
        if (overlay) overlay.dataset.scene = '';
        if (topBar) topBar.style.height = '0vh';
        if (botBar) botBar.style.height = '0vh';
        if (capEl) capEl.style.opacity = '0';
    }
}

function animateLoop(now) {
    requestAnimationFrame(animateLoop);

    if (graphicsSettings.fpsCap > 0) {
        const minInterval = 1000 / graphicsSettings.fpsCap;
        if (now - lastRenderTime < minInterval - 0.5) {
            return;
        }
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    lastRenderTime = now;
    publishCoopPlayerState(dt);
    updateCoopRemoteActor(dt);
    updateCoopDowned(dt);

    fpsAccumTime += dt;
    fpsFrameCount++;
    if (fpsAccumTime >= 0.4) {
        const fps = Math.round(fpsFrameCount / fpsAccumTime);
        const fpsEl = document.getElementById('hud-fps');
        if (fpsEl) fpsEl.textContent = `${fps} FPS`;
        fpsAccumTime = 0;
        fpsFrameCount = 0;
    }

    if (lockpickState.active) {
        updateLockpickMinigame(dt);
    }

    if (gameState.phase === 'PLAYING' && !lockpickState.active) {
        if (!gameState.beingTakenDown && !gameState.liftAnimating) {
            gameState.elapsedTime += dt;
        }
        updateDrinkItems(dt);
        updatePlayerMovement(dt);
        updateSewerEnvironment(dt);
        if (!gameState.beingTakenDown && !gameState.liftAnimating) {
            gameState.maxDetection = 0;
            updateInteractionsAndPickups(dt);
            updateProjectilesAndEffects(dt);
            updateVentSecurityCameras(dt);
            updateSecurityCamerasAndTowers(dt);
            updateGuards(dt);
            updateBoss173(dt);
        }
        updateDynamicLighting(dt);
        updateHoloMap3D(dt);
        updateGuardThoughtCallout3D();
        updateHUD(dt);

        if (gameState.shakeIntensity > 0) {
            camera.position.x += (Math.random() - 0.5) * gameState.shakeIntensity;
            camera.position.y += (Math.random() - 0.5) * gameState.shakeIntensity;
            gameState.shakeIntensity = Math.max(0, gameState.shakeIntensity - dt * 1.8);
        }
        const activeModeCfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
        if (activeModeCfg.timeLimit && gameState.elapsedTime >= activeModeCfg.timeLimit && gameState.phase === 'PLAYING') {
            triggerPlayerDeath('TIME LIMIT EXPIRED');
        }
    }

    updateCutscene(dt);

    if (renderer && scene && camera) {
        updateCCTVViewCamera();
        renderer.render(scene, cctvState.active ? cctvState.camera : camera);
    }
}

window.onload = function () {
    try {
        initScene();
        setupControls();
        requestAnimationFrame(animateLoop);
    } catch (err) {
        console.error('Failed to initialize SHADOW PROTOCOL:', err);
    }
};

