// ============================================================================
// 4. GAMEMODES, GRAPHICS SETTINGS & PROCEDURAL FACILITY GENERATOR
// ============================================================================
const CELL_SIZE = 5.0;
const WALL_HEIGHT = 4.2;
const BUCKET_SIZE = 10.0;

const SUB_VENT_FLOOR_Y = -2.25;
const SUB_VENT_CEILING_Y = -1.15;
const SUB_VENT_EYE_HEIGHT = -1.72;

const GAMEMODE_CONFIGS = {
    STORY_10: {
        label: 'STORY 10-LVL',
        desc: '10-level story with required main objectives & lift unlock',
        lightsOut: false,
        oneHit: false,
        permRaid: false,
        flashlightDefault: false,
        isStory: true
    },
    STANDARD: {
        label: 'STANDARD',
        desc: 'Main objectives unlock lift + optional perks, sub-vents & surrender [G]',
        lightsOut: false,
        oneHit: false,
        permRaid: false,
        flashlightDefault: false,
        isStory: false
    },
    SEWERS: {
        label: 'SEWERS',
        desc: 'Infiltrate the subterranean sewer sector: evade patrols, complete objectives, and reach extraction',
        lightsOut: false,
        oneHit: false,
        permRaid: false,
        flashlightDefault: true,
        isStory: false,
        isSewers: false,
        sewerTheme: true
    },
    TIME_TRIAL: {
        label: 'TIME TRIAL',
        desc: 'Complete the main objectives and reach extraction before 03:00',
        lightsOut: false,
        oneHit: false,
        permRaid: false,
        flashlightDefault: false,
        timeLimit: 180,
        isStory: false
    },
    LIGHTS_OUT: {
        label: 'LIGHTS OUT',
        desc: 'Blackout corridors — toggle flashlight with [T]',
        lightsOut: true,
        oneHit: false,
        permRaid: false,
        flashlightDefault: true,
        isStory: false
    },
    ONE_HIT: {
        label: '1-HIT LETHAL',
        desc: '1 HP — surrender with [G] or avoid lethal hits',
        lightsOut: false,
        oneHit: true,
        permRaid: false,
        flashlightDefault: false,
        isStory: false
    },
    PERM_RAID: {
        label: 'PERM RAID',
        desc: 'Constant facility lockdown & aggressive pursuit',
        lightsOut: false,
        oneHit: false,
        permRaid: true,
        flashlightDefault: false,
        isStory: false
    },
    NIGHTMARE: {
        label: 'NIGHTMARE',
        desc: 'Blackout + 1 HP + Permanent Raid lockdown',
        lightsOut: true,
        oneHit: true,
        permRaid: true,
        flashlightDefault: true,
        boss173: false,
        isStory: false
    },
    BOSS_173: {
        label: 'BOSS 173',
        desc: 'SCP-173 stalks when unobserved — drop into sub-vents [E] or surrender [G]',
        lightsOut: false,
        oneHit: true,
        permRaid: false,
        flashlightDefault: false,
        boss173: true,
        isStory: false
    }
};

const graphicsSettings = {
    fpsCap: 0,
    resScale: 1.0,
    shadows: false,
    scanlines: true
};

let FACILITY_MAP = [];
let MAP_ROWS = 17;
let MAP_COLS = 17;
let MAZE_OFFSET_X = 0;
let MAZE_OFFSET_Z = 0;
let PLAYER_START = { gx: 1, gz: 1 };
let PRISON_CELL_DATA = null;
let FACILITY_SIDE_ROOMS = [];
let CUSTOM_LEVEL_OVERRIDE = null;
let SOLITARY_CELL_DATA = null;
let GUARD_PATROLS = [];
let SIDE_ROOMS = [];
let LOCKER_PLACEMENTS = [];
let PAINTING_PLACEMENTS = [];
let CAMERA_PLACEMENTS = [];
let VENT_NETWORK = { grates: [], ducts: [], ventCams: [] };
let WATCHTOWER_PLACEMENTS = [];
let OUTDOOR_DECOR_PLACEMENTS = [];
let MAIN_OBJECTIVE_NODES = [];
let isOutdoorLevel = false;
let isSewersLevel = false;
let SEWER_DATA = null;
let sewerOxygen = 24;
const SEWER_OXYGEN_MAX = 24;
let sewerAirDamageTimer = 0;
let currentFloorLevel = 1;
let bossEntity = null;

let selectedMazeSize = 17;
let currentSeedString = 'SP-4821';
let selectedGamemode = 'STORY_10';
let selectedEnemyWeapon = 'PISTOL';
let coopRoomSnapshot = null;
let coopCurrentUid = null;
let coopRemotePlayer = null;
let coopRemoteActor = null;
let coopPublishTimer = 0;
let coopPublishInFlight = false;
let coopDownedRemaining = 0;
let coopApplyingRoomConfig = false;
const COOP_DOWNED_DURATION = 30;
const COOP_REVIVE_RADIUS = 3.5;
const COOP_SYNC_INTERVAL = 0.1;
const COOP_REMOTE_SMOOTHING = 16;

function createSeededRandom(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return function() {
        h += 0x6D2B79F5;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function generateRandomSeedCode() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `SP-${num}`;
}

function buildSubLevelVentNetworkData(rng, mStart, mEnd, hallEntryX, hallEntryZ, bestExit) {
    const grates = [];
    const ducts = [];
    const ventCams = [];

    const openCells = [];
    for (let gz = mStart; gz <= mEnd; gz++) {
        for (let gx = mStart; gx <= mEnd; gx++) {
            if (FACILITY_MAP[gz][gx] === 0) {
                const dStart = Math.hypot(gx - hallEntryX, gz - hallEntryZ);
                const dExit = Math.hypot(gx - bestExit.gx, gz - bestExit.gz);
                if (dStart >= 3.2 && dExit >= 2.2) {
                    openCells.push({ gx, gz, dStart });
                }
            }
        }
    }

    openCells.sort((a, b) => a.dStart - b.dStart);

    const pickGrateCell = (minDistFromExisting) => {
        for (let i = 0; i < openCells.length; i++) {
            const cand = openCells[i];
            const farEnough = grates.every(g => Math.hypot(g.gx - cand.gx, g.gz - cand.gz) >= minDistFromExisting);
            if (farEnough && rng() < 0.72) {
                return cand;
            }
        }
        for (let i = 0; i < openCells.length; i++) {
            const cand = openCells[i];
            if (grates.every(g => Math.hypot(g.gx - cand.gx, g.gz - cand.gz) >= Math.max(2.5, minDistFromExisting * 0.6))) {
                return cand;
            }
        }
        return openCells[0] || { gx: hallEntryX + 2, gz: hallEntryZ };
    };

    const g1Cell = pickGrateCell(0);
    const g1Pos = gridToWorld(g1Cell.gx, g1Cell.gz);
    grates.push({
        id: 'vent1',
        code: 'VENT-1',
        pairId: 0,
        gx: g1Cell.gx,
        gz: g1Cell.gz,
        worldPos: g1Pos.clone(),
        grateMesh: null,
        glowRing: null,
        beaconMesh: null
    });

    const g2Cell = pickGrateCell(5.5);
    const g2Pos = gridToWorld(g2Cell.gx, g2Cell.gz);
    grates.push({
        id: 'vent2',
        code: 'VENT-2',
        pairId: 0,
        gx: g2Cell.gx,
        gz: g2Cell.gz,
        worldPos: g2Pos.clone(),
        grateMesh: null,
        glowRing: null,
        beaconMesh: null
    });

    const mid12 = new THREE.Vector3().lerpVectors(g1Pos, g2Pos, 0.5);
    const perp12 = new THREE.Vector3(-(g2Pos.z - g1Pos.z), 0, g2Pos.x - g1Pos.x).normalize();
    const elbow12 = mid12.clone().addScaledVector(perp12, (rng() < 0.5 ? 1 : -1) * 2.4);
    elbow12.y = SUB_VENT_FLOOR_Y;

    ducts.push({
        id: 'subduct-1-2',
        pairId: 0,
        points: [
            new THREE.Vector3(g1Pos.x, SUB_VENT_FLOOR_Y, g1Pos.z),
            elbow12,
            new THREE.Vector3(g2Pos.x, SUB_VENT_FLOOR_Y, g2Pos.z)
        ]
    });

    const segDir12 = new THREE.Vector3().subVectors(elbow12, new THREE.Vector3(g1Pos.x, SUB_VENT_FLOOR_Y, g1Pos.z)).normalize();
    ventCams.push({
        id: 'ventcam-1',
        code: 'VCAM-01',
        ductId: 'subduct-1-2',
        worldPos: new THREE.Vector3().lerpVectors(
            new THREE.Vector3(g1Pos.x, SUB_VENT_CEILING_Y - 0.14, g1Pos.z),
            new THREE.Vector3(elbow12.x, SUB_VENT_CEILING_Y - 0.14, elbow12.z),
            0.55
        ),
        baseYaw: Math.atan2(segDir12.x, segDir12.z),
        phase: 0.4,
        alertCharge: 0,
        pivot: null,
        lens: null,
        cone: null
    });

    if (openCells.length >= 6 && selectedMazeSize >= 17) {
        const g3Cell = pickGrateCell(5.0);
        const g3Pos = gridToWorld(g3Cell.gx, g3Cell.gz);
        grates.push({
            id: 'vent3',
            code: 'VENT-3',
            pairId: 1,
            gx: g3Cell.gx,
            gz: g3Cell.gz,
            worldPos: g3Pos.clone(),
            grateMesh: null,
            glowRing: null,
            beaconMesh: null
        });

        const g4Cell = pickGrateCell(5.5);
        const g4Pos = gridToWorld(g4Cell.gx, g4Cell.gz);
        grates.push({
            id: 'vent4',
            code: 'VENT-4',
            pairId: 1,
            gx: g4Cell.gx,
            gz: g4Cell.gz,
            worldPos: g4Pos.clone(),
            grateMesh: null,
            glowRing: null,
            beaconMesh: null
        });

        const mid34 = new THREE.Vector3().lerpVectors(g3Pos, g4Pos, 0.5);
        const perp34 = new THREE.Vector3(-(g4Pos.z - g3Pos.z), 0, g4Pos.x - g3Pos.x).normalize();
        const elbow34 = mid34.clone().addScaledVector(perp34, (rng() < 0.5 ? -1 : 1) * 2.2);
        elbow34.y = SUB_VENT_FLOOR_Y;

        ducts.push({
            id: 'subduct-3-4',
            pairId: 1,
            points: [
                new THREE.Vector3(g3Pos.x, SUB_VENT_FLOOR_Y, g3Pos.z),
                elbow34,
                new THREE.Vector3(g4Pos.x, SUB_VENT_FLOOR_Y, g4Pos.z)
            ]
        });

        const segDir34 = new THREE.Vector3().subVectors(new THREE.Vector3(g4Pos.x, SUB_VENT_FLOOR_Y, g4Pos.z), elbow34).normalize();
        ventCams.push({
            id: 'ventcam-2',
            code: 'VCAM-02',
            ductId: 'subduct-3-4',
            worldPos: new THREE.Vector3().lerpVectors(
                new THREE.Vector3(elbow34.x, SUB_VENT_CEILING_Y - 0.14, elbow34.z),
                new THREE.Vector3(g4Pos.x, SUB_VENT_CEILING_Y - 0.14, g4Pos.z),
                0.52
            ),
            baseYaw: Math.atan2(segDir34.x, segDir34.z),
            phase: 2.1,
            alertCharge: 0,
            pivot: null,
            lens: null,
            cone: null
        });
    }

    return { grates, ducts, ventCams };
}

function generateSewersFacilityData(grid, totalRows, totalCols, mStart, mEnd, seedStr, floorLevel) {
    // Carve a dedicated recursive-backtracker sewer maze from scratch
    const sewerRng = createSeededRandom(`${seedStr}-SEWER-MAZE-${floorLevel}`);
    const start = { gx: mStart, gz: mStart };
    const cardinals = [{ dx: 0, dz: -1 }, { dx: 1, dz: 0 }, { dx: 0, dz: 1 }, { dx: -1, dz: 0 }];

    for (let z = mStart; z <= mEnd; z++) {
        for (let x = mStart; x <= mEnd; x++) {
            grid[z][x] = 1;
        }
    }

    const stack = [{ gx: start.gx, gz: start.gz }];
    grid[start.gz][start.gx] = 0;
    while (stack.length > 0) {
        const cur = stack[stack.length - 1];
        const neighbors = [];
        for (const d of cardinals) {
            const nx = cur.gx + d.dx * 2;
            const nz = cur.gz + d.dz * 2;
            if (nx >= mStart && nx <= mEnd && nz >= mStart && nz <= mEnd && grid[nz][nx] === 1) {
                neighbors.push({ nx, nz, mx: cur.gx + d.dx, mz: cur.gz + d.dz });
            }
        }
        if (neighbors.length === 0) {
            stack.pop();
        } else {
            const pick = neighbors[Math.floor(sewerRng() * neighbors.length)];
            grid[pick.mz][pick.mx] = 0;
            grid[pick.nz][pick.nx] = 0;
            stack.push({ gx: pick.nx, gz: pick.nz });
        }
    }

    // Add a few extra drainage loop passages for tactical navigation
    for (let z = mStart + 1; z < mEnd; z += 2) {
        for (let x = mStart + 1; x < mEnd; x += 2) {
            if (grid[z][x] === 1 && sewerRng() < 0.22) {
                grid[z][x] = 0;
            }
        }
    }

    const distances = Array.from({ length: totalRows }, () => Array(totalCols).fill(-1));
    const queue = [start];
    distances[start.gz][start.gx] = 0;
    const openCells = [];
    for (let qi = 0; qi < queue.length; qi++) {
        const cell = queue[qi];
        openCells.push(cell);
        for (const d of cardinals) {
            const gx = cell.gx + d.dx, gz = cell.gz + d.dz;
            if (gx < 1 || gx >= totalCols - 1 || gz < 1 || gz >= totalRows - 1 || grid[gz][gx] !== 0 || distances[gz][gx] !== -1) continue;
            distances[gz][gx] = distances[cell.gz][cell.gx] + 1;
            queue.push({ gx, gz });
        }
    }
    openCells.sort((a, b) => distances[a.gz][a.gx] - distances[b.gz][b.gx]);
    const exitCell = [...openCells].reverse().find(cell =>
        (cell.gx !== start.gx || cell.gz !== start.gz) &&
        cardinals.filter(d => grid[cell.gz + d.dz]?.[cell.gx + d.dx] === 0).length === 1
    ) || openCells[openCells.length - 1] || { gx: mEnd, gz: mEnd };
    const maxDistance = distances[exitCell.gz][exitCell.gx];
    const startDirection = cardinals.find(d => grid[start.gz + d.dz]?.[start.gx + d.dx] === 0) || { dx: 0, dz: 1 };
    const startYaw = Math.atan2(-startDirection.dx, -startDirection.dz);
    const airPocketCells = [start];
    for (const fraction of [0.28, 0.56, 0.82]) {
        const desired = maxDistance * fraction;
        const candidate = openCells.find(cell => Math.abs(distances[cell.gz][cell.gx] - desired) <= 1 &&
            airPocketCells.every(p => Math.hypot(p.gx - cell.gx, p.gz - cell.gz) >= 5) &&
            Math.hypot(exitCell.gx - cell.gx, exitCell.gz - cell.gz) >= 3);
        if (candidate) airPocketCells.push(candidate);
    }
    if (airPocketCells.every(p => p.gx !== exitCell.gx || p.gz !== exitCell.gz)) airPocketCells.push(exitCell);
    const objectiveCells = [];
    for (const fraction of [0.3, 0.58, 0.82]) {
        const desired = maxDistance * fraction;
        const candidate = openCells.find(cell => distances[cell.gz][cell.gx] > 3 && Math.hypot(exitCell.gx - cell.gx, exitCell.gz - cell.gz) >= 3 &&
            Math.abs(distances[cell.gz][cell.gx] - desired) <= Math.max(2, maxDistance * 0.08) &&
            airPocketCells.every(p => Math.hypot(p.gx - cell.gx, p.gz - cell.gz) >= 2.5) &&
            objectiveCells.every(p => Math.hypot(p.gx - cell.gx, p.gz - cell.gz) >= 3));
        if (candidate) objectiveCells.push(candidate);
    }
    for (const cell of openCells) {
        if (objectiveCells.length >= 3) break;
        if (distances[cell.gz][cell.gx] <= 3 || Math.hypot(exitCell.gx - cell.gx, exitCell.gz - cell.gz) < 3) continue;
        if (airPocketCells.some(p => Math.hypot(p.gx - cell.gx, p.gz - cell.gz) < 2.5) || objectiveCells.some(p => Math.hypot(p.gx - cell.gx, p.gz - cell.gz) < 3)) continue;
        objectiveCells.push(cell);
    }

    grid[start.gz][start.gx] = 4;
    grid[exitCell.gz][exitCell.gx] = 9;
    PLAYER_START = { ...start };
    PRISON_CELL_DATA = null;
    SOLITARY_CELL_DATA = null;
    GUARD_PATROLS = [];
    SIDE_ROOMS = [];
    LOCKER_PLACEMENTS = [];
    PAINTING_PLACEMENTS = [];
    CAMERA_PLACEMENTS = [];
    VENT_NETWORK = { grates: [], ducts: [], ventCams: [] };
    WATCHTOWER_PLACEMENTS = [];
    OUTDOOR_DECOR_PLACEMENTS = [];
    MAIN_OBJECTIVE_NODES = objectiveCells.map((cell, index) => ({
        id: `sewer-drain-valve-${index + 1}`,
        index,
        code: `DRAIN-${String(index + 1).padStart(2, '0')}`,
        type: 'COOLANT_VALVE',
        verb: 'Turn',
        gx: cell.gx,
        gz: cell.gz,
        worldPos: gridToWorld(cell.gx, cell.gz),
        completed: false,
        groupMesh: null,
        beaconMesh: null,
        ledMesh: null,
        ringMesh: null
    }));
    isOutdoorLevel = false;
    SEWER_DATA = {
        startCell: { ...start },
        startYaw,
        exitCell: { ...exitCell },
        airPocketCells: airPocketCells.map(p => ({ ...p })),
        airPocketKeys: new Set(airPocketCells.map(p => `${p.gx},${p.gz}`)),
        visitedAirPocketKeys: new Set(),
        exitGate: null,
        exitStairs: null,
        exitGateOpen: false,
        exitGateProgress: 0,
        seed: `${seedStr}:${floorLevel}`
    };
    FACILITY_MAP = grid;
    MAP_ROWS = totalRows;
    MAP_COLS = totalCols;
}

function generateProceduralFacility(size, seedStr) {
    if (CUSTOM_LEVEL_OVERRIDE) {
        const c = CUSTOM_LEVEL_OVERRIDE;
        MAP_COLS = c.size;
        MAP_ROWS = c.size;
        WALL_HEIGHT = 3.6;
        CELL_SIZE = 4.0;
        FACILITY_GRID = c.grid.map(row => row.slice());
        GUARD_PATROLS = (c.guards || []).map(g => {
            const nx = (c.grid[g.gz]?.[g.gx + 1] === 0) ? g.gx + 1 : (c.grid[g.gz]?.[g.gx - 1] === 0 ? g.gx - 1 : g.gx);
            const nz = (nx === g.gx && c.grid[g.gz + 1]?.[g.gx] === 0) ? g.gz + 1 : g.gz;
            return [{ gx: g.gx, gz: g.gz }, { gx: nx, gz: nz }];
        });
        CAMERA_MOUNTS = (c.cameras || []).map(cam => ({ gx: cam.gx, gz: cam.gz, dirX: 0, dirZ: 1 }));
        LOCKER_SPOTS = [];
        MAIN_OBJECTIVE_NODES = [];
        SEWER_DATA = null;
        PRISON_CELL_DATA = null;
        FACILITY_SIDE_ROOMS = [];
        return FACILITY_GRID;
    }
    const meta = getStoryLevelMeta(currentFloorLevel);
    isSewersLevel = Boolean((GAMEMODE_CONFIGS[selectedGamemode] || {}).isSewers);
    if (!isSewersLevel) SEWER_DATA = null;
    isOutdoorLevel = Boolean(meta.outdoor) || currentFloorLevel === 10;

    const effectiveSize = isOutdoorLevel ? Math.max(21, size) : size;
    const rng = createSeededRandom(`${effectiveSize}:${seedStr}:F${currentFloorLevel}:OUT=${isOutdoorLevel ? 1 : 0}`);
    const pad = 6;
    const oddSize = effectiveSize % 2 === 0 ? effectiveSize + 1 : effectiveSize;
    const totalRows = oddSize + pad * 2;
    const totalCols = oddSize + pad * 2;
    const grid = Array.from({ length: totalRows }, () => Array(totalCols).fill(1));

    const mStart = pad;
    const mEnd = pad + oddSize - 1;
    MAZE_OFFSET_X = mStart;
    MAZE_OFFSET_Z = mStart;

    const dirs = [
        { dx: 0, dz: -2 },
        { dx: 2, dz: 0 },
        { dx: 0, dz: 2 },
        { dx: -2, dz: 0 }
    ];

    const cardinals = [
        { dx: 0, dz: -1 },
        { dx: 1, dz: 0 },
        { dx: 0, dz: 1 },
        { dx: -1, dz: 0 }
    ];

    const startGx = mStart;
    const startGz = mStart;
    grid[startGz][startGx] = 0;

    const frontier = [];
    const pushFrontierFrom = (gx, gz) => {
        for (const d of dirs) {
            const nx = gx + d.dx;
            const nz = gz + d.dz;
            if (nx >= mStart && nx <= mEnd && nz >= mStart && nz <= mEnd && grid[nz][nx] === 1) {
                const alreadyQueued = frontier.some(f => f.nx === nx && f.nz === nz);
                if (!alreadyQueued) {
                    frontier.push({
                        nx,
                        nz,
                        wx: gx + d.dx / 2,
                        wz: gz + d.dz / 2
                    });
                }
            }
        }
    };

    pushFrontierFrom(startGx, startGz);

    while (frontier.length > 0) {
        const fIdx = Math.floor(rng() * frontier.length);
        const edge = frontier[fIdx];
        frontier.splice(fIdx, 1);

        if (grid[edge.nz][edge.nx] !== 1) continue;

        const carvedNeighbors = [];
        for (const d of dirs) {
            const px = edge.nx + d.dx;
            const pz = edge.nz + d.dz;
            if (px >= mStart && px <= mEnd && pz >= mStart && pz <= mEnd && grid[pz][px] === 0) {
                carvedNeighbors.push({ px, pz, wx: edge.nx + d.dx / 2, wz: edge.nz + d.dz / 2 });
            }
        }

        if (carvedNeighbors.length > 0) {
            grid[edge.wz][edge.wx] = 0;
            grid[edge.nz][edge.nx] = 0;
            pushFrontierFrom(edge.nx, edge.nz);
        }
    }

    const loopChance = isOutdoorLevel ? 0.34 : 0.22;
    for (let gz = mStart; gz <= mEnd; gz += 2) {
        for (let gx = mStart; gx <= mEnd; gx += 2) {
            if (grid[gz][gx] !== 0) continue;
            let openSides = 0;
            const loopCandidates = [];
            for (const c of cardinals) {
                const wx = gx + c.dx;
                const wz = gz + c.dz;
                const nx = gx + c.dx * 2;
                const nz = gz + c.dz * 2;
                if (grid[wz][wx] === 0) {
                    openSides++;
                } else if (nx >= mStart && nx <= mEnd && nz >= mStart && nz <= mEnd && grid[nz][nx] === 0) {
                    loopCandidates.push({ wx, wz });
                }
            }
            if (openSides === 1 && loopCandidates.length > 0 && rng() < loopChance) {
                const chosen = loopCandidates[Math.floor(rng() * loopCandidates.length)];
                grid[chosen.wz][chosen.wx] = 0;
            }
        }
    }

    if (isSewersLevel) {
        generateSewersFacilityData(grid, totalRows, totalCols, mStart, mEnd, seedStr, currentFloorLevel);
        return;
    }

    const spawnAnchorX = mStart + 2;
    const spawnAnchorZ = mStart + 2;
    grid[spawnAnchorZ][spawnAnchorX] = 0;

    const distMap = Array.from({ length: totalRows }, () => Array(totalCols).fill(-1));
    const queue = [{ gx: spawnAnchorX, gz: spawnAnchorZ, d: 0 }];
    distMap[spawnAnchorZ][spawnAnchorX] = 0;
    let bestExit = { gx: mEnd, gz: mEnd, d: 0 };

    while (queue.length > 0) {
        const curr = queue.shift();
        if (curr.d > bestExit.d) {
            bestExit = curr;
        }
        for (const c of cardinals) {
            const nx = curr.gx + c.dx;
            const nz = curr.gz + c.dz;
            if (nx >= mStart && nx <= mEnd && nz >= mStart && nz <= mEnd && grid[nz][nx] === 0 && distMap[nz][nx] === -1) {
                distMap[nz][nx] = curr.d + 1;
                queue.push({ gx: nx, gz: nz, d: curr.d + 1 });
            }
        }
    }

    grid[bestExit.gz][bestExit.gx] = 9;

    const hallEntryX = spawnAnchorX;
    const hallEntryZ = spawnAnchorZ;
    grid[hallEntryZ][hallEntryX] = 0;
    grid[hallEntryZ][hallEntryX - 1] = 0;

    const playerCellX = mStart - 2;
    const playerCellZ = mStart - 2;
    const cellDoorX = mStart - 1;
    const cellDoorZ = mStart - 2;
    const cellBlockCenterX = mStart;
    const cellBlockCenterZ = mStart;
    const blockDoorX = mStart + 1;
    const blockDoorZ = mStart + 1;

    for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
            const rx = cellBlockCenterX + dx;
            const rz = cellBlockCenterZ + dz;
            if (rx > 0 && rx < totalCols - 1 && rz > 0 && rz < totalRows - 1) {
                if (dx <= 1 && dz <= 1) {
                    grid[rz][rx] = 1;
                }
            }
        }
    }

    grid[playerCellZ][playerCellX] = 4;
    grid[cellDoorZ][cellDoorX] = 7;
    for (let cx = cellDoorX + 1; cx <= mStart + 1; cx++) {
        grid[cellDoorZ][cx] = 0;
    }
    for (let cz = cellDoorZ + 1; cz <= hallEntryZ; cz++) {
        grid[cz][mStart + 1] = 0;
    }
    grid[hallEntryZ][mStart + 1] = 0;
    grid[blockDoorZ][blockDoorX] = 5;

    PLAYER_START = { gx: playerCellX, gz: playerCellZ };
    PRISON_CELL_DATA = {
        cellInterior: { gx: playerCellX, gz: playerCellZ },
        cellBlockCenter: { gx: cellBlockCenterX, gz: cellBlockCenterZ },
        doorCell: { gx: cellDoorX, gz: cellDoorZ },
        blockDoorCell: { gx: blockDoorX, gz: blockDoorZ },
        hallCell: { gx: hallEntryX, gz: hallEntryZ },
        dir: { dx: 1, dz: 0 },
        extraCells: [
            { interior: { gx: mStart - 1, gz: mStart - 4 }, doorCell: { gx: mStart, gz: mStart - 4 }, dir: { dx: 1, dz: 0 }, name: 'NORTH A' },
            { interior: { gx: mStart + 3, gz: mStart - 4 }, doorCell: { gx: mStart + 3, gz: mStart - 3 }, dir: { dx: 0, dz: 1 }, name: 'NORTH B' },
            { interior: { gx: mStart - 1, gz: mStart }, doorCell: { gx: mStart, gz: mStart }, dir: { dx: 1, dz: 0 }, name: 'SOUTH A' },
            { interior: { gx: mStart + 3, gz: mStart }, doorCell: { gx: mStart + 3, gz: mStart - 1 }, dir: { dx: 0, dz: -1 }, name: 'SOUTH B' }
        ],
        unlocked: false,
        escaped: false
    };

    // Varied side rooms (3x3, 5x3, 3x5, 5x5)
    const rooms = [];
    const roomThemes = ['OFFICE', 'CAFETERIA', 'LAB', 'SECURITY', 'MEDBAY', 'ARMORY', 'COMMS', 'ARCHIVE'];
    const itemPool = ['MEDKIT', 'DECOY_PACK', 'STEALTH_CLOAK', 'RADAR_CHIP'];
    const sizeProfiles = [
        { halfW: 1, halfD: 1, label: '3x3' },
        { halfW: 2, halfD: 1, label: '5x3' },
        { halfW: 1, halfD: 2, label: '3x5' },
        { halfW: 2, halfD: 2, label: '5x5' }
    ];

    const tryCarveSideRoom = (doorGx, doorGz, roomCenterGx, roomCenterGz, themeIdx, halfW, halfD, sizeLabel) => {
        const minX = roomCenterGx - halfW;
        const maxX = roomCenterGx + halfW;
        const minZ = roomCenterGz - halfD;
        const maxZ = roomCenterGz + halfD;

        if (minX <= 1 || maxX >= totalCols - 2 || minZ <= 1 || maxZ >= totalRows - 2) return false;
        if (doorGx <= 1 || doorGx >= totalCols - 2 || doorGz <= 1 || doorGz >= totalRows - 2) return false;
        if (grid[doorGz][doorGx] !== 1) return false;
        if (Math.abs(roomCenterGx - playerCellX) <= 3 && Math.abs(roomCenterGz - playerCellZ) <= 3) return false;
        if (PRISON_CELL_DATA.extraCells.some(({ interior }) =>
            minX <= interior.gx + 1 && maxX >= interior.gx - 1 &&
            minZ <= interior.gz + 1 && maxZ >= interior.gz - 1
        )) return false;

        const onPerimeter = (
            (doorGx >= minX && doorGx <= maxX && (doorGz === minZ - 1 || doorGz === maxZ + 1)) ||
            (doorGz >= minZ && doorGz <= maxZ && (doorGx === minX - 1 || doorGx === maxX + 1))
        );
        if (!onPerimeter) return false;

        for (let rz = minZ; rz <= maxZ; rz++) {
            for (let rx = minX; rx <= maxX; rx++) {
                if (grid[rz][rx] !== 1) return false;
            }
        }

        for (let rz = minZ - 1; rz <= maxZ + 1; rz++) {
            for (let rx = minX - 1; rx <= maxX + 1; rx++) {
                const insideRoom = rx >= minX && rx <= maxX && rz >= minZ && rz <= maxZ;
                if (insideRoom) continue;
                if (rx === doorGx && rz === doorGz) continue;
                if (grid[rz][rx] !== 1) return false;
            }
        }

        for (let rz = minZ; rz <= maxZ; rz++) {
            for (let rx = minX; rx <= maxX; rx++) {
                grid[rz][rx] = 4;
            }
        }
        grid[doorGz][doorGx] = 5;

        const theme = rng() < 0.06
            ? 'DIRECTOR_SUITE'
            : roomThemes[Math.floor(rng() * roomThemes.length)];
        const itemType = itemPool[(themeIdx + Math.floor(rng() * itemPool.length)) % itemPool.length];
        rooms.push({
            cx: roomCenterGx,
            cz: roomCenterGz,
            doorX: doorGx,
            doorZ: doorGz,
            halfW,
            halfD,
            sizeLabel,
            theme,
            itemType,
            collected: false
        });
        return true;
    };

    let themeCounter = 0;
    const maxRooms = oddSize <= 11 ? 5 : oddSize <= 17 ? 8 : oddSize <= 23 ? 11 : 15;

    for (let gx = mStart + 2; gx <= mEnd - 1 && rooms.length < maxRooms; gx += 2) {
        const prof = sizeProfiles[(themeCounter + Math.floor(rng() * sizeProfiles.length)) % sizeProfiles.length];
        if (grid[mStart][gx] === 0 && tryCarveSideRoom(gx, mStart - 1, gx, mStart - 2 - prof.halfD, themeCounter, prof.halfW, prof.halfD, prof.label)) {
            themeCounter++;
        }
        if (rooms.length < maxRooms && grid[mEnd][gx] === 0) {
            const profS = sizeProfiles[(themeCounter + 1) % sizeProfiles.length];
            if (tryCarveSideRoom(gx, mEnd + 1, gx, mEnd + 2 + profS.halfD, themeCounter, profS.halfW, profS.halfD, profS.label)) {
                themeCounter++;
            }
        }
    }
    for (let gz = mStart + 2; gz <= mEnd - 1 && rooms.length < maxRooms; gz += 2) {
        const profW = sizeProfiles[(themeCounter + 2) % sizeProfiles.length];
        if (rooms.length < maxRooms && grid[gz][mStart] === 0 && tryCarveSideRoom(mStart - 1, gz, mStart - 2 - profW.halfW, gz, themeCounter, profW.halfW, profW.halfD, profW.label)) {
            themeCounter++;
        }
        const profE = sizeProfiles[(themeCounter + 3) % sizeProfiles.length];
        if (rooms.length < maxRooms && grid[gz][mEnd] === 0 && tryCarveSideRoom(mEnd + 1, gz, mEnd + 2 + profE.halfW, gz, themeCounter, profE.halfW, profE.halfD, profE.label)) {
            themeCounter++;
        }
    }

    const canReachExit = () => {
        const visited = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));
        const q = [{ gx: PLAYER_START.gx, gz: PLAYER_START.gz }];
        visited[PLAYER_START.gz][PLAYER_START.gx] = true;
        while (q.length > 0) {
            const c = q.shift();
            if (grid[c.gz][c.gx] === 9) return true;
            for (const dir of cardinals) {
                const nx = c.gx + dir.dx;
                const nz = c.gz + dir.dz;
                if (nx >= 0 && nx < totalCols && nz >= 0 && nz < totalRows && !visited[nz][nx]) {
                    const v = grid[nz][nx];
                    if (v === 0 || v === 4 || v === 5 || v === 7 || v === 9) {
                        visited[nz][nx] = true;
                        q.push({ gx: nx, gz: nz });
                    }
                }
            }
        }
        return false;
    };

    if (!canReachExit()) {
        let cx = hallEntryX;
        let cz = hallEntryZ;
        while (cx !== bestExit.gx) {
            grid[cz][cx] = 0;
            cx += Math.sign(bestExit.gx - cx);
        }
        while (cz !== bestExit.gz) {
            grid[cz][cx] = 0;
            cz += Math.sign(bestExit.gz - cz);
        }
        grid[bestExit.gz][bestExit.gx] = 9;
    }

    // Reassert a roomy multi-cell prison wing at the maze spawn, with four cells around a shared court.
    for (const cell of PRISON_CELL_DATA.extraCells) {
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            grid[cell.interior.gz + dz][cell.interior.gx + dx] = 1;
        }
        grid[cell.interior.gz][cell.interior.gx] = 4;
        grid[cell.doorCell.gz][cell.doorCell.gx] = 7;
    }

    // Central court joins the cell doors to the secure wing gate without crossing the maze route.
    grid[mStart - 4][mStart + 1] = 0; // northern court connector
    grid[mStart - 3][mStart + 1] = 0;
    grid[mStart - 2][mStart + 1] = 0;
    grid[mStart - 2][mStart + 2] = 0;
    grid[mStart - 2][mStart + 3] = 0;
    grid[mStart - 2][mStart + 4] = 0;
    grid[mStart - 1][mStart + 1] = 0;
    grid[mStart][mStart + 1] = 0;
    grid[mStart + 1][mStart + 1] = 5;
    grid[mStart + 2][mStart + 1] = 0;
    grid[hallEntryZ][hallEntryX] = 0;
    grid[hallEntryZ][mStart + 1] = 0;
    grid[playerCellZ][playerCellX] = 4;
    grid[cellDoorZ][cellDoorX] = 7;

    // Carve major themed side rooms (Cafeteria, Research Lab, Security Office) off corridors
    FACILITY_SIDE_ROOMS = [];
    const activeCfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const isPrisonLevel1 = Boolean(activeCfg.isStory) && currentFloorLevel === 1;
    const roomTypes = isPrisonLevel1 ? ['CAFETERIA', 'CAFETERIA', 'OFFICE', 'CAFETERIA'] : ['CAFETERIA', 'LAB', 'OFFICE'];
    const targetRooms = isPrisonLevel1 ? 4 : Math.min(3, Math.max(2, Math.floor(totalCols / 8)));
    for (let gz = mStart + 3; gz <= mEnd - 3 && FACILITY_SIDE_ROOMS.length < targetRooms; gz += 2) {
        for (let gx = mStart + 3; gx <= mEnd - 3 && FACILITY_SIDE_ROOMS.length < targetRooms; gx += 2) {
            if (Math.hypot(gx - playerCellX, gz - playerCellZ) < 6) continue;
            if (Math.hypot(gx - bestExit.gx, gz - bestExit.gz) < 4) continue;
            // Check if 3x3 area is solid walls (1)
            let allWalls = true;
            for (let dz = -1; dz <= 1 && allWalls; dz++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if (grid[gz + dz]?.[gx + dx] !== 1) { allWalls = false; break; }
                }
            }
            if (!allWalls) continue;
            // Find an adjacent corridor (distance 2 from center) to connect a doorway
            let door = null;
            for (const d of cardinals) {
                if (grid[gz + d.dz * 2]?.[gx + d.dx * 2] === 0) {
                    door = { gx: gx + d.dx, gz: gz + d.dz, dx: d.dx, dz: d.dz };
                    break;
                }
            }
            if (!door) continue;
            // Carve 3x3 room
            for (let dz = -1; dz <= 1; dz++) {
                for (let dx = -1; dx <= 1; dx++) {
                    grid[gz + dz][gx + dx] = 0;
                }
            }
            const rType = roomTypes[FACILITY_SIDE_ROOMS.length % roomTypes.length];
            FACILITY_SIDE_ROOMS.push({ type: rType, cx: gx, cz: gz, door });
        }
    }

    GUARD_PATROLS = GUARD_PATROLS.filter(route => route.every((pt, i) => {
        if (!grid[pt.gz] || grid[pt.gz][pt.gx] !== 0) return false;
        if (i === 0) return true;
        const prev = route[i - 1];
        const mx = Math.round((prev.gx + pt.gx) / 2), mz = Math.round((prev.gz + pt.gz) / 2);
        return grid[mz]?.[mx] === 0;
    }));
    if (!canReachExit()) {
        let cx = hallEntryX, cz = hallEntryZ;
        while (cx !== bestExit.gx) { grid[cz][cx] = 0; cx += Math.sign(bestExit.gx - cx); }
        while (cz !== bestExit.gz) { grid[cz][cx] = 0; cz += Math.sign(bestExit.gz - cz); }
        grid[bestExit.gz][bestExit.gx] = 9;
    }

    FACILITY_MAP = grid;
    MAP_ROWS = totalRows;
    MAP_COLS = totalCols;

    const deadEndCandidates = [];
    for (let gz = 1; gz < totalRows - 1; gz++) for (let gx = 1; gx < totalCols - 1; gx++) {
        if (grid[gz][gx] !== 0) continue;
        if (Math.hypot(gx - PLAYER_START.gx, gz - PLAYER_START.gz) < 6 || Math.hypot(gx - bestExit.gx, gz - bestExit.gz) < 4) continue;
        if (Math.abs(gx - mStart) <= 4 && Math.abs(gz - mStart) <= 4) continue;
        const exits = cardinals.filter(d => [0, 9].includes(grid[gz + d.dz][gx + d.dx]));
        if (exits.length === 1) deadEndCandidates.push({ gx, gz, dx: exits[0].dx, dz: exits[0].dz });
    }
    const solitaryRng = createSeededRandom(`SOLITARY:${size}:${seedStr}:${currentFloorLevel}`);
    // Smaller or unusually straight layouts can have no dead end outside the preferred buffer.
    // In that case, use any reachable dead end away from the spawn/exit and cell block.
    if (!deadEndCandidates.length) {
        for (let gz = 1; gz < totalRows - 1; gz++) for (let gx = 1; gx < totalCols - 1; gx++) {
            if (grid[gz][gx] !== 0 || Math.hypot(gx - PLAYER_START.gx, gz - PLAYER_START.gz) < 4 || Math.hypot(gx - bestExit.gx, gz - bestExit.gz) < 2) continue;
            if (Math.abs(gx - mStart) <= 4 && Math.abs(gz - mStart) <= 4) continue;
            const exits = cardinals.filter(d => [0, 9].includes(grid[gz + d.dz][gx + d.dx]));
            if (exits.length === 1) deadEndCandidates.push({ gx, gz, dx: exits[0].dx, dz: exits[0].dz });
        }
    }
    const solitary = deadEndCandidates.length ? deadEndCandidates[Math.floor(solitaryRng() * deadEndCandidates.length)] : null;
    SOLITARY_CELL_DATA = solitary ? { ...solitary, locked: true, escaped: false, door: null, doorCollider: null } : null;
    if (SOLITARY_CELL_DATA) grid[solitary.gz][solitary.gx] = 7;
    GUARD_PATROLS = GUARD_PATROLS.filter(route => route.every(pt => grid[pt.gz][pt.gx] === 0));

    VENT_NETWORK = buildSubLevelVentNetworkData(rng, mStart, mEnd, hallEntryX, hallEntryZ, bestExit);

    // Build Required Main Objective Nodes (Breakers, Intel Drives, Security Relays, Coolant Valves, Watchtower Gate Locks)
    const requiredCount = Math.max(2, meta.mainCount || 2);
    const objCandidates = [];
    for (let gz = mStart; gz <= mEnd; gz++) {
        for (let gx = mStart; gx <= mEnd; gx++) {
            if (grid[gz][gx] === 0) {
                const dSpawn = Math.hypot(gx - hallEntryX, gz - hallEntryZ);
                const dExit = Math.hypot(gx - bestExit.gx, gz - bestExit.gz);
                if (dSpawn >= 3.0 && dExit >= 1.8) {
                    objCandidates.push({ gx, gz, dSpawn });
                }
            }
        }
    }
    objCandidates.sort((a, b) => a.dSpawn - b.dSpawn);

    MAIN_OBJECTIVE_NODES = [];
    for (let k = 0; k < requiredCount; k++) {
        const sliceStart = Math.floor((k / requiredCount) * objCandidates.length);
        const sliceEnd = Math.max(sliceStart + 1, Math.floor(((k + 1) / requiredCount) * objCandidates.length));
        let chosen = null;
        for (let idx = sliceStart; idx < sliceEnd; idx++) {
            const cand = objCandidates[idx];
            const farEnough = MAIN_OBJECTIVE_NODES.every(n => Math.hypot(n.gx - cand.gx, n.gz - cand.gz) >= 3.2);
            if (farEnough) {
                chosen = cand;
                break;
            }
        }
        if (!chosen) {
            chosen = objCandidates[Math.min(objCandidates.length - 1, sliceStart + (k % Math.max(1, sliceEnd - sliceStart)))] || { gx: hallEntryX + 2 + k * 2, gz: hallEntryZ };
        }
        const wPos = gridToWorld(chosen.gx, chosen.gz);
        MAIN_OBJECTIVE_NODES.push({
            id: `main-obj-${k}`,
            index: k,
            code: `${meta.mainLabel.slice(0, 4)}-#${k + 1}`,
            type: meta.mainType,
            verb: meta.mainVerb,
            gx: chosen.gx,
            gz: chosen.gz,
            worldPos: wPos.clone(),
            completed: false,
            groupMesh: null,
            beaconMesh: null,
            ledMesh: null,
            ringMesh: null
        });
    }

    WATCHTOWER_PLACEMENTS = [];
    OUTDOOR_DECOR_PLACEMENTS = [];
    CAMERA_PLACEMENTS = [];

    if (isOutdoorLevel) {
        const towerCandidates = [
            { gx: Math.floor((mStart + mEnd) * 0.5), gz: Math.floor((mStart + mEnd) * 0.5), yaw: 0.4 },
            { gx: mStart + 4, gz: mEnd - 2, yaw: 1.8 },
            { gx: mEnd - 2, gz: mStart + 4, yaw: -1.1 },
            { gx: Math.max(mStart + 2, bestExit.gx - 3), gz: Math.max(mStart + 2, bestExit.gz - 3), yaw: 2.5 }
        ];

        for (const tc of towerCandidates) {
            if (WATCHTOWER_PLACEMENTS.length >= 4) break;
            if (Math.hypot(tc.gx - spawnAnchorX, tc.gz - spawnAnchorZ) < 4.0) continue;
            if (Math.hypot(tc.gx - bestExit.gx, tc.gz - bestExit.gz) < 2.2) continue;

            let carvedPocket = false;
            for (let dz = -1; dz <= 1; dz++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const px = tc.gx + dx;
                    const pz = tc.gz + dz;
                    if (px > mStart && px < mEnd && pz > mStart && pz < mEnd) {
                        if (Math.abs(dx) + Math.abs(dz) === 2 && grid[pz][px] === 0) {
                            carvedPocket = true;
                        }
                    }
                }
            }
            if (carvedPocket || WATCHTOWER_PLACEMENTS.length < 2) {
                grid[tc.gz][tc.gx] = 8;
                WATCHTOWER_PLACEMENTS.push({
                    gx: tc.gx,
                    gz: tc.gz,
                    baseYaw: tc.yaw,
                    phase: WATCHTOWER_PLACEMENTS.length * 1.45,
                    alertCharge: 0
                });
            }
        }

        const outdoorKinds = ['TREE', 'SANDBAGS', 'ANTENNA', 'GENERATOR', 'FLOODLIGHT'];
        for (let gz = mStart; gz <= mEnd; gz++) {
            for (let gx = mStart; gx <= mEnd; gx++) {
                if (grid[gz][gx] !== 0) continue;
                if (MAIN_OBJECTIVE_NODES.some(n => n.gx === gx && n.gz === gz)) continue;
                if (Math.hypot(gx - spawnAnchorX, gz - spawnAnchorZ) < 3.0) continue;
                if (Math.hypot(gx - bestExit.gx, gz - bestExit.gz) < 2.5) continue;

                let wallCount = 0;
                for (const c of cardinals) {
                    if (grid[gz + c.dz][gx + c.dx] === 1) wallCount++;
                }

                if (wallCount === 3 && rng() < 0.42) {
                    const idxKind = Math.floor(rng() * 4);
                    OUTDOOR_DECOR_PLACEMENTS.push({
                        kind: outdoorKinds[idxKind],
                        gx,
                        gz,
                        rotY: rng() * Math.PI * 2
                    });
                } else if (gx % 4 === 1 && gz % 4 === 1 && rng() < 0.28) {
                    OUTDOOR_DECOR_PLACEMENTS.push({
                        kind: rng() < 0.6 ? 'FLOODLIGHT' : 'ANTENNA',
                        gx,
                        gz,
                        rotY: rng() * Math.PI * 2
                    });
                }
            }
        }
    } else {
        const camCap = Math.max(3, Math.floor(oddSize / 4) + (meta.cameraBoost || 0));
        for (let gz = mStart; gz <= mEnd; gz++) {
            for (let gx = mStart; gx <= mEnd; gx++) {
                if (grid[gz][gx] !== 0) continue;
                if (Math.hypot(gx - spawnAnchorX, gz - spawnAnchorZ) < 3.5) continue;
                if (CAMERA_PLACEMENTS.length >= camCap) break;
                for (const c of cardinals) {
                    const wx = gx + c.dx;
                    const wz = gz + c.dz;
                    if (grid[wz] && grid[wz][wx] === 1 && rng() < 0.16) {
                        CAMERA_PLACEMENTS.push({
                            x: wx * CELL_SIZE - c.dx * (CELL_SIZE * 0.5 + 0.18),
                            z: wz * CELL_SIZE - c.dz * (CELL_SIZE * 0.5 + 0.18),
                            baseYaw: Math.atan2(-c.dx, -c.dz),
                            phase: rng() * Math.PI * 2
                        });
                        break;
                    }
                }
            }
        }
    }

    const reachableCells = new Set([`${PLAYER_START.gx},${PLAYER_START.gz}`]);
    const reachableQueue = [{ gx: PLAYER_START.gx, gz: PLAYER_START.gz }];
    for (let i = 0; i < reachableQueue.length; i++) {
        const cell = reachableQueue[i];
        for (const dir of cardinals) {
            const gx = cell.gx + dir.dx;
            const gz = cell.gz + dir.dz;
            const key = `${gx},${gz}`;
            if (reachableCells.has(key) || !grid[gz] || ![0, 4, 5, 7, 9].includes(grid[gz][gx])) continue;
            reachableCells.add(key);
            reachableQueue.push({ gx, gz });
        }
    }

    SIDE_ROOMS = rooms.filter((room) => {
        const connected = reachableCells.has(`${room.cx},${room.cz}`) &&
            reachableCells.has(`${room.doorX},${room.doorZ}`) &&
            cardinals.some((dir) => grid[room.doorZ + dir.dz]?.[room.doorX + dir.dx] === 0) &&
            cardinals.some((dir) => grid[room.doorZ + dir.dz]?.[room.doorX + dir.dx] === 4);
        if (!connected) {
            for (let gz = room.cz - room.halfD; gz <= room.cz + room.halfD; gz++) {
                for (let gx = room.cx - room.halfW; gx <= room.cx + room.halfW; gx++) {
                    grid[gz][gx] = 1;
                }
            }
            grid[room.doorZ][room.doorX] = 1;
        }
        return connected;
    });

    const paintings = [];
    if (!isOutdoorLevel) {
        for (let gz = mStart; gz <= mEnd; gz++) {
            for (let gx = mStart; gx <= mEnd; gx++) {
                if (grid[gz][gx] !== 0) continue;
                if (Math.hypot(gx - spawnAnchorX, gz - spawnAnchorZ) < 3.0) continue;
                if (paintings.length >= Math.max(6, Math.floor(oddSize / 2))) break;

                for (const c of cardinals) {
                    const wx = gx + c.dx;
                    const wz = gz + c.dz;
                    if (grid[wz] && grid[wz][wx] === 1 && rng() < 0.22) {
                        paintings.push({
                            x: wx * CELL_SIZE - c.dx * (CELL_SIZE * 0.5 + 0.04),
                            z: wz * CELL_SIZE - c.dz * (CELL_SIZE * 0.5 + 0.04),
                            rotY: Math.atan2(-c.dx, -c.dz)
                        });
                        break;
                    }
                }
            }
        }
    }
    PAINTING_PLACEMENTS = paintings;

    const lockers = [];
    for (let gz = mStart; gz <= mEnd; gz++) {
        for (let gx = mStart; gx <= mEnd; gx++) {
            if (grid[gz][gx] !== 0) continue;
            if (MAIN_OBJECTIVE_NODES.some(n => n.gx === gx && n.gz === gz)) continue;
            if (Math.hypot(gx - spawnAnchorX, gz - spawnAnchorZ) < 3.5) continue;
            if (Math.hypot(gx - bestExit.gx, gz - bestExit.gz) < 2.5) continue;

            let wallCount = 0;
            let openDir = { dx: 0, dz: 1 };
            for (const c of cardinals) {
                if (grid[gz + c.dz][gx + c.dx] === 1) {
                    wallCount++;
                } else if (grid[gz + c.dz][gx + c.dx] === 0) {
                    openDir = { dx: c.dx, dz: c.dz };
                }
            }

            if (wallCount === 3 && rng() < 0.62) {
                const roll = rng();
                if (roll < 0.35 && lockers.length < Math.max(4, Math.floor(oddSize / 3))) {
                    grid[gz][gx] = 6;
                    lockers.push({ gx, gz, openDir });
                } else if (roll < 0.72) {
                    grid[gz][gx] = 2;
                } else {
                    grid[gz][gx] = 3;
                }
            }
        }
    }

    SIDE_ROOMS.forEach((room) => {
        if (lockers.length < 14) {
            lockers.push({ gx: room.cx - room.halfW, gz: room.cz + room.halfD, openDir: { dx: 1, dz: 0 }, inRoom: true });
        }
    });

    LOCKER_PLACEMENTS = lockers;

    const baseGuards = oddSize <= 11 ? 3 : oddSize <= 17 ? 5 : oddSize <= 23 ? 8 : 12;
    const targetGuards = Math.min(16, baseGuards + (meta.guardBoost || 0));
    const candidateCells = [];

    for (let gz = mStart; gz <= mEnd; gz += 2) {
        for (let gx = mStart; gx <= mEnd; gx += 2) {
            if (grid[gz][gx] === 0 && distMap[gz][gx] >= 5) {
                candidateCells.push({ gx, gz });
            }
        }
    }

    for (let i = candidateCells.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [candidateCells[i], candidateCells[j]] = [candidateCells[j], candidateCells[i]];
    }

    const patrols = [];
    const usedStarts = [];

    for (const start of candidateCells) {
        if (patrols.length >= targetGuards) break;

        const tooClose = usedStarts.some(u => Math.hypot(u.gx - start.gx, u.gz - start.gz) < 3.6);
        if (tooClose) continue;

        const route = [{ gx: start.gx, gz: start.gz }];
        let curr = { gx: start.gx, gz: start.gz };
        let prev = null;

        for (let step = 0; step < 4; step++) {
            const options = [];
            for (const c of cardinals) {
                const midX = curr.gx + c.dx;
                const midZ = curr.gz + c.dz;
                const nextX = curr.gx + c.dx * 2;
                const nextZ = curr.gz + c.dz * 2;

                if (nextX >= mStart && nextX <= mEnd && nextZ >= mStart && nextZ <= mEnd &&
                    grid[midZ][midX] === 0 && grid[nextZ][nextX] === 0 &&
                    distMap[nextZ][nextX] >= 4) {
                    if (!prev || nextX !== prev.gx || nextZ !== prev.gz) {
                        options.push({ gx: nextX, gz: nextZ });
                    }
                }
            }

            if (options.length === 0) break;
            const nextPt = options[Math.floor(rng() * options.length)];
            route.push(nextPt);
            prev = curr;
            curr = nextPt;
        }

        if (route.length >= 2) {
            const fullRoute = [...route];
            for (let k = route.length - 2; k >= 1; k--) {
                fullRoute.push(route[k]);
            }
            patrols.push(fullRoute);
            usedStarts.push(start);
        }
    }

    GUARD_PATROLS = patrols;
}

function gridToWorld(gx, gz) {
    return new THREE.Vector3(gx * CELL_SIZE, 0, gz * CELL_SIZE);
}
