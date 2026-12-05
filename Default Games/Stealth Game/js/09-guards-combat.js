// ============================================================================
// 9. ARTICULATED GUARD RIG, SURRENDER, STUN PISTOL & BOSS 173
// ============================================================================
const GUARD_THOUGHT_LINES = {
    PATROL: [
        '"Keep eyes sharp along the corridor."',
        '"Another quiet shift in the sector."',
        '"Did a ventilation grate rattle?"'
    ],
    SUSPICIOUS: [
        '"Hold on... I heard something move."',
        '"Checking that sound right now."',
        '"Stay frosty — something feels off."'
    ],
    INVESTIGATE_DECOY: [
        '"Acoustic ping! Investigating source!"',
        '"Sound relay triggered — moving in!"',
        '"Checking noise disturbance now."'
    ],
    STUNNED: [
        '"Argh! High-voltage shock — systems locked!"',
        '"Taser arc hit! Can\'t move—!"'
    ],
    DETAINING: [
        '"Freeze! Hands where I can see them!"',
        '"Target cornered! Surrender [G] or take the hit!"'
    ],
    COMBAT: [
        '"Intruder spotted! Open fire!"',
        '"Contact! Engaging fugitive now!"',
        '"Security alert! Target in sight!"'
    ],
    KNOCKED_OUT: [
        '"...ugh... lights out..."',
        '"...down hard..."'
    ]
};

function createArticulatedGuardMesh(isBoss = false) {
    const group = new THREE.Group();

    const armorMat = new THREE.MeshStandardMaterial({
        color: isBoss ? 0x27272a : 0x1e293b,
        roughness: 0.4,
        metalness: 0.78
    });
    const undersuitMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.7,
        metalness: 0.35
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.9 });

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.3), undersuitMat);
    pelvis.position.y = 0.92;
    group.add(pelvis);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 1.03, 0);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.34), armorMat);
    chest.position.y = 0.31;

    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.36), armorMat);
    shoulderL.position.set(-0.36, 0.52, 0);
    const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.36), armorMat);
    shoulderR.position.set(0.36, 0.52, 0);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.68, 0);
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.38), armorMat);
    helmet.position.y = 0.16;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), visorMat);
    visor.position.set(0, 0.17, 0.18);
    headPivot.add(helmet, visor);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.37, 0.5, 0);
    const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.16), undersuitMat);
    leftArmMesh.position.y = -0.24;
    leftArmPivot.add(leftArmMesh);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.37, 0.5, 0);
    const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.56, 0.16), undersuitMat);
    rightArmMesh.position.y = -0.24;

    const rifleGroup = new THREE.Group();
    rifleGroup.position.set(0, -0.44, 0.12);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.56), gunMat);
    receiver.position.z = 0.16;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8).rotateX(Math.PI / 2), gunMat);
    barrel.position.set(0, 0.02, 0.52);
    const muzzleFlash = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    muzzleFlash.position.set(0, 0.02, 0.72);
    muzzleFlash.visible = false;
    rifleGroup.add(receiver, barrel);
    muzzleFlash.position.set(0, -0.42, 0.84);
    rightArmPivot.add(muzzleFlash);
    const pistolGroup = new THREE.Group();
    const pistolBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.29), gunMat);
    pistolBody.position.set(0, -0.42, 0.37);
    pistolGroup.add(pistolBody);
    const minigunGroup = new THREE.Group();
    const miniBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.19, 0.3), gunMat);
    miniBody.position.set(0, -0.42, 0.23);
    minigunGroup.add(miniBody);
    for (let i = 0; i < 3; i++) {
        const barrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 6).rotateX(Math.PI / 2), gunMat);
        const angle = i * Math.PI * 2 / 3;
        barrelMesh.position.set(Math.cos(angle) * 0.065, -0.42 + Math.sin(angle) * 0.065, 0.59);
        minigunGroup.add(barrelMesh);
    }
    pistolGroup.visible = false; minigunGroup.visible = false;
    rightArmPivot.add(rightArmMesh, rifleGroup, pistolGroup, minigunGroup);

    torsoPivot.add(chest, shoulderL, shoulderR, headPivot, leftArmPivot, rightArmPivot);
    group.add(torsoPivot);

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.14, 0.84, 0);
    const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.2), undersuitMat);
    leftLegMesh.position.y = -0.42;
    leftLegPivot.add(leftLegMesh);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.14, 0.84, 0);
    const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.2), undersuitMat);
    rightLegMesh.position.y = -0.42;
    rightLegPivot.add(rightLegMesh);

    group.add(leftLegPivot, rightLegPivot);

    const stunArcMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 1),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.85 })
    );
    stunArcMesh.position.y = 1.25;
    stunArcMesh.visible = false;
    group.add(stunArcMesh);

    const alertSprite = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true })
    );
    alertSprite.position.y = 2.35;
    group.add(alertSprite);

    return {
        group,
        torsoPivot,
        headPivot,
        leftArmPivot,
        rightArmPivot,
        leftLegPivot,
        rightLegPivot,
        visor,
        muzzleFlash,
        weaponMeshes: { pistol: pistolGroup, assault: rifleGroup, minigun: minigunGroup },
        stunArcMesh,
        alertSprite,
        walkPhase: Math.random() * Math.PI * 2
    };
}

function animateArticulatedGuard(guard, dt, speedRatio) {
    const rig = guard.mesh;
    if (!rig) return;

    if (guard.knockdownTimer > 0) {
        rig.group.rotation.x = THREE.MathUtils.lerp(rig.group.rotation.x, -Math.PI / 2, dt * 10);
        rig.group.position.y = THREE.MathUtils.lerp(rig.group.position.y, 0.18, dt * 10);
        rig.muzzleFlash.visible = false;
        rig.stunArcMesh.visible = false;
        return;
    }

    rig.group.rotation.x = THREE.MathUtils.lerp(rig.group.rotation.x, 0, dt * 10);
    rig.group.position.y = THREE.MathUtils.lerp(rig.group.position.y, 0, dt * 10);

    rig.stunArcMesh.visible = guard.stunTimer > 0;
    if (guard.stunTimer > 0) {
        rig.stunArcMesh.rotation.y += dt * 12;
        rig.stunArcMesh.rotation.x += dt * 8;
        rig.torsoPivot.rotation.z = Math.sin(performance.now() * 0.045) * 0.14;
        rig.muzzleFlash.visible = false;
        return;
    }

    rig.torsoPivot.rotation.z = THREE.MathUtils.lerp(rig.torsoPivot.rotation.z, 0, dt * 10);

    if (speedRatio > 0.05) {
        rig.walkPhase += dt * (guard.state === 'COMBAT' ? 13.5 : 8.5) * Math.min(1.5, speedRatio);
    } else {
        rig.walkPhase = THREE.MathUtils.lerp(rig.walkPhase, 0, dt * 6);
    }

    const swing = Math.sin(rig.walkPhase) * (speedRatio > 0.05 ? 0.62 : 0);
    rig.leftLegPivot.rotation.x = swing;
    rig.rightLegPivot.rotation.x = -swing;
    rig.leftArmPivot.rotation.x = -swing * 0.65;

    rig.group.position.y = Math.abs(Math.cos(rig.walkPhase)) * (speedRatio > 0.05 ? 0.055 : 0);

    if (guard.state === 'COMBAT') {
        rig.rightArmPivot.rotation.x = -Math.PI * 0.44 + Math.sin(rig.walkPhase * 0.5) * 0.08;
        rig.torsoPivot.rotation.y = 0.18;
    } else if (guard.state === 'DETAINING') {
        rig.rightArmPivot.rotation.x = -Math.PI * 0.35;
        rig.torsoPivot.rotation.y = 0.12;
    } else {
        rig.rightArmPivot.rotation.x = swing * 0.55;
        rig.torsoPivot.rotation.y = THREE.MathUtils.lerp(rig.torsoPivot.rotation.y, 0, dt * 8);
    }
}

function setGuardThought(guard, stateKey, customLine = null) {
    if (!guard) return;
    const pool = GUARD_THOUGHT_LINES[stateKey] || GUARD_THOUGHT_LINES.PATROL;
    const line = customLine || pool[Math.floor(Math.random() * pool.length)];
    guard.thoughtText = line;
    guard.thoughtState = stateKey;

    gameState.activeThoughtGuardId = guard.id;
    gameState.activeThoughtText = line;
    gameState.activeThoughtTag = `${guard.callsign} // ${stateKey}`;

    const speakerEl = document.getElementById('guard-comms-speaker');
    const textEl = document.getElementById('guard-comms-text');
    const stateEl = document.getElementById('guard-comms-state');
    if (speakerEl) speakerEl.textContent = `${guard.callsign}:`;
    if (textEl) textEl.textContent = line;
    if (stateEl) {
        stateEl.textContent = stateKey;
        stateEl.className = stateKey === 'COMBAT'
            ? 'text-red-400 font-bold'
            : (stateKey === 'DETAINING' || stateKey === 'STUNNED' || stateKey === 'SUSPICIOUS' || stateKey === 'INVESTIGATE_DECOY')
                ? 'text-amber-300 font-bold'
                : 'text-cyan-300';
    }
}

function spawnGuards() {
    guards = [];
    droppedWeapons = [];
    if (isSewersLevel) return;
    GUARD_PATROLS.forEach((route, idx) => {
        const startWorld = gridToWorld(route[0].gx, route[0].gz);
        const rig = createArticulatedGuardMesh(false);
        rig.weaponMeshes.pistol.visible = gameState.enemyWeapon === 'PISTOL';
        rig.weaponMeshes.assault.visible = gameState.enemyWeapon === 'ASSAULT_RIFLE';
        rig.weaponMeshes.minigun.visible = gameState.enemyWeapon === 'MINIGUN';
        rig.group.position.set(startWorld.x, 0, startWorld.z);
        levelGroup.add(rig.group);

        const callsign = `PATROL-0${idx + 1}`;
        const initialLine = GUARD_THOUGHT_LINES.PATROL[idx % GUARD_THOUGHT_LINES.PATROL.length];
        guards.push({
            id: idx,
            callsign,
            route,
            routeIndex: 1 % route.length,
            mesh: rig,
            state: 'PATROL',
            suspicion: 0,
            investigateTarget: null,
            lastKnownPlayerPos: null,
            patrolWaitTimer: 0,
            fireCooldown: 0,
            shotsFired: 0,
            lastShotSoundAt: -Infinity,
            muzzleFlashTimer: 0,
            stunTimer: 0,
            knockdownTimer: 0,
            weaponDropped: false,
            thoughtText: initialLine,
            thoughtState: 'PATROL',
            thoughtCooldown: 2 + idx * 1.4
        });
    });

    if (guards.length > 0) {
        setGuardThought(guards[0], 'PATROL');
    }
}

function spawnBoss173() {
    bossEntity = null;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    if (isSewersLevel || !cfg.boss173) return;

    const spawnCell = GUARD_PATROLS.length > 0
        ? GUARD_PATROLS[GUARD_PATROLS.length - 1][0]
        : { gx: MAP_COLS - 3, gz: MAP_ROWS - 3 };
    const worldPos = gridToWorld(spawnCell.gx, spawnCell.gz);

    const group = new THREE.Group();
    group.position.set(worldPos.x, 0, worldPos.z);

    const bodyMat = new THREE.MeshStandardMaterial({
        map: bossTexture || sharedTextures.bossFallbackTex,
        roughness: 0.45,
        metalness: 0.25
    });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5, metalness: 0.4 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.35, 12), bodyMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), bodyMat);
    head.scale.set(0.9, 1.15, 0.95);
    head.position.y = 2.12;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), accentMat);
    armL.position.set(-0.52, 1.2, 0.12);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), accentMat);
    armR.position.set(0.52, 1.2, 0.12);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.24), bodyMat);
    legL.position.set(-0.2, 0.325, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.24), bodyMat);
    legR.position.set(0.2, 0.325, 0);

    group.add(torso, head, armL, armR, legL, legR);
    levelGroup.add(group);

    bossEntity = {
        group,
        pos: group.position,
        moveCooldown: 0,
        attackCooldown: 0,
        isObserved: false
    };
}

function spawnDroppedWeapon(pos) {
    const grp = new THREE.Group();
    grp.position.set(pos.x, 0.12, pos.z);
    grp.rotation.y = Math.random() * Math.PI * 2;

    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.9 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.64), gunMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8).rotateX(Math.PI / 2), gunMat);
    barrel.position.set(0, 0.02, 0.45);
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    beacon.position.set(0, 0.42, 0);

    grp.add(body, barrel, beacon);
    levelGroup.add(grp);

    droppedWeapons.push({
        worldPos: new THREE.Vector3(pos.x, 0.2, pos.z),
        mesh: grp,
        beacon,
        collected: false
    });
}

function syncStunPistolUI() {
    const badge = document.getElementById('stun-ammo-badge');
    const pipsWrap = document.getElementById('stun-ammo-pips');
    if (badge) {
        badge.textContent = `${gameState.stunAmmo}/${gameState.maxStunAmmo}`;
        badge.className = gameState.stunAmmo > 0
            ? 'text-[10px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-400/50 shrink-0'
            : 'text-[10px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-700 shrink-0';
    }
    if (pipsWrap) {
        const children = pipsWrap.children;
        for (let i = 0; i < children.length; i++) {
            children[i].className = i < gameState.stunAmmo
                ? 'flex-1 h-1.5 rounded-sm bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                : 'flex-1 h-1.5 rounded-sm bg-slate-800 border border-slate-700';
        }
    }
}

function fireStunPistol() {
    if (gameState.phase !== 'PLAYING' || gameState.activeLocker !== null || gameState.inVent || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) return;
    if (gameState.stunAmmo <= 0 || gameState.stunCooldown > 0) {
        if (gameState.stunAmmo <= 0) {
            showPickupToast('STUN PISTOL EMPTY', 'Knock out or disarm a guard to loot stun charges');
        }
        return;
    }

    gameState.stunAmmo--;
    gameState.stunCooldown = 0.55;
    sound.playStunShot();
    syncStunPistolUI();

    const origin = camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    let bestGuard = null;
    let bestDist = 18.0;

    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        if (g.knockdownTimer > 0) continue;
        const gCenter = g.mesh.group.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        const toGuard = gCenter.clone().sub(origin);
        const proj = toGuard.dot(dir);
        if (proj > 0.2 && proj < bestDist) {
            const closestPt = origin.clone().addScaledVector(dir, proj);
            const perpDist = closestPt.distanceTo(gCenter);
            if (perpDist <= 0.95 && hasLineOfSight(origin, gCenter)) {
                bestDist = proj;
                bestGuard = g;
            }
        }
    }

    const endPt = bestGuard
        ? bestGuard.mesh.group.position.clone().add(new THREE.Vector3(0, 1.2, 0))
        : origin.clone().addScaledVector(dir, 14.0);

    spawnTracer(origin.clone().add(new THREE.Vector3(0, -0.15, 0)), endPt, 0x38bdf8);

    if (bestGuard) {
        bestGuard.stunTimer = 5.0;
        bestGuard.state = 'STUNNED';
        bestGuard.fireCooldown = 1.2;
        sound.playStunArcHit();
        spawnFxBurst(endPt, 0x38bdf8, 10);
        setGuardThought(bestGuard, 'STUNNED');
        showPickupToast('TARGET STUNNED (5s)', `${bestGuard.callsign} locked down — approach & press [E] for takedown!`);
    } else {
        showPickupToast('STUN BOLT FIRED', `${gameState.stunAmmo}/${gameState.maxStunAmmo} charges remaining`);
    }
}

function executeGuardTakedown(guard) {
    if (!guard || guard.knockdownTimer > 0) return;

    const targetPos = guard.mesh.group.position.clone();
    gameState.playerTakedownAnimTimer = gameState.playerTakedownAnimDuration;
    gameState.playerTakedownTargetPos = targetPos.clone();
    gameState.shakeIntensity = 0.28;

    guard.knockdownTimer = 99999;
    guard.stunTimer = 0;
    guard.state = 'KNOCKED_OUT';
    guard.suspicion = 0;
    guard.mesh.muzzleFlash.visible = false;
    gameState.takedownsCount++;
    advanceOptionalObjective('tactical_edge_op', 1);

    if (!guard.weaponDropped) {
        guard.weaponDropped = true;
        spawnDroppedWeapon(targetPos);
    }

    if (gameState.surrenderGuard === guard) {
        exitSurrenderState(false);
    }

    sound.playTakedownImpact();
    spawnFxBurst(targetPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xef4444, 14);
    setGuardThought(guard, 'KNOCKED_OUT');
    showPickupToast('STEALTH TAKEDOWN', `${guard.callsign} neutralized — loot dropped stun rifle & charges!`);
}

// ============================================================================
// 9B. SURRENDER MECHANIC ([G]) & TAKEDOWN YIELD PROMPT
// ============================================================================
function updateSurrenderAndYieldBanner() {
    const banner = document.getElementById('takedown-banner');
    const tagEl = document.getElementById('takedown-banner-tag');
    const subEl = document.getElementById('takedown-banner-sub');
    const btnEl = document.getElementById('banner-surrender-btn');
    if (!banner || !tagEl || !subEl) return;

    if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating || lockpickState.active) {
        banner.style.opacity = '0';
        return;
    }

    if (gameState.surrendered) {
        banner.style.opacity = '1';
        tagEl.textContent = 'SURRENDERED // HANDS RAISED';
        tagEl.className = 'text-[10px] font-mono-tech font-bold uppercase tracking-widest text-amber-300';
        subEl.textContent = `HOLDING POSITION (${gameState.surrenderTimer.toFixed(1)}s) — PRESS [G] AGAIN TO RISE`;
        if (btnEl) btnEl.textContent = '[G] RISE & MOVE';
        return;
    }

    if (gameState.takedownYieldWindow && gameState.pendingTakedownGuard) {
        banner.style.opacity = '1';
        tagEl.textContent = 'CLOSE-QUARTERS INTERCEPT';
        tagEl.className = 'text-[10px] font-mono-tech font-bold uppercase tracking-widest text-rose-400';
        subEl.textContent = `PRESS [G] TO SURRENDER OR STAND DOWN BEFORE ${gameState.pendingTakedownGuard.callsign} TAKES YOU DOWN!`;
        if (btnEl) btnEl.textContent = '[G] SURRENDER NOW';
        return;
    }

    banner.style.opacity = '0';
}

function enterSurrenderState(fromYieldWindow = false) {
    if (gameState.phase !== 'PLAYING' || gameState.surrendered || gameState.beingTakenDown || gameState.inVent || gameState.activeLocker !== null || lockpickState.active) {
        return;
    }

    gameState.surrendered = true;
    gameState.surrenderTimer = gameState.surrenderDuration;
    gameState.isSprinting = false;
    gameState.isCrouching = false;
    gameState.takedownYieldWindow = false;
    gameState.pendingTakedownGuard = null;
    gameState.surrendersCount++;
    advanceOptionalObjective('tactical_edge_op', 1);

    let closestGuard = null;
    let bestDist = 14.0;
    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        if (g.knockdownTimer > 0 || g.stunTimer > 0) continue;
        const d = g.mesh.group.position.distanceTo(camera.position);
        if (d < bestDist) {
            bestDist = d;
            closestGuard = g;
        }
    }
    gameState.surrenderGuard = closestGuard;
    gameState.surrenderDetainPending = gameState.raidActive && gameState.hp <= 35 && !!closestGuard;
    if (closestGuard) {
        closestGuard.state = 'DETAINING';
        closestGuard.fireCooldown = 1.6;
        setGuardThought(closestGuard, 'DETAINING', '"Fugitive surrendered! Stand guard — don\'t fire unless they move!"');
    }

    sound.playSurrenderChime();
    showPickupToast('SURRENDERED [G]', `Hands raised for ${gameState.surrenderDuration.toFixed(1)}s — guards hold fire while compliant`);
    updateSurrenderAndYieldBanner();
    void fromYieldWindow;
}

function exitSurrenderState(showNotice = true) {
    if (!gameState.surrendered) return;
    gameState.surrendered = false;
    gameState.surrenderTimer = 0;
    gameState.surrenderDetainPending = false;
    if (gameState.surrenderGuard && gameState.surrenderGuard.state === 'DETAINING') {
        gameState.surrenderGuard.state = gameState.raidActive ? 'COMBAT' : 'PATROL';
    }
    gameState.surrenderGuard = null;
    if (showNotice) {
        showPickupToast('SURRENDER RELEASED', 'Mobile again — watch guard sightlines');
    }
    updateSurrenderAndYieldBanner();
}

function toggleSurrenderAction() {
    if (gameState.surrendered) {
        exitSurrenderState(true);
    } else {
        enterSurrenderState(gameState.takedownYieldWindow);
    }
}

function arrestPlayerInCellblock() {
    if (!PRISON_CELL_DATA || gameState.phase !== 'PLAYING') return;
    gameState.phase = 'DETENTION';
    gameState.surrendered = false;
    gameState.surrenderTimer = 0;
    gameState.surrenderDetainPending = false;
    gameState.surrenderGuard = null;
    gameState.isSprinting = false;
    gameState.raidActive = false;
    gameState.raidTimer = 0;
    sound.setRaidAlarm(false);
    safeExitPointerLock();
    document.getElementById('hud').classList.add('hidden');
    const screen = document.getElementById('death-screen');
    const title = document.getElementById('death-title');
    const subtitle = document.getElementById('death-subtitle');
    screen.style.background = 'radial-gradient(ellipse at center, rgba(8,47,73,.97), rgba(2,6,23,.99))';
    screen.style.pointerEvents = 'auto'; screen.style.opacity = '1';
    screen.querySelectorAll('.w-full.h-px').forEach(line => { line.style.backgroundImage = 'linear-gradient(to right, transparent, #22d3ee, transparent)'; });
    title.classList.remove('you-died-text'); title.classList.add('you-surrendered-text'); title.textContent = 'YOU SURRENDERED';
    subtitle.textContent = 'ARRESTED // HIGH-SECURITY SOLITARY CONFINEMENT';
    setTimeout(() => {
        if (gameState.phase !== 'DETENTION') return;
        const solitary = SOLITARY_CELL_DATA;
        const cell = solitary || PRISON_CELL_DATA.cellInterior;
        const door = solitary?.door || doors.find(d => d.isCellDoor && !d.isSolitaryCell);
        if (solitary) { solitary.locked = true; solitary.escaped = false; }
        else { PRISON_CELL_DATA.unlocked = false; PRISON_CELL_DATA.escaped = false; }
        if (door) {
            door.isOpen = false; door.openProgress = 0; door.pivot.rotation.y = 0;
            if (door.doorCollider) door.doorCollider.active = true;
            if (door.lockIndicator) door.lockIndicator.material.color.setHex(0xf59e0b);
        }
        gameState.cellDoorAnimTimer = 0;
        gameState.hp = Math.max(gameState.hp, 35);
        guards.forEach(g => { g.state = 'PATROL'; g.suspicion = 0; g.lastKnownPlayerPos = null; g.investigateTarget = null; });
        const pos = gridToWorld(cell.gx, cell.gz);
        const dx = solitary ? solitary.dx : (PRISON_CELL_DATA.doorCell.gx - cell.gx);
        const dz = solitary ? solitary.dz : (PRISON_CELL_DATA.doorCell.gz - cell.gz);
        camera.position.set(pos.x - dx * 0.72, 1.72, pos.z - dz * 0.72);
        gameState.yaw = Math.atan2(-dx, -dz); gameState.pitch = 0;
        camera.rotation.set(0, gameState.yaw, 0);
        screen.style.opacity = '0'; screen.style.pointerEvents = 'none';
        screen.style.background = '';
        screen.querySelectorAll('.w-full.h-px').forEach(line => { line.style.backgroundImage = ''; });
        title.classList.remove('you-surrendered-text', 'you-died-text'); title.textContent = 'YOU DIED';
        subtitle.textContent = 'Neural Link Severed // Reinitializing Clone...';
        document.getElementById('hud').classList.remove('hidden');
        gameState.phase = 'PLAYING';
        showPickupToast('SOLITARY CONFINEMENT', 'The reinforced five-pin cell lock is harder to pick.');
        updateHUD(); requestGamePointerLock();
    }, 2100);
}

function updateSurrenderState(dt) {
    if (!gameState.surrendered) return;

    gameState.surrenderTimer -= dt;
    gameState.noiseLevel = Math.max(0, gameState.noiseLevel - dt * 40);
    gameState.stamina = Math.min(gameState.maxStamina, gameState.stamina + 22 * dt);

    const targetCamY = 1.84 + Math.sin(performance.now() * 0.005) * 0.015;
    gameState.cameraHeight = THREE.MathUtils.lerp(gameState.cameraHeight, targetCamY, dt * 10);
    camera.position.y = gameState.cameraHeight;

    if (gameState.surrenderGuard && gameState.surrenderGuard.knockdownTimer <= 0 && gameState.surrenderGuard.stunTimer <= 0) {
        const gPos = gameState.surrenderGuard.mesh.group.position;
        const dx = camera.position.x - gPos.x;
        const dz = camera.position.z - gPos.z;
        gameState.surrenderGuard.mesh.group.rotation.y = Math.atan2(dx, dz);
        gameState.surrenderGuard.state = 'DETAINING';
    }

    if (gameState.surrenderTimer <= 0) {
        if (gameState.surrenderDetainPending) {
            arrestPlayerInCellblock();
            return;
        }
        gameState.surrendered = false;
        gameState.surrenderTimer = 0;
        if (gameState.surrenderGuard && gameState.surrenderGuard.state === 'DETAINING') {
            gameState.surrenderGuard.state = gameState.raidActive ? 'COMBAT' : 'PATROL';
        }
        gameState.surrenderGuard = null;
        showPickupToast('SURRENDER WINDOW ENDED', 'Move carefully — security resuming normal posture');
    }
}

function triggerEnemyTakedownSequence(attackerGuard, reasonText = 'TAKEN DOWN BY SECURITY') {
    if (gameState.beingTakenDown || gameState.phase !== 'PLAYING' || gameState.liftAnimating) return;

    if (gameState.surrendered) return;

    if (levelObjectivesState.shieldCharges > 0) {
        levelObjectivesState.shieldCharges--;
        gameState.hp = Math.max(15, gameState.hp);
        gameState.shakeIntensity = 0.25;
        if (attackerGuard) {
            attackerGuard.stunTimer = 2.0;
            attackerGuard.fireCooldown = 1.4;
        }
        renderObjectivesHUD();
        updateHUD();
        showPickupToast('TACTICAL SHIELD ABSORBED HIT', '1-Hit Shield buffer consumed — keep moving!');
        return;
    }

    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    if (!cfg.oneHit && gameState.hp > 35 && !gameState.takedownYieldWindow && attackerGuard) {
        gameState.takedownYieldWindow = true;
        gameState.pendingTakedownGuard = attackerGuard;
        gameState.pendingTakedownReason = reasonText;
        gameState.hp = Math.max(10, gameState.hp - 25);
        attackerGuard.fireCooldown = 1.25;
        gameState.shakeIntensity = 0.32;
        sound.playPlayerHit();
        updateSurrenderAndYieldBanner();
        updateHUD();
        return;
    }

    if (gameState.activeLocker !== null) {
        exitLockerImmediate();
    }
    if (gameState.inVent) {
        gameState.inVent = false;
        gameState.activeVentGrateId = null;
        gameState.activeVentDuctId = null;
        gameState.ventTransitionMode = null;
    }

    gameState.takedownYieldWindow = false;
    gameState.pendingTakedownGuard = null;
    updateSurrenderAndYieldBanner();

    gameState.beingTakenDown = true;
    gameState.takedownAnimTimer = gameState.takedownAnimDuration;
    gameState.takedownAttackerGuard = attackerGuard || null;
    gameState.takedownReason = reasonText;
    startCutscene('DETAINED', 'SECURITY CONTAINMENT // DETAINED');
    gameState.takedownStartPos.copy(camera.position);
    gameState.takedownFloorPos.set(camera.position.x, 0.34, camera.position.z);
    gameState.takedownStartYaw = gameState.yaw;
    gameState.hp = 0;

    if (attackerGuard && attackerGuard.mesh && attackerGuard.mesh.group) {
        const gPos = attackerGuard.mesh.group.position;
        const dirToPlayer = new THREE.Vector3().subVectors(camera.position, gPos);
        dirToPlayer.y = 0;
        if (dirToPlayer.lengthSq() > 0.001) {
            dirToPlayer.normalize();
            gPos.copy(camera.position).addScaledVector(dirToPlayer, -0.85);
            gPos.y = 0;
            attackerGuard.mesh.group.rotation.y = Math.atan2(dirToPlayer.x, dirToPlayer.z);
        }
        attackerGuard.state = 'COMBAT';
        setGuardThought(attackerGuard, 'COMBAT', '"Target neutralized! Takedown complete!"');
    }

    sound.playEnemyTakedownSequence();
    const flashEl = document.getElementById('takedown-flash-overlay');
    if (flashEl) flashEl.style.opacity = '0.92';
    updateHUD();
}

function updateEnemyTakedownSequence(dt) {
    if (!gameState.beingTakenDown) return;

    gameState.takedownAnimTimer -= dt;
    const elapsed = gameState.takedownAnimDuration - Math.max(0, gameState.takedownAnimTimer);
    const t = Math.min(1, elapsed / gameState.takedownAnimDuration);

    const flashEl = document.getElementById('takedown-flash-overlay');
    if (flashEl) {
        const pulse = Math.abs(Math.sin(elapsed * 14)) * 0.45 + 0.45;
        flashEl.style.opacity = String(Math.min(0.95, pulse * (1 - t * 0.35)));
    }

    if (gameState.takedownAttackerGuard && gameState.takedownAttackerGuard.mesh) {
        const rig = gameState.takedownAttackerGuard.mesh;
        rig.rightArmPivot.rotation.x = -Math.PI * 0.65 + Math.sin(elapsed * 18) * 0.45;
        rig.torsoPivot.rotation.x = 0.25 + Math.sin(elapsed * 12) * 0.12;
    }

    const dropEase = t < 0.55 ? (t / 0.55) * (t / 0.55) : 1;
    camera.position.x = THREE.MathUtils.lerp(gameState.takedownStartPos.x, gameState.takedownFloorPos.x, dropEase);
    camera.position.z = THREE.MathUtils.lerp(gameState.takedownStartPos.z, gameState.takedownFloorPos.z, dropEase);
    camera.position.y = THREE.MathUtils.lerp(gameState.takedownStartPos.y, gameState.takedownFloorPos.y, dropEase);

    const struggleRoll = Math.sin(elapsed * 19) * 0.22 * (1 - t * 0.7);
    const strugglePitch = THREE.MathUtils.lerp(gameState.pitch, -0.48, Math.min(1, t * 1.4)) + Math.cos(elapsed * 15) * 0.08 * (1 - t);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = gameState.takedownStartYaw + Math.sin(elapsed * 9) * 0.18 * (1 - t);
    camera.rotation.x = strugglePitch;
    camera.rotation.z = struggleRoll;

    if (gameState.takedownAnimTimer <= 0) {
        if (flashEl) flashEl.style.opacity = '0';
        camera.rotation.z = 0;
        gameState.beingTakenDown = false;
        triggerPlayerDeath(gameState.takedownReason);
    }
}
