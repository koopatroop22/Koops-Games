// ============================================================================
// 09A. FACILITY SECURITY // FICTIONAL ALERT STATE, RADIO & RELEASEABLE SHUTTERS
// ============================================================================
// This state is separate from the existing raid/combat mode. Escalation alone never
// grants awareness of the player. Security shutters only close ordinary doors;
// the existing interaction always permits opening them from either side.
const FACILITY_SECURITY_TIERS = [
    { label: 'ROUTINE', color: '#22d3ee', announcement: 'Facility PA: Routine security operations.' },
    { label: 'SUSPICIOUS', color: '#fbbf24', announcement: 'Facility PA: Irregularity reported. Inspection requested.' },
    { label: 'HIGH ALERT', color: '#fb923c', announcement: 'Facility PA: Security alert elevated. Patrols notified.' },
    { label: 'FULL LOCKDOWN', color: '#ef4444', announcement: 'Facility PA: Lockdown active. Security shutters closing; manual door release remains available.' }
];
const facilitySecurity = {
    enabled: false, tier: 0, score: 0, hold: 0, scanClock: 0,
    clock: 0, message: '', messageUntil: 0, announcedAt: -Infinity,
    doors: new Map(), absent: new Map(), shutters: []
};

function readFacilitySecurityTier() {
    return facilitySecurity.enabled ? facilitySecurity.tier : 0;
}

function setFacilitySecurityMessage(message, duration = 5.5) {
    facilitySecurity.message = message;
    facilitySecurity.messageUntil = facilitySecurity.clock + duration;
}

function setFacilitySecurityTier(tier, silent = false) {
    if (facilitySecurity.tier === tier && !silent) return;
    facilitySecurity.tier = tier;
    if (tier === 3) {
        for (const shutter of facilitySecurity.shutters) shutter.closePending = true;
    } else {
        for (const shutter of facilitySecurity.shutters) shutter.closePending = false;
    }
    if (!silent) setFacilitySecurityMessage(FACILITY_SECURITY_TIERS[tier].announcement);
}

function facilitySecurityActorsAvailable() {
    return !isSewersLevel && gameState.phase !== 'EDITOR_3D' &&
        (GUARD_PATROLS.length > 0 || securityCameras.length > 0 ||
            watchtowers.length > 0 || (VENT_NETWORK.ventCams || []).length > 0);
}

// Called by spawnGuards() after the facility, doors and objective consoles are
// rebuilt, before the player state is reset. Do not read stale raid/player state.
function resetFacilitySecurity() {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    facilitySecurity.enabled = facilitySecurityActorsAvailable();
    facilitySecurity.score = facilitySecurity.enabled && cfg.permRaid ? 100 : 0;
    facilitySecurity.hold = 0;
    facilitySecurity.scanClock = 0;
    facilitySecurity.clock = 0;
    facilitySecurity.announcedAt = -Infinity;
    facilitySecurity.message = '';
    facilitySecurity.messageUntil = 0;
    facilitySecurity.absent.clear();
    facilitySecurity.doors = new Map(doors.map(door => [door, {
        open: Boolean(door.isOpen), time: 0, reported: Boolean(door.isOpen), ignored: false
    }]));
    // Rebuild has already disposed old geometry and bucket colliders.
    facilitySecurity.shutters = [];
    if (facilitySecurity.enabled && !isOutdoorLevel) buildFacilitySecurityShutters();
    setFacilitySecurityTier(facilitySecurity.enabled && cfg.permRaid ? 3 : 0, true);
    if (facilitySecurity.tier === 3) setFacilitySecurityMessage(FACILITY_SECURITY_TIERS[3].announcement);
    renderFacilitySecurityHUD();
}

// Surrender moves the player into the holding cell without a level rebuild.
// Keep the existing meshes, but clear alarms/shutter closures and baseline incidents.
function resetFacilitySecurityAfterDetention() {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    facilitySecurity.score = facilitySecurity.enabled && cfg.permRaid ? 100 : 0;
    facilitySecurity.hold = 0;
    facilitySecurity.scanClock = 0;
    facilitySecurity.clock = 0;
    facilitySecurity.announcedAt = -Infinity;
    facilitySecurity.message = '';
    facilitySecurity.messageUntil = 0;
    radioSubtitleTimer = 0;
    document.getElementById('radio-subtitle')?.classList.add('hidden');
    facilitySecurity.absent = new Map(guards.filter(g => g.knockdownTimer > 0 || g.state === 'KNOCKED_OUT')
        .map(g => [g, { time: 0, reported: true }]));
    facilitySecurity.doors = new Map(doors.map(door => [door, {
        open: Boolean(door.isOpen), time: 0, reported: Boolean(door.isOpen), ignored: false
    }]));
    for (const shutter of facilitySecurity.shutters) {
        shutter.progress = 0;
        shutter.panel.visible = false;
        shutter.collider.active = false;
        if (shutter.securityClosed) {
            shutter.door.isOpen = true;
            const memory = facilitySecurity.doors.get(shutter.door);
            if (memory) { memory.open = true; memory.reported = true; }
        }
        shutter.securityClosed = false;
        shutter.closePending = false;
    }
    setFacilitySecurityTier(facilitySecurity.enabled && cfg.permRaid ? 3 : 0, true);
    if (facilitySecurity.tier === 3) {
        // Preserve permanent-raid rules on the original custody/respawn path.
        gameState.raidActive = true;
        gameState.raidTimer = 999;
        sound.setRaidAlarm(true);
        setFacilitySecurityMessage(FACILITY_SECURITY_TIERS[3].announcement);
    }
    renderFacilitySecurityHUD();
}

function isFacilitySecurityOptionalDoor(door) {
    if (!door || door.isCellDoor || door.isSolitaryCell) return false;
    const floor = door.floor || 0;
    const room = SIDE_ROOMS.find(item => item.doorX === door.gx && item.doorZ === door.gz && (item.floor || 0) === floor);
    if (!room) return false; // prison gate, lift, custom or unique doors excluded
    const inOrNearRoom = (gx, gz) => Math.abs(gx - room.cx) <= room.halfW + 1 &&
        Math.abs(gz - room.cz) <= room.halfD + 1;
    if (MAIN_OBJECTIVE_NODES.some(node => (node.floor || 0) === floor &&
        inOrNearRoom(node.gx, node.gz))) return false;
    if (CCTV_TERMINALS.some(terminal => (terminal.floor || 0) === floor &&
        inOrNearRoom((terminal.worldPos?.x || 0) / CELL_SIZE, (terminal.worldPos?.z || 0) / CELL_SIZE))) return false;
    if (floor === 0 && (inOrNearRoom(PLAYER_START.gx, PLAYER_START.gz) ||
        inOrNearRoom(exitPosition.x / CELL_SIZE, exitPosition.z / CELL_SIZE))) return false;
    return room;
}

function buildFacilitySecurityShutters() {
    if (!levelGroup) return;
    const eligible = doors.map(door => ({ door, room: isFacilitySecurityOptionalDoor(door) }))
        .filter(item => item.room).slice(0, 4);
    for (const { door, room } of eligible) {
        const horizontal = room.doorZ === room.cz - room.halfD - 1 ||
            room.doorZ === room.cz + room.halfD + 1;
        const width = CELL_SIZE * 0.83;
        const height = 2.78;
        const shutterGroup = new THREE.Group();
        shutterGroup.position.copy(door.worldPos);
        shutterGroup.rotation.y = horizontal ? 0 : Math.PI / 2;
        const header = new THREE.Mesh(
            new THREE.BoxGeometry(width + 0.1, 0.22, 0.37),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.64, metalness: 0.65 })
        );
        header.position.y = height + 0.18;
        shutterGroup.add(header);
        const statusLamp = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.58, 0.055, 0.39),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee })
        );
        statusLamp.position.y = height + 0.17;
        shutterGroup.add(statusLamp);
        const panel = new THREE.Group();
        const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x465569, roughness: 0.5, metalness: 0.72 });
        const slatMaterial = new THREE.MeshStandardMaterial({ color: 0x202a38, roughness: 0.57, metalness: 0.7 });
        panel.add(new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.24), panelMaterial));
        for (let i = 1; i < 8; i++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.035, 0.27), slatMaterial);
            slat.position.y = -height / 2 + i * height / 8;
            panel.add(slat);
        }
        panel.position.y = height;
        panel.scale.y = 0.01;
        panel.visible = false;
        shutterGroup.add(panel);
        levelGroup.add(shutterGroup);
        const c = {
            minX: door.worldPos.x - (horizontal ? width / 2 : 0.15),
            maxX: door.worldPos.x + (horizontal ? width / 2 : 0.15),
            minZ: door.worldPos.z - (horizontal ? 0.15 : width / 2),
            maxZ: door.worldPos.z + (horizontal ? 0.15 : width / 2),
            height, floor: door.floor || 0, dynamic: true, active: false
        };
        // Separate from door.doorCollider: existing door animations never override it.
        coverColliders.push(c);
        registerColliderInBuckets(c);
        facilitySecurity.shutters.push({ door, panel, statusLamp, collider: c, height,
            progress: 0, closePending: false, securityClosed: false });
    }
}

function isFacilityShutterOccupied(shutter, clearance = 0.9) {
    const { door, collider: c } = shutter;
    const near = (x, z, floor) => floor === (door.floor || 0) &&
        x >= c.minX - clearance && x <= c.maxX + clearance &&
        z >= c.minZ - clearance && z <= c.maxZ + clearance;
    if (camera && !gameState.inVent && near(camera.position.x, camera.position.z, gameState.subfloorIndex)) return true;
    if (isCoopRoomActive() && coopRemotePlayer && coopRemotePlayer.connected !== false) {
        const remoteFloor = Math.max(0, Math.round(((Number(coopRemotePlayer.y) || 1.72) - 1.72) / FACILITY_FLOOR_HEIGHT));
        if (near(coopRemotePlayer.x, coopRemotePlayer.z, remoteFloor)) return true;
    }
    return guards.some(g => g.mesh?.group && near(g.mesh.group.position.x, g.mesh.group.position.z, g.floor));
}

function updateFacilitySecurityShutters(dt) {
    for (const shutter of facilitySecurity.shutters) {
        const { door, panel, statusLamp, collider, height } = shutter;
        const lockdown = facilitySecurity.tier === 3;
        // Closing is one-shot per lockdown. Once an operative reopens a shutter
        // with the normal interaction, it will not auto-close until another alarm.
        const occupied = isFacilityShutterOccupied(shutter);
        if (lockdown && shutter.closePending && !occupied) {
            shutter.closePending = false;
            if (door.isOpen) {
                door.isOpen = false;
                shutter.securityClosed = true;
                const memory = facilitySecurity.doors.get(door);
                if (memory) { memory.open = false; memory.time = 0; memory.reported = false; }
            }
        }
        if (door.isOpen) shutter.securityClosed = false;
        if (!lockdown && shutter.securityClosed) {
            door.isOpen = true; // release only the shutters that the system closed
            shutter.securityClosed = false;
            const memory = facilitySecurity.doors.get(door);
            if (memory) { memory.open = true; memory.reported = true; }
        }
        // An already closed shutter does not open on approach. Only release an
        // occupied plane (e.g. an actor teleported there), not an adjacent player.
        const unsafeToClose = shutter.progress > 0.85 ? isFacilityShutterOccupied(shutter, 0.05) : occupied;
        const target = lockdown && !shutter.closePending && !door.isOpen && !unsafeToClose ? 1 : 0;
        shutter.progress = Math.max(0, Math.min(1,
            shutter.progress + Math.sign(target - shutter.progress) * Math.min(Math.abs(target - shutter.progress), dt * 2.4)));
        panel.visible = shutter.progress > 0.015;
        panel.scale.y = Math.max(0.01, shutter.progress);
        panel.position.y = height - shutter.progress * height / 2;
        collider.active = target === 1 && shutter.progress > 0.85;
        statusLamp.material.color.setHex(lockdown ? 0xef4444 : facilitySecurity.tier > 0 ? 0xf59e0b : 0x22d3ee);
    }
}

function guardCanReportFacilityIncident(guard) {
    return guard && !guard.isReinforcement && !(guard.knockdownTimer > 0) && !(guard.stunTimer > 0) &&
        guard.state !== 'KNOCKED_OUT' && guard.state !== 'STUNNED' &&
        guard.state !== 'COMBAT' && guard.state !== 'DETAINING' && Boolean(guard.mesh?.group);
}

function getFacilityIncidentObserver(position, floor, maxRange, excluded = null, requireSight = true) {
    let best = null, bestDist = maxRange;
    for (const guard of guards) {
        if (guard === excluded || !guardCanReportFacilityIncident(guard) || guard.floor !== floor) continue;
        const p = guard.mesh.group.position;
        const dist = Math.hypot(p.x - position.x, p.z - position.z);
        if (dist >= bestDist) continue;
        if (requireSight && !hasLineOfSight(p.clone().add(new THREE.Vector3(0, 1.3, 0)),
            new THREE.Vector3(position.x, floor * FACILITY_FLOOR_HEIGHT + 1.3, position.z))) continue;
        best = guard;
        bestDist = dist;
    }
    return best;
}

function radioFacilityIncident(observer, location, floor, message, points) {
    if (!facilitySecurity.enabled || !observer || !guardCanReportFacilityIncident(observer)) return;
    const override = gameState.storySecurityOverride ? 0.76 : 1;
    facilitySecurity.score = Math.min(100, facilitySecurity.score + points * override);
    facilitySecurity.hold = Math.max(facilitySecurity.hold, 8);
    // Tell nearby fictional patrols to investigate the incident, never the player's
    // current location. Direct detection remains in the original guard logic.
    const assign = guard => {
        if (!guardCanReportFacilityIncident(guard) || !['PATROL', 'SUSPICIOUS'].includes(guard.state)) return;
        guard.state = 'INVESTIGATE_DECOY';
        guard.suspicion = Math.max(guard.suspicion || 0, 12);
        guard.patrolWaitTimer = 0;
        guard.investigateTarget = new THREE.Vector3(location.x, floor * FACILITY_FLOOR_HEIGHT + 1.72, location.z);
    };
    assign(observer);
    const partner = getFacilityIncidentObserver(location, floor, 12, observer, false);
    if (partner) {
        assign(partner);
        partner.radioIconTimer = Math.max(partner.radioIconTimer || 0, 3);
    }
    observer.radioIconTimer = Math.max(observer.radioIconTimer || 0, 3);
    // One subtitled radio transmission per incident, throttled globally.
    if (facilitySecurity.clock - facilitySecurity.announcedAt >= 3.5) {
        facilitySecurity.announcedAt = facilitySecurity.clock;
        setGuardThought(observer, 'INVESTIGATE_DECOY', '"' + message + '"');
        if (radioSubtitleTimer <= 0) showRadioSubtitle(observer.callsign + ': ' + message);
        setFacilitySecurityMessage(observer.callsign + ': ' + message, 5);
    }
}

function scanFacilitySecurityIncidents(dt) {
    if (gameState.raidActive) {
        // Response units open doors during a raid. Those openings are expected,
        // so never report them afterwards as fresh incidents.
        for (const [door, memory] of facilitySecurity.doors) {
            if (door.isOpen && !memory.open) memory.ignored = true;
            if (!door.isOpen) { memory.ignored = false; memory.reported = false; }
            memory.open = Boolean(door.isOpen);
            memory.time = 0;
        }
        return;
    }
    for (const [door, memory] of facilitySecurity.doors) {
        if (!door.isOpen) {
            memory.open = false; memory.time = 0; memory.ignored = false; memory.reported = false;
            continue;
        }
        if (!memory.open) {
            memory.open = true; memory.time = 0; memory.ignored = false; memory.reported = false;
        }
        memory.time += dt;
        if (memory.ignored || memory.reported || memory.time < 3.5 || door.isCellDoor || door.isSolitaryCell) continue;
        const pos = door.worldPos || door.gatePosition;
        if (!pos) continue;
        const observer = getFacilityIncidentObserver(pos, door.floor || 0, 7.5);
        if (observer) {
            memory.reported = true;
            radioFacilityIncident(observer, pos, door.floor || 0, 'Unexpected open door. Investigating the irregularity.', 27);
        }
    }
    for (const guard of guards) {
        if (guard.isReinforcement || !guard.mesh?.group) continue;
        if (!(guard.knockdownTimer > 0 || guard.state === 'KNOCKED_OUT')) {
            facilitySecurity.absent.delete(guard);
            continue;
        }
        const record = facilitySecurity.absent.get(guard) || { time: 0, reported: false };
        facilitySecurity.absent.set(guard, record);
        if (record.reported) continue;
        record.time += dt;
        const location = guard.mesh.group.position;
        const witness = getFacilityIncidentObserver(location, guard.floor, 8, guard, true);
        const missingCheck = !witness && record.time >= 12
            ? getFacilityIncidentObserver(location, guard.floor, Infinity, guard, false) : null;
        const observer = witness || missingCheck;
        if (!observer) continue;
        record.reported = true;
        radioFacilityIncident(observer, location, guard.floor, witness
            ? guard.callsign + ' is down. Reporting a missing patrol.'
            : guard.callsign + ' missed the status check. Requesting an inspection.', witness ? 46 : 39);
    }
}

function updateFacilitySecurity(dt) {
    if (!facilitySecurity.enabled || gameState.phase !== 'PLAYING' ||
        gameState.liftAnimating || gameState.beingTakenDown || !(dt > 0)) return;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    facilitySecurity.clock += dt;
    facilitySecurity.hold = Math.max(0, facilitySecurity.hold - dt);
    facilitySecurity.scanClock += dt;
    if (facilitySecurity.scanClock >= 0.4) {
        scanFacilitySecurityIncidents(facilitySecurity.scanClock);
        facilitySecurity.scanClock = 0;
    }
    // Existing reinforcements carry a fixed 100 suspicion even when there is
    // no line of sight. Exclude that synthetic floor from our decay logic.
    const detection = guards.some(guard => guard.isReinforcement)
        ? Math.max(0, ...guards.filter(g => !g.isReinforcement && !(g.knockdownTimer > 0) && !(g.stunTimer > 0)).map(g => g.suspicion || 0),
            ...securityCameras.map(cam => cam.alertCharge || 0), ...watchtowers.map(cam => cam.alertCharge || 0),
            ...(VENT_NETWORK.ventCams || []).map(cam => cam.alertCharge || 0))
        : (gameState.maxDetection || 0);
    if (cfg.permRaid || gameState.raidActive) {
        facilitySecurity.score = Math.max(facilitySecurity.score, 91);
        facilitySecurity.hold = Math.max(facilitySecurity.hold, 2.5);
    } else if (detection >= 70) {
        facilitySecurity.score = Math.max(facilitySecurity.score, 56);
        facilitySecurity.hold = Math.max(facilitySecurity.hold, 5);
    } else if (detection >= 25) {
        facilitySecurity.score = Math.max(facilitySecurity.score, 23);
        facilitySecurity.hold = Math.max(facilitySecurity.hold, 4);
    } else if (facilitySecurity.hold === 0) {
        facilitySecurity.score = Math.max(0, facilitySecurity.score - dt * 6);
    }
    // Escalation uses separate thresholds from de-escalation to avoid flicker.
    let targetTier = facilitySecurity.score >= 84 ? 3 : facilitySecurity.score >= 48 ? 2 :
        facilitySecurity.score >= 18 ? 1 : 0;
    if (facilitySecurity.tier === 3 && facilitySecurity.score >= 72) targetTier = 3;
    if (facilitySecurity.tier === 2 && facilitySecurity.score >= 39) targetTier = Math.max(targetTier, 2);
    if (facilitySecurity.tier === 1 && facilitySecurity.score >= 10) targetTier = Math.max(targetTier, 1);
    if (targetTier !== facilitySecurity.tier) setFacilitySecurityTier(targetTier);
    updateFacilitySecurityShutters(dt);
}

function renderFacilitySecurityHUD() {
    const host = document.getElementById('facility-security-status');
    if (!host) return;
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    host.classList.toggle('hidden', !facilitySecurity.enabled || Boolean(cfg.realisticMode));
    const tier = FACILITY_SECURITY_TIERS[readFacilitySecurityTier()];
    const label = document.getElementById('facility-security-label');
    const message = document.getElementById('facility-security-message');
    const bar = document.getElementById('facility-security-meter');
    if (label) {
        if (label.textContent !== tier.label) label.textContent = tier.label;
        label.style.color = tier.color;
    }
    if (bar) {
        bar.style.width = Math.min(100, facilitySecurity.score) + '%';
        bar.style.backgroundColor = tier.color;
    }
    const announcement = facilitySecurity.clock < facilitySecurity.messageUntil
        ? facilitySecurity.message : readFacilitySecurityTier() === 3
            ? 'Manual door release [E] remains available.'
            : 'Facility network monitoring.';
    if (message && message.textContent !== announcement) message.textContent = announcement;
}

