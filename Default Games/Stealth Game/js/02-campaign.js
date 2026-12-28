// ============================================================================
// 2. 10-LEVEL STORY CAMPAIGN & REQUIRED MAIN OBJECTIVE DEFINITIONS
// ============================================================================
const STORY_LEVELS = [
    {
        level: 1,
        code: 'LVL 1/10',
        title: 'CELLBLOCK BREAKOUT',
        mainType: 'BREAKER',
        mainLabel: 'POWER BREAKERS',
        mainVerb: 'Engage',
        mainCount: 2,
        objective: 'Engage 2 Power Breakers to unlock Lift 01.',
        briefing: 'Main objective unlocks the lift; optional tasks grant Shadow Stride, Duct Overclock & Tactical Edge perks!',
        guardBoost: 0,
        cameraBoost: 0,
        outdoor: false
    },
    {
        level: 2,
        code: 'LVL 2/10',
        title: 'CONTAINMENT CORRIDORS',
        mainType: 'BREAKER',
        mainLabel: 'GRID BREAKERS',
        mainVerb: 'Trip',
        mainCount: 2,
        objective: 'Trip 2 Grid Breakers to unlock Sub-Lift 02.',
        briefing: 'Use sub-level vents [E] or decoys [F] to reach both breakers and power up Sub-Lift 02.',
        guardBoost: 1,
        cameraBoost: 1,
        outdoor: false
    },
    {
        level: 3,
        code: 'LVL 3/10',
        title: 'SERVER VAULTS',
        mainType: 'INTEL_DRIVE',
        mainLabel: 'INTEL DRIVES',
        mainVerb: 'Extract',
        mainCount: 2,
        objective: 'Extract 2 Encrypted Intel Drives to unlock Sub-Lift 03.',
        briefing: 'Pull both server drives so lift telemetry authorizes Sub-Lift 03.',
        guardBoost: 1,
        cameraBoost: 2,
        outdoor: false
    },
    {
        level: 4,
        code: 'LVL 4/10',
        title: 'BIO-LABS',
        mainType: 'COOLANT_VALVE',
        mainLabel: 'COOLANT VALVES',
        mainVerb: 'Vent',
        mainCount: 2,
        objective: 'Vent 2 Bio-Coolant Valves to unlock Sub-Lift 04.',
        briefing: 'Release pressure on both bio-coolant valves to unseal Sub-Lift 04.',
        guardBoost: 2,
        cameraBoost: 2,
        outdoor: false
    },
    {
        level: 5,
        code: 'LVL 5/10',
        title: 'REACTOR CATWALKS',
        mainType: 'COOLANT_VALVE',
        mainLabel: 'REACTOR VALVES',
        mainVerb: 'Shut',
        mainCount: 3,
        objective: 'Shut 3 Reactor Valves to unlock Sub-Lift 05.',
        briefing: 'Three reactor valves lock the lift hoist. Complete optional objectives for active perks!',
        guardBoost: 2,
        cameraBoost: 3,
        outdoor: false
    },
    {
        level: 6,
        code: 'LVL 6/10',
        title: 'SECURITY COMMAND',
        mainType: 'SECURITY_RELAY',
        mainLabel: 'SECURITY RELAYS',
        mainVerb: 'Override',
        mainCount: 2,
        objective: 'Override 2 Security Relays to unlock Sub-Lift 06.',
        briefing: 'Bypass both command relays to disengage the lift magnetic lock.',
        guardBoost: 3,
        cameraBoost: 3,
        outdoor: false
    },
    {
        level: 7,
        code: 'LVL 7/10',
        title: 'AIRLOCK APPROACH',
        mainType: 'INTEL_DRIVE',
        mainLabel: 'AIRLOCK KEYS',
        mainVerb: 'Retrieve',
        mainCount: 3,
        objective: 'Retrieve 3 Airlock Access Drives to unlock Sub-Lift 07.',
        briefing: 'Three access drives are required before Sub-Lift 07 will cycle.',
        guardBoost: 3,
        cameraBoost: 4,
        outdoor: false
    },
    {
        level: 8,
        code: 'LVL 8/10',
        title: 'PERIMETER BREACH',
        mainType: 'SECURITY_RELAY',
        mainLabel: 'BULKHEAD RELAYS',
        mainVerb: 'Trip',
        mainCount: 3,
        objective: 'Trip 3 Perimeter Relays to unlock Lift 08.',
        briefing: 'Override all three bulkhead relays to clear Lift 08 for ascent.',
        guardBoost: 4,
        cameraBoost: 4,
        outdoor: false
    },
    {
        level: 9,
        code: 'LVL 9/10',
        title: 'FINAL GATEHOUSE',
        mainType: 'BREAKER',
        mainLabel: 'GATE BREAKERS',
        mainVerb: 'Engage',
        mainCount: 3,
        objective: 'Engage 3 Gatehouse Breakers to unlock the Surface Lift.',
        briefing: 'Final indoor sector: engage all 3 breakers to power the lift to the outdoor maze.',
        guardBoost: 5,
        cameraBoost: 5,
        outdoor: false
    },
    {
        level: 10,
        code: 'LVL 10/10',
        title: 'OUTDOOR WATCHTOWER MAZE',
        mainType: 'GATE_LOCK',
        mainLabel: 'WATCHTOWER LOCKS',
        mainVerb: 'Release',
        mainCount: 3,
        objective: 'Release 3 Watchtower Gate Locks to unlock the Escape Gate.',
        briefing: 'Evade watchtower spotlights in the outdoor maze and release all 3 locks to escape!',
        guardBoost: 4,
        cameraBoost: 0,
        outdoor: true
    }
];

// Story campaigns use distinct, dependency-driven interactive missions.
// Legacy same-type nodes stay available to the standalone/variant modes.
const STORY_MISSIONS = [
    {
        label: 'RESTORE CELLBLOCK POWER',
        summary: 'Recover a replacement fuse, then restore the cellblock power panel.',
        steps: [
            { id: 'fuse', code: 'SPARE FUSE', type: 'FUSE', verb: 'Collect', mode: 'collect', completion: 'REPLACEMENT FUSE SECURED' },
            { id: 'power', code: 'POWER PANEL', type: 'POWER_PANEL', verb: 'Install fuse and restore power', mode: 'hold', duration: 2.8, requires: ['fuse'], completion: 'CELLBLOCK POWER RESTORED' }
        ]
    },
    {
        label: 'RESCUE THE DETAINEE',
        summary: 'Find the detention keycard, release the captive, and confirm a safe transfer at the muster terminal.',
        steps: [
            { id: 'detention-key', code: 'DETENTION KEYCARD', type: 'KEYCARD', verb: 'Collect', mode: 'collect', completion: 'DETENTION KEYCARD SECURED' },
            { id: 'prisoner', code: 'DETAINED OPERATIVE', type: 'RESCUE_CELL', verb: 'Release captive', mode: 'hold', duration: 2.2, requires: ['detention-key'], completion: 'CAPTIVE RELEASED' },
            { id: 'muster', code: 'SAFE MUSTER TERMINAL', type: 'MUSTER_TERMINAL', verb: 'Confirm safe transfer', mode: 'use', requires: ['prisoner'], completion: 'RESCUE TRANSFER CONFIRMED' }
        ]
    },
    {
        label: 'RECOVER CLASSIFIED FILES',
        summary: 'Collect the operations and research archives in either order, then stay at the upload terminal until the transfer finishes.',
        steps: [
            { id: 'ops-file', code: 'OPERATIONS ARCHIVE', type: 'DATA_FILE', verb: 'Retrieve', mode: 'collect', completion: 'OPERATIONS FILE RECOVERED' },
            { id: 'research-file', code: 'RESEARCH ARCHIVE', type: 'DATA_FILE', verb: 'Retrieve', mode: 'collect', completion: 'RESEARCH FILE RECOVERED' },
            { id: 'upload', code: 'ARCHIVE UPLINK', type: 'UPLOAD_TERMINAL', verb: 'Upload both files', mode: 'hold', duration: 4.0, requires: ['ops-file', 'research-file'], completion: 'ENCRYPTED ARCHIVES UPLOADED' }
        ]
    },
    {
        label: 'SECURE BIO-LAB RESEARCH',
        summary: 'Crouch to safely retrieve the research sample, then process it at the decontamination station.',
        steps: [
            { id: 'sample', code: 'BIO SAMPLE CASE', type: 'BIO_SAMPLE', verb: 'Collect sample', mode: 'collect', crouch: true, completion: 'RESEARCH SAMPLE SEALED' },
            { id: 'decon', code: 'DECONTAMINATION UNIT', type: 'DECON_STATION', verb: 'Process sealed sample', mode: 'hold', duration: 3.2, requires: ['sample'], completion: 'SAMPLE CLEARED FOR EXFIL' }
        ]
    },
    {
        label: 'STABILISE THE REACTOR',
        summary: 'Release both simulated coolant controls in either order, then monitor the reactor stabiliser until the system is stable.',
        steps: [
            { id: 'coolant-a', code: 'COOLANT CONTROL A', type: 'COOLANT_VALVE', verb: 'Release', mode: 'use', completion: 'COOLANT LOOP A OPEN' },
            { id: 'coolant-b', code: 'COOLANT CONTROL B', type: 'COOLANT_VALVE', verb: 'Release', mode: 'use', completion: 'COOLANT LOOP B OPEN' },
            { id: 'stabilise', code: 'REACTOR STABILISER', type: 'REACTOR_STABILISER', verb: 'Monitor stabilisation', mode: 'hold', duration: 4.0, requires: ['coolant-a', 'coolant-b'], completion: 'REACTOR STABLE' }
        ]
    },
    {
        label: 'OVERRIDE SECURITY COMMAND',
        summary: 'Recover a command credential, then override the surveillance controls. Ordinary cameras in this sector will be disabled.',
        steps: [
            { id: 'command-pass', code: 'COMMAND CREDENTIAL', type: 'KEYCARD', verb: 'Collect', mode: 'collect', completion: 'COMMAND CREDENTIAL SECURED' },
            { id: 'security-console', code: 'SURVEILLANCE CONSOLE', type: 'SECURITY_CONSOLE', verb: 'Override surveillance', mode: 'hold', duration: 3.5, requires: ['command-pass'], completion: 'SECTOR CAMERA FEEDS DISABLED', effect: 'securityOverride' }
        ]
    },
    {
        label: 'CYCLE THE AIRLOCK',
        summary: 'Seal the inner airlock, equalise its chamber at the pressure terminal, then authorise the outer airlock.',
        steps: [
            { id: 'inner-seal', code: 'INNER SEAL CONTROL', type: 'AIRLOCK_CONTROLLER', verb: 'Seal inner chamber', mode: 'use', completion: 'INNER CHAMBER SEALED' },
            { id: 'equalise', code: 'PRESSURE TERMINAL', type: 'PRESSURE_STATION', verb: 'Equalise chamber', mode: 'hold', duration: 3.0, requires: ['inner-seal'], completion: 'CHAMBER PRESSURE BALANCED' },
            { id: 'outer-authorise', code: 'OUTER AIRLOCK PANEL', type: 'AIRLOCK_CONTROLLER', verb: 'Authorise outer seal', mode: 'use', requires: ['equalise'], completion: 'AIRLOCK CYCLE COMPLETE' }
        ]
    },
    {
        label: 'REESTABLISH EXTERNAL COMMS',
        summary: 'Find the spare radio battery, power the emergency transceiver, and broadcast an evacuation request.',
        steps: [
            { id: 'battery', code: 'RADIO BATTERY', type: 'RADIO_BATTERY', verb: 'Collect', mode: 'collect', completion: 'RADIO BATTERY RECOVERED' },
            { id: 'radio', code: 'EMERGENCY TRANSCEIVER', type: 'SIGNAL_BEACON', verb: 'Install battery', mode: 'use', requires: ['battery'], completion: 'EMERGENCY TRANSCEIVER POWERED' },
            { id: 'broadcast', code: 'SIGNAL TERMINAL', type: 'EXIT_RADIO', verb: 'Broadcast evacuation request', mode: 'hold', duration: 3.8, requires: ['radio'], completion: 'EVACUATION REQUEST SENT' }
        ]
    },
    {
        label: 'AUTHORISE THE SURFACE GATE',
        summary: 'Recover the gatehouse clearance pass, engage the fictional gate motor, and verify the release authorisation.',
        steps: [
            { id: 'gate-pass', code: 'GATEHOUSE CLEARANCE PASS', type: 'KEYCARD', verb: 'Collect', mode: 'collect', completion: 'GATE CLEARANCE SECURED' },
            { id: 'gate-motor', code: 'GATE DRIVE CONTROL', type: 'GATE_MOTOR', verb: 'Engage drive', mode: 'hold', duration: 2.6, requires: ['gate-pass'], completion: 'GATE DRIVE ENGAGED' },
            { id: 'gate-verify', code: 'CLEARANCE SCANNER', type: 'CLEARANCE_SCANNER', verb: 'Verify clearance', mode: 'use', requires: ['gate-motor'], completion: 'SURFACE LIFT RELEASED' }
        ]
    },
    {
        label: 'SIGNAL FINAL EXTRACTION',
        summary: 'Activate both outdoor evacuation beacons, then transmit the final all-clear from the extraction radio to open the Escape Gate.',
        steps: [
            { id: 'beacon-north', code: 'EVAC BEACON A', type: 'SIGNAL_BEACON', verb: 'Calibrate beacon', mode: 'hold', duration: 1.5, completion: 'BEACON A TRANSMITTING' },
            { id: 'beacon-south', code: 'EVAC BEACON B', type: 'SIGNAL_BEACON', verb: 'Calibrate beacon', mode: 'hold', duration: 1.5, completion: 'BEACON B TRANSMITTING' },
            { id: 'final-transmission', code: 'EXTRACTION RADIO', type: 'EXIT_RADIO', verb: 'Transmit final all-clear', mode: 'hold', duration: 4.0, requires: ['beacon-north', 'beacon-south'], completion: 'EXTRACTION SIGNAL CONFIRMED' }
        ]
    }
];

function getCampaignMission(levelNum) {
    return STORY_MISSIONS[Math.max(1, Math.min(10, Number(levelNum) || 1)) - 1];
}

// Custom, sewers and all non-story modes retain their existing objective logic.
function getActiveStoryMission(levelNum = currentFloorLevel) {
    return !CUSTOM_LEVEL_OVERRIDE && (GAMEMODE_CONFIGS[selectedGamemode] || {}).isStory
        ? getCampaignMission(levelNum) : null;
}

const STORY_STORAGE_KEY = 'SHADOW_PROTOCOL_STORY_V1';

function loadStoryProgress() {
    try {
        const raw = localStorage.getItem(STORY_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            const curr = Math.max(1, Math.min(10, parseInt(parsed.storyCurrentLevel, 10) || 1));
            const completed = Array.isArray(parsed.storyCompletedLevels)
                ? parsed.storyCompletedLevels.map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 10)
                : [];
            return {
                storyCurrentLevel: curr,
                storyCompletedLevels: Array.from(new Set(completed)).sort((a, b) => a - b)
            };
        }
    } catch (err) {
        void err;
    }
    return { storyCurrentLevel: 1, storyCompletedLevels: [] };
}

function saveStoryProgress(progress) {
    try {
        localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify({
            storyCurrentLevel: progress.storyCurrentLevel,
            storyCompletedLevels: progress.storyCompletedLevels
        }));
    } catch (err) {
        void err;
    }
}

let storyProgress = loadStoryProgress();

function getStoryLevelMeta(levelNum) {
    const clamped = Math.max(1, Math.min(10, levelNum));
    return STORY_LEVELS[clamped - 1] || STORY_LEVELS[0];
}

function refreshStoryUI() {
    const meta = getStoryLevelMeta(storyProgress.storyCurrentLevel);
    const clearedCount = storyProgress.storyCompletedLevels.length;
    const summaryEl = document.getElementById('story-progress-summary');
    const previewEl = document.getElementById('story-chapter-preview');
    const pillEl = document.getElementById('story-mode-pill');

    if (summaryEl) {
        summaryEl.textContent = `ACTIVE LEVEL: ${meta.level}/10 — ${meta.title} (${clearedCount}/10 CLEARED)`;
    }
    if (previewEl) {
        previewEl.textContent = `Main Objective: ${getCampaignMission(meta.level).summary}`;
    }
    if (pillEl) {
        pillEl.textContent = clearedCount >= 10 ? 'ESCAPED 10/10' : `LVL ${meta.level}/10`;
    }
}
