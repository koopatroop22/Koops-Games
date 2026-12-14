// ============================================================================
// 10. PLAYER STATE RESET, LOCKER TRANSITIONS & LIFT ANIMATION
// ============================================================================
function computeLiftArrivalSpawn() {
    if (!exitPosition) {
        return {
            pos: gridToWorld(PLAYER_START.gx, PLAYER_START.gz),
            yaw: 0
        };
    }

    const spawnPos = new THREE.Vector3(exitPosition.x, 1.72, exitPosition.z + 0.65);
    const doorOutDir = new THREE.Vector3(0, 0, -1);

    const liftGx = Math.round(exitPosition.x / CELL_SIZE);
    const liftGz = Math.round(exitPosition.z / CELL_SIZE);
    const cardinals = [
        { dx: 0, dz: -1, yaw: 0 },
        { dx: 1, dz: 0, yaw: -Math.PI / 2 },
        { dx: 0, dz: 1, yaw: Math.PI },
        { dx: -1, dz: 0, yaw: Math.PI / 2 }
    ];

    for (const c of cardinals) {
        const nx = liftGx + c.dx;
        const nz = liftGz + c.dz;
        if (nz >= 0 && nz < MAP_ROWS && nx >= 0 && nx < MAP_COLS) {
            const val = FACILITY_MAP[nz][nx];
            if (val === 0 || val === 4 || val === 5) {
                doorOutDir.set(c.dx, 0, c.dz).normalize();
                spawnPos.set(
                    exitPosition.x - doorOutDir.x * 0.55,
                    1.72,
                    exitPosition.z - doorOutDir.z * 0.55
                );
                return {
                    pos: spawnPos,
                    yaw: Math.atan2(-doorOutDir.x, -doorOutDir.z)
                };
            }
        }
    }

    return {
        pos: spawnPos,
        yaw: Math.atan2(-doorOutDir.x, -doorOutDir.z)
    };
}

function resetPlayerState() {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const startHp = cfg.oneHit ? 1 : 100;
    sewerOxygen = SEWER_OXYGEN_MAX;
    sewerAirDamageTimer = 0;
    sewerWasSubmerged = false;
    sewerEntryAnimationTimer = 0;
    const useLiftArrival = Boolean(pendingLiftArrivalTransition);
    pendingLiftArrivalTransition = false;
    gameState.subfloorIndex = 0;
    gameState.floorElevation = 0;

    const startWorld = gridToWorld(PLAYER_START.gx, PLAYER_START.gz);
    const liftSpawn = useLiftArrival ? computeLiftArrivalSpawn() : null;

    if (useLiftArrival && liftSpawn) {
        camera.position.copy(liftSpawn.pos);
        gameState.yaw = liftSpawn.yaw;
        gameState.pitch = 0;
        gameState.arrivedViaLift = true;
        gameState.arrivalLiftOpening = true;
        gameState.arrivalLiftTimer = gameState.arrivalLiftDuration;
        gameState.spawnAnimTimer = 0;
    } else {
        camera.position.set(startWorld.x, 1.72, startWorld.z);
        gameState.yaw = isSewersLevel ? (SEWER_DATA?.startYaw ?? Math.PI) : 0;
        gameState.pitch = 0;
        gameState.arrivedViaLift = false;
        gameState.arrivalLiftOpening = false;
        gameState.arrivalLiftTimer = 0;
        gameState.spawnAnimTimer = gameState.spawnAnimDuration;
    }

    if (isCoopRoomActive() && coopCurrentUid === coopRoomSnapshot.guestUid) {
        camera.position.x += 1.15;
    }

    camera.rotation.order = 'YXZ';
    camera.rotation.set(gameState.pitch, gameState.yaw, 0);

    gameState.hp = startHp;
    gameState.maxHp = startHp;
    gameState.stamina = 100;
    gameState.maxStamina = 100;
    gameState.staminaExhausted = false;
    gameState.isCrouching = false;
    gameState.isSprinting = false;
    gameState.touchSwimUp = false;
    gameState.touchSwimDown = false;
    gameState.flashlightOn = cfg.flashlightDefault || isRunModifierActive('TOTAL_BLACKOUT');
    gameState.cameraHeight = 1.72;
    gameState.noiseLevel = 0;
    gameState.maxDetection = 0;
    gameState.damageTaken = 0;
    gameState.raidActive = cfg.permRaid;
    gameState.raidTimer = cfg.permRaid ? 999 : 0;
    gameState.decoysAvailable = 3;
    gameState.maxDecoys = 3;
    gameState.decoyRechargeTimer = 0;
    gameState.stunAmmo = 0;
    gameState.stunCooldown = 0;
    gameState.cloakTimer = 0;
    gameState.radarBoost = false;
    gameState.elapsedTime = 0;
    gameState.raidsTriggered = 0;
    gameState.decoysThrown = 0;
    gameState.itemsCollected = 0;
    gameState.takedownsCount = 0;
    gameState.surrendersCount = 0;
    gameState.stepTimer = 0;
    gameState.heartbeatTimer = 0;
    gameState.shakeIntensity = 0;
    gameState.cellDoorAnimTimer = 0;
    gameState.liftAnimating = false;
    gameState.liftAnimTimer = 0;

    gameState.inVent = false;
    gameState.activeVentGrateId = null;
    gameState.activeVentDuctId = null;
    gameState.ventDuctT = 0;
    gameState.ventCondition = 'STILL AIR';
    gameState.ventMovingFast = false;
    gameState.ventTransitionMode = null;
    gameState.nearestVentGrate = null;
    gameState.activeVentCamAlert = null;

    gameState.playerTakedownAnimTimer = 0;
    gameState.playerTakedownTargetPos = null;

    gameState.nearestDoor = null;
    gameState.nearestLocker = null;
    gameState.nearestMainObjective = null;
    gameState.nearestTakedownGuard = null;
    gameState.nearestDroppedWeapon = null;
    gameState.activeLocker = null;
    gameState.lockerTransitionMode = null;
    gameState.lockerTransitionTimer = 0;
    gameState.lockerAnimProgress = 0;

    gameState.surrendered = false;
    gameState.surrenderTimer = 0;
    gameState.surrenderGuard = null;
    gameState.takedownYieldWindow = false;
    gameState.pendingTakedownGuard = null;
    updateSurrenderAndYieldBanner();

    gameState.beingTakenDown = false;
    gameState.takedownAnimTimer = 0;
    gameState.takedownAttackerGuard = null;
    gameState.takedownReason = 'TAKEN DOWN BY SECURITY';

    const flashEl = document.getElementById('takedown-flash-overlay');
    if (flashEl) flashEl.style.opacity = '0';

    const slit = document.getElementById('locker-slit-overlay');
    if (slit) slit.style.opacity = '0';

    const ventOver = document.getElementById('vent-duct-overlay');
    if (ventOver) ventOver.style.opacity = '0';

    const survOver = document.getElementById('surrender-overlay');
    if (survOver) survOver.style.opacity = '0';

    const lowHpOver = document.getElementById('low-health-overlay');
    if (lowHpOver) {
        lowHpOver.style.opacity = '0';
        lowHpOver.classList.remove('is-active');
    }

    const phaseEl = document.getElementById('hud-escape-phase');
    if (phaseEl) {
        phaseEl.textContent = isOutdoorLevel
            ? 'LVL 10/10 // LOCKS LOCKED'
            : `LVL ${currentFloorLevel}/10 // LOCKED LIFT`;
        phaseEl.className = 'text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/40 uppercase truncate max-w-[185px]';
    }

    if (exitLiftPlatform) {
        exitLiftPlatform.position.y = 0.04;
    }
    if (useLiftArrival) {
        if (exitLiftDoorLeft) exitLiftDoorLeft.position.x = -0.43;
        if (exitLiftDoorRight) exitLiftDoorRight.position.x = 0.43;
        sound.playDoorServo(true);
        showPickupToast(
            'LIFT DOORS OPENING // STEP INTO SECTOR',
            isOutdoorLevel
                ? 'Arrived at Outdoor Watchtower Maze — step forward to infiltrate'
                : `Arrived on Level ${currentFloorLevel}/10 — step through parting lift doors`
        );
    } else {
        if (exitLiftDoorLeft) exitLiftDoorLeft.position.x = -0.43;
        if (exitLiftDoorRight) exitLiftDoorRight.position.x = 0.43;
    }

    decoys.forEach(d => levelGroup && levelGroup.remove(d.mesh));
    decoys = [];
    soundWaves.forEach(w => levelGroup && levelGroup.remove(w.mesh));
    soundWaves = [];
    tracers.forEach(t => levelGroup && levelGroup.remove(t.line));
    tracers = [];
    fxBursts.forEach(b => levelGroup && levelGroup.remove(b.mesh));
    fxBursts = [];

    sound.setRaidAlarm(cfg.permRaid);
    syncStunPistolUI();
    updateDecoyUI();
    updateHUD();
}

function enterLocker(locker) {
    if (!locker || locker.occupied || gameState.activeLocker !== null || gameState.inVent || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) return;
    locker.occupied = true;
    if (locker.type === 'TABLE') {
        locker.entryPos = camera.position.clone();
    }
    gameState.activeLocker = locker;
    gameState.lockerTransitionMode = 'ENTERING';
    gameState.lockerTransitionTimer = gameState.lockerTransitionDuration;
    gameState.lockerAnimProgress = 0;
    gameState.isCrouching = true;
    gameState.isSprinting = false;
    if (locker.type !== 'TABLE') sound.playLockerLatch(true);
    updateHUD();
}

function exitLocker() {
    const locker = gameState.activeLocker;
    if (!locker) return;
    gameState.lockerTransitionMode = 'EXITING';
    gameState.lockerTransitionTimer = gameState.lockerTransitionDuration;
    if (locker.type !== 'TABLE') sound.playLockerLatch(false);
}

function exitLockerImmediate() {
    const locker = gameState.activeLocker;
    if (!locker) return;
    if (locker.type === 'TABLE') {
        locker.occupied = false;
        if (locker.entryPos) camera.position.copy(locker.entryPos);
        locker.entryPos = null;
        gameState.activeLocker = null;
        gameState.lockerTransitionMode = null;
        gameState.lockerTransitionTimer = 0;
        gameState.lockerAnimProgress = 0;
        gameState.isCrouching = false;
        gameState.cameraHeight = 1.72;
        return;
    }

    locker.occupied = false;
    locker.doorOpenAmount = 0;
    locker.doorPivot.rotation.y = 0;
    gameState.activeLocker = null;
    gameState.lockerTransitionMode = null;
    gameState.lockerTransitionTimer = 0;
    gameState.lockerAnimProgress = 0;
    gameState.isCrouching = false;
    gameState.cameraHeight = 1.72;
    const slit = document.getElementById('locker-slit-overlay');
    if (slit) slit.style.opacity = '0';
}

function updateTableHideTransition(dt, hideSpot) {
    const floorY = hideSpot.floor * FACILITY_FLOOR_HEIGHT;
    const hiddenPos = hideSpot.worldPos.clone();
    hiddenPos.y = floorY + 0.48;
    const entryPos = hideSpot.entryPos || camera.position.clone();
    const exitPos = entryPos.clone();
    exitPos.y = floorY + 1.72;

    if (gameState.lockerTransitionMode === 'ENTERING') {
        gameState.lockerTransitionTimer = Math.max(0, gameState.lockerTransitionTimer - dt);
        const p = 1 - gameState.lockerTransitionTimer / gameState.lockerTransitionDuration;
        gameState.lockerAnimProgress = p;
        if (p < 0.4) {
            const lowerT = p / 0.4;
            const easedLowerT = lowerT * lowerT * (3 - 2 * lowerT);
            camera.position.set(entryPos.x, THREE.MathUtils.lerp(entryPos.y, hiddenPos.y, easedLowerT), entryPos.z);
        } else {
            const slideT = (p - 0.4) / 0.6;
            const easedSlideT = slideT * slideT * (3 - 2 * slideT);
            camera.position.set(
                THREE.MathUtils.lerp(entryPos.x, hiddenPos.x, easedSlideT),
                hiddenPos.y,
                THREE.MathUtils.lerp(entryPos.z, hiddenPos.z, easedSlideT)
            );
        }
        gameState.cameraHeight = camera.position.y - floorY;

        if (gameState.lockerTransitionTimer <= 0) {
            gameState.lockerTransitionMode = null;
            gameState.lockerAnimProgress = 1;
            camera.position.copy(hiddenPos);
            gameState.cameraHeight = 0.48;
        }
    } else if (gameState.lockerTransitionMode === 'EXITING') {
        gameState.lockerTransitionTimer = Math.max(0, gameState.lockerTransitionTimer - dt);
        const p = 1 - gameState.lockerTransitionTimer / gameState.lockerTransitionDuration;
        gameState.lockerAnimProgress = 1 - p;
        if (p < 0.6) {
            const slideT = p / 0.6;
            const easedSlideT = slideT * slideT * (3 - 2 * slideT);
            camera.position.set(
                THREE.MathUtils.lerp(hiddenPos.x, exitPos.x, easedSlideT),
                hiddenPos.y,
                THREE.MathUtils.lerp(hiddenPos.z, exitPos.z, easedSlideT)
            );
        } else {
            const riseT = (p - 0.6) / 0.4;
            const easedRiseT = riseT * riseT * (3 - 2 * riseT);
            camera.position.set(exitPos.x, THREE.MathUtils.lerp(hiddenPos.y, exitPos.y, easedRiseT), exitPos.z);
        }
        gameState.cameraHeight = camera.position.y - floorY;

        if (gameState.lockerTransitionTimer <= 0) {
            hideSpot.occupied = false;
            hideSpot.entryPos = null;
            gameState.activeLocker = null;
            gameState.lockerTransitionMode = null;
            gameState.lockerAnimProgress = 0;
            gameState.isCrouching = false;
            gameState.cameraHeight = 1.72;
            camera.position.copy(exitPos);
        }
    } else {
        camera.position.copy(hiddenPos);
        gameState.cameraHeight = 0.48;
        let lookDelta = 0;
        if (keys['KeyA'] || keys['ArrowLeft']) lookDelta += 1.0 * dt;
        if (keys['KeyD'] || keys['ArrowRight']) lookDelta -= 1.0 * dt;
        if (lookDelta !== 0) gameState.yaw += lookDelta;
    }

    camera.rotation.order = 'YXZ';
    camera.rotation.set(gameState.pitch, gameState.yaw, 0);
}

function updateLockerTransition(dt) {
    const locker = gameState.activeLocker;
    if (!locker) return;
    if (locker.type === 'TABLE') {
        updateTableHideTransition(dt, locker);
        return;
    }

    const insidePos = locker.worldPos.clone().add(new THREE.Vector3(-locker.openDir.dx * 0.14, 1.56, -locker.openDir.dz * 0.14));
    const frontPos = locker.worldPos.clone().add(new THREE.Vector3(locker.openDir.dx * 1.15, 1.72, locker.openDir.dz * 1.15));
    const lookTarget = locker.worldPos.clone().add(new THREE.Vector3(locker.openDir.dx * 3.0, 1.55, locker.openDir.dz * 3.0));
    const desiredYaw = Math.atan2(-(lookTarget.x - frontPos.x), -(lookTarget.z - frontPos.z));

    const slit = document.getElementById('locker-slit-overlay');

    if (gameState.lockerTransitionMode === 'ENTERING') {
        gameState.lockerTransitionTimer = Math.max(0, gameState.lockerTransitionTimer - dt);
        const p = 1 - (gameState.lockerTransitionTimer / gameState.lockerTransitionDuration);
        gameState.lockerAnimProgress = p;

        if (p < 0.35) {
            locker.doorOpenAmount = p / 0.35;
            camera.position.lerpVectors(frontPos, frontPos.clone().lerp(insidePos, 0.25), p / 0.35);
            if (slit) slit.style.opacity = '0';
        } else if (p < 0.78) {
            locker.doorOpenAmount = 1;
            const innerT = (p - 0.35) / 0.43;
            camera.position.lerpVectors(frontPos, insidePos, innerT);
            if (slit) slit.style.opacity = String(innerT * 0.65);
        } else {
            const closeT = (p - 0.78) / 0.22;
            locker.doorOpenAmount = 1 - closeT;
            camera.position.copy(insidePos);
            if (slit) slit.style.opacity = String(0.65 + closeT * 0.35);
        }

        locker.doorPivot.rotation.y = -locker.doorOpenAmount * (Math.PI * 0.58);
        gameState.yaw = lerpAngle(gameState.yaw, desiredYaw, dt * 10);
        camera.rotation.set(gameState.pitch, gameState.yaw, 0);

        if (gameState.lockerTransitionTimer <= 0) {
            gameState.lockerTransitionMode = null;
            gameState.lockerAnimProgress = 1;
            locker.doorOpenAmount = 0;
            locker.doorPivot.rotation.y = 0;
            camera.position.copy(insidePos);
            if (slit) slit.style.opacity = '1';
        }
    } else if (gameState.lockerTransitionMode === 'EXITING') {
        gameState.lockerTransitionTimer = Math.max(0, gameState.lockerTransitionTimer - dt);
        const p = 1 - (gameState.lockerTransitionTimer / gameState.lockerTransitionDuration);
        gameState.lockerAnimProgress = 1 - p;

        if (p < 0.3) {
            locker.doorOpenAmount = p / 0.3;
            camera.position.copy(insidePos);
            if (slit) slit.style.opacity = String(1 - (p / 0.3) * 0.45);
        } else if (p < 0.75) {
            locker.doorOpenAmount = 1;
            const outT = (p - 0.3) / 0.45;
            camera.position.lerpVectors(insidePos, frontPos, outT);
            if (slit) slit.style.opacity = String(Math.max(0, 0.55 * (1 - outT)));
        } else {
            const shutT = (p - 0.75) / 0.25;
            locker.doorOpenAmount = 1 - shutT;
            camera.position.copy(frontPos);
            if (slit) slit.style.opacity = '0';
        }

        locker.doorPivot.rotation.y = -locker.doorOpenAmount * (Math.PI * 0.58);
        gameState.yaw = lerpAngle(gameState.yaw, desiredYaw, dt * 8);
        camera.rotation.set(gameState.pitch, gameState.yaw, 0);

        if (gameState.lockerTransitionTimer <= 0) {
            locker.occupied = false;
            locker.doorOpenAmount = 0;
            locker.doorPivot.rotation.y = 0;
            gameState.activeLocker = null;
            gameState.lockerTransitionMode = null;
            gameState.lockerAnimProgress = 0;
            gameState.isCrouching = false;
            gameState.cameraHeight = 1.72;
            camera.position.copy(frontPos);
            if (slit) slit.style.opacity = '0';
        }
    } else {
        locker.doorOpenAmount = 0;
        locker.doorPivot.rotation.y = 0;
        camera.position.copy(insidePos);
        if (slit) slit.style.opacity = '1';
        let lookDelta = 0;
        if (keys['KeyA'] || keys['ArrowLeft']) lookDelta += 1.4 * dt;
        if (keys['KeyD'] || keys['ArrowRight']) lookDelta -= 1.4 * dt;
        if (lookDelta !== 0) {
            gameState.yaw += lookDelta;
        }
        camera.rotation.set(gameState.pitch, gameState.yaw, 0);
    }
}

function beginLiftEscapeSequence() {
    if (gameState.liftAnimating || gameState.phase !== 'PLAYING') return;
    if (!levelObjectivesState.liftUnlocked) return;
    if (isSewersLevel && !SEWER_DATA?.exitGateOpen) return;
    if (isCoopRoomActive() && !isCoopMateAtExtraction()) {
        showPickupToast('WAIT FOR YOUR PARTNER', 'Both operatives must reach extraction to exfil');
        return;
    }

    gameState.liftAnimating = true;
    gameState.liftAnimTimer = gameState.liftAnimDuration;
    gameState.isSprinting = false;
    gameState.surrendered = false;
    gameState.takedownYieldWindow = false;
    liftCameraStart = {
        x: camera.position.x,
        z: camera.position.z,
        yaw: gameState.yaw,
        pitch: gameState.pitch
    };
    updateSurrenderAndYieldBanner();
    safeExitPointerLock();
    sound.playDoorServo(false);
    startCutscene('EXTRACTION', isSewersLevel ? 'OUTFALL TRANSIT // ASCENDING' : 'EXTRACTION IN PROGRESS // HOLD POSITION');
    showPickupToast(
        isSewersLevel ? 'OUTFALL STAIRS // EXITING' : isOutdoorLevel ? 'ESCAPE GATE LOCKING' : 'EXTRACTION LIFT ENGAGED',
        isSewersLevel ? 'Climbing out of the flooded sewer...' : isOutdoorLevel ? 'Securing perimeter extraction...' : 'Lift doors closing & ascending...'
    );
}

function updateArrivalLiftOpening(dt) {
    if (!gameState.arrivalLiftOpening) return;

    gameState.arrivalLiftTimer = Math.max(0, gameState.arrivalLiftTimer - dt);
    const elapsed = gameState.arrivalLiftDuration - gameState.arrivalLiftTimer;
    const openT = Math.min(1, elapsed / 0.95);
    const smoothOpen = openT * openT * (3 - 2 * openT);

    if (exitLiftDoorLeft) {
        exitLiftDoorLeft.position.x = THREE.MathUtils.lerp(-0.43, -0.92, smoothOpen);
    }
    if (exitLiftDoorRight) {
        exitLiftDoorRight.position.x = THREE.MathUtils.lerp(0.43, 0.92, smoothOpen);
    }

    if (exitLiftPlatform) {
        exitLiftPlatform.position.y = 0.04 + Math.max(0, 1 - elapsed / 0.65) * 0.04;
    }

    if (gameState.arrivalLiftTimer <= 0) {
        gameState.arrivalLiftOpening = false;
        if (exitLiftDoorLeft) exitLiftDoorLeft.position.x = -0.92;
        if (exitLiftDoorRight) exitLiftDoorRight.position.x = 0.92;
    }
}

function updateLiftEscapeSequence(dt) {
    if (!gameState.liftAnimating) return;

    if (isSewersLevel) {
        gameState.liftAnimTimer -= dt;
        const elapsed = gameState.liftAnimDuration - Math.max(0, gameState.liftAnimTimer);
        const progress = Math.min(1, elapsed / gameState.liftAnimDuration);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 4.6, dt * 1.4);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = (liftCameraStart?.yaw ?? gameState.yaw) + Math.sin(elapsed * 0.75) * 0.025 * progress;
        camera.rotation.x = (liftCameraStart?.pitch ?? gameState.pitch) - 0.08 * progress + Math.sin(elapsed * 3.2) * 0.008;
        camera.rotation.z = Math.sin(elapsed * 1.15) * 0.012 * progress;
        if (liftCameraStart) {
            camera.position.x = liftCameraStart.x + Math.sin(elapsed * 0.8) * 0.025 * progress;
            camera.position.z = liftCameraStart.z + Math.cos(elapsed * 0.65) * 0.025 * progress;
        }
        if (gameState.liftAnimTimer <= 0) {
            gameState.liftAnimating = false;
            triggerPlayerVictory();
        }
        return;
    }

    gameState.liftAnimTimer -= dt;
    const elapsed = gameState.liftAnimDuration - Math.max(0, gameState.liftAnimTimer);
    const t = Math.min(1, elapsed / gameState.liftAnimDuration);

    const doorCloseT = Math.min(1, elapsed / 0.65);
    if (exitLiftDoorLeft) {
        exitLiftDoorLeft.position.x = THREE.MathUtils.lerp(-0.88, -0.43, doorCloseT);
    }
    if (exitLiftDoorRight) {
        exitLiftDoorRight.position.x = THREE.MathUtils.lerp(0.88, 0.43, doorCloseT);
    }

    if (elapsed > 0.55) {
        const climbT = Math.min(1, (elapsed - 0.55) / (gameState.liftAnimDuration - 0.55));
        const smoothClimb = climbT * climbT * (3 - 2 * climbT);
        const liftDeltaY = smoothClimb * (WALL_HEIGHT * 1.45);
        if (exitLiftPlatform) {
            exitLiftPlatform.position.y = 0.04 + liftDeltaY;
        }
        camera.position.y = 1.72 + liftDeltaY + Math.sin(elapsed * 28) * 0.012;
        camera.rotation.order = 'YXZ';
        camera.rotation.y = (liftCameraStart?.yaw ?? gameState.yaw) + Math.sin(elapsed * 0.65) * 0.018 * climbT;
        camera.rotation.x = (liftCameraStart?.pitch ?? gameState.pitch) - 0.1 * climbT + Math.sin(elapsed * 4.5) * 0.006 * climbT;
        camera.rotation.z = Math.sin(elapsed * 1.8) * 0.01 * climbT;
        if (liftCameraStart) {
            camera.position.x = liftCameraStart.x + Math.sin(elapsed * 0.8) * 0.018 * climbT;
            camera.position.z = liftCameraStart.z + Math.cos(elapsed * 0.6) * 0.018 * climbT;
        }
        gameState.shakeIntensity = 0.04;
    }

    if (gameState.liftAnimTimer <= 0 || t >= 1) {
        gameState.liftAnimating = false;
        triggerPlayerVictory();
    }
}
