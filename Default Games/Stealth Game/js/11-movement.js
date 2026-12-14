// ============================================================================
// 11. COLLISION DETECTION & MOVEMENT PHYSICS (WITH SHADOW STRIDE PERK)
// ============================================================================
function resolveMovementCollision(pos, dx, dz, radius = 0.42, floor = gameState.subfloorIndex) {
    pos.x += dx;
    let minBx = Math.floor((pos.x - radius) / BUCKET_SIZE);
    let maxBx = Math.floor((pos.x + radius) / BUCKET_SIZE);
    let minBz = Math.floor((pos.z - radius) / BUCKET_SIZE);
    let maxBz = Math.floor((pos.z + radius) / BUCKET_SIZE);

    for (let bz = minBz; bz <= maxBz; bz++) {
        for (let bx = minBx; bx <= maxBx; bx++) {
            const bucket = spatialColliderBuckets.get(bucketKey(bx, bz));
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
                const c = bucket[i];
                if (c.dynamic && !c.active) continue;
                if (c.floor !== undefined && c.floor !== floor) continue;
                if (pos.z + radius > c.minZ && pos.z - radius < c.maxZ) {
                    if (dx > 0 && pos.x + radius > c.minX && pos.x - radius < c.minX) {
                        pos.x = c.minX - radius;
                    } else if (dx < 0 && pos.x - radius < c.maxX && pos.x + radius > c.maxX) {
                        pos.x = c.maxX + radius;
                    }
                }
            }
        }
    }

    pos.z += dz;
    minBx = Math.floor((pos.x - radius) / BUCKET_SIZE);
    maxBx = Math.floor((pos.x + radius) / BUCKET_SIZE);
    minBz = Math.floor((pos.z - radius) / BUCKET_SIZE);
    maxBz = Math.floor((pos.z + radius) / BUCKET_SIZE);

    for (let bz = minBz; bz <= maxBz; bz++) {
        for (let bx = minBx; bx <= maxBx; bx++) {
            const bucket = spatialColliderBuckets.get(bucketKey(bx, bz));
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
                const c = bucket[i];
                if (c.dynamic && !c.active) continue;
                if (c.floor !== undefined && c.floor !== floor) continue;
                if (pos.x + radius > c.minX && pos.x - radius < c.maxX) {
                    if (dz > 0 && pos.z + radius > c.minZ && pos.z - radius < c.minZ) {
                        pos.z = c.minZ - radius;
                    } else if (dz < 0 && pos.z - radius < c.maxZ && pos.z + radius > c.maxZ) {
                        pos.z = c.maxZ + radius;
                    }
                }
            }
        }
    }

    const minBound = CELL_SIZE * 0.5 + radius;
    const maxBoundX = (MAP_COLS - 0.5) * CELL_SIZE - radius;
    const maxBoundZ = (MAP_ROWS - 0.5) * CELL_SIZE - radius;
    pos.x = Math.max(minBound, Math.min(maxBoundX, pos.x));
    pos.z = Math.max(minBound, Math.min(maxBoundZ, pos.z));
}

function hasLineOfSight(startPos, endPos) {
    if (Math.abs(startPos.y - endPos.y) > FACILITY_FLOOR_HEIGHT * 0.55) return false;
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    const dist = dir.length();
    if (dist < 0.05) return true;
    dir.normalize();

    const stepSize = 0.45;
    const steps = Math.floor(dist / stepSize);
    const samplePt = new THREE.Vector3();

    for (let i = 1; i < steps; i++) {
        samplePt.copy(startPos).addScaledVector(dir, i * stepSize);
        const gx = Math.round(samplePt.x / CELL_SIZE);
        const gz = Math.round(samplePt.z / CELL_SIZE);
        if (gz < 0 || gz >= MAP_ROWS || gx < 0 || gx >= MAP_COLS) return false;

        const cell = FACILITY_MAP[gz][gx];
        if (cell === 1 || cell === 3) {
            return false;
        }
        if (cell === 5 || cell === 7) {
            const door = doors.find(d => d.gx === gx && d.gz === gz);
            if (!door || !door.isOpen) {
                return false;
            }
        }
    }
    return true;
}

function updatePlayerMovement(dt) {
    if (gameState.beingTakenDown) {
        updateEnemyTakedownSequence(dt);
        return;
    }

    if (gameState.liftAnimating) {
        updateLiftEscapeSequence(dt);
        return;
    }

    if (cctvState.active) return;

    if (gameState.arrivalLiftOpening) {
        updateArrivalLiftOpening(dt);
    }

    if (gameState.playerTakedownAnimTimer > 0) {
        gameState.playerTakedownAnimTimer = Math.max(0, gameState.playerTakedownAnimTimer - dt);
        if (gameState.playerTakedownTargetPos) {
            const t = 1 - (gameState.playerTakedownAnimTimer / gameState.playerTakedownAnimDuration);
            const lungeT = t < 0.5 ? t * 2 : (1 - t) * 2;
            const toTarget = new THREE.Vector3().subVectors(gameState.playerTakedownTargetPos, camera.position);
            toTarget.y = 0;
            if (toTarget.length() > 0.75) {
                camera.position.x += toTarget.x * 0.14 * lungeT;
                camera.position.z += toTarget.z * 0.14 * lungeT;
            }
        }
        camera.rotation.order = 'YXZ';
        camera.rotation.y = gameState.yaw;
        camera.rotation.x = gameState.pitch;
        camera.rotation.z = 0;
        return;
    }

    if (gameState.activeLocker !== null) {
        updateLockerTransition(dt);
        return;
    }

    if (gameState.inVent) {
        gameState.touchSwimUp = false;
        gameState.touchSwimDown = false;
        updatePlayerInVent(dt);
        return;
    }

    if (gameState.surrendered) {
        updateSurrenderState(dt);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = gameState.yaw;
        camera.rotation.x = gameState.pitch;
        camera.rotation.z = 0;
        return;
    }

    const sewerSwimMode = isPlayerInSwimmableWater();
    if (sewerSwimMode) gameState.isCrouching = false;

    let lookPitchDelta = 0;
    if (keys['KeyR']) lookPitchDelta += 1.35 * dt;
    if (keys['KeyF'] && gameState.decoysAvailable <= 0 && !gameState.heldDrinkCan?.empty) lookPitchDelta -= 1.35 * dt;

    if (lookPitchDelta !== 0) {
        gameState.pitch = Math.max(-1.35, Math.min(1.35, gameState.pitch + lookPitchDelta));
    }

    let forwardInput = gameState.touchMoveForward ? 1 : 0;
    let rightInput = 0;
    if (keys['KeyW'] || keys['ArrowUp']) forwardInput += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forwardInput -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) rightInput += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) rightInput -= 1;

    const wantsMove = forwardInput !== 0 || rightInput !== 0;
    const wantsSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && wantsMove && !gameState.isCrouching;

    if (wantsSprint && gameState.stamina > 2 && !gameState.staminaExhausted) {
        gameState.isSprinting = true;
        gameState.stamina = Math.max(0, gameState.stamina - 28.0 * dt);
        if (gameState.stamina <= 0.5) {
            gameState.staminaExhausted = true;
            gameState.isSprinting = false;
        }
    } else {
        gameState.isSprinting = false;
        const regenRate = wantsMove ? 11.0 : 21.0;
        gameState.stamina = Math.min(gameState.maxStamina, gameState.stamina + regenRate * dt);
        if (gameState.staminaExhausted && gameState.stamina >= 30) {
            gameState.staminaExhausted = false;
        }
    }

    const strideSpeedMult = (levelObjectivesState.perks.shadowStride ? 1.22 : 1.0) * (gameState.drinkSpeedTimer > 0 ? 1.32 : 1.0);
    const noisePerkMult = levelObjectivesState.perks.shadowStride ? 0.75 : 1.0;

    let moveSpeed = 5.4;
    let targetNoise = 0;
    let modeName = 'walk';

    if (!wantsMove) {
        moveSpeed = 0;
        targetNoise = gameState.isCrouching ? 0 : 1;
    } else if (gameState.isCrouching) {
        moveSpeed = 2.55 * strideSpeedMult;
        targetNoise = 2 * noisePerkMult;
        modeName = 'crouch';
    } else if (gameState.isSprinting) {
        moveSpeed = 9.2 * strideSpeedMult;
        targetNoise = 15 * noisePerkMult;
        modeName = 'sprint';
    } else {
        moveSpeed = 5.4 * strideSpeedMult;
        targetNoise = 6.5 * noisePerkMult;
        modeName = 'walk';
    }

    const forwardVec = new THREE.Vector3(-Math.sin(gameState.yaw), 0, -Math.cos(gameState.yaw));
    const rightVec = new THREE.Vector3(Math.cos(gameState.yaw), 0, -Math.sin(gameState.yaw));

    const moveDir = new THREE.Vector3();
    moveDir.addScaledVector(forwardVec, forwardInput);
    moveDir.addScaledVector(rightVec, rightInput);
    if (moveDir.lengthSq() > 0) {
        moveDir.normalize();
    }

    const dx = moveDir.x * moveSpeed * dt;
    const dz = moveDir.z * moveSpeed * dt;
    const previousX = camera.position.x;
    const previousZ = camera.position.z;
    const previousStair = getStairTraversalAt(previousX, previousZ);
    resolveMovementCollision(camera.position, dx, dz, 0.42, gameState.subfloorIndex);
    let stairTraversal = getStairTraversalAt(camera.position.x, camera.position.z);
    if (wantsMove && stairTraversal && !previousStair) {
        const progressDirection = dx * stairTraversal.stair.dx + dz * stairTraversal.stair.dz;
        const enteredFromCorrectFloor = gameState.subfloorIndex === 0
            ? progressDirection > 0
            : progressDirection < 0;
        if (!enteredFromCorrectFloor) {
            camera.position.x = previousX;
            camera.position.z = previousZ;
            stairTraversal = null;
        }
    }
    if (stairTraversal) {
        gameState.floorElevation = stairTraversal.elevation;
        gameState.subfloorIndex = stairTraversal.floor;
    } else {
        gameState.floorElevation = gameState.subfloorIndex * FACILITY_FLOOR_HEIGHT;
    }

    if (sewerSwimMode) {
        const waterSurfaceHeight = sewerWaterMesh.position.y - gameState.floorElevation;
        const swimCeilingHeight = Math.min(WALL_HEIGHT - 0.15 - gameState.floorElevation, waterSurfaceHeight + 0.3);
        const swimUp = keys['Space'] || gameState.touchSwimUp;
        const swimDown = keys['KeyC'] || keys['ControlLeft'] || gameState.touchSwimDown;
        if (swimUp && swimCeilingHeight > gameState.cameraHeight) {
            gameState.cameraHeight = Math.min(swimCeilingHeight, gameState.cameraHeight + 3.2 * dt);
        } else if (swimDown) {
            gameState.cameraHeight = Math.max(0.65, gameState.cameraHeight - 3.2 * dt);
        }
    } else {
        const targetHeight = gameState.isCrouching ? 1.02 : 1.72;
        gameState.cameraHeight = THREE.MathUtils.lerp(gameState.cameraHeight, targetHeight, dt * 11);
    }

    let bobOffset = 0;
    if (wantsMove && moveSpeed > 0) {
        const freq = gameState.isSprinting ? 14 : gameState.isCrouching ? 7 : 10;
        const amp = gameState.isSprinting ? 0.085 : gameState.isCrouching ? 0.03 : 0.05;
        bobOffset = Math.sin(performance.now() * 0.001 * freq) * amp;

        gameState.stepTimer += dt * (moveSpeed / 5.4);
        const stepInterval = gameState.isSprinting ? 0.31 : gameState.isCrouching ? 0.65 : 0.48;
        if (gameState.stepTimer >= stepInterval) {
            gameState.stepTimer = 0;
            sound.playFootstep(modeName, isOutdoorLevel, false);
            if (gameState.isSprinting) {
                emitSoundWave(new THREE.Vector3(camera.position.x, gameState.floorElevation + 0.2, camera.position.z), 8.5 * noisePerkMult, false);
            }
        }
    } else {
        gameState.stepTimer = 0.35;
    }

    let spawnLiftY = 0;
    if (gameState.spawnAnimTimer > 0) {
        gameState.spawnAnimTimer = Math.max(0, gameState.spawnAnimTimer - dt);
        const sp = gameState.spawnAnimTimer / gameState.spawnAnimDuration;
        spawnLiftY = -0.35 * (sp * sp);
    }

    let waterEntryKick = 0;
    if (sewerEntryAnimationTimer > 0) {
        const progress = 1 - sewerEntryAnimationTimer / SEWER_ENTRY_ANIMATION_DURATION;
        waterEntryKick = Math.sin(Math.max(0, Math.min(1, progress)) * Math.PI);
        sewerEntryAnimationTimer = Math.max(0, sewerEntryAnimationTimer - dt);
    }
    camera.position.y = gameState.floorElevation + gameState.cameraHeight + bobOffset + spawnLiftY - waterEntryKick * 0.16;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = gameState.yaw;
    camera.rotation.x = gameState.pitch + waterEntryKick * 0.055;
    camera.position.y += gameState.drinkCameraDip;
    camera.rotation.z = gameState.drinkCameraTilt + waterEntryKick * 0.028;

    gameState.noiseLevel = THREE.MathUtils.lerp(gameState.noiseLevel, targetNoise, dt * 8);
}
