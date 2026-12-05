// ============================================================================
// 12. INTERACTIONS, MAIN OBJECTIVES, LIFT UNLOCK, DECOYS, DOORS & GUARD AI
// ============================================================================
function showPickupToast(title, desc) {
    const toast = document.getElementById('pickup-toast');
    const titleEl = document.getElementById('pickup-toast-title');
    const descEl = document.getElementById('pickup-toast-desc');
    if (!toast || !titleEl || !descEl) return;

    titleEl.textContent = title;
    descEl.textContent = desc;
    toast.classList.remove('hidden');

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, 2900);
}

function throwDecoy() {
    if (gameState.phase !== 'PLAYING' || gameState.activeLocker !== null || gameState.inVent || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) return;
    if (gameState.decoysAvailable <= 0) return;

    gameState.decoysAvailable--;
    gameState.decoysThrown++;
    advanceOptionalObjective('tactical_edge_op', 1);
    if (gameState.decoyRechargeTimer <= 0) {
        gameState.decoyRechargeTimer = gameState.decoyRechargeDuration;
    }
    updateDecoyUI();
    sound.playThrow();

    const origin = camera.position.clone().add(new THREE.Vector3(0, -0.15, 0));
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const vel = dir.multiplyScalar(14.5);
    vel.y += 3.2;

    const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    mesh.position.copy(origin);
    levelGroup.add(mesh);

    decoys.push({
        pos: origin,
        vel,
        mesh,
        landed: false,
        pulseTimer: 0,
        life: 6.5
    });
}

function emitSoundWave(origin, maxRadius, isDecoy = false) {
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 0.42, 28),
        new THREE.MeshBasicMaterial({
            color: isDecoy ? 0xfbbf24 : 0x22d3ee,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide
        })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(origin.x, 0.08, origin.z);
    levelGroup.add(ring);

    soundWaves.push({
        mesh: ring,
        pos: origin.clone(),
        radius: 0.3,
        maxRadius,
        age: 0,
        maxAge: 0.85
    });

    if (isDecoy) {
        for (let i = 0; i < guards.length; i++) {
            const g = guards[i];
            if (g.knockdownTimer > 0 || g.stunTimer > 0 || g.state === 'DETAINING') continue;
            const d = g.mesh.group.position.distanceTo(origin);
            if (d <= maxRadius * 1.45 && g.state !== 'COMBAT') {
                g.state = 'INVESTIGATE_DECOY';
                g.investigateTarget = origin.clone();
                g.suspicion = Math.max(g.suspicion, 68);
                setGuardThought(g, 'INVESTIGATE_DECOY');
            }
        }
    }
}

function spawnTracer(start, end, colorHex = 0xfef08a) {
    const points = [start.clone(), end.clone()];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    levelGroup.add(line);
    tracers.push({ line, age: 0, maxAge: 0.09 });
}

function spawnFxBurst(origin, colorHex = 0x38bdf8, count = 10) {
    for (let i = 0; i < count; i++) {
        const spark = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.08, 0.08),
            new THREE.MeshBasicMaterial({ color: colorHex })
        );
        spark.position.copy(origin);
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.8 + Math.random() * 3.2;
        levelGroup.add(spark);
        fxBursts.push({
            mesh: spark,
            vel: new THREE.Vector3(Math.cos(angle) * speed, 1.5 + Math.random() * 2.5, Math.sin(angle) * speed),
            age: 0,
            maxAge: 0.45
        });
    }
}

function updateProjectilesAndEffects(dt) {
    for (let i = decoys.length - 1; i >= 0; i--) {
        const d = decoys[i];
        d.life -= dt;

        if (!d.landed) {
            d.vel.y -= 16.0 * dt;
            const stepX = d.vel.x * dt;
            const stepZ = d.vel.z * dt;
            resolveMovementCollision(d.pos, stepX, stepZ, 0.16);
            d.pos.y += d.vel.y * dt;
            d.mesh.rotation.x += 12 * dt;
            d.mesh.rotation.z += 9 * dt;

            if (d.pos.y <= 0.16) {
                d.pos.y = 0.16;
                d.landed = true;
                d.pulseTimer = 0.05;
                sound.playDecoyImpact();
                emitSoundWave(d.pos, 14.0, true);
            }
        } else {
            d.pulseTimer -= dt;
            if (d.pulseTimer <= 0 && d.life > 0.8) {
                d.pulseTimer = 1.35;
                sound.playDecoyImpact();
                emitSoundWave(d.pos, 13.0, true);
            }
        }

        d.mesh.position.copy(d.pos);

        if (d.life <= 0) {
            levelGroup.remove(d.mesh);
            // Drink cans are Groups built from shared geometry/materials; ordinary decoys own theirs.
            if (d.mesh.geometry) d.mesh.geometry.dispose();
            if (d.mesh.material && !Array.isArray(d.mesh.material)) d.mesh.material.dispose();
            decoys.splice(i, 1);
        }
    }

    for (let i = soundWaves.length - 1; i >= 0; i--) {
        const w = soundWaves[i];
        w.age += dt;
        const t = w.age / w.maxAge;
        w.radius = THREE.MathUtils.lerp(0.3, w.maxRadius, t);
        w.mesh.scale.set(w.radius, w.radius, 1);
        w.mesh.material.opacity = Math.max(0, (1 - t) * 0.75);

        if (w.age >= w.maxAge) {
            levelGroup.remove(w.mesh);
            w.mesh.geometry.dispose();
            w.mesh.material.dispose();
            soundWaves.splice(i, 1);
        }
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.age += dt;
        tr.line.material.opacity = Math.max(0, 1 - tr.age / tr.maxAge);
        if (tr.age >= tr.maxAge) {
            levelGroup.remove(tr.line);
            tr.line.geometry.dispose();
            tr.line.material.dispose();
            tracers.splice(i, 1);
        }
    }

    for (let i = fxBursts.length - 1; i >= 0; i--) {
        const b = fxBursts[i];
        b.age += dt;
        b.vel.y -= 9.8 * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotation.x += 8 * dt;
        b.mesh.rotation.y += 8 * dt;
        if (b.age >= b.maxAge) {
            levelGroup.remove(b.mesh);
            b.mesh.geometry.dispose();
            b.mesh.material.dispose();
            fxBursts.splice(i, 1);
        }
    }
}

function updateInteractionsAndPickups(dt) {
    const promptEl = document.getElementById('interact-prompt');
    gameState.nearestDoor = null;
    gameState.nearestLocker = null;
    gameState.nearestMainObjective = null;
    gameState.nearestTakedownGuard = null;
    gameState.nearestDroppedWeapon = null;
    gameState.nearestVentGrate = null;

    if (gameState.inVent) {
        let nearGrate = null;
        for (let i = 0; i < VENT_NETWORK.grates.length; i++) {
            const g = VENT_NETWORK.grates[i];
            if (Math.hypot(camera.position.x - g.worldPos.x, camera.position.z - g.worldPos.z) <= 1.85) {
                nearGrate = g;
                break;
            }
        }
        gameState.nearestVentGrate = nearGrate;
        if (promptEl) {
            if (nearGrate) {
                promptEl.textContent = `[E] / [V] CLIMB OUT AT ${nearGrate.code}`;
                promptEl.classList.remove('hidden');
            } else {
                promptEl.textContent = `SUB-VENT (-2.25m) • [WASD] CRAWL • [E] NEAR HATCH TO EXIT`;
                promptEl.classList.remove('hidden');
            }
        }
        return;
    }

    if (gameState.activeLocker !== null) {
        if (promptEl) {
            promptEl.textContent = gameState.lockerTransitionMode ? 'LOCKER LATCHING...' : '[E] EXIT LOCKER';
            promptEl.classList.remove('hidden');
        }
        return;
    }

    // Animate required Main Objective beacons
    let closestMainObj = null;
    let bestMainObjDist = 2.25;
    for (let mIdx = 0; mIdx < MAIN_OBJECTIVE_NODES.length; mIdx++) {
        const node = MAIN_OBJECTIVE_NODES[mIdx];
        if (node.beaconMesh) {
            node.beaconMesh.rotation.y += dt * (node.completed ? 1.2 : 3.2);
            node.beaconMesh.position.y = 1.65 + Math.sin(performance.now() * 0.005 + mIdx) * 0.1;
        }
        if (!node.completed) {
            const d = Math.hypot(camera.position.x - node.worldPos.x, camera.position.z - node.worldPos.z);
            if (d < bestMainObjDist) {
                bestMainObjDist = d;
                closestMainObj = node;
            }
        }
    }
    gameState.nearestMainObjective = closestMainObj;

    let closestGrate = null;
    let bestGrateDist = 2.15;
    for (let i = 0; i < VENT_NETWORK.grates.length; i++) {
        const g = VENT_NETWORK.grates[i];
        const d = Math.hypot(camera.position.x - g.worldPos.x, camera.position.z - g.worldPos.z);
        if (d < bestGrateDist) {
            bestGrateDist = d;
            closestGrate = g;
        }
        if (g.beaconMesh) {
            g.beaconMesh.visible = !levelObjectivesState.perks.ductOverclock;
            g.beaconMesh.rotation.y += dt * 2.2;
            g.beaconMesh.position.y = 0.65 + Math.sin(performance.now() * 0.004 + i) * 0.08;
        }
    }
    gameState.nearestVentGrate = closestGrate;

    let closestTakedownGuard = null;
    let bestTdDist = 2.45;
    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        if (g.knockdownTimer > 0) continue;
        const d = Math.hypot(camera.position.x - g.mesh.group.position.x, camera.position.z - g.mesh.group.position.z);
        if (d < bestTdDist) {
            bestTdDist = d;
            closestTakedownGuard = g;
        }
    }
    gameState.nearestTakedownGuard = closestTakedownGuard;

    let closestWeapon = null;
    let bestWepDist = 2.2;
    for (let i = 0; i < droppedWeapons.length; i++) {
        const w = droppedWeapons[i];
        if (w.collected) continue;
        w.beacon.rotation.y += dt * 3;
        w.beacon.position.y = 0.42 + Math.sin(performance.now() * 0.005 + i) * 0.08;
        const d = Math.hypot(camera.position.x - w.worldPos.x, camera.position.z - w.worldPos.z);
        if (d < bestWepDist) {
            bestWepDist = d;
            closestWeapon = w;
        }
    }
    gameState.nearestDroppedWeapon = closestWeapon;

    let closestDoor = null;
    let bestDoorDist = 2.55;
    for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        const d = Math.hypot(camera.position.x - door.worldPos.x, camera.position.z - door.worldPos.z);
        if (d < bestDoorDist) {
            bestDoorDist = d;
            closestDoor = door;
        }
        const targetAngle = door.isOpen ? (door.isCellDoor ? Math.PI * 0.56 : Math.PI * 0.5) : 0;
        door.openProgress = THREE.MathUtils.lerp(door.openProgress, door.isOpen ? 1 : 0, dt * 7);
        door.pivot.rotation.y = THREE.MathUtils.lerp(door.pivot.rotation.y, targetAngle, dt * 7);
        if (door.doorCollider) door.doorCollider.active = !door.isOpen;
    }
    gameState.nearestDoor = closestDoor;

    let closestLocker = null;
    let bestLockerDist = 2.2;
    for (let i = 0; i < lockers.length; i++) {
        const l = lockers[i];
        if (l.occupied) continue;
        const d = Math.hypot(camera.position.x - l.worldPos.x, camera.position.z - l.worldPos.z);
        if (d < bestLockerDist) {
            bestLockerDist = d;
            closestLocker = l;
        }
    }
    gameState.nearestLocker = closestLocker;

    const distToExitStairs = Math.hypot(camera.position.x - exitPosition.x, camera.position.z - exitPosition.z);
    const distToLift = isSewersLevel && SEWER_DATA?.exitGate
        ? Math.hypot(camera.position.x - SEWER_DATA.exitGate.worldPos.x, camera.position.z - SEWER_DATA.exitGate.worldPos.z)
        : distToExitStairs;

    if (promptEl) {
        if (closestTakedownGuard) {
            promptEl.textContent = `[E] STEALTH TAKEDOWN // ${closestTakedownGuard.callsign}`;
            promptEl.classList.remove('hidden');
        } else if (closestMainObj) {
            promptEl.textContent = `[E] ${closestMainObj.verb.toUpperCase()} ${closestMainObj.code}`;
            promptEl.classList.remove('hidden');
        } else if (isSewersLevel && levelObjectivesState.liftUnlocked && !SEWER_DATA?.exitGateOpen && distToLift < 3.0) {
            promptEl.textContent = 'OUTFALL BULKHEAD // OPENING';
            promptEl.classList.remove('hidden');
        } else if (isSewersLevel && levelObjectivesState.liftUnlocked && distToExitStairs < 2.8) {
            promptEl.textContent = '[E] CLIMB THE EXIT STAIRS';
            promptEl.classList.remove('hidden');
        } else if (distToLift < (isSewersLevel ? 3.0 : 2.2) && !levelObjectivesState.liftUnlocked) {
            const rem = Math.max(0, levelObjectivesState.mainRequired - levelObjectivesState.mainCompleted);
            promptEl.textContent = isSewersLevel
                ? `OUTFALL DOOR LOCKED // OPEN ${rem} MORE DRAIN VALVE${rem === 1 ? '' : 'S'}`
                : `LIFT LOCKED — COMPLETE ${rem} MORE MAIN OBJECTIVE${rem === 1 ? '' : 'S'}`;
            promptEl.classList.remove('hidden');
        } else if (closestWeapon) {
            promptEl.textContent = '[E] LOOT STUN PISTOL (+3 CHARGES)';
            promptEl.classList.remove('hidden');
        } else if (closestGrate) {
            promptEl.textContent = `[E] / [V] DROP INTO ${closestGrate.code} (-2.25m SUB-VENT)`;
            promptEl.classList.remove('hidden');
        } else if (closestDoor) {
            if (!closestDoor.isOpen && closestDoor.isCellDoor) {
                promptEl.textContent = closestDoor.isSolitaryCell
                    ? '[E] PICK SOLITARY LOCK (5-PIN HIGH SECURITY)'
                    : '[E] PICK CELL LOCK (TUMBLER MINIGAME)';
            } else {
                promptEl.textContent = closestDoor.isOpen ? '[E] CLOSE DOOR' : '[E] OPEN DOOR';
            }
            promptEl.classList.remove('hidden');
        } else if (closestLocker) {
            promptEl.textContent = '[E] HIDE IN LOCKER';
            promptEl.classList.remove('hidden');
        } else {
            promptEl.classList.add('hidden');
        }
    }

    for (let i = 0; i < SIDE_ROOMS.length; i++) {
        const room = SIDE_ROOMS[i];
        if (room.beaconMesh) {
            room.beaconMesh.visible = !room.collected;
            if (!room.collected) {
                room.beaconMesh.material.opacity = 0.45 + Math.sin(performance.now() * 0.005 + i) * 0.2;
            }
        }
    }

    for (let i = 0; i < pickups.length; i++) {
        const p = pickups[i];
        if (p.collected) continue;
        p.mesh.rotation.y += 2.2 * dt;
        p.mesh.position.y = 1.05 + Math.sin(performance.now() * 0.004 + i) * 0.12;
        p.halo.lookAt(camera.position);

        if (camera.position.distanceTo(p.worldPos) < 1.55) {
            p.collected = true;
            p.mesh.visible = false;
            p.halo.visible = false;
            gameState.itemsCollected++;
            sound.playPickupChime();

            if (p.roomRef && !p.roomRef.collected) {
                p.roomRef.collected = true;
                if (p.roomRef.beaconMesh) p.roomRef.beaconMesh.visible = false;
                advanceOptionalObjective('side_room_sweep', 1);
            }

            if (p.type === 'MEDKIT') {
                gameState.hp = Math.min(gameState.maxHp, gameState.hp + 45);
                showPickupToast('MED-KIT INJECTOR', 'Restored +45 HP');
            } else if (p.type === 'DECOY_PACK') {
                gameState.decoysAvailable = gameState.maxDecoys;
                updateDecoyUI();
                showPickupToast('SONIC DECOY CACHE', 'Restocked all 3 decoys');
            } else if (p.type === 'STEALTH_CLOAK') {
                gameState.cloakTimer = 10.0;
                showPickupToast('OPTICAL CLOAK', '10s active camouflage');
            } else if (p.type === 'RADAR_CHIP') {
                gameState.radarBoost = true;
                showPickupToast('RADAR UPLINK CHIP', 'Enhanced motion radar active');
            }
        }
    }

    if (!isSewersLevel && levelObjectivesState.liftUnlocked && camera.position.distanceTo(exitPosition) < 1.85) {
        beginLiftEscapeSequence();
    }
}

function handleInteractKey() {
    if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating || lockpickState.active) return;

    if (tryReviveCoopMate()) return;

    if (gameState.surrendered) {
        exitSurrenderState(true);
        return;
    }

    if (gameState.inVent) {
        if (gameState.nearestVentGrate) {
            exitVentAtNearestGrate(gameState.nearestVentGrate);
        } else {
            showPickupToast('SUB-VENT DUCT (-2.25m)', 'Crawl to a paired hatch grate to climb back up');
        }
        return;
    }

    if (gameState.activeLocker !== null) {
        if (!gameState.lockerTransitionMode) {
            exitLocker();
        }
        return;
    }

    if (isSewersLevel && levelObjectivesState.liftUnlocked && SEWER_DATA?.exitGateOpen && Math.hypot(camera.position.x - exitPosition.x, camera.position.z - exitPosition.z) < 2.8) {
        beginLiftEscapeSequence();
        return;
    }

    if (gameState.nearestTakedownGuard) {
        executeGuardTakedown(gameState.nearestTakedownGuard);
        return;
    }

    if (gameState.nearestMainObjective) {
        activateMainObjectiveNode(gameState.nearestMainObjective);
        return;
    }

    if (gameState.nearestDroppedWeapon) {
        gameState.nearestDroppedWeapon.collected = true;
        gameState.nearestDroppedWeapon.mesh.visible = false;
        gameState.stunAmmo = Math.min(gameState.maxStunAmmo, gameState.stunAmmo + 3);
        sound.playPickupChime();
        syncStunPistolUI();
        showPickupToast('LOOTED STUN PISTOL', `+3 Stun Charges (${gameState.stunAmmo}/${gameState.maxStunAmmo}) — [RMB / X] to fire`);
        return;
    }

    if (gameState.nearestVentGrate) {
        enterVentFromGrate(gameState.nearestVentGrate);
        return;
    }

    if (gameState.nearestDoor) {
        const d = gameState.nearestDoor;
        if (!d.isOpen && d.isCellDoor) {
            openLockpickMinigame(d);
            return;
        }
        d.isOpen = !d.isOpen;
        sound.playDoorServo(d.isOpen);
        emitSoundWave(d.worldPos, 6.5, false);
        return;
    }

    if (gameState.nearestLocker) {
        enterLocker(gameState.nearestLocker);
    }
}

function updateSecurityCamerasAndTowers(dt) {
    const nowSec = performance.now() * 0.001;
    let highestCamDet = 0;

    for (let i = 0; i < securityCameras.length; i++) {
        const cam = securityCameras[i];
        const sweep = Math.sin(nowSec * 1.15 + cam.phase) * 0.75;
        cam.pivot.rotation.y = sweep;

        const worldCamYaw = cam.baseYaw + sweep;
        const camForward = new THREE.Vector3(Math.sin(worldCamYaw), 0, Math.cos(worldCamYaw)).normalize();
        const toPlayer = new THREE.Vector3(
            camera.position.x - cam.worldPos.x,
            0,
            camera.position.z - cam.worldPos.z
        );
        const dist = toPlayer.length();
        const angle = dist > 0.01 ? camForward.angleTo(toPlayer.clone().normalize()) : Math.PI;

        const canSee = !gameState.inVent &&
                       gameState.activeLocker === null &&
                       !gameState.surrendered &&
                       gameState.cloakTimer <= 0 &&
                       dist <= 11.5 &&
                       angle <= 0.52 &&
                       hasLineOfSight(cam.worldPos, camera.position);

        if (canSee) {
            cam.alertCharge = Math.min(100, cam.alertCharge + dt * 95);
            highestCamDet = Math.max(highestCamDet, cam.alertCharge);
            cam.lens.material.color.setHex(0xef4444);
            cam.cone.material.color.setHex(0xef4444);
            cam.cone.material.opacity = 0.24;

            if (cam.alertCharge >= 100 || gameState.raidActive) {
                const nearestGuard = guards.reduce((best, g) => {
                    if (g.knockdownTimer > 0 || g.stunTimer > 0 || g.state === 'DETAINING') return best;
                    if (!best) return g;
                    return g.mesh.group.position.distanceTo(camera.position) < best.mesh.group.position.distanceTo(camera.position) ? g : best;
                }, null);
                if (nearestGuard) {
                    nearestGuard.lastKnownPlayerPos = camera.position.clone();
                    triggerRaidState(nearestGuard);
                    setGuardThought(nearestGuard, 'COMBAT', '"Security camera has visual on fugitive! Raid active!"');
                }
            }
        } else {
            cam.alertCharge = Math.max(0, cam.alertCharge - dt * 35);
            cam.lens.material.color.setHex(cam.alertCharge > 20 ? 0xf59e0b : 0x22d3ee);
            cam.cone.material.color.setHex(cam.alertCharge > 20 ? 0xf59e0b : 0x22d3ee);
            cam.cone.material.opacity = cam.alertCharge > 20 ? 0.2 : 0.14;
        }
    }

    for (let i = 0; i < watchtowers.length; i++) {
        const wt = watchtowers[i];
        const sweep = Math.sin(nowSec * 0.9 + wt.phase) * 0.95;
        wt.turretPivot.rotation.y = sweep;

        const worldYaw = wt.baseYaw + sweep;
        const beamDir = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw)).normalize();
        const toPlayer = new THREE.Vector3(
            camera.position.x - wt.groundPos.x,
            0,
            camera.position.z - wt.groundPos.z
        );
        const dist = toPlayer.length();
        const angle = dist > 0.01 ? beamDir.angleTo(toPlayer.clone().normalize()) : Math.PI;

        const seenByTower = !gameState.inVent &&
                            gameState.activeLocker === null &&
                            !gameState.surrendered &&
                            gameState.cloakTimer <= 0 &&
                            dist <= 15.5 &&
                            angle <= 0.46 &&
                            hasLineOfSight(wt.worldPos, camera.position);

        if (seenByTower) {
            wt.alertCharge = Math.min(100, wt.alertCharge + dt * 105);
            highestCamDet = Math.max(highestCamDet, wt.alertCharge);
            wt.lens.material.color.setHex(0xf87171);
            wt.searchBeam.material.color.setHex(0xef4444);
            wt.searchBeam.material.opacity = 0.24;

            if (wt.alertCharge >= 100 || gameState.raidActive) {
                const nearestGuard = guards.reduce((best, g) => {
                    if (g.knockdownTimer > 0 || g.stunTimer > 0 || g.state === 'DETAINING') return best;
                    if (!best) return g;
                    return g.mesh.group.position.distanceTo(camera.position) < best.mesh.group.position.distanceTo(camera.position) ? g : best;
                }, null);
                if (nearestGuard) {
                    nearestGuard.lastKnownPlayerPos = camera.position.clone();
                    triggerRaidState(nearestGuard);
                    setGuardThought(nearestGuard, 'COMBAT', '"Watchtower spotlight locked onto fugitive in yard!"');
                }
            }
        } else {
            wt.alertCharge = Math.max(0, wt.alertCharge - dt * 32);
            wt.lens.material.color.setHex(wt.alertCharge > 20 ? 0xfbbf24 : 0xfef08a);
            wt.searchBeam.material.color.setHex(wt.alertCharge > 20 ? 0xfbbf24 : 0xfef08a);
            wt.searchBeam.material.opacity = wt.alertCharge > 20 ? 0.19 : 0.14;
        }
    }

    if (highestCamDet > gameState.maxDetection) {
        gameState.maxDetection = highestCamDet;
    }
}

const GUARD_WEAPON_CONFIGS = {
    PISTOL: { interval: 0.85, jitter: 0.18, damage: 22, accuracy: 0.72, distancePenalty: 0.032, tracerEvery: 1, soundEvery: 0 },
    ASSAULT_RIFLE: { interval: 0.3, jitter: 0.06, damage: 15, accuracy: 0.74, distancePenalty: 0.025, tracerEvery: 1, soundEvery: 0.12 },
    MINIGUN: { interval: 0.055, jitter: 0.008, damage: 1, accuracy: 0.82, distancePenalty: 0.014, tracerEvery: 4, soundEvery: 0.22 }
};

function updateGuards(dt) {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    let highestDetection = 0;
    let anyGuardCombat = false;
    let yieldCandidate = null;

    const playerExposed = !gameState.inVent && gameState.activeLocker === null && gameState.cloakTimer <= 0;

    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        const gPos = g.mesh.group.position;
        g.muzzleFlashTimer = Math.max(0, g.muzzleFlashTimer - dt);
        if (g.muzzleFlashTimer <= 0) g.mesh.muzzleFlash.visible = false;

        if (g.knockdownTimer > 0) {
            g.mesh.alertSprite.visible = false;
            animateArticulatedGuard(g, dt, 0);
            continue;
        }

        if (g.stunTimer > 0) {
            g.stunTimer = Math.max(0, g.stunTimer - dt);
            g.state = 'STUNNED';
            g.mesh.visor.material.color.setHex(0x38bdf8);
            g.mesh.alertSprite.visible = true;
            g.mesh.alertSprite.material.color.setHex(0x38bdf8);
            g.mesh.alertSprite.rotation.y += 4 * dt;
            if (g.stunTimer <= 0) {
                g.state = gameState.raidActive ? 'COMBAT' : 'PATROL';
                setGuardThought(g, g.state);
            }
            animateArticulatedGuard(g, dt, 0);
            continue;
        }

        const toPlayer = new THREE.Vector3(camera.position.x - gPos.x, 0, camera.position.z - gPos.z);
        const distToPlayer = toPlayer.length();

        const guardEye = gPos.clone().add(new THREE.Vector3(0, 1.55, 0));
        const playerEye = camera.position.clone();
        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.mesh.group.rotation.y);
        const angleToPlayer = distToPlayer > 0.01 ? forward.angleTo(toPlayer.clone().normalize()) : 0;

        const sightRange = gameState.flashlightOn ? 16.5 : 13.0;
        const canSeePlayer = playerExposed &&
                             distToPlayer < sightRange &&
                             angleToPlayer < 0.88 &&
                             hasLineOfSight(guardEye, playerEye);

        const hearingRange = gameState.noiseLevel * 1.35;
        const canHearPlayer = playerExposed && !gameState.surrendered && distToPlayer < hearingRange && gameState.noiseLevel > 2.2;

        if (gameState.surrendered && distToPlayer < 12.0 && hasLineOfSight(guardEye, playerEye)) {
            g.state = 'DETAINING';
            g.mesh.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
            g.mesh.visor.material.color.setHex(0xfbbf24);
            g.mesh.alertSprite.visible = true;
            g.mesh.alertSprite.material.color.setHex(0xfbbf24);
            animateArticulatedGuard(g, dt, 0);
            continue;
        }

        if (canSeePlayer) {
            const distFactor = Math.max(0.35, 1 - distToPlayer / (sightRange + 2));
            const visFactor = gameState.isCrouching ? 0.65 : 1.0;
            const prevSusp = g.suspicion;
            g.suspicion = Math.min(100, g.suspicion + dt * 115 * distFactor * visFactor);
            g.lastKnownPlayerPos = camera.position.clone();

            if (prevSusp < 25 && g.suspicion >= 25 && g.state === 'PATROL') {
                sound.playSuspiciousChime();
                setGuardThought(g, 'SUSPICIOUS');
            }

            if (g.suspicion >= 100 || gameState.raidActive) {
                if (g.state !== 'COMBAT') {
                    setGuardThought(g, 'COMBAT');
                }
                g.state = 'COMBAT';
                triggerRaidState(g);
            } else if (g.state === 'PATROL') {
                g.state = 'SUSPICIOUS';
                g.investigateTarget = camera.position.clone();
            }
        } else if (canHearPlayer) {
            g.suspicion = Math.min(100, g.suspicion + dt * 52);
            g.investigateTarget = camera.position.clone();
            if (g.state === 'PATROL') {
                g.state = 'SUSPICIOUS';
                sound.playSuspiciousChime();
                setGuardThought(g, 'SUSPICIOUS');
            }
        } else {
            g.suspicion = Math.max(0, g.suspicion - dt * (gameState.raidActive ? 8 : 22));
            if (g.suspicion <= 0 && g.state === 'SUSPICIOUS') {
                g.state = 'PATROL';
                setGuardThought(g, 'PATROL');
            }
        }

        if (gameState.raidActive && playerExposed && distToPlayer < 22.0 && hasLineOfSight(guardEye, playerEye)) {
            g.state = 'COMBAT';
            g.lastKnownPlayerPos = camera.position.clone();
        }

        highestDetection = Math.max(highestDetection, g.suspicion);

        let moveTarget = null;
        let moveSpeed = 3.2;

        if (g.state === 'COMBAT') {
            anyGuardCombat = true;
            moveSpeed = cfg.permRaid ? 5.8 : 5.1;
            moveTarget = canSeePlayer ? camera.position.clone() : (g.lastKnownPlayerPos || camera.position.clone());

            if (distToPlayer < 1.65 && canSeePlayer && !gameState.surrendered) {
                yieldCandidate = g;
            }

            if (canSeePlayer && distToPlayer < 14.5 && !gameState.surrendered) {
                g.mesh.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
                g.fireCooldown -= dt;
                if (g.fireCooldown <= 0) {
                    const weapon = GUARD_WEAPON_CONFIGS[gameState.enemyWeapon] || GUARD_WEAPON_CONFIGS.PISTOL;
        g.fireCooldown = (weapon.interval + Math.random() * weapon.jitter) * (cfg.permRaid ? 0.78 : 1);
                    g.shotsFired++;
                    const now = performance.now() / 1000;
                    if (now - g.lastShotSoundAt >= weapon.soundEvery) {
                        sound.playGunshot(distToPlayer);
                        emitSoundWave(gPos, 11.0, false);
                        g.lastShotSoundAt = now;
                    }

                    g.mesh.muzzleFlash.visible = true;
                    g.muzzleFlashTimer = gameState.enemyWeapon === 'MINIGUN' ? 0.1 : 0.12;

                    const muzzlePos = gPos.clone().add(new THREE.Vector3(0, 1.45, 0));
                    const hitPt = camera.position.clone().add(new THREE.Vector3(
                        (Math.random() - 0.5) * 0.45,
                        (Math.random() - 0.5) * 0.35,
                        (Math.random() - 0.5) * 0.45
                    ));
                    if (g.shotsFired % weapon.tracerEvery === 0) spawnTracer(muzzlePos, hitPt, 0xfef08a);

                    const hitChance = Math.max(0.2, weapon.accuracy - distToPlayer * weapon.distancePenalty) * (gameState.isCrouching ? 0.65 : 1.0);
                    if (Math.random() < hitChance) {
                        applyPlayerDamage(cfg.oneHit ? 1 : weapon.damage, `Shot by ${g.callsign}`, g);
                    }
                }
            }
        } else if (g.state === 'INVESTIGATE_DECOY' || g.state === 'SUSPICIOUS') {
            moveSpeed = 3.8;
            moveTarget = g.investigateTarget;
            if (moveTarget && Math.hypot(moveTarget.x - gPos.x, moveTarget.z - gPos.z) < 1.35) {
                g.patrolWaitTimer += dt;
                if (g.patrolWaitTimer > 2.2) {
                    g.patrolWaitTimer = 0;
                    g.investigateTarget = null;
                    g.state = 'PATROL';
                    setGuardThought(g, 'PATROL');
                }
            }
        } else {
            moveSpeed = 3.0;
            const wp = g.route[g.routeIndex];
            moveTarget = gridToWorld(wp.gx, wp.gz);
            if (Math.hypot(moveTarget.x - gPos.x, moveTarget.z - gPos.z) < 0.65) {
                g.patrolWaitTimer += dt;
                if (g.patrolWaitTimer > 0.8) {
                    g.patrolWaitTimer = 0;
                    g.routeIndex = (g.routeIndex + 1) % g.route.length;
                }
            }
        }

        let actualSpeed = 0;
        if (moveTarget) {
            const dx = moveTarget.x - gPos.x;
            const dz = moveTarget.z - gPos.z;
            const d = Math.hypot(dx, dz);
            const stopDist = g.state === 'COMBAT' && canSeePlayer ? 4.2 : 0.35;
            if (d > stopDist) {
                const stepX = (dx / d) * moveSpeed * dt;
                const stepZ = (dz / d) * moveSpeed * dt;
                const prevX = gPos.x;
                const prevZ = gPos.z;
                resolveMovementCollision(gPos, stepX, stepZ, 0.45);
                actualSpeed = Math.hypot(gPos.x - prevX, gPos.z - prevZ) / Math.max(0.0001, dt);
                const desiredYaw = Math.atan2(dx, dz);
                g.mesh.group.rotation.y = lerpAngle(g.mesh.group.rotation.y, desiredYaw, dt * 8);
            }
        }

        if (g.state === 'COMBAT') {
            g.mesh.visor.material.color.setHex(0xef4444);
            g.mesh.alertSprite.visible = true;
            g.mesh.alertSprite.material.color.setHex(0xef4444);
            g.mesh.alertSprite.rotation.y += 6 * dt;
        } else if (g.state === 'SUSPICIOUS' || g.state === 'INVESTIGATE_DECOY') {
            g.mesh.visor.material.color.setHex(0xf59e0b);
            g.mesh.alertSprite.visible = true;
            g.mesh.alertSprite.material.color.setHex(0xf59e0b);
            g.mesh.alertSprite.rotation.y += 3 * dt;
        } else {
            g.mesh.visor.material.color.setHex(0x38bdf8);
            g.mesh.alertSprite.visible = false;
        }

        animateArticulatedGuard(g, dt, actualSpeed / 3.2);
    }

    if (yieldCandidate && !gameState.takedownYieldWindow && !gameState.surrendered) {
        gameState.takedownYieldWindow = true;
        gameState.pendingTakedownGuard = yieldCandidate;
        gameState.pendingTakedownReason = `Taken down by ${yieldCandidate.callsign}`;
        updateSurrenderAndYieldBanner();
    } else if (!yieldCandidate && gameState.takedownYieldWindow) {
        gameState.takedownYieldWindow = false;
        gameState.pendingTakedownGuard = null;
        updateSurrenderAndYieldBanner();
    }

    if (gameState.maxDetection > highestDetection) {
        highestDetection = gameState.maxDetection;
    }
    gameState.maxDetection = highestDetection;

    if (gameState.raidActive && !cfg.permRaid && !anyGuardCombat) {
        gameState.raidTimer -= dt;
        if (gameState.raidTimer <= 0) {
            gameState.raidActive = false;
            gameState.raidTimer = 0;
            sound.setRaidAlarm(false);
        }
    }
}

function updateBoss173(dt) {
    if (!bossEntity || gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating) return;

    const toPlayer = new THREE.Vector3(
        camera.position.x - bossEntity.pos.x,
        0,
        camera.position.z - bossEntity.pos.z
    );
    const dist = toPlayer.length();

    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    camForward.y = 0;
    camForward.normalize();

    const dirToBoss = toPlayer.clone().normalize();
    const angle = camForward.angleTo(dirToBoss);
    const bossEye = bossEntity.pos.clone().add(new THREE.Vector3(0, 1.8, 0));
    const playerEye = camera.position.clone();

    const observed = !gameState.inVent &&
                     gameState.activeLocker === null &&
                     angle < 0.72 &&
                     dist < 22.0 &&
                     hasLineOfSight(playerEye, bossEye);

    bossEntity.isObserved = observed;

    if (!observed && !gameState.inVent && gameState.activeLocker === null && !gameState.surrendered) {
        bossEntity.moveCooldown -= dt;
        if (bossEntity.moveCooldown <= 0 && dist > 1.2) {
            bossEntity.moveCooldown = 0.14;
            const stepLen = Math.min(dist - 1.1, 1.55);
            const stepX = dirToBoss.x * stepLen;
            const stepZ = dirToBoss.z * stepLen;
            resolveMovementCollision(bossEntity.pos, stepX, stepZ, 0.55);
            bossEntity.group.rotation.y = Math.atan2(dirToBoss.x, dirToBoss.z);
            sound.playFootstep('sprint', isOutdoorLevel, false);
        }
    } else {
        if (dist > 0.1) {
            bossEntity.group.rotation.y = Math.atan2(dirToBoss.x, dirToBoss.z);
        }
    }

    if (!observed && !gameState.inVent && gameState.activeLocker === null && !gameState.surrendered && dist < 1.85) {
        bossEntity.attackCooldown -= dt;
        if (bossEntity.attackCooldown <= 0) {
            bossEntity.attackCooldown = 0.6;
            applyPlayerDamage(999, 'Snapped by Boss 173 in the dark', null);
        }
    }
}

function triggerRaidState(sourceGuard) {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    if (!gameState.raidActive) {
        gameState.raidActive = true;
        gameState.raidsTriggered++;
        sound.setRaidAlarm(true);
        showPickupToast('FACILITY RAID ALERT', 'Security lockdown triggered — hide in locker, sub-vent [E] or surrender [G]!');
    }
    if (!cfg.permRaid) {
        gameState.raidTimer = gameState.raidMaxTime;
    }
    if (sourceGuard) {
        sourceGuard.lastKnownPlayerPos = camera.position.clone();
    }
}

function applyPlayerDamage(amount, reasonText, attackerGuard = null) {
    if (gameState.phase !== 'PLAYING' || gameState.beingTakenDown || gameState.liftAnimating) return;

    if (gameState.surrendered) {
        return;
    }

    if (levelObjectivesState.shieldCharges > 0) {
        levelObjectivesState.shieldCharges--;
        gameState.shakeIntensity = 0.22;
        renderObjectivesHUD();
        updateHUD();
        showPickupToast('TACTICAL SHIELD BLOCKED HIT', '1-Hit Shield buffer saved your vitals!');
        return;
    }

    gameState.hp = Math.max(0, gameState.hp - amount);
    gameState.shakeIntensity = 0.35;
    sound.playPlayerHit();

    const vig = document.getElementById('damage-vignette');
    if (vig) {
        vig.style.opacity = '1';
        setTimeout(() => { if (vig) vig.style.opacity = '0'; }, 180);
    }

    if (gameState.hp <= 0) {
        triggerEnemyTakedownSequence(attackerGuard, reasonText || 'TAKEN DOWN BY SECURITY');
    }
}

function triggerPlayerDeath(reasonText) {
    if (gameState.phase === 'DEAD') return;
    if (isCoopRoomActive()) {
        gameState.phase = 'COOP_DOWNED';
        gameState.hp = 0;
        gameState.beingTakenDown = false;
        gameState.takedownYieldWindow = false;
        gameState.surrendered = false;
        gameState.isSprinting = false;
        gameState.touchMoveForward = false;
        coopDownedRemaining = COOP_DOWNED_DURATION;
        safeExitPointerLock();
        sound.setRaidAlarm(false);
        sound.playDeathSound();
        document.getElementById('hud').classList.add('hidden');
        const downedScreen = document.getElementById('death-screen');
        document.getElementById('death-title').textContent = 'OPERATIVE DOWNED';
        document.getElementById('death-subtitle').textContent = `${reasonText || 'VITAL SIGNS LOST'} // REVIVE WINDOW ${COOP_DOWNED_DURATION}s`;
        downedScreen.classList.add('flex');
        downedScreen.style.pointerEvents = 'auto';
        downedScreen.style.opacity = '1';
        window.ShadowProtocolOnline?.setPlayerState('downed', 0).catch((error) => setCoopMessage(error.message, true));
        return;
    }
    gameState.phase = 'DEAD';
    gameState.beingTakenDown = false;
    gameState.takedownYieldWindow = false;
    gameState.surrendered = false;
    updateSurrenderAndYieldBanner();
    holoMapActive = false;
    syncHoloMapBadge();
    closeLockpickMinigame(false);
    safeExitPointerLock();
    sound.playDeathSound();
    startCutscene('DEATH', reasonText || 'VITAL SIGNS LOST');

    const lowHpOver = document.getElementById('low-health-overlay');
    if (lowHpOver) {
        lowHpOver.style.opacity = '0';
        lowHpOver.classList.remove('is-active');
    }

    document.getElementById('hud').classList.add('hidden');
    const deathScreen = document.getElementById('death-screen');
    const deathTitle = document.getElementById('death-title');
    const deathSub = document.getElementById('death-subtitle');

    if (deathSub && reasonText) {
        deathSub.textContent = `${reasonText} // Reinitializing Clone...`;
    }

    deathScreen.style.pointerEvents = 'auto';
    deathScreen.style.opacity = '1';

    deathTitle.classList.remove('you-died-text');
    void deathTitle.offsetWidth;
    deathTitle.classList.add('you-died-text');

    setTimeout(() => {
        deathScreen.style.opacity = '0';
        deathScreen.style.pointerEvents = 'none';
        setTimeout(() => {
            deathScreen.classList.remove('flex');
            document.getElementById('hud').classList.remove('hidden');
            gameState.phase = 'PLAYING';
            rebuildFacilityLevel(selectedMazeSize, currentSeedString);
            startCutscene('WAKEUP', 'NEURAL LINK INITIALIZING... // SUBJECT AWAKE');
            requestGamePointerLock();
        }, 850);
    }, 3200);
}

function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function showEscapeCutscene(onComplete) {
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

    const DURATION = 18.0;
    const dialogue = [
        { at: 0.0,  speaker: '[AEGIS PA SYSTEM]',  text: 'WARNING: Main Perimeter Gate breached. Containment protocols failing across Sector 10.' },
        { at: 4.5,  speaker: '[HANDLER // "VEX"]', text: 'You made it through the main gate, Shadow-09! Extraction chopper is inbound on your beacon.' },
        { at: 9.5,  speaker: '[OPERATIVE // YOU]', text: 'Aegis Blacksite is behind me... Tell command Operation Nightfall is finally over.' },
        { at: 14.0, speaker: '[HANDLER // "VEX"]', text: 'Copy that. Welcome back to the surface, operative.' }
    ];

    const originPos = exitPosition ? exitPosition.clone() : (camera ? camera.position.clone() : new THREE.Vector3());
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

        // Smooth camera pull-back & upward pan looking at the Main Gate & night sky
        if (camera) {
            camera.position.set(
                originPos.x + Math.sin(elapsed * 0.22) * 1.8,
                2.2 + elapsed * 0.35,
                originPos.z + 4.5 + elapsed * 0.25
            );
            camera.lookAt(originPos.x, 1.8 + elapsed * 0.12, originPos.z);
        }

        let activeLine = dialogue[0];
        for (let i = 0; i < dialogue.length; i++) {
            if (elapsed >= dialogue[i].at) activeLine = dialogue[i];
        }
        titleEl.textContent = activeLine.speaker;
        bodyEl.textContent = activeLine.text;

        const sec = Math.min(18, Math.floor(elapsed));
        if (badgeEl) badgeEl.textContent = `00:${String(sec).padStart(2, '0')} / 00:18`;
        if (progressEl) progressEl.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

        if (elapsed >= DURATION) {
            finish();
            return;
        }
        rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
}

function triggerPlayerVictory() {
    if (gameState.phase === 'WON') return;
    gameState.phase = 'WON';
    holoMapActive = false;
    syncHoloMapBadge();
    closeLockpickMinigame(false);
    safeExitPointerLock();
    sound.playWinSound();

    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const isStory = Boolean(cfg.isStory) && !isCoopRoomActive();
    const isCoopVictory = Boolean(coopRoomSnapshot && coopCurrentUid);
    const completedLv = currentFloorLevel;
    lastCompletedLevelNumber = completedLv;
    lastCompletedWasStory = isStory;
    const isFinalStoryEscape = isStory && completedLv >= 10;

    if (isStory) {
        if (!storyProgress.storyCompletedLevels.includes(completedLv)) {
            storyProgress.storyCompletedLevels.push(completedLv);
            storyProgress.storyCompletedLevels.sort((a, b) => a - b);
        }
        if (completedLv < 10) {
            storyProgress.storyCurrentLevel = Math.max(storyProgress.storyCurrentLevel, completedLv + 1);
        } else {
            storyProgress.storyCurrentLevel = 10;
        }
        saveStoryProgress(storyProgress);
        refreshStoryUI();
    }

    const showWinOverlay = () => {
        document.getElementById('hud').classList.add('hidden');
        const winScreen = document.getElementById('win-screen');
        winScreen.classList.remove('hidden');
        winScreen.classList.add('flex');
    };

    if (isFinalStoryEscape) {
        document.getElementById('hud').classList.add('hidden');
        showEscapeCutscene(showWinOverlay);
    } else {
        showWinOverlay();
    }

    const rating = gameState.raidsTriggered === 0 ? 'GHOST RANK' : gameState.raidsTriggered <= 2 ? 'INFILTRATOR' : 'SURVIVOR';
    const badgeEl = document.getElementById('win-badge');
    const titleEl = document.getElementById('win-title');
    const descEl = document.getElementById('win-desc');
    const nextBtn = document.getElementById('next-maze-btn');
    const menuBtn = document.getElementById('win-menu-btn');
    const replayBtn = document.getElementById('play-again-btn');

    if (badgeEl) {
        badgeEl.innerHTML = isStory
            ? `LEVEL ${completedLv}/10 CLEARED // <span id="win-rating">${rating}</span>`
            : `EXTRACTION COMPLETE // <span id="win-rating">${rating}</span>`;
    }

    const perksListEl = document.getElementById('win-perks-list');
    const perksCountEl = document.getElementById('win-perks-count');
    const earnedCount = levelObjectivesState.objectives.filter(o => o.completed).length;
    if (perksCountEl) {
        perksCountEl.textContent = `${earnedCount} / ${levelObjectivesState.objectives.length} PERKS`;
    }
    if (perksListEl) {
        perksListEl.innerHTML = levelObjectivesState.objectives.map(obj => {
            const colorClass = obj.completed ? 'text-emerald-300' : 'text-slate-500';
            const badgeText = obj.completed ? `✓ ${obj.perkName}` : `○ ${obj.title} (Incomplete)`;
            return `<div class="flex items-center justify-between ${colorClass}"><span>${badgeText}</span><span>${obj.current}/${obj.target}</span></div>`;
        }).join('');
    }

    if (isCoopVictory) {
        if (titleEl) titleEl.textContent = 'SQUAD EXFILTRATED';
        if (descEl) descEl.textContent = 'Both operatives reached the extraction point. Mission complete.';
        if (nextBtn) nextBtn.classList.add('hidden');
        if (replayBtn) replayBtn.classList.add('hidden');
        if (menuBtn) menuBtn.classList.remove('hidden');
    } else if (isFinalStoryEscape) {
        if (nextBtn) nextBtn.classList.remove('hidden');
        if (replayBtn) replayBtn.classList.remove('hidden');
        if (titleEl) titleEl.textContent = 'FACILITY ESCAPED!';
        if (descEl) descEl.textContent = 'All 10 levels conquered — you broke through the outdoor watchtower maze to freedom!';
        if (nextBtn) nextBtn.textContent = 'REPLAY CAMPAIGN FROM LEVEL 1/10';
        if (menuBtn) menuBtn.classList.remove('hidden');
    } else if (isStory) {
        if (nextBtn) nextBtn.classList.remove('hidden');
        if (replayBtn) replayBtn.classList.remove('hidden');
        const nextLv = Math.min(10, completedLv + 1);
        const nextMeta = getStoryLevelMeta(nextLv);
        if (titleEl) titleEl.textContent = `LEVEL ${completedLv}/10 CLEARED`;
        if (descEl) descEl.textContent = `Lift ascending to Level ${nextLv}/10 — ${nextMeta.title}.`;
        if (nextBtn) nextBtn.textContent = `ADVANCE TO LEVEL ${nextLv}/10`;
        if (menuBtn) menuBtn.classList.remove('hidden');
    } else {
        if (nextBtn) nextBtn.classList.remove('hidden');
        if (replayBtn) replayBtn.classList.remove('hidden');
        const nextSectorLv = Math.min(10, completedLv + 1);
        if (titleEl) titleEl.textContent = 'SECTOR ESCAPED';
        if (descEl) descEl.textContent = `Extraction lift rising to Sector ${nextSectorLv} with new seed.`;
        if (nextBtn) nextBtn.textContent = `ARRIVE AT SECTOR ${nextSectorLv}`;
        if (menuBtn) menuBtn.classList.add('hidden');
    }

    document.getElementById('win-time').textContent = formatTime(gameState.elapsedTime);
    document.getElementById('win-raids').textContent = String(gameState.raidsTriggered);
    document.getElementById('win-items').textContent = String(gameState.itemsCollected);
}
