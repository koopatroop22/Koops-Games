// ============================================================================
// 6. SPATIAL BUCKETS, GRAPHICS SETTINGS & INITIALIZE THREE.JS
// ============================================================================
function bucketKey(bx, bz) {
    return `${bx},${bz}`;
}

function registerColliderInBuckets(col) {
    const minBx = Math.floor(col.minX / BUCKET_SIZE);
    const maxBx = Math.floor(col.maxX / BUCKET_SIZE);
    const minBz = Math.floor(col.minZ / BUCKET_SIZE);
    const maxBz = Math.floor(col.maxZ / BUCKET_SIZE);

    for (let bz = minBz; bz <= maxBz; bz++) {
        for (let bx = minBx; bx <= maxBx; bx++) {
            const key = bucketKey(bx, bz);
            let list = spatialColliderBuckets.get(key);
            if (!list) {
                list = [];
                spatialColliderBuckets.set(key, list);
            }
            list.push(col);
        }
    }
}

function addStaticCollider(minX, maxX, minZ, maxZ, height, floor = 0) {
    const col = { minX, maxX, minZ, maxZ, height, floor, dynamic: false };
    coverColliders.push(col);
    registerColliderInBuckets(col);
}

function addDynamicDoorCollider(door, halfWidth = 2.15, halfDepth = 0.14) {
    const horizontal = Math.abs(door.dx || 0) > 0;
    const c = horizontal
        ? { minX: door.gatePosition.x - halfDepth, maxX: door.gatePosition.x + halfDepth, minZ: door.gatePosition.z - halfWidth, maxZ: door.gatePosition.z + halfWidth, height: 2.9, floor: door.floor || 0, dynamic: true, active: true }
        : { minX: door.gatePosition.x - halfWidth, maxX: door.gatePosition.x + halfWidth, minZ: door.gatePosition.z - halfDepth, maxZ: door.gatePosition.z + halfDepth, height: 2.9, floor: door.floor || 0, dynamic: true, active: true };
    door.doorCollider = c;
    coverColliders.push(c);
    registerColliderInBuckets(c);
    return c;
}

function applyGraphicsSettings() {
    if (!renderer || !camera) return;
    const clampedDpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(clampedDpr * graphicsSettings.resScale);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = graphicsSettings.shadows;

    const visor = document.getElementById('visor-layer');
    if (visor) {
        visor.style.opacity = graphicsSettings.scanlines ? '1' : '0';
    }
}

function applyGamemodeEnvironment() {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const blackout = cfg.lightsOut || isRunModifierActive('TOTAL_BLACKOUT');
    const denseFog = isRunModifierActive('DENSE_FOG');
    const meta = getStoryLevelMeta(currentFloorLevel);
    const outdoorNow = !CUSTOM_LEVEL_OVERRIDE && (Boolean(meta.outdoor) || currentFloorLevel === 10);
    isSewersLevel = !CUSTOM_LEVEL_OVERRIDE && Boolean(cfg.isSewers);

    const badge = document.getElementById('hud-mode-badge');
    if (badge) {
        badge.textContent = cfg.isStory ? `${meta.code}` : cfg.label;
    }
    document.getElementById('prison-briefing-card')?.classList.toggle('hidden', Boolean(cfg.isSewers));

    const briefingHeaderEl = document.getElementById('briefing-header');
    const briefingBodyEl = document.getElementById('briefing-body');
    if (briefingHeaderEl && briefingBodyEl) {
        briefingHeaderEl.textContent = cfg.isSewers
            ? 'THE SEWERS // FLOODED ESCAPE'
            : cfg.isStory
            ? `${meta.code} — ${meta.title}`
            : 'MAIN & OPTIONAL OBJECTIVES';
        briefingBodyEl.textContent = cfg.isSewers
            ? 'No guards down here. Dive through flooded tunnels, breathe in marked air pockets, turn every drainage valve, then climb the exit stairs.'
            : cfg.isStory
                ? (getActiveStoryMission()?.summary || meta.briefing)
                : 'Complete main objectives to unlock the lift; complete optional tasks for active perks!';
    }

    if (!scene) return;
    if (gameState.phase === 'EDITOR_3D') {
        scene.background = new THREE.Color(0x06090e);
        scene.fog = new THREE.FogExp2(0x06090e, 0.003);
    } else if (blackout) {
        scene.background = new THREE.Color(0x020306);
        scene.fog = new THREE.FogExp2(0x020306, 0.062);
    } else if (denseFog) {
        scene.background = new THREE.Color(0x475569);
        scene.fog = new THREE.FogExp2(0x475569, 0.095);
    } else if (cfg.isSewers || cfg.sewerTheme) {
        scene.background = new THREE.Color(0x051f24);
        scene.fog = new THREE.FogExp2(0x062d34, 0.044);
    } else if (outdoorNow) {
        scene.background = new THREE.Color(0x090f1d);
        scene.fog = new THREE.FogExp2(0x0b1324, 0.026);
    } else if (currentFacilityTheme !== 'FACILITY') {
        const theme = FACILITY_THEME_CONFIGS[currentFacilityTheme];
        scene.background = new THREE.Color(theme.backgroundHex);
        scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);
    } else {
        scene.background = new THREE.Color(0x06090e);
        scene.fog = new THREE.FogExp2(0x06090e, 0.036);
    }
}

function initScene() {
    const container = document.getElementById('game-canvas');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06090e);
    scene.fog = new THREE.FogExp2(0x06090e, 0.036);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.rotation.order = 'YXZ';

    playerFlashlight = new THREE.SpotLight(0xe0f2fe, 2.8, 24, Math.PI / 5.2, 0.45, 1.3);
    playerFlashlight.position.set(0, -0.05, 0.1);
    const torchTarget = new THREE.Object3D();
    torchTarget.position.set(0, -0.1, -8);
    camera.add(torchTarget);
    playerFlashlight.target = torchTarget;
    camera.add(playerFlashlight);

    buildCameraHoloMap();
    scene.add(camera);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    sharedTextures = createFacilityTextures();

    for (let i = 0; i < 4; i++) {
        const pl = new THREE.PointLight(0x93c5fd, 1.35, 16, 1.5);
        scene.add(pl);
        pooledPointLights.push(pl);
    }

    refreshStoryUI();
    applyGraphicsSettings();
    rebuildFacilityLevel(selectedMazeSize, currentSeedString);
    window.addEventListener('resize', onWindowResize);
}

// ============================================================================
// 6B. TOGGLEABLE 3D HOLOGRAPHIC MAP ([M]) WITH MAIN OBJECTIVE NODES
// ============================================================================
function buildCameraHoloMap() {
    if (holoMapGroup) {
        camera.remove(holoMapGroup);
        holoMapGroup = null;
    }

    holoMapGroup = new THREE.Group();
    holoMapGroup.position.set(0, -0.14, -1.18);
    holoMapGroup.rotation.set(0.32, 0, 0);
    holoMapGroup.visible = false;

    const frameGeo = new THREE.BoxGeometry(0.92, 0.025, 0.92);
    const frameMat = new THREE.MeshBasicMaterial({
        color: 0x082f49,
        transparent: true,
        opacity: 0.72
    });
    const basePlate = new THREE.Mesh(frameGeo, frameMat);
    basePlate.position.y = -0.02;
    holoMapGroup.add(basePlate);

    const borderRing = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.015, 0.018),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
    );
    const borderN = borderRing.clone(); borderN.position.set(0, -0.005, -0.47);
    const borderS = borderRing.clone(); borderS.position.set(0, -0.005, 0.47);
    const borderW = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.015, 0.96),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 })
    );
    const borderE = borderW.clone(); borderW.position.set(-0.47, -0.005, 0); borderE.position.set(0.47, -0.005, 0);
    holoMapGroup.add(borderN, borderS, borderW, borderE);

    const dynamicMapContainer = new THREE.Group();
    dynamicMapContainer.name = 'holo-dynamic-layout';
    holoMapGroup.add(dynamicMapContainer);

    holoPlayerMarker = new THREE.Mesh(
        new THREE.ConeGeometry(0.028, 0.075, 10).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    holoPlayerMarker.position.set(0, 0.035, 0);

    holoPlayerForward = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.008, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
    );
    holoPlayerForward.position.set(0, 0.028, -0.07);

    holoMapGroup.add(holoPlayerMarker, holoPlayerForward);
    camera.add(holoMapGroup);
}

function rebuildHoloMapGeometry() {
    if (!holoMapGroup) return;
    const container = holoMapGroup.getObjectByName('holo-dynamic-layout');
    if (!container) return;

    while (container.children.length > 0) {
        const child = container.children[0];
        container.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
    }
    holoGuardMarkers = [];
    holoMainObjMarkers = [];

    const spanCells = 19;
    const mapRadius = 0.41;
    const cellScale = (mapRadius * 2) / spanCells;
    const holoScale = cellScale / CELL_SIZE;

    const wallMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 });
    const roomMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 });
    const doorMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 });
    const lockerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });
    const exitMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.95 });
    const ventGrateHoloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
    const subVentDuctHoloMat = new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.85 });

    const wallGeo = new THREE.BoxGeometry(cellScale * 0.94, 0.048, cellScale * 0.94);
    const smallGeo = new THREE.BoxGeometry(cellScale * 0.72, 0.036, cellScale * 0.72);
    const exitGeo = new THREE.CylinderGeometry(cellScale * 0.48, cellScale * 0.55, 0.11, 14);

    container.userData = { spanCells, cellScale, mapRadius, holoScale };

    const layoutGroup = new THREE.Group();
    layoutGroup.name = 'holo-world-cells';
    container.add(layoutGroup);

    for (let gz = 0; gz < MAP_ROWS; gz++) {
        for (let gx = 0; gx < MAP_COLS; gx++) {
            const cell = FACILITY_MAP[gz][gx];
            const wx = gx * CELL_SIZE * holoScale;
            const wz = gz * CELL_SIZE * holoScale;

            if (cell === 1) {
                const m = new THREE.Mesh(wallGeo, wallMat);
                m.position.set(wx, 0.024, wz);
                layoutGroup.add(m);
            } else if (cell === 4) {
                const m = new THREE.Mesh(smallGeo, roomMat);
                m.position.set(wx, 0.018, wz);
                layoutGroup.add(m);
            } else if (cell === 5 || cell === 7) {
                const m = new THREE.Mesh(smallGeo, doorMat);
                m.position.set(wx, 0.026, wz);
                layoutGroup.add(m);
            } else if (cell === 6) {
                const m = new THREE.Mesh(smallGeo, lockerMat);
                m.position.set(wx, 0.032, wz);
                layoutGroup.add(m);
            } else if (cell === 9) {
                const m = new THREE.Mesh(exitGeo, exitMat);
                m.position.set(wx, 0.055, wz);
                layoutGroup.add(m);
            }
        }
    }

    for (let dIdx = 0; dIdx < VENT_NETWORK.ducts.length; dIdx++) {
        const duct = VENT_NETWORK.ducts[dIdx];
        for (let p = 0; p < duct.points.length - 1; p++) {
            const a = duct.points[p];
            const b = duct.points[p + 1];
            const ax = a.x * holoScale;
            const az = a.z * holoScale;
            const bx = b.x * holoScale;
            const bz = b.z * holoScale;
            const segLen = Math.hypot(bx - ax, bz - az);
            if (segLen > 0.001) {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(cellScale * 0.24, 0.01, segLen), subVentDuctHoloMat);
                bar.position.set((ax + bx) * 0.5, -0.01, (az + bz) * 0.5);
                bar.rotation.y = Math.atan2(bx - ax, bz - az);
                layoutGroup.add(bar);
            }
        }
    }

    for (let gIdx = 0; gIdx < VENT_NETWORK.grates.length; gIdx++) {
        const grate = VENT_NETWORK.grates[gIdx];
        const gm = new THREE.Mesh(new THREE.BoxGeometry(cellScale * 0.46, 0.026, cellScale * 0.46), ventGrateHoloMat);
        gm.position.set(grate.worldPos.x * holoScale, 0.004, grate.worldPos.z * holoScale);
        layoutGroup.add(gm);
    }

    const objMarkerGeo = new THREE.OctahedronGeometry(0.028, 0);
    for (let mIdx = 0; mIdx < MAIN_OBJECTIVE_NODES.length; mIdx++) {
        const node = MAIN_OBJECTIVE_NODES[mIdx];
        const om = new THREE.Mesh(objMarkerGeo, new THREE.MeshBasicMaterial({ color: getMainObjectiveMarkerColor(node) }));
        om.position.set(node.worldPos.x * holoScale, 0.05, node.worldPos.z * holoScale);
        layoutGroup.add(om);
        holoMainObjMarkers.push({ node, mesh: om });
    }

    const guardMarkerGeo = new THREE.ConeGeometry(0.022, 0.068, 8);
    for (let i = 0; i < guards.length; i++) {
        const gm = new THREE.Mesh(
            guardMarkerGeo,
            new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        layoutGroup.add(gm);
        holoGuardMarkers.push({ guard: guards[i], mesh: gm });
    }
}

function syncHoloMapBadge() {
    const btn = document.getElementById('hud-3dmap-btn');
    if (!btn) return;
    if (isRunModifierActive('SIGNAL_JAM')) {
        holoMapActive = false;
        if (holoMapGroup) holoMapGroup.visible = false;
        btn.disabled = true;
        btn.textContent = '[M] SIGNAL JAMMED';
        btn.className = 'w-full mt-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-fuchsia-500/35 text-[8px] font-mono-tech font-bold text-fuchsia-300 text-center uppercase tracking-wider cursor-not-allowed transition';
        return;
    }
    btn.disabled = false;
    btn.textContent = holoMapActive ? '[M] 3D HOLO MAP: ACTIVE' : '[M] 3D HOLO MAP: OFF';
    btn.className = holoMapActive
        ? 'w-full mt-1 px-1.5 py-0.5 rounded bg-emerald-950/90 hover:bg-emerald-900/90 border border-emerald-400/60 text-[8px] font-mono-tech font-bold text-emerald-300 text-center uppercase tracking-wider cursor-pointer transition'
        : 'w-full mt-1 px-1.5 py-0.5 rounded bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/35 text-[8px] font-mono-tech font-bold text-cyan-300 text-center uppercase tracking-wider cursor-pointer transition';
}

function updateHoloMap3D(dt) {
    if (!holoMapGroup) return;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    holoMapGroup.visible = holoMapActive && !cfg.realisticMode && gameState.phase === 'PLAYING' && !gameState.beingTakenDown && !gameState.liftAnimating && !lockpickState.active;
    if (!holoMapGroup.visible) return;

    const container = holoMapGroup.getObjectByName('holo-dynamic-layout');
    const layoutGroup = container ? container.getObjectByName('holo-world-cells') : null;
    if (!container || !layoutGroup) return;

    const holoScale = container.userData.holoScale || 0.016;
    const mapRadius = container.userData.mapRadius || 0.41;

    const px = camera.position.x * holoScale;
    const pz = camera.position.z * holoScale;
    layoutGroup.position.set(-px, 0, -pz);

    layoutGroup.children.forEach(child => {
        if (child === holoPlayerMarker) return;
        const relX = child.position.x - px;
        const relZ = child.position.z - pz;
        const inside = Math.abs(relX) <= mapRadius && Math.abs(relZ) <= mapRadius;
        child.visible = inside;
    });

    for (let mIdx = 0; mIdx < holoMainObjMarkers.length; mIdx++) {
        const entry = holoMainObjMarkers[mIdx];
        entry.mesh.rotation.y += dt * 3;
        entry.mesh.material.color.set(getMainObjectiveMarkerColor(entry.node));
    }

    for (let i = 0; i < holoGuardMarkers.length; i++) {
        const entry = holoGuardMarkers[i];
        const g = entry.guard;
        if (!g || !g.mesh || !g.mesh.group) {
            entry.mesh.visible = false;
            continue;
        }
        const gx = g.mesh.group.position.x * holoScale;
        const gz = g.mesh.group.position.z * holoScale;
        entry.mesh.position.set(gx, 0.045, gz);
        entry.mesh.rotation.y = -g.mesh.group.rotation.y;

        const relX = gx - px;
        const relZ = gz - pz;
        entry.mesh.visible = Math.abs(relX) <= mapRadius && Math.abs(relZ) <= mapRadius;

        if (g.knockdownTimer > 0) entry.mesh.material.color.setHex(0x64748b);
        else if (g.stunTimer > 0) entry.mesh.material.color.setHex(0x38bdf8);
        else if (g.state === 'DETAINING') entry.mesh.material.color.setHex(0xfbbf24);
        else if (g.state === 'COMBAT') entry.mesh.material.color.setHex(0xef4444);
        else entry.mesh.material.color.setHex(0xf97316);
    }

    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.025;
    holoMapGroup.scale.set(pulse, 1, pulse);
}

function toggleHoloMap3D() {
    if (gameState.phase !== 'PLAYING' || lockpickState.active || gameState.beingTakenDown || gameState.liftAnimating) return;
    if ((GAMEMODE_CONFIGS[selectedGamemode] || {}).realisticMode) return;
    if (isRunModifierActive('SIGNAL_JAM')) {
        showPickupToast('SIGNAL JAMMED', 'Tactical maps are unavailable for this run');
        return;
    }
    holoMapActive = !holoMapActive;
    sound.playHoloToggle(holoMapActive);
    syncHoloMapBadge();
    showPickupToast(
        holoMapActive ? '3D HOLOGRAPHIC MAP ONLINE' : '3D HOLOGRAPHIC MAP CLOSED',
        holoMapActive ? 'Shows main objectives, sub-vents & lift — press [M] to stow' : 'Normal tactical view restored'
    );
}
