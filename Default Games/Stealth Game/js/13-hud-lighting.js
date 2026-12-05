// ============================================================================
// 13. DYNAMIC LIGHTING POOL, 3D THOUGHT CALLOUT & HUD / MINIMAP UPDATES
// ============================================================================
function updateDynamicLighting(dt) {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const outdoorNow = isOutdoorLevel;

    if (playerFlashlight) {
        playerFlashlight.intensity = gameState.flashlightOn && !gameState.beingTakenDown ? 3.2 : 0.0;
    }

    if (gameState.cloakTimer > 0) {
        gameState.cloakTimer = Math.max(0, gameState.cloakTimer - dt);
    }
    if (gameState.stunCooldown > 0) {
        gameState.stunCooldown = Math.max(0, gameState.stunCooldown - dt);
    }

    if (gameState.decoysAvailable < gameState.maxDecoys) {
        const rechargeMult = levelObjectivesState.perks.tacticalEdge ? 1.3 : 1.0;
        gameState.decoyRechargeTimer -= dt * rechargeMult;
        if (gameState.decoyRechargeTimer <= 0) {
            gameState.decoysAvailable++;
            gameState.decoyRechargeTimer = gameState.decoyRechargeAvailable < gameState.maxDecoys
                ? gameState.decoyRechargeDuration
                : 0;
        }
    }
    updateDecoyUI();

    if (cfg.lightsOut || outdoorNow || gameState.inVent) {
        for (let i = 0; i < pooledPointLights.length; i++) {
            pooledPointLights[i].intensity = 0;
        }
        return;
    }

    const sorted = ceilingLightCoords
        .map(pt => ({ pt, dSq: (pt.x - camera.position.x) ** 2 + (pt.z - camera.position.z) ** 2 }))
        .sort((a, b) => a.dSq - b.dSq);

    for (let i = 0; i < pooledPointLights.length; i++) {
        const pl = pooledPointLights[i];
        if (i < sorted.length && sorted[i].dSq < 420) {
            pl.position.set(sorted[i].pt.x, WALL_HEIGHT - 0.35, sorted[i].pt.z);
            if (gameState.raidActive) {
                pl.color.setHex(0xef4444);
                pl.intensity = 1.45 + Math.sin(performance.now() * 0.012) * 0.55;
            } else {
                pl.color.setHex(0x93c5fd);
                pl.intensity = 1.25;
            }
        } else {
            pl.intensity = 0;
        }
    }
}

function updateDecoyUI() {
    const pips = document.getElementById('decoy-pips').children;
    for (let i = 0; i < pips.length; i++) {
        if (i < gameState.decoysAvailable) {
            pips[i].className = 'w-2 h-3.5 rounded-sm bg-amber-400 shadow-[0_0_6px_#fbbf24]';
        } else {
            pips[i].className = 'w-2 h-3.5 rounded-sm bg-slate-800 border border-slate-700';
        }
    }

    const bar = document.getElementById('decoy-recharge-bar');
    const status = document.getElementById('decoy-status');
    if (gameState.decoysAvailable >= gameState.maxDecoys) {
        bar.style.width = '100%';
        status.textContent = 'READY';
        status.className = 'text-[9px] font-mono-tech text-amber-300';
    } else {
        const pct = Math.max(0, Math.min(100, (1 - gameState.decoyRechargeTimer / gameState.decoyRechargeDuration) * 100));
        bar.style.width = `${pct}%`;
        status.textContent = `${gameState.decoyRechargeTimer.toFixed(1)}s`;
        status.className = 'text-[9px] font-mono-tech text-slate-400';
    }
}

function updateGuardThoughtCallout3D() {
    const bubble = document.getElementById('guard-thought-3d');
    if (!bubble) return;

    if (gameState.phase !== 'PLAYING' || gameState.activeLocker !== null || gameState.inVent || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) {
        bubble.classList.add('hidden');
        return;
    }

    let targetGuard = null;
    let bestScore = Infinity;

    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        if (g.knockdownTimer > 0) continue;
        const d = g.mesh.group.position.distanceTo(camera.position);
        if (d < 13.5) {
            const priorityBias = (g.state === 'COMBAT' || g.state === 'DETAINING' || g.state === 'STUNNED' || g.state === 'SUSPICIOUS' || g.state === 'INVESTIGATE_DECOY') ? -4.5 : 0;
            const score = d + priorityBias;
            if (score < bestScore) {
                bestScore = score;
                targetGuard = g;
            }
        }
    }

    if (!targetGuard) {
        bubble.classList.add('hidden');
        return;
    }

    const headWorldPos = targetGuard.mesh.group.position.clone().add(new THREE.Vector3(0, 2.52, 0));
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const toHead = headWorldPos.clone().sub(camera.position);
    if (camDir.dot(toHead.normalize()) <= 0.15) {
        bubble.classList.add('hidden');
        return;
    }

    const projected = headWorldPos.clone().project(camera);
    if (projected.z > 1) {
        bubble.classList.add('hidden');
        return;
    }

    const screenX = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const screenY = (-projected.y * 0.5 + 0.5) * window.innerHeight;

    if (screenX < 70 || screenX > window.innerWidth - 70 || screenY < 60 || screenY > window.innerHeight - 70) {
        bubble.classList.add('hidden');
        return;
    }

    const tagEl = document.getElementById('guard-3d-tag');
    const lineEl = document.getElementById('guard-3d-line');
    if (tagEl) tagEl.textContent = `${targetGuard.callsign} // ${targetGuard.thoughtState}`;
    if (lineEl) lineEl.textContent = targetGuard.thoughtText;

    bubble.style.left = `${screenX}px`;
    bubble.style.top = `${screenY}px`;
    bubble.classList.remove('hidden');
}

let sewerSubmergedTime = 0;

function updateSewerEnvironment(dt) {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const uwOverlay = document.getElementById('sewer-underwater-overlay');
    if (cfg.sewerTheme && sewerWaterMesh) {
        // Slowly raise water level over time and animate surface ripples
        if (sewerWaterMesh.position.y < WALL_HEIGHT - 0.5) {
            sewerWaterMesh.position.y += dt * 0.018;
        }
        const posAttr = sewerWaterMesh.geometry.attributes.position;
        const t = performance.now() * 0.0022;
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const z = posAttr.getZ(i);
            posAttr.setY(i, Math.sin(x * 0.65 + t) * Math.cos(z * 0.65 + t * 0.8) * 0.04);
        }
        posAttr.needsUpdate = true;

        const submerged = camera && sewerWaterMesh.position.y >= camera.position.y - 0.12;
        if (submerged) {
            sewerSubmergedTime += dt;
            const suffocateRatio = Math.min(1, sewerSubmergedTime / 14.0);
            if (uwOverlay) {
                uwOverlay.style.opacity = '1';
                uwOverlay.style.background = `radial-gradient(circle at 50% 40%, rgba(13, 148, 136, ${0.22 + suffocateRatio * 0.45}) 0%, rgba(4, 47, 46, ${0.48 + suffocateRatio * 0.42}) 55%, rgba(2, 12, 14, ${0.75 + suffocateRatio * 0.24}) 100%)`;
            }
            if (scene && scene.fog) {
                scene.fog.density = 0.085 + suffocateRatio * 0.18;
            }
            // Start drowning after 8 seconds underwater
            if (sewerSubmergedTime >= 8.0 && gameState.phase === 'PLAYING') {
                gameState.hp = Math.max(0, gameState.hp - dt * 18);
                gameState.shakeIntensity = Math.max(gameState.shakeIntensity, 0.08);
                if (gameState.hp <= 0) {
                    sewerSubmergedTime = 0;
                    triggerPlayerDeath('DROWNED IN THE SEWERS');
                }
            }
        } else {
            sewerSubmergedTime = Math.max(0, sewerSubmergedTime - dt * 2.5);
            if (uwOverlay) uwOverlay.style.opacity = '0';
            if (scene && scene.fog) scene.fog.density = 0.044;
        }
    } else {
        sewerSubmergedTime = 0;
        if (uwOverlay) uwOverlay.style.opacity = '0';
    }

    if (!isSewersLevel || !SEWER_DATA) {
        document.getElementById('sewer-oxygen-row')?.classList.add('hidden');
        document.getElementById('sewer-water-overlay')?.classList.add('hidden');
        return;
    }
    const gx = Math.round(camera.position.x / CELL_SIZE), gz = Math.round(camera.position.z / CELL_SIZE);
    const airPocketKey = `${gx},${gz}`;
    const inAirPocket = SEWER_DATA.airPocketKeys.has(airPocketKey);
    if (inAirPocket && !SEWER_DATA.visitedAirPocketKeys.has(airPocketKey)) {
        SEWER_DATA.visitedAirPocketKeys.add(airPocketKey);
        advanceOptionalObjective('sewer_air_route', 1);
    }
    sewerOxygen = inAirPocket
        ? Math.min(SEWER_OXYGEN_MAX, sewerOxygen + dt * 12)
        : Math.max(0, sewerOxygen - dt * (gameState.isSprinting ? 1.3 : 1));
    const row = document.getElementById('sewer-oxygen-row');
    const overlay = document.getElementById('sewer-water-overlay');
    const bar = document.getElementById('sewer-oxygen-bar');
    const textEl = document.getElementById('sewer-oxygen-text');
    const label = document.getElementById('sewer-oxygen-label');
    row?.classList.remove('hidden');
    overlay?.classList.toggle('hidden', inAirPocket);
    if (bar) {
        bar.style.width = `${(sewerOxygen / SEWER_OXYGEN_MAX) * 100}%`;
        bar.className = sewerOxygen <= 6
            ? 'h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-100'
            : 'h-full bg-gradient-to-r from-sky-500 to-cyan-200 transition-all duration-100';
    }
    if (textEl) textEl.textContent = inAirPocket ? 'AIR POCKET' : `${sewerOxygen.toFixed(1)}s`;
    if (label) label.textContent = inAirPocket ? 'OXYGEN // BREATHING' : 'OXYGEN // UNDERWATER';

    if (sewerOxygen <= 0 && !inAirPocket) {
        sewerAirDamageTimer += dt;
        while (sewerAirDamageTimer >= 1 && gameState.hp > 0) {
            sewerAirDamageTimer -= 1;
            gameState.hp = Math.max(0, gameState.hp - 12);
            if (gameState.hp <= 0) {
                triggerPlayerDeath('DROWNED // OXYGEN DEPLETED');
                break;
            }
        }
    } else {
        sewerAirDamageTimer = 0;
    }

    const gate = SEWER_DATA.exitGate;
    if (gate) {
        const target = levelObjectivesState.liftUnlocked ? 1 : 0;
        SEWER_DATA.exitGateProgress = THREE.MathUtils.lerp(SEWER_DATA.exitGateProgress, target, Math.min(1, dt * 1.6));
        gate.pivot.position.y = SEWER_DATA.exitGateProgress * 3.35;
        if (gate.doorCollider) gate.doorCollider.active = SEWER_DATA.exitGateProgress < 0.94;
        SEWER_DATA.exitGateOpen = SEWER_DATA.exitGateProgress >= 0.94;
    }
}

function updateHUD(dt = 0) {
    const weaponLabel = document.getElementById('hud-weapon-label');
    if (weaponLabel) {
        const weaponNames = { PISTOL: 'SIDEARM', ASSAULT_RIFLE: 'ASSAULT RIFLE', MINIGUN: 'MINIGUN' };
        weaponLabel.textContent = isSewersLevel ? 'NO HOSTILES // SEWER RUN' : `GUARDS // ${weaponNames[gameState.enemyWeapon] || weaponNames.PISTOL}`;
    }
    const hpPct = Math.max(0, Math.min(100, (gameState.hp / Math.max(1, gameState.maxHp)) * 100));
    const hpText = document.getElementById('hud-hp-text');
    const hpBar = document.getElementById('hud-hp-bar');
    const shieldBadge = document.getElementById('hud-shield-badge');

    if (shieldBadge) {
        if (levelObjectivesState.shieldCharges > 0) {
            shieldBadge.classList.remove('hidden');
            shieldBadge.textContent = `SHD ${levelObjectivesState.shieldCharges}`;
        } else {
            shieldBadge.classList.add('hidden');
        }
    }

    if (gameState.maxHp === 1) {
        hpText.textContent = `${gameState.hp}/1 HP`;
    } else {
        hpText.textContent = `${Math.round(gameState.hp)}/${gameState.maxHp}`;
    }
    hpBar.style.width = `${hpPct}%`;

    const lowHpOverlay = document.getElementById('low-health-overlay');
    const lowHpAlertRow = document.getElementById('low-health-alert-row');
    const vitalsPanel = document.getElementById('vitals-panel');
    const isCriticalHp = gameState.phase === 'PLAYING' && !gameState.beingTakenDown && gameState.hp > 0 && gameState.hp <= 35;

    if (isCriticalHp) {
        const severity = Math.max(0.28, Math.min(1.0, (35 - gameState.hp) / 28));
        if (lowHpOverlay) {
            lowHpOverlay.style.setProperty('--low-hp-intensity', severity.toFixed(2));
            lowHpOverlay.classList.add('is-active');
        }
        if (lowHpAlertRow) lowHpAlertRow.classList.remove('hidden');
        if (vitalsPanel) vitalsPanel.classList.add('border-red-500/80');

        const beatInterval = Math.max(0.45, 0.92 - severity * 0.42);
        gameState.heartbeatTimer += dt;
        if (gameState.heartbeatTimer >= beatInterval) {
            gameState.heartbeatTimer = 0;
            sound.playHeartbeatThump(severity);
        }
    } else {
        gameState.heartbeatTimer = 0;
        if (lowHpOverlay) {
            lowHpOverlay.style.opacity = '0';
            lowHpOverlay.classList.remove('is-active');
        }
        if (lowHpAlertRow) lowHpAlertRow.classList.add('hidden');
        if (vitalsPanel) vitalsPanel.classList.remove('border-red-500/80');
    }

    const cloakRow = document.getElementById('cloak-status-row');
    const cloakTimerEl = document.getElementById('hud-cloak-timer');
    if (gameState.cloakTimer > 0) {
        cloakRow.classList.remove('hidden');
        cloakTimerEl.textContent = `${gameState.cloakTimer.toFixed(1)}s`;
    } else {
        cloakRow.classList.add('hidden');
    }

    const ventOver = document.getElementById('vent-duct-overlay');
    if (ventOver) {
        ventOver.style.opacity = gameState.inVent ? '1' : '0';
    }
    const ventStatusEl = document.getElementById('hud-vent-status');
    if (ventStatusEl) {
        if (ventStatusEl.parentElement?.firstChild) ventStatusEl.parentElement.firstChild.textContent = isSewersLevel ? 'AIR POCKETS ' : 'SUB-VENT ';
        ventStatusEl.textContent = isSewersLevel
            ? `${SEWER_DATA?.airPocketCells.length || 0} AIR POCKETS`
            : gameState.inVent ? '-2.25m IN DUCT' : `${VENT_NETWORK.grates.length} HATCHES`;
        ventStatusEl.className = gameState.inVent ? 'text-amber-300 font-bold' : 'text-sky-300 font-bold';
    }

    const survOver = document.getElementById('surrender-overlay');
    if (survOver) {
        survOver.style.opacity = gameState.surrendered ? '1' : '0';
    }

    const phaseEl = document.getElementById('hud-escape-phase');
    const distEl = document.getElementById('hud-dist');
    if (distEl?.parentElement?.firstChild) distEl.parentElement.firstChild.textContent = isSewersLevel ? 'OUTFALL ' : 'LIFT ';
    if (phaseEl) {
        if (isSewersLevel) {
            phaseEl.textContent = levelObjectivesState.liftUnlocked
                ? 'SEWERS // OUTFALL OPEN'
                : `SEWERS // VALVES ${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired}`;
            phaseEl.className = levelObjectivesState.liftUnlocked
                ? 'text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 uppercase truncate max-w-[185px]'
                : 'text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/40 uppercase truncate max-w-[185px]';
        } else if (levelObjectivesState.liftUnlocked) {
            phaseEl.textContent = isOutdoorLevel
                ? 'LVL 10/10 // GATE UNLOCKED'
                : `LVL ${currentFloorLevel}/10 // LIFT UNLOCKED`;
            phaseEl.className = 'text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 uppercase truncate max-w-[185px]';
        } else {
            phaseEl.textContent = isOutdoorLevel
                ? `LVL 10/10 // LOCKS ${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired}`
                : `LVL ${currentFloorLevel}/10 // OBJ ${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired}`;
            phaseEl.className = 'text-[9px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/40 uppercase truncate max-w-[185px]';
        }
    }
    if (distEl) {
        distEl.className = levelObjectivesState.liftUnlocked ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold';
    }

    const stamPct = Math.max(0, Math.min(100, (gameState.stamina / Math.max(1, gameState.maxStamina)) * 100));
    const stamBar = document.getElementById('hud-stamina-bar');
    const stamText = document.getElementById('hud-stamina-text');
    const stamLabel = document.getElementById('hud-stamina-label');
    if (stamBar && stamText && stamLabel) {
        stamBar.style.width = `${stamPct}%`;
        stamText.textContent = `${Math.round(stamPct)}%`;
        if (gameState.staminaExhausted) {
            stamLabel.textContent = 'STAMINA // EXHAUSTED';
            stamLabel.className = 'text-rose-400 font-bold tracking-wider';
            stamText.className = 'text-rose-400 font-bold';
            stamBar.className = 'h-full bg-gradient-to-r from-rose-600 to-amber-500 transition-all duration-75';
        } else if (gameState.isSprinting) {
            stamLabel.textContent = 'STAMINA // SPRINTING';
            stamLabel.className = 'text-cyan-300 font-bold tracking-wider';
            stamText.className = 'text-cyan-300 font-bold';
            stamBar.className = 'h-full bg-gradient-to-r from-cyan-400 to-teal-300 transition-all duration-75';
        } else {
            stamLabel.textContent = 'STAMINA // SPRINT';
            stamLabel.className = 'text-emerald-300 font-bold tracking-wider';
            stamText.className = 'text-emerald-300 font-bold';
            stamBar.className = 'h-full bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-300 transition-all duration-75';
        }
    }

    const stanceIcon = document.getElementById('stance-icon');
    const stanceText = document.getElementById('hud-stance');
    const visBadge = document.getElementById('hud-vis-badge');
    const crosshair = document.getElementById('crosshair-dot');

    if (gameState.beingTakenDown) {
        stanceIcon.textContent = '⚠️';
        stanceText.textContent = 'TAKEDOWN';
        visBadge.textContent = 'LOCKED';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-500/40 shrink-0';
    } else if (gameState.surrendered) {
        stanceIcon.textContent = '🙌';
        stanceText.textContent = `SURRENDER (${gameState.surrenderTimer.toFixed(1)}s)`;
        visBadge.textContent = 'YIELDED';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 shrink-0';
    } else if (gameState.inVent) {
        stanceIcon.textContent = '🕳️';
        stanceText.textContent = 'SUB-VENT (-2.25m)';
        visBadge.textContent = gameState.activeVentCamAlert ? 'VCAM ALERT' : 'UNDERFLOOR';
        visBadge.className = gameState.activeVentCamAlert
            ? 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/40 shrink-0'
            : 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-500/40 shrink-0';
    } else if (gameState.activeLocker !== null) {
        stanceIcon.textContent = '🚪';
        stanceText.textContent = gameState.lockerTransitionMode ? 'LATCHING' : 'IN LOCKER';
        visBadge.textContent = 'CONCEALED';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 shrink-0';
    } else if (gameState.cloakTimer > 0) {
        stanceIcon.textContent = '👻';
        stanceText.textContent = 'CLOAKED';
        visBadge.textContent = 'VIS 5%';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/40 shrink-0';
    } else if (gameState.isCrouching) {
        stanceIcon.textContent = '🥷';
        stanceText.textContent = 'CROUCH';
        visBadge.textContent = 'VIS 45%';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 shrink-0';
    } else if (gameState.isSprinting) {
        stanceIcon.textContent = '🏃';
        stanceText.textContent = 'SPRINT';
        visBadge.textContent = 'VIS 100%';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/30 shrink-0';
    } else {
        stanceIcon.textContent = '🧍';
        stanceText.textContent = 'STAND';
        visBadge.textContent = 'VIS 100%';
        visBadge.className = 'text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 shrink-0';
    }

    if (crosshair) {
        crosshair.className = (gameState.nearestTakedownGuard || gameState.nearestMainObjective)
            ? 'absolute w-2.5 h-2.5 rounded-full bg-rose-400 shadow-[0_0_10px_#fb7185]'
            : 'absolute w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee]';
    }

    const noisePct = Math.min(100, (gameState.noiseLevel / 15) * 100);
    const noiseBar = document.getElementById('hud-noise-bar');
    const noiseLabel = document.getElementById('hud-noise-label');
    noiseBar.style.width = `${Math.max(5, noisePct)}%`;
    if (noisePct > 65) {
        noiseBar.className = 'h-full bg-red-500 rounded-full transition-all duration-75';
        noiseLabel.textContent = 'LOUD';
        noiseLabel.className = 'text-red-400 font-bold';
    } else if (noisePct > 25) {
        noiseBar.className = 'h-full bg-amber-400 rounded-full transition-all duration-75';
        noiseLabel.textContent = 'STEP';
        noiseLabel.className = 'text-amber-300';
    } else {
        noiseBar.className = 'h-full bg-cyan-400 rounded-full transition-all duration-75';
        noiseLabel.textContent = 'SILENT';
        noiseLabel.className = 'text-cyan-400';
    }

    const ring = document.getElementById('detection-ring');
    const stealthEye = document.getElementById('stealth-eye');
    const circumference = 150.8;
    const detRatio = Math.min(1, gameState.maxDetection / 100);
    ring.style.strokeDashoffset = String(circumference * (1 - detRatio));

    if (gameState.raidActive) {
        ring.style.stroke = '#ef4444';
        stealthEye.textContent = 'COMPROMISED';
        stealthEye.className = 'absolute -bottom-5 text-[9px] font-mono-tech uppercase tracking-widest px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-500/50 whitespace-nowrap';
    } else if (gameState.surrendered) {
        ring.style.stroke = '#fbbf24';
        stealthEye.textContent = 'SURRENDERED';
        stealthEye.className = 'absolute -bottom-5 text-[9px] font-mono-tech uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/50 whitespace-nowrap';
    } else if (gameState.inVent) {
        ring.style.stroke = '#38bdf8';
        stealthEye.textContent = 'SUB-VENT';
        stealthEye.className = 'absolute -bottom-5 text-[9px] font-mono-tech uppercase tracking-widest px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-500/50 whitespace-nowrap';
    } else if (gameState.maxDetection > 20) {
        ring.style.stroke = '#f59e0b';
        stealthEye.textContent = 'SUSPICIOUS';
        stealthEye.className = 'absolute -bottom-5 text-[9px] font-mono-tech uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/50 whitespace-nowrap';
    } else {
        ring.style.stroke = '#22d3ee';
        stealthEye.textContent = gameState.activeLocker !== null ? 'CONCEALED' : 'HIDDEN';
        stealthEye.className = 'absolute -bottom-5 text-[9px] font-mono-tech uppercase tracking-widest px-1.5 py-0.5 rounded bg-slate-950/85 text-cyan-400 border border-cyan-500/30 whitespace-nowrap';
    }

    const banner = document.getElementById('status-banner');
    const label = document.getElementById('status-label');
    const sub = document.getElementById('status-sub');
    const raidBarWrap = document.getElementById('raid-bar-container');
    const raidBarFill = document.getElementById('raid-bar-fill');
    const raidFrame = document.getElementById('raid-frame');
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;

    if (gameState.beingTakenDown) {
        banner.className = 'glass-panel rounded-lg px-3.5 py-1.5 text-center border-red-500 bg-red-950/80';
        label.textContent = 'TAKEDOWN IN PROGRESS';
        label.className = 'text-xs font-bold tracking-widest uppercase text-red-300';
        sub.textContent = gameState.takedownReason;
        raidBarWrap.classList.add('hidden');
        raidFrame.className = 'raid-active-border';
        sound.setRaidAlarm(false);
    } else if (gameState.surrendered) {
        banner.className = 'glass-panel rounded-lg px-3.5 py-1.5 text-center border-amber-400 bg-amber-950/60';
        label.textContent = `SURRENDERED // ${gameState.surrenderTimer.toFixed(1)}s`;
        label.className = 'text-xs font-bold tracking-widest uppercase text-amber-300';
        sub.textContent = 'Hands raised — press [G] again to rise and resume movement';
        raidBarWrap.classList.add('hidden');
        raidFrame.className = '';
    } else if (gameState.raidActive) {
        banner.className = 'glass-panel rounded-lg px-3.5 py-1.5 text-center border-red-500 bg-red-950/60';
        label.textContent = cfg.permRaid ? 'PERMANENT RAID LOCKDOWN' : 'RAID ALERT // LOCKDOWN';
        label.className = 'text-xs font-bold tracking-widest uppercase text-red-400';
        if (cfg.permRaid) {
            sub.textContent = 'Permanent Raid — surrender [G], sub-vent [E] or stun [X]';
            raidBarWrap.classList.add('hidden');
        } else {
            sub.textContent = `Search timer: ${Math.max(0, gameState.raidTimer).toFixed(1)}s • [G] Surrender`;
            raidBarWrap.classList.remove('hidden');
            const rPct = Math.max(0, Math.min(100, (gameState.raidTimer / gameState.raidMaxTime) * 100));
            raidBarFill.style.width = `${rPct}%`;
        }
        raidFrame.className = 'raid-active-border';
    } else {
        banner.className = 'glass-panel rounded-lg px-3.5 py-1.5 text-center border-cyan-500/40';
        label.textContent = gameState.inVent ? 'SUB-LEVEL VENT (-2.25m)' : (isOutdoorLevel ? 'OUTDOOR SECTOR // STEALTH' : 'STEALTH // UNDETECTED');
        label.className = 'text-xs font-bold tracking-widest uppercase text-cyan-400';
        sub.textContent = levelObjectivesState.liftUnlocked
            ? 'Lift unlocked! Head to the green extraction zone'
            : `Main Obj: ${levelObjectivesState.mainCompleted}/${levelObjectivesState.mainRequired} • [E] Act • [G] Yield`;
        raidBarWrap.classList.add('hidden');
        raidFrame.className = '';
    }

    updateSurrenderAndYieldBanner();

    const timerCfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    document.getElementById('hud-timer').textContent = formatTime(timerCfg.timeLimit ? Math.max(0, timerCfg.timeLimit - gameState.elapsedTime) : gameState.elapsedTime);
    const distMeters = Math.round(camera.position.distanceTo(exitPosition) / CELL_SIZE * 3);
    document.getElementById('hud-dist').textContent = `${distMeters}m`;

    drawMinimap();
}

function drawMinimap() {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#04070d';
    ctx.fillRect(0, 0, w, h);

    const viewCells = gameState.radarBoost ? 23 : 15;
    const cellPx = w / viewCells;
    const pGridX = camera.position.x / CELL_SIZE;
    const pGridZ = camera.position.z / CELL_SIZE;

    // Anchor the view on cell centers. Subtracting a fractional half-width before
    // flooring shifts every tile one cell away from the player on odd-sized views.
    const startGx = Math.floor(pGridX) - Math.floor(viewCells / 2);
    const startGz = Math.floor(pGridZ) - Math.floor(viewCells / 2);

    for (let rz = 0; rz < viewCells; rz++) {
        for (let rx = 0; rx < viewCells; rx++) {
            const gx = startGx + rx;
            const gz = startGz + rz;
            if (gz < 0 || gz >= MAP_ROWS || gx < 0 || gx >= MAP_COLS) continue;

            const cell = FACILITY_MAP[gz][gx];
            const px = rx * cellPx;
            const py = rz * cellPx;

            if (cell === 1) {
                ctx.fillStyle = isOutdoorLevel ? '#23302c' : '#1e293b';
                ctx.fillRect(px, py, cellPx + 0.4, cellPx + 0.4);
            } else if (cell === 4) {
                ctx.fillStyle = isSewersLevel ? '#0e7490' : '#422006';
                ctx.fillRect(px, py, cellPx + 0.4, cellPx + 0.4);
            } else if (cell === 5 || cell === 7) {
                ctx.fillStyle = '#d97706';
                ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            } else if (cell === 6) {
                ctx.fillStyle = '#0284c7';
                ctx.fillRect(px + 1.5, py + 1.5, cellPx - 3, cellPx - 3);
            } else if (cell === 9) {
                ctx.fillStyle = levelObjectivesState.liftUnlocked ? '#10b981' : '#ef4444';
                ctx.fillRect(px, py, cellPx, cellPx);
            }
        }
    }

    // Draw required Main Objective nodes on minimap
    for (let mIdx = 0; mIdx < MAIN_OBJECTIVE_NODES.length; mIdx++) {
        const node = MAIN_OBJECTIVE_NODES[mIdx];
        const mx = (node.gx - startGx + 0.5) * cellPx;
        const my = (node.gz - startGz + 0.5) * cellPx;
        if (mx >= -8 && mx <= w + 8 && my >= -8 && my <= h + 8) {
            ctx.fillStyle = node.completed ? '#10b981' : '#f43f5e';
            ctx.beginPath();
            ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.2;
    for (let dIdx = 0; dIdx < VENT_NETWORK.ducts.length; dIdx++) {
        const duct = VENT_NETWORK.ducts[dIdx];
        ctx.beginPath();
        for (let p = 0; p < duct.points.length; p++) {
            const pt = duct.points[p];
            const mx = ((pt.x / CELL_SIZE) - startGx + 0.5) * cellPx;
            const my = ((pt.z / CELL_SIZE) - startGz + 0.5) * cellPx;
            if (p === 0) ctx.moveTo(mx, my);
            else ctx.lineTo(mx, my);
        }
        ctx.stroke();
    }

    for (let gIdx = 0; gIdx < VENT_NETWORK.grates.length; gIdx++) {
        const grate = VENT_NETWORK.grates[gIdx];
        const mx = ((grate.worldPos.x / CELL_SIZE) - startGx + 0.5) * cellPx;
        const my = ((grate.worldPos.z / CELL_SIZE) - startGz + 0.5) * cellPx;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(mx - 2, my - 2, 4, 4);
    }

    for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        if (g.knockdownTimer > 0) continue;
        const gx = g.mesh.group.position.x / CELL_SIZE;
        const gz = g.mesh.group.position.z / CELL_SIZE;
        const mx = (gx - startGx + 0.5) * cellPx;
        const my = (gz - startGz + 0.5) * cellPx;

        if (mx >= -6 && mx <= w + 6 && my >= -6 && my <= h + 6) {
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(-g.mesh.group.rotation.y);
            ctx.fillStyle = g.stunTimer > 0 ? '#38bdf8' : (g.state === 'COMBAT' ? '#ef4444' : '#f97316');
            ctx.beginPath();
            ctx.moveTo(0, -4.5);
            ctx.lineTo(3.5, 3.5);
            ctx.lineTo(-3.5, 3.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    if (bossEntity) {
        const bx = bossEntity.pos.x / CELL_SIZE;
        const bz = bossEntity.pos.z / CELL_SIZE;
        const mx = (bx - startGx + 0.5) * cellPx;
        const my = (bz - startGz + 0.5) * cellPx;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
    }

    const centerX = (pGridX - startGx + 0.5) * cellPx;
    const centerY = (pGridZ - startGz + 0.5) * cellPx;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(-gameState.yaw);

    ctx.fillStyle = gameState.inVent ? 'rgba(56, 189, 248, 0.32)' : 'rgba(34, 211, 238, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, cellPx * 3.2, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = gameState.surrendered ? '#fbbf24' : (gameState.inVent ? '#38bdf8' : '#22d3ee');
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
