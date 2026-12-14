// ============================================================================
// 7. INTERACTIVE LOCKPICK MINIGAME CONTROLLER
// ============================================================================
const lpCanvas = document.getElementById('lockpick-canvas');
const lpCtx = lpCanvas ? lpCanvas.getContext('2d') : null;

function openLockpickMinigame(doorObj) {
    if (!doorObj || doorObj.isOpen || lockpickState.active) return;

    lockpickState.active = true;
    lockpickState.targetDoor = doorObj;
    lockpickState.hardMode = Boolean(doorObj.isSolitaryCell);
    lockpickState.totalTumblers = lockpickState.hardMode ? 5 : 3;
    lockpickState.tumblerIndex = 0;
    lockpickState.pickAngle = 0;
    lockpickState.sweetSpotCenter = (Math.random() * (lockpickState.hardMode ? 1.55 : 1.2) - (lockpickState.hardMode ? 0.775 : 0.6));
    lockpickState.sweetSpotWidth = lockpickState.hardMode ? 0.095 : 0.17;
    lockpickState.tension = 0;
    lockpickState.holdingPick = false;
    lockpickState.moveLeft = false;
    lockpickState.moveRight = false;
    lockpickState.feedbackText = 'Align pick angle with sweet spot, then hold tension.';
    lockpickState.flashTimer = 0;
    const label = document.getElementById('lockpick-door-label');
    if (label) label.textContent = lockpickState.hardMode ? 'SOLITARY // HIGH-SECURITY FIVE-PIN CYLINDER' : 'CELL D-09 // MECHANICAL BOLT OVERRIDE';

    safeExitPointerLock();
    document.getElementById('lockpick-modal').classList.remove('hidden');
    updateLockpickUI();
    renderLockpickCanvas();
}

function closeLockpickMinigame(unlockedSuccess = false) {
    lockpickState.active = false;
    lockpickState.holdingPick = false;
    lockpickState.moveLeft = false;
    lockpickState.moveRight = false;
    document.getElementById('lockpick-modal').classList.add('hidden');

    if (unlockedSuccess && lockpickState.targetDoor) {
        const d = lockpickState.targetDoor;
        recordAchievementEvent('lockpick');
        d.isOpen = true;
        if (d.isSolitaryCell && SOLITARY_CELL_DATA) {
            SOLITARY_CELL_DATA.locked = false;
            SOLITARY_CELL_DATA.escaped = true;
            showPickupToast('SOLITARY LOCK RELEASED', 'The heavy gate retracts. Return to the prison block.');
        } else if (PRISON_CELL_DATA) {
            PRISON_CELL_DATA.unlocked = true;
            sound.playCellBreakout();
            emitSoundWave(d.worldPos, 11.0, false);
        }
        if (!d.isSolitaryCell && PRISON_CELL_DATA && !PRISON_CELL_DATA.escaped) {
            PRISON_CELL_DATA.escaped = true;
            gameState.cellDoorAnimTimer = gameState.cellDoorAnimDuration;
            gameState.shakeIntensity = 0.16;
            if (d.lockIndicator) {
                d.lockIndicator.material.color.setHex(0x10b981);
            }
        }
        if (!d.isSolitaryCell) showPickupToast('CELL LOCK PICKED', 'Gate unlocked. Step into the prison wing.');
    }

    lockpickState.targetDoor = null;
    lockpickState.hardMode = false;
    lockpickState.totalTumblers = 3;
    const lockLabel = document.getElementById('lockpick-door-label');
    if (lockLabel) lockLabel.textContent = 'CELL D-09 // MECHANICAL BOLT OVERRIDE';
    if (gameState.phase === 'PLAYING') {
        requestGamePointerLock();
    }
}

function updateLockpickUI() {
    const pinList = document.getElementById('lp-pin-list');
    if (pinList && pinList.children.length !== lockpickState.totalTumblers) {
        pinList.style.gridTemplateColumns = `repeat(${lockpickState.totalTumblers}, minmax(0, 1fr))`;
        pinList.innerHTML = Array.from({ length: lockpickState.totalTumblers }, (_, i) => `<div id="lp-pin-${i}" class="rounded-md px-1.5 py-1.5 border border-slate-700 bg-slate-900/80 text-center font-mono-tech text-[9px] font-bold text-slate-400">PIN #${i + 1}</div>`).join('');
    }
    const stageBadge = document.getElementById('lockpick-stage-badge');
    if (stageBadge) {
        stageBadge.textContent = `PIN ${Math.min(lockpickState.totalTumblers, lockpickState.tumblerIndex + 1)} / ${lockpickState.totalTumblers}`;
    }

    for (let i = 0; i < lockpickState.totalTumblers; i++) {
        const el = document.getElementById(`lp-pin-${i}`);
        if (!el) continue;
        if (i < lockpickState.tumblerIndex) {
            el.className = 'rounded-md px-2 py-1.5 border border-emerald-400/70 bg-emerald-950/50 text-center font-mono-tech text-[10px] font-bold text-emerald-300';
            el.textContent = `TUMBLER #${i + 1} ✓`;
        } else if (i === lockpickState.tumblerIndex) {
            el.className = 'rounded-md px-2 py-1.5 border border-amber-400/75 bg-amber-950/40 text-center font-mono-tech text-[10px] font-bold text-amber-200';
            el.textContent = `TUMBLER #${i + 1} [ACTIVE]`;
        } else {
            el.className = 'rounded-md px-2 py-1.5 border border-slate-700 bg-slate-900/80 text-center font-mono-tech text-[10px] font-bold text-slate-500';
            el.textContent = `TUMBLER #${i + 1}`;
        }
    }

    const tPct = Math.max(0, Math.min(100, Math.round(lockpickState.tension)));
    const bar = document.getElementById('lp-tension-bar');
    const pctEl = document.getElementById('lp-tension-pct');
    const fbEl = document.getElementById('lp-feedback');
    if (bar) bar.style.width = `${tPct}%`;
    if (pctEl) pctEl.textContent = `${tPct}%`;
    if (fbEl) fbEl.textContent = lockpickState.feedbackText;
}

function updateLockpickMinigame(dt) {
    if (!lockpickState.active) return;

    if (lockpickState.flashTimer > 0) {
        lockpickState.flashTimer = Math.max(0, lockpickState.flashTimer - dt);
    }

    const moveDir = (lockpickState.moveRight ? 1 : 0) - (lockpickState.moveLeft ? 1 : 0);
    if (moveDir !== 0 && !lockpickState.holdingPick) {
        lockpickState.pickAngle = Math.max(-0.92, Math.min(0.92, lockpickState.pickAngle + moveDir * 1.15 * dt));
    }

    const distToSweet = Math.abs(lockpickState.pickAngle - lockpickState.sweetSpotCenter);
    const inSweetSpot = distToSweet <= lockpickState.sweetSpotWidth;

    if (lockpickState.holdingPick) {
        if (inSweetSpot) {
            lockpickState.tension = Math.min(100, lockpickState.tension + 54 * dt);
            lockpickState.feedbackText = 'Sweet spot locked! Holding cylinder tension...';
            if (Math.random() < dt * 8) sound.playLockpickTick(880 + lockpickState.tension * 3);

            if (lockpickState.tension >= 100) {
                lockpickState.tumblerIndex++;
                lockpickState.holdingPick = false;
                lockpickState.tension = 0;
                sound.playLockpickTumblerSet();
                lockpickState.flashTimer = 0.25;
                lockpickState.flashColor = 'emerald';

                if (lockpickState.tumblerIndex >= lockpickState.totalTumblers) {
                    updateLockpickUI();
                    renderLockpickCanvas();
                    closeLockpickMinigame(true);
                    return;
                } else {
                    lockpickState.sweetSpotCenter = (Math.random() * (lockpickState.hardMode ? 1.55 : 1.3) - (lockpickState.hardMode ? 0.775 : 0.65));
                    lockpickState.sweetSpotWidth = lockpickState.hardMode
                        ? Math.max(0.065, 0.095 - lockpickState.tumblerIndex * 0.006)
                        : Math.max(0.12, 0.17 - lockpickState.tumblerIndex * 0.015);
                    lockpickState.feedbackText = `Tumbler #${lockpickState.tumblerIndex} set! Probe next pin.`;
                }
            }
        } else {
            const stressRate = (28 + Math.min(45, distToSweet * 42)) * (lockpickState.hardMode ? 1.35 : 1);
            lockpickState.tension = Math.min(100, lockpickState.tension + stressRate * dt);
            lockpickState.feedbackText = lockpickState.pickAngle < lockpickState.sweetSpotCenter
                ? 'High resistance — try shifting pick RIGHT [D / ►]'
                : 'High resistance — try shifting pick LEFT [A / ◄]';

            if (lockpickState.tension >= 100) {
                sound.playLockpickSnap();
                lockpickState.tension = 0;
                lockpickState.holdingPick = false;
                lockpickState.sweetSpotCenter = (Math.random() * 1.2 - 0.6);
                lockpickState.flashTimer = 0.35;
                lockpickState.flashColor = 'rose';
                lockpickState.feedbackText = 'Pick strained! Tension reset — realign sweet spot.';
            }
        }
    } else {
        lockpickState.tension = Math.max(0, lockpickState.tension - 65 * dt);
    }

    updateLockpickUI();
    renderLockpickCanvas();
}

function renderLockpickCanvas() {
    if (!lpCtx || !lpCanvas) return;
    const w = lpCanvas.width;
    const h = lpCanvas.height;
    lpCtx.clearRect(0, 0, w, h);

    lpCtx.fillStyle = '#040811';
    lpCtx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.56;
    const outerR = 64;

    lpCtx.strokeStyle = lockpickState.flashTimer > 0
        ? (lockpickState.flashColor === 'emerald' ? '#10b981' : '#ef4444')
        : '#334155';
    lpCtx.lineWidth = 6;
    lpCtx.beginPath();
    lpCtx.arc(cx, cy, outerR, 0, Math.PI * 2);
    lpCtx.stroke();

    const maxSweep = 1.15;
    const sweetStartAngle = -Math.PI / 2 + (lockpickState.sweetSpotCenter - lockpickState.sweetSpotWidth) * maxSweep;
    const sweetEndAngle = -Math.PI / 2 + (lockpickState.sweetSpotCenter + lockpickState.sweetSpotWidth) * maxSweep;

    lpCtx.strokeStyle = 'rgba(52, 211, 153, 0.32)';
    lpCtx.lineWidth = 10;
    lpCtx.beginPath();
    lpCtx.arc(cx, cy, outerR - 11, sweetStartAngle, sweetEndAngle);
    lpCtx.stroke();

    const plugRotation = (lockpickState.tension / 100) * 0.42 * (Math.abs(lockpickState.pickAngle - lockpickState.sweetSpotCenter) <= lockpickState.sweetSpotWidth ? 1 : -0.35);
    lpCtx.save();
    lpCtx.translate(cx, cy);
    lpCtx.rotate(plugRotation);

    lpCtx.fillStyle = '#1e293b';
    lpCtx.beginPath();
    lpCtx.arc(0, 0, outerR - 18, 0, Math.PI * 2);
    lpCtx.fill();

    lpCtx.fillStyle = '#020617';
    lpCtx.fillRect(-5, -18, 10, 34);
    lpCtx.beginPath();
    lpCtx.arc(0, 12, 11, 0, Math.PI * 2);
    lpCtx.fill();
    lpCtx.restore();

    const pickRad = -Math.PI / 2 + lockpickState.pickAngle * maxSweep;
    const tipX = cx + Math.cos(pickRad) * (outerR - 12);
    const tipY = cy + Math.sin(pickRad) * (outerR - 12);
    const baseX = cx + Math.cos(pickRad + 0.14) * (outerR + 28);
    const baseY = cy + Math.sin(pickRad + 0.14) * (outerR + 28);

    const inSweet = Math.abs(lockpickState.pickAngle - lockpickState.sweetSpotCenter) <= lockpickState.sweetSpotWidth;
    lpCtx.strokeStyle = inSweet ? '#34d399' : '#fbbf24';
    lpCtx.lineWidth = 4;
    lpCtx.beginPath();
    lpCtx.moveTo(baseX, baseY);
    lpCtx.lineTo(tipX, tipY);
    lpCtx.stroke();

    lpCtx.fillStyle = inSweet ? '#6ee7b7' : '#fde68a';
    lpCtx.beginPath();
    lpCtx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    lpCtx.fill();
}
