// ============================================================================
// 8. REBUILD FACILITY LEVEL, MAIN OBJECTIVE CONSOLES, SUB-VENTS & OUTDOOR MAZE
// ============================================================================
function rebuildFacilityLevel(size, seedStr) {
    coopRemoteActor = null;
    if (gameState.heldDrinkCan?.mesh) camera.remove(gameState.heldDrinkCan.mesh);
    if (gameState.drinkAnimation?.mesh) camera.remove(gameState.drinkAnimation.mesh);
    gameState.heldDrinkCan = null; gameState.drinkAnimation = null; gameState.drinkPickupTarget = null;
    selectedMazeSize = size;
    currentSeedString = seedStr;
    generateProceduralFacility(size, seedStr);
    applyGamemodeEnvironment();

    const sectorEl = document.getElementById('hud-sector-label');
    if (sectorEl) {
        sectorEl.textContent = isSewersLevel
            ? `SEWERS // FLOODED RUN // #${seedStr}`
            : isOutdoorLevel
            ? `LVL 10/10 // OUTDOOR // #${seedStr}`
            : `FL.${currentFloorLevel}/10 // ${FACILITY_THEME_CONFIGS[currentFacilityTheme].label} // ${size}x${size} // #${seedStr}`;
    }

    if (levelGroup) {
        scene.remove(levelGroup);
        disposeLevelGroup(levelGroup);
    }
    levelGroup = new THREE.Group();
    scene.add(levelGroup);

    coverColliders = [];
    spatialColliderBuckets.clear();
    ceilingLightCoords = [];
    doors = [];
    lockers = [];
    CCTV_TERMINALS = [];
    tableHideSpots = [];
    pickups = [];
    securityCameras = [];
    watchtowers = [];
    exitBeaconLight = null;
    exitRingMesh = null;
    exitRimMesh = null;
    exitLiftPlatform = null;
    exitLiftDoorLeft = null;
    exitLiftDoorRight = null;
    exitShaftWell = null;

    const totalW = MAP_COLS * CELL_SIZE;
    const totalD = MAP_ROWS * CELL_SIZE;
    const themeConfig = FACILITY_THEME_CONFIGS[currentFacilityTheme] || FACILITY_THEME_CONFIGS.FACILITY;
    const facilityThemeTextures = currentFacilityTheme === 'FACILITY'
        ? null
        : sharedTextures.facilityThemeTextures[currentFacilityTheme];

    const groundTexInstance = (
        isOutdoorLevel
            ? sharedTextures.outdoorGroundTex
            : facilityThemeTextures
            ? facilityThemeTextures.floorTex
            : sharedTextures.floorTex
    ).clone();
    groundTexInstance.needsUpdate = true;
    groundTexInstance.repeat.set(MAP_COLS, MAP_ROWS);

    const isSewerTheme = Boolean((GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD).sewerTheme);
    const hasWaterSurface = isSewerTheme || isRunModifierActive('RISING_FLOOD');
    const floorMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(totalW, totalD),
        new THREE.MeshStandardMaterial({
            map: isSewerTheme ? sharedTextures.sewerFloorTex : groundTexInstance,
            color: isSewersLevel ? 0x647b7d : isSewerTheme ? 0x86efac : facilityThemeTextures ? 0xffffff : themeConfig.floorTint,
            roughness: isSewerTheme ? 0.28 : isOutdoorLevel ? 0.88 : 0.72,
            metalness: isSewerTheme ? 0.48 : isOutdoorLevel ? 0.1 : isSewersLevel ? 0.38 : 0.25
        })
    );
    floorMesh.userData.isFacilityGroundPlane = true;
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set((totalW - CELL_SIZE) / 2, 0, (totalD - CELL_SIZE) / 2);
    floorMesh.receiveShadow = graphicsSettings.shadows;
    levelGroup.add(floorMesh);

    if (hasWaterSurface) {
        sewerWaterNormalUpdateTimer = 0;
        const swGeo = new THREE.PlaneGeometry(totalW, totalD, 32, 32);
        swGeo.rotateX(-Math.PI / 2);
        sewerWaterMesh = new THREE.Mesh(
            swGeo,
            new THREE.MeshStandardMaterial({
                color: isSewerTheme ? 0x0d9488 : 0x0ea5e9,
                transparent: true,
                opacity: isSewerTheme ? 0.54 : 0.38,
                roughness: 0.14,
                metalness: 0.38,
                side: THREE.DoubleSide
            })
        );
        sewerWaterMesh.position.set((totalW - CELL_SIZE) / 2, isSewerTheme ? 0.08 : 0.35, (totalD - CELL_SIZE) / 2);
        levelGroup.add(sewerWaterMesh);
    } else {
        sewerWaterMesh = null;
        sewerWaterNormalUpdateTimer = 0;
    }

    if (isOutdoorLevel) {
        const moonLight = new THREE.DirectionalLight(0x93c5fd, 1.35);
        moonLight.position.set(totalW * 0.75, 28, -totalD * 0.5);
        levelGroup.add(moonLight);

        const hemiLight = new THREE.HemisphereLight(0x3b82f6, 0x13261f, 0.75);
        levelGroup.add(hemiLight);

        const skyDome = new THREE.Mesh(
            new THREE.SphereGeometry(Math.max(totalW, totalD) * 1.35, 24, 16),
            new THREE.MeshBasicMaterial({ color: 0x080f1e, side: THREE.BackSide })
        );
        skyDome.position.set((totalW - CELL_SIZE) / 2, 0, (totalD - CELL_SIZE) / 2);
        levelGroup.add(skyDome);

        const moonMesh = new THREE.Mesh(
            new THREE.SphereGeometry(4.2, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
        );
        moonMesh.position.set(totalW * 0.8, 34, -totalD * 0.45);
        levelGroup.add(moonMesh);
    } else {
        const indoorHemi = new THREE.HemisphereLight(
            themeConfig.ambientHex,
            0x090d16,
            gameState.phase === 'EDITOR_3D' ? 0.9 : 0.32
        );
        levelGroup.add(indoorHemi);

        if (gameState.phase !== 'EDITOR_3D') {
            const ceilingMaterial = new THREE.MeshStandardMaterial({
                color: currentFacilityTheme === 'FACILITY' ? 0x0b0f17 : themeConfig.backgroundHex,
                roughness: 0.85,
                metalness: 0.45
            });
            let ceilMesh;
            if (FACILITY_STAIRCASES.length > 0) {
                const stairwellCells = new Set(FACILITY_STAIRCASES.flatMap(stair =>
                    stair.cells.map(cell => `${cell.gx},${cell.gz}`)
                ));
                const ceilingCells = [];
                for (let gz = 0; gz < FACILITY_MAP.length; gz++) {
                    for (let gx = 0; gx < FACILITY_MAP[gz].length; gx++) {
                        if (!stairwellCells.has(`${gx},${gz}`)) ceilingCells.push({ gx, gz });
                    }
                }
                const ceilingGeometry = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
                ceilingGeometry.rotateX(Math.PI / 2);
                ceilMesh = new THREE.InstancedMesh(ceilingGeometry, ceilingMaterial, ceilingCells.length);
                const transform = new THREE.Object3D();
                ceilingCells.forEach((cell, index) => {
                    transform.position.set(cell.gx * CELL_SIZE, WALL_HEIGHT, cell.gz * CELL_SIZE);
                    transform.updateMatrix();
                    ceilMesh.setMatrixAt(index, transform.matrix);
                });
                ceilMesh.instanceMatrix.needsUpdate = true;
            } else {
                ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(totalW, totalD), ceilingMaterial);
                ceilMesh.rotation.x = Math.PI / 2;
                ceilMesh.position.set((totalW - CELL_SIZE) / 2, WALL_HEIGHT, (totalD - CELL_SIZE) / 2);
            }
            levelGroup.add(ceilMesh);
        }
    }

    const wallMat = new THREE.MeshStandardMaterial({
        map: isSewerTheme ? sharedTextures.sewerWallTex : isOutdoorLevel ? sharedTextures.outdoorWallTex : facilityThemeTextures ? facilityThemeTextures.wallTex : sharedTextures.wallTex,
        bumpMap: isSewerTheme ? sharedTextures.sewerWallBumpTex : isOutdoorLevel || facilityThemeTextures ? null : sharedTextures.wallBumpTex,
        bumpScale: isSewerTheme ? 0.05 : 0.035,
        color: isSewersLevel ? 0x738184 : facilityThemeTextures ? 0xffffff : themeConfig.wallTint,
        roughness: isSewerTheme ? 0.68 : isOutdoorLevel ? 0.78 : facilityThemeTextures ? 0.45 : 0.52,
        metalness: isSewerTheme ? 0.18 : isOutdoorLevel ? 0.25 : isSewersLevel ? 0.28 : facilityThemeTextures ? 0.14 : 0.48
    });
    const crateMat = new THREE.MeshStandardMaterial({
        map: sharedTextures.crateTex,
        bumpMap: sharedTextures.crateBumpTex,
        bumpScale: 0.03,
        roughness: 0.54,
        metalness: 0.42
    });
    const serverMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.8 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const fixtureMat = new THREE.MeshBasicMaterial({ color: themeConfig.accentHex });
    const tableTopMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
    const tableLegMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.85 });
    const pipeSteelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.88 });
    const pipeValveMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.65 });

    const wallTransforms = [];
    const crateTransforms = [];
    const serverTransforms = [];
    const ledTransforms = [];
    const fixtureTransforms = [];
    const tableTopTransforms = [];
    const tableLegTransforms = [];
    const pipeHorizTransforms = [];
    const pipeVertTransforms = [];
    const pipeBracketTransforms = [];

    for (let gz = 0; gz < MAP_ROWS; gz++) {
        for (let gx = 0; gx < MAP_COLS; gx++) {
            const cell = FACILITY_MAP[gz][gx];
            const pos = gridToWorld(gx, gz);
            const dummy = new THREE.Object3D();

            if (cell === 1) {
                const wallH = isOutdoorLevel ? WALL_HEIGHT * 1.15 : WALL_HEIGHT;
                dummy.position.set(pos.x, wallH / 2, pos.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                wallTransforms.push(dummy.matrix.clone());
                addStaticCollider(pos.x - CELL_SIZE / 2, pos.x + CELL_SIZE / 2, pos.z - CELL_SIZE / 2, pos.z + CELL_SIZE / 2, wallH);

                if (!isOutdoorLevel) {
                    const adjOpenN = gz > 0 && (FACILITY_MAP[gz - 1][gx] === 0 || FACILITY_MAP[gz - 1][gx] === 4);
                    const adjOpenS = gz < MAP_ROWS - 1 && (FACILITY_MAP[gz + 1][gx] === 0 || FACILITY_MAP[gz + 1][gx] === 4);
                    const adjOpenE = gx < MAP_COLS - 1 && (FACILITY_MAP[gz][gx + 1] === 0 || FACILITY_MAP[gz][gx + 1] === 4);
                    const adjOpenW = gx > 0 && (FACILITY_MAP[gz][gx - 1] === 0 || FACILITY_MAP[gz][gx - 1] === 4);

                    const pipeHash = ((gx * 73856093) ^ (gz * 19349663)) >>> 0;
                    if ((adjOpenN || adjOpenS) && (pipeHash % 3 === 0)) {
                        const faceSign = adjOpenN ? -1 : 1;
                        const pz = pos.z + faceSign * (CELL_SIZE * 0.5 + 0.14);
                        for (const py of [3.25, 2.75]) {
                            dummy.position.set(pos.x, py, pz);
                            dummy.rotation.set(0, 0, Math.PI / 2);
                            dummy.scale.set(1, 1, 1);
                            dummy.updateMatrix();
                            pipeHorizTransforms.push(dummy.matrix.clone());
                        }
                        for (const bx of [-1.4, 1.4]) {
                            dummy.position.set(pos.x + bx, 3.0, pz);
                            dummy.rotation.set(0, 0, 0);
                            dummy.scale.set(1, 1, 1);
                            dummy.updateMatrix();
                            pipeBracketTransforms.push(dummy.matrix.clone());
                        }
                    } else if ((adjOpenE || adjOpenW) && (pipeHash % 4 === 1)) {
                        const faceSign = adjOpenW ? -1 : 1;
                        const px = pos.x + faceSign * (CELL_SIZE * 0.5 + 0.14);
                        for (const py of [3.25, 2.75]) {
                            dummy.position.set(px, py, pos.z);
                            dummy.rotation.set(Math.PI / 2, 0, 0);
                            dummy.scale.set(1, 1, 1);
                            dummy.updateMatrix();
                            pipeHorizTransforms.push(dummy.matrix.clone());
                        }
                        for (const bz of [-1.4, 1.4]) {
                            dummy.position.set(px, 3.0, pos.z + bz);
                            dummy.rotation.set(0, 0, 0);
                            dummy.scale.set(1, 1, 1);
                            dummy.updateMatrix();
                            pipeBracketTransforms.push(dummy.matrix.clone());
                        }
                    }

                    if ((adjOpenN || adjOpenS || adjOpenE || adjOpenW) && (pipeHash % 7 === 2)) {
                        const rx = pos.x + (adjOpenW ? -CELL_SIZE * 0.5 - 0.14 : adjOpenE ? CELL_SIZE * 0.5 + 0.14 : 0);
                        const rz = pos.z + (adjOpenN ? -CELL_SIZE * 0.5 - 0.14 : adjOpenS ? CELL_SIZE * 0.5 + 0.14 : 0);
                        dummy.position.set(rx, WALL_HEIGHT * 0.5, rz);
                        dummy.rotation.set(0, 0, 0);
                        dummy.scale.set(1, 1, 1);
                        dummy.updateMatrix();
                        pipeVertTransforms.push(dummy.matrix.clone());
                    }
                }
            } else if (cell === 2) {
                dummy.position.set(pos.x, 1.35 / 2, pos.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                crateTransforms.push(dummy.matrix.clone());
                addStaticCollider(pos.x - 1.1, pos.x + 1.1, pos.z - 1.1, pos.z + 1.1, 1.35);
            } else if (cell === 3) {
                dummy.position.set(pos.x, 3.1 / 2, pos.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                serverTransforms.push(dummy.matrix.clone());

                dummy.position.set(pos.x, 1.55, pos.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                ledTransforms.push(dummy.matrix.clone());

                addStaticCollider(pos.x - 1.2, pos.x + 1.2, pos.z - 0.8, pos.z + 0.8, 3.1);
            } else if (cell === 0 && !isOutdoorLevel) {
                const wallN = gz > 0 && FACILITY_MAP[gz - 1][gx] === 1;
                const wallS = gz < MAP_ROWS - 1 && FACILITY_MAP[gz + 1][gx] === 1;
                const wallW = gx > 0 && FACILITY_MAP[gz][gx - 1] === 1;
                const wallE = gx < MAP_COLS - 1 && FACILITY_MAP[gz][gx + 1] === 1;
                const openCount = (!wallN ? 1 : 0) + (!wallS ? 1 : 0) + (!wallW ? 1 : 0) + (!wallE ? 1 : 0);
                const tHash = ((gx * 46349) ^ (gz * 31337)) >>> 0;

                // Detailed wall fixtures are built by the shared environmental art pass.

                if (PRISON_CELL_DATA && openCount >= 2 && Math.hypot(gx - PRISON_CELL_DATA.hallCell.gx, gz - PRISON_CELL_DATA.hallCell.gz) > 2.5 && (tHash % 11 === 0)) {
                    let tx = pos.x;
                    let tz = pos.z;
                    let rotY = 0;
                    if (wallN) {
                        tz = pos.z - CELL_SIZE * 0.5 + 0.52;
                        rotY = 0;
                    } else if (wallS) {
                        tz = pos.z + CELL_SIZE * 0.5 - 0.52;
                        rotY = Math.PI;
                    } else if (wallW) {
                        tx = pos.x - CELL_SIZE * 0.5 + 0.52;
                        rotY = Math.PI / 2;
                    } else if (wallE) {
                        tx = pos.x + CELL_SIZE * 0.5 - 0.52;
                        rotY = -Math.PI / 2;
                    }

                    dummy.position.set(tx, 0.82, tz);
                    dummy.rotation.set(0, rotY, 0);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    tableTopTransforms.push(dummy.matrix.clone());

                    const cosY = Math.cos(rotY);
                    const sinY = Math.sin(rotY);
                    const legOffsets = [
                        { lx: -0.78, lz: -0.32 },
                        { lx: 0.78, lz: -0.32 },
                        { lx: -0.78, lz: 0.32 },
                        { lx: 0.78, lz: 0.32 }
                    ];
                    for (const lo of legOffsets) {
                        const worldLx = tx + lo.lx * cosY + lo.lz * sinY;
                        const worldLz = tz - lo.lx * sinY + lo.lz * cosY;
                        dummy.position.set(worldLx, 0.4, worldLz);
                        dummy.rotation.set(0, rotY, 0);
                        dummy.scale.set(1, 1, 1);
                        dummy.updateMatrix();
                        tableLegTransforms.push(dummy.matrix.clone());
                    }

                    const halfSpanX = Math.abs(cosY) * 0.9 + Math.abs(sinY) * 0.42;
                    const halfSpanZ = Math.abs(sinY) * 0.9 + Math.abs(cosY) * 0.42;
                    addStaticCollider(tx - halfSpanX, tx + halfSpanX, tz - halfSpanZ, tz + halfSpanZ, 0.86);
                    const entryX = Math.sin(rotY);
                    const entryZ = Math.cos(rotY);
                    registerTableHideSpot(
                        `hall-table-${gx}-${gz}`,
                        new THREE.Vector3(tx, 0, tz),
                        new THREE.Vector3(tx + entryX, 0, tz + entryZ),
                        0
                    );
                }
            } else if (cell === 9) {
                exitPosition.set(pos.x, 0, pos.z);
                if (!isSewersLevel) buildExtractionZone(pos);
            }

            if (!isOutdoorLevel && (cell === 0 || cell === 4) && gx % 2 === 1 && gz % 2 === 1 && (gx + gz) % 4 === 2 && cell !== 9) {
                dummy.position.set(pos.x, WALL_HEIGHT - 0.08, pos.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                fixtureTransforms.push(dummy.matrix.clone());
                ceilingLightCoords.push({ x: pos.x, z: pos.z });
            }
        }
    }

    const addInstancedBatch = (geo, mat, matrices, castShadow = false, receiveShadow = false) => {
        if (matrices.length === 0) return null;
        const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
        for (let i = 0; i < matrices.length; i++) {
            inst.setMatrixAt(i, matrices[i]);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = castShadow && graphicsSettings.shadows;
        inst.receiveShadow = receiveShadow && graphicsSettings.shadows;
        levelGroup.add(inst);
        return inst;
    };

    const wallRenderH = isOutdoorLevel ? WALL_HEIGHT * 1.15 : WALL_HEIGHT;
    addInstancedBatch(new THREE.BoxGeometry(CELL_SIZE, wallRenderH, CELL_SIZE), wallMat, wallTransforms, true, true);
    addInstancedBatch(new THREE.BoxGeometry(2.2, 1.35, 2.2), crateMat, crateTransforms, true, true);
    addInstancedBatch(new THREE.BoxGeometry(2.4, 3.1, 1.6), serverMat, serverTransforms, true, true);
    addInstancedBatch(new THREE.BoxGeometry(0.15, 2.4, 1.64), ledMat, ledTransforms, false, false);
    addInstancedBatch(new THREE.BoxGeometry(1.6, 0.14, 0.45), fixtureMat, fixtureTransforms, false, false);
    addInstancedBatch(new THREE.BoxGeometry(1.85, 0.08, 0.85), tableTopMat, tableTopTransforms, true, true);
    addInstancedBatch(new THREE.BoxGeometry(0.08, 0.8, 0.08), tableLegMat, tableLegTransforms, false, false);
    addInstancedBatch(new THREE.CylinderGeometry(0.11, 0.11, CELL_SIZE, 10), pipeSteelMat, pipeHorizTransforms, false, false);
    addInstancedBatch(new THREE.CylinderGeometry(0.13, 0.13, WALL_HEIGHT, 10), pipeValveMat, pipeVertTransforms, false, false);
    addInstancedBatch(new THREE.BoxGeometry(0.12, 0.68, 0.24), pipeValveMat, pipeBracketTransforms, false, false);

    if (hasUpperFacilityFloor) buildUpperFacilityShell(floorMesh);

    if (isSewersLevel) {
        buildSewersArea();
    } else {
        buildPrisonCellblock();
        buildFacilitySideRooms();
        buildSolitaryCell();
    }
    buildMainObjectiveMeshes();
    if (!isSewersLevel) {
        buildSideRoomsAndProps();
        buildLockers();
        buildWallPaintings();
        buildSubLevelVentSystemMeshes();
    }
    if (isOutdoorLevel) {
        buildWatchtowersAndOutdoorDetail();
    } else if (!isSewersLevel) {
        buildSecurityCameras();
    }
    buildFacilityEnvironmentalDetail(size, seedStr);
    spawnGuards();
    spawnBoss173();
    rebuildHoloMapGeometry();
    initLevelObjectives();
    resetPlayerState();
    spawnDrinkPickups(size, seedStr);
    updateCoopRemoteActor();
    const activeModeConfig = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    if (activeModeConfig.lightsOut || isRunModifierActive('TOTAL_BLACKOUT')) {
        levelGroup.traverse(object => {
            if (object.isLight) object.intensity = 0;
        });
    }
}

function buildUpperFacilityShell(groundPlane) {
    const upperGroup = new THREE.Group();
    upperGroup.position.y = FACILITY_FLOOR_HEIGHT;
    upperGroup.userData.facilitySubfloor = 1;

    levelGroup.children.forEach(child => {
        if (child === groundPlane || child.userData.isFacilityGroundPlane) return;
        upperGroup.add(child.clone(true));
    });

    const makeFloorTiles = (excludedCells, height) => {
        const material = groundPlane.material.clone();
        if (material.map) {
            material.map = material.map.clone();
            material.map.repeat.set(1, 1);
            material.map.needsUpdate = true;
        }
        const geometry = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
        geometry.rotateX(-Math.PI / 2);
        const mesh = new THREE.InstancedMesh(geometry, material, MAP_ROWS * MAP_COLS - excludedCells.size);
        const transform = new THREE.Object3D();
        let index = 0;
        for (let gz = 0; gz < MAP_ROWS; gz++) {
            for (let gx = 0; gx < MAP_COLS; gx++) {
                if (excludedCells.has(`${gx},${gz}`)) continue;
                transform.position.set(gx * CELL_SIZE, height, gz * CELL_SIZE);
                transform.updateMatrix();
                mesh.setMatrixAt(index++, transform.matrix);
            }
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.receiveShadow = graphicsSettings.shadows;
        return mesh;
    };

    groundPlane.visible = false;
    const lowerStairHoles = new Set(FACILITY_STAIRCASES.flatMap(stair =>
        stair.cells.slice(1).map(cell => `${cell.gx},${cell.gz}`)
    ));
    levelGroup.add(makeFloorTiles(lowerStairHoles, 0.025));
    const upperStairHoles = new Set(FACILITY_STAIRCASES.flatMap(stair =>
        stair.cells.slice(0, -1).map(cell => `${cell.gx},${cell.gz}`)
    ));
    upperGroup.add(makeFloorTiles(upperStairHoles, 0.025));
    levelGroup.add(upperGroup);

    coverColliders.slice().forEach(collider => {
        if (!collider.dynamic && collider.floor === 0) {
            addStaticCollider(collider.minX, collider.maxX, collider.minZ, collider.maxZ, collider.height, 1);
        }
    });

    const stairMaterial = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.58, metalness: 0.62 });
    const stepCount = 15;
    FACILITY_STAIRCASES.forEach(stair => {
        const start = stair.cells[0];
        const end = stair.cells[stair.cells.length - 1];
        const runLength = (stair.cells.length - 1) * CELL_SIZE;
        const stairGroup = new THREE.Group();
        stairGroup.position.set(start.gx * CELL_SIZE, 0, start.gz * CELL_SIZE);
        stairGroup.rotation.y = Math.atan2(stair.dx, stair.dz);
        stairGroup.userData.staircaseId = stair.id;
        const stairDirectionLength = Math.hypot(stair.dx, stair.dz);
        const perpendicularX = stair.dz / stairDirectionLength;
        const perpendicularZ = -stair.dx / stairDirectionLength;

        for (let index = 0; index < stepCount; index++) {
            const rise = FACILITY_FLOOR_HEIGHT / stepCount;
            const run = runLength / stepCount;
            const step = new THREE.Mesh(
                new THREE.BoxGeometry(3.2, rise, run + 0.035),
                stairMaterial
            );
            step.position.set(0, rise * (index + 0.5), run * (index + 0.5));
            step.castShadow = graphicsSettings.shadows;
            step.receiveShadow = graphicsSettings.shadows;
            stairGroup.add(step);
        }
        const railLength = Math.hypot(runLength, FACILITY_FLOOR_HEIGHT);
        const railGeometry = new THREE.BoxGeometry(0.09, 0.09, railLength);
        for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(railGeometry, stairMaterial);
            rail.position.set(side * 1.72, FACILITY_FLOOR_HEIGHT * 0.5 + 0.92, runLength * 0.5);
            rail.rotation.x = -Math.atan2(FACILITY_FLOOR_HEIGHT, runLength);
            rail.castShadow = graphicsSettings.shadows;
            stairGroup.add(rail);

            const offsetX = perpendicularX * side * 1.72;
            const offsetZ = perpendicularZ * side * 1.72;
            const startX = start.gx * CELL_SIZE + offsetX;
            const startZ = start.gz * CELL_SIZE + offsetZ;
            const endX = end.gx * CELL_SIZE + offsetX;
            const endZ = end.gz * CELL_SIZE + offsetZ;
            for (const floor of [0, 1]) {
                addStaticCollider(
                    Math.min(startX, endX) - 0.12,
                    Math.max(startX, endX) + 0.12,
                    Math.min(startZ, endZ) - 0.12,
                    Math.max(startZ, endZ) + 0.12,
                    FACILITY_FLOOR_HEIGHT,
                    floor
                );
            }
        }

        const lowerEndpoint = start;
        const upperEndpoint = end;
        addStaticCollider(
            upperEndpoint.gx * CELL_SIZE - CELL_SIZE * 0.5,
            upperEndpoint.gx * CELL_SIZE + CELL_SIZE * 0.5,
            upperEndpoint.gz * CELL_SIZE - CELL_SIZE * 0.5,
            upperEndpoint.gz * CELL_SIZE + CELL_SIZE * 0.5,
            FACILITY_FLOOR_HEIGHT,
            0
        );
        addStaticCollider(
            lowerEndpoint.gx * CELL_SIZE - CELL_SIZE * 0.5,
            lowerEndpoint.gx * CELL_SIZE + CELL_SIZE * 0.5,
            lowerEndpoint.gz * CELL_SIZE - CELL_SIZE * 0.5,
            lowerEndpoint.gz * CELL_SIZE + CELL_SIZE * 0.5,
            FACILITY_FLOOR_HEIGHT,
            1
        );
        levelGroup.add(stairGroup);
    });
}

function buildMainObjectiveMeshes() {
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.85 });
    const innerCoreMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.9 });

    MAIN_OBJECTIVE_NODES.forEach((node, idx) => {
        const grp = new THREE.Group();
        grp.position.set(node.worldPos.x, node.worldPos.y || (node.floor || 0) * FACILITY_FLOOR_HEIGHT, node.worldPos.z);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.22, 12), pedestalMat);
        base.position.y = 0.11;
        grp.add(base);

        const activeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, wireframe: true });

        if (node.missionStep && node.missionStep.mode === 'collect') {
            // Collected mission objects are independently visible and disappear
            // from their pedestal when added to the mission inventory/checklist.
            const item = new THREE.Group();
            const metal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.8 });
            let body;
            if (node.type === 'BIO_SAMPLE') {
                body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.58, 12), metal);
                const contents = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.42, 10), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
                contents.position.y = 0.06;
                item.add(contents);
            } else if (node.type === 'FUSE') {
                body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.65, 12), metal);
                body.rotation.z = Math.PI / 2;
                for (const x of [-0.27, 0.27]) {
                    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), activeMat.clone());
                    cap.position.x = x;
                    item.add(cap);
                }
            } else if (node.type === 'KEYCARD') {
                body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.30, 0.06), metal);
                const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.075), activeMat.clone());
                stripe.position.y = 0.08;
                item.add(stripe);
            } else if (node.type === 'RADIO_BATTERY') {
                body = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.56, 0.28), metal);
                const tip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), activeMat.clone());
                tip.position.y = 0.31;
                item.add(tip);
            } else {
                body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.15), metal);
                const band = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.165), activeMat.clone());
                band.position.y = 0.05;
                item.add(band);
            }
            item.add(body);
            item.position.y = 0.82;
            grp.add(item);
            node.itemMesh = item;
            const pedestalLight = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.08, 0.33), activeMat.clone());
            pedestalLight.position.y = 0.28;
            grp.add(pedestalLight);
            node.ledMesh = pedestalLight;
        } else if (node.type === 'RESCUE_CELL') {
            // A simple stylised detention fixture: movable gate and captive,
            // not an NPC path that could become stranded in a generated maze.
            const barsMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.65 });
            for (const x of [-0.38, 0.38]) {
                for (const z of [-0.32, 0.28]) {
                    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.06), barsMat);
                    pole.position.set(x, 0.85, z);
                    grp.add(pole);
                }
            }
            const roof = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.70), barsMat);
            roof.position.y = 1.51;
            grp.add(roof);
            const gate = new THREE.Group();
            gate.position.set(-0.38, 0.22, 0.32);
            for (let i = 0; i < 5; i++) {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 1.26, 0.04), barsMat);
                bar.position.set(i * 0.18, 0.63, 0);
                gate.add(bar);
            }
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.065, 0.08), barsMat);
            rail.position.set(0.38, 0.92, 0);
            gate.add(rail);
            grp.add(gate);
            node.releaseGate = gate;
            const captive = new THREE.Group();
            const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.20), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 }));
            torso.position.y = 0.60;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshStandardMaterial({ color: 0xdec7b2 }));
            head.position.y = 1.04;
            captive.add(torso, head);
            for (const x of [-0.11, 0.11]) {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.33, 0.16), innerCoreMat);
                leg.position.set(x, 0.17, 0);
                captive.add(leg);
            }
            captive.position.set(0, 0.22, -0.04);
            grp.add(captive);
            node.captiveMesh = captive;
            const lock = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.08), activeMat.clone());
            lock.position.set(0.32, 0.90, 0.38);
            grp.add(lock);
            node.ledMesh = lock;
        } else if (node.type === 'SIGNAL_BEACON' || node.type === 'EXIT_RADIO') {
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.12, 1.2, 10), innerCoreMat);
            mast.position.y = 0.78;
            const signal = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.045, 8, 18), activeMat.clone());
            signal.rotation.x = Math.PI / 2;
            signal.position.y = 1.37;
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.32), innerCoreMat);
            box.position.y = 0.44;
            grp.add(mast, signal, box);
            node.ledMesh = signal;
        } else if (['DECON_STATION','REACTOR_STABILISER','PRESSURE_STATION'].includes(node.type)) {
            const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.39, 0.93, 14), innerCoreMat);
            canister.position.y = 0.69;
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 20), activeMat.clone());
            band.rotation.x = Math.PI / 2;
            band.position.y = 0.98;
            const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), pedestalMat);
            gauge.rotation.x = Math.PI / 2;
            gauge.position.set(0, 0.73, 0.35);
            grp.add(canister, gauge, band);
            node.ledMesh = band;
        } else if (node.type === 'GATE_MOTOR' || node.type === 'CLEARANCE_SCANNER') {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.72, 12), innerCoreMat);
            stem.position.y = 0.53;
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.42), pedestalMat);
            head.position.y = 0.95;
            const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), activeMat.clone());
            indicator.position.set(0, 0.96, 0.25);
            grp.add(stem, head, indicator);
            node.ledMesh = indicator;
        } else if (node.missionStep && !['COOLANT_VALVE','GATE_LOCK'].includes(node.type)) {
            const housing = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.88, 0.44), innerCoreMat);
            housing.position.y = 0.65;
            const screen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.06), activeMat.clone());
            screen.position.set(0, 0.89, 0.25);
            const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.13, 0.20), pedestalMat);
            keypad.position.set(0, 0.59, 0.29);
            grp.add(housing, screen, keypad);
            node.ledMesh = screen;
        } else if (node.type === 'BREAKER' || node.type === 'SECURITY_RELAY') {
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.42), innerCoreMat);
            box.position.y = 0.62;
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), activeMat.clone());
            led.position.y = 0.78;
            grp.add(box, led);
            node.ledMesh = led;
        } else if (node.type === 'COOLANT_VALVE' || node.type === 'GATE_LOCK') {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.9, 10), innerCoreMat);
            stem.position.y = 0.62;
            const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 20), activeMat.clone());
            wheel.position.y = 1.05;
            grp.add(stem, wheel);
            node.ledMesh = wheel;
        } else {
            // INTEL_DRIVE
            const rack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.44), innerCoreMat);
            rack.position.y = 0.6;
            const drive = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.5), activeMat.clone());
            drive.position.y = 0.72;
            grp.add(rack, drive);
            node.ledMesh = drive;
        }

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.62, 0.76, 24).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
        );
        ring.position.y = 0.03;
        grp.add(ring);
        node.ringMesh = ring;

        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), beaconMat);
        beacon.position.set(0, 1.65, 0);
        grp.add(beacon);
        node.beaconMesh = beacon;

        levelGroup.add(grp);
        node.groupMesh = grp;
        if (node.missionStep?.mode !== 'collect') {
            addStaticCollider(node.worldPos.x - 0.36, node.worldPos.x + 0.36, node.worldPos.z - 0.36, node.worldPos.z + 0.36, 1.05, node.floor || 0);
        }
        void idx;
    });
}

function createDrinkCanMesh(index = 0) {
    const can = new THREE.Group();
    const body = new THREE.Mesh(drinkCanBodyGeo, drinkCanBodyMat);
    const band = new THREE.Mesh(drinkCanBandGeo, drinkCanBandMats[index % drinkCanBandMats.length]);
    const lid = new THREE.Mesh(drinkCanLidGeo, drinkCanLidMat);
    band.position.y = -0.015; lid.position.y = 0.165;
    can.add(body, band, lid); can.userData.band = band; can.userData.index = index;
    return can;
}

function spawnDrinkPickups(size, seedStr) {
    drinkPickups = [];
    if (isOutdoorLevel || isSewersLevel) return;
    const rng = createSeededRandom(`DRINKS:${size}:${seedStr}:${currentFloorLevel}`);
    const candidates = [];
    for (let gz = 1; gz < MAP_ROWS - 1; gz++) for (let gx = 1; gx < MAP_COLS - 1; gx++) {
        if (FACILITY_MAP[gz][gx] !== 0) continue;
        if (Math.hypot(gx - PLAYER_START.gx, gz - PLAYER_START.gz) < 2.5) continue;
        candidates.push({ gx, gz });
    }
    for (let i = candidates.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }
    const count = Math.min(candidates.length, size <= 11 ? 2 : size <= 17 ? 3 : 5);
    for (let i = 0; i < count; i++) {
        const cell = candidates[i], p = gridToWorld(cell.gx, cell.gz), mesh = createDrinkCanMesh(i);
        mesh.position.set(p.x, 0.38, p.z); levelGroup.add(mesh);
        drinkPickups.push({ mesh, baseY: 0.38, phase: rng() * Math.PI * 2, index: i });
    }
}

function pickupDrinkCan() {
    const item = gameState.drinkPickupTarget;
    if (gameState.phase !== 'PLAYING' || !item || gameState.heldDrinkCan || gameState.drinkAnimation) return;
    drinkPickups = drinkPickups.filter(p => p !== item);
    camera.updateMatrixWorld(true);
    const start = camera.worldToLocal(item.mesh.getWorldPosition(new THREE.Vector3()));
    levelGroup.remove(item.mesh); camera.add(item.mesh); item.mesh.position.copy(start);
    gameState.drinkAnimation = { type: 'pickup', mesh: item.mesh, start, elapsed: 0, duration: 0.48, index: item.index };
    gameState.drinkPickupTarget = null;
}

function drinkHeldCan() {
    if (!gameState.heldDrinkCan || gameState.heldDrinkCan.empty || gameState.drinkAnimation) return;
    gameState.drinkAnimation = { type: 'drink', mesh: gameState.heldDrinkCan.mesh, elapsed: 0, duration: 1.1 };
}

function throwEmptyDrinkCan() {
    const can = gameState.heldDrinkCan;
    if (gameState.phase !== 'PLAYING' || !can?.empty || !can.mesh || gameState.activeLocker !== null || gameState.inVent || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) return false;
    camera.updateMatrixWorld(true);
    const origin = can.mesh.getWorldPosition(new THREE.Vector3());
    levelGroup.attach(can.mesh);
    const velocity = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize().multiplyScalar(12.5);
    velocity.y += 3.5;
    can.mesh.scale.setScalar(1);
    can.mesh.position.copy(origin);
    decoys.push({ pos: origin, mesh: can.mesh, vel: velocity, floor: gameState.subfloorIndex, landed: false, pulseTimer: 0, life: 7 });
    gameState.heldDrinkCan = null; gameState.decoysThrown++;
    advanceOptionalObjective('tactical_edge_op', 1);
    sound.playThrow();
    showPickupToast('EMPTY CAN THROWN', 'The clatter will draw nearby guards to its landing spot.');
    return true;
}

function throwSelectedDistraction() {
    if (!throwEmptyDrinkCan()) throwDecoy();
}

function updateDrinkItems(dt) {
    gameState.drinkSpeedTimer = Math.max(0, gameState.drinkSpeedTimer - dt);
    for (const item of drinkPickups) {
        item.mesh.position.y = item.baseY + Math.sin(gameState.elapsedTime * 2.4 + item.phase) * 0.08;
        item.mesh.rotation.y += dt * 0.65;
    }
    let nearest = null, nearestDist = 1.65;
    if (!gameState.heldDrinkCan && !gameState.drinkAnimation) for (const item of drinkPickups) {
        const d = Math.hypot(camera.position.x - item.mesh.position.x, camera.position.z - item.mesh.position.z);
        if (d < nearestDist) { nearest = item; nearestDist = d; }
    }
    gameState.drinkPickupTarget = nearest;
    gameState.drinkCameraTilt = 0; gameState.drinkCameraDip = 0;
    const a = gameState.drinkAnimation;
    if (a) {
        a.elapsed += dt;
        const p = Math.min(1, a.elapsed / a.duration), e = p * p * (3 - 2 * p);
        const hand = new THREE.Vector3(0.34, -0.28, -0.62);
        if (a.type === 'pickup') {
            a.mesh.position.lerpVectors(a.start, hand, e); a.mesh.scale.setScalar(1 - e * 0.28); a.mesh.rotation.x = -e * 0.25;
            if (p >= 1) { a.mesh.position.copy(hand); a.mesh.scale.setScalar(0.72); a.mesh.rotation.set(0, 0, 0); gameState.heldDrinkCan = { mesh: a.mesh, empty: false }; gameState.drinkAnimation = null; }
        } else {
            const lift = p < 0.32 ? p / 0.32 : p > 0.72 ? (1 - p) / 0.28 : 1;
            a.mesh.position.lerpVectors(hand, new THREE.Vector3(0.1, -0.11, -0.4), Math.max(0, Math.min(1, lift)));
            a.mesh.rotation.set(Math.sin(p * Math.PI) * 0.9, 0, -0.08);
            gameState.drinkCameraTilt = Math.sin(p * Math.PI) * 0.075; gameState.drinkCameraDip = -Math.sin(p * Math.PI) * 0.07;
            if (p >= 1) {
                a.mesh.position.copy(hand); a.mesh.rotation.set(0, 0, 0); gameState.heldDrinkCan.empty = true;
                a.mesh.userData.band.material = drinkCanEmptyMat;
                gameState.hp = Math.min(gameState.maxHp, gameState.hp + 35); gameState.drinkSpeedTimer = 18;
                gameState.drinkAnimation = null; showPickupToast('DRINK USED', '+35 health and an 18 second speed boost. Press [F] to throw the can.');
            }
        }
    }
    const el = document.getElementById('drink-action');
    const status = gameState.drinkNoticeTimer > 0 ? gameState.drinkNotice : gameState.heldDrinkCan?.empty ? 'EMPTY CAN // [F] THROW TO DISTRACT' : gameState.heldDrinkCan ? '[B] DRINK // HEAL + SPEED BOOST' : nearest ? 'DRINK NEARBY // [H] PICK UP' : gameState.drinkSpeedTimer > 0 ? `SPEED BOOST ${Math.ceil(gameState.drinkSpeedTimer)}s` : '';
    if (el) { el.textContent = status; el.classList.toggle('hidden', !status || gameState.phase !== 'PLAYING'); }
}

// ============================================================================
// 8B. SUB-LEVEL VENT GRATES, DROP SHAFTS, UNDER-FLOOR DUCTS & VENT CAMERAS
// ============================================================================
function buildSubLevelVentSystemMeshes() {
    const ductW = 1.45;
    const ductH = SUB_VENT_CEILING_Y - SUB_VENT_FLOOR_Y;
    const shaftDepth = Math.abs(SUB_VENT_FLOOR_Y) + 0.08;

    const ductShellMat = new THREE.MeshStandardMaterial({
        color: 0x162032,
        roughness: 0.45,
        metalness: 0.85,
        side: THREE.DoubleSide
    });
    const ductRibMat = new THREE.MeshStandardMaterial({
        color: 0x0b111e,
        roughness: 0.55,
        metalness: 0.85
    });
    const grateFrameMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.9
    });
    const grateGlowMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72
    });
    const shaftVoidMat = new THREE.MeshBasicMaterial({
        color: 0x02060c,
        side: THREE.DoubleSide
    });

    for (let dIdx = 0; dIdx < VENT_NETWORK.ducts.length; dIdx++) {
        const duct = VENT_NETWORK.ducts[dIdx];
        for (let p = 0; p < duct.points.length - 1; p++) {
            const startPt = duct.points[p].clone();
            const endPt = duct.points[p + 1].clone();
            const segVec = new THREE.Vector3().subVectors(endPt, startPt);
            const segLen = segVec.length();
            if (segLen < 0.05) continue;

            const segGroup = new THREE.Group();
            segGroup.position.copy(startPt).addScaledVector(segVec, 0.5);
            segGroup.rotation.y = Math.atan2(segVec.x, segVec.z);

            const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(ductW, 0.09, segLen), ductShellMat);
            floorSlab.position.set(0, SUB_VENT_FLOOR_Y - 0.045, 0);

            const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(ductW, 0.09, segLen), ductShellMat);
            ceilSlab.position.set(0, SUB_VENT_CEILING_Y + 0.045, 0);

            const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.09, ductH + 0.09, segLen), ductShellMat);
            leftWall.position.set(-ductW * 0.5 - 0.045, SUB_VENT_FLOOR_Y + ductH * 0.5, 0);

            const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.09, ductH + 0.09, segLen), ductShellMat);
            rightWall.position.set(ductW * 0.5 + 0.045, SUB_VENT_FLOOR_Y + ductH * 0.5, 0);

            segGroup.add(floorSlab, ceilSlab, leftWall, rightWall);

            const ribCount = Math.max(2, Math.floor(segLen / 2.2));
            for (let r = 0; r <= ribCount; r++) {
                const rz = -segLen * 0.5 + (r / ribCount) * segLen;
                const rib = new THREE.Mesh(new THREE.BoxGeometry(ductW + 0.16, 0.06, 0.1), ductRibMat);
                rib.position.set(0, SUB_VENT_CEILING_Y + 0.08, rz);
                segGroup.add(rib);
            }

            levelGroup.add(segGroup);
        }
    }

    for (let gIdx = 0; gIdx < VENT_NETWORK.grates.length; gIdx++) {
        const grate = VENT_NETWORK.grates[gIdx];
        const gGroup = new THREE.Group();
        gGroup.position.set(grate.worldPos.x, 0.02, grate.worldPos.z);

        const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.04, 1.46), grateFrameMat);
        gGroup.add(outerFrame);

        const pitWell = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18).rotateX(-Math.PI / 2), shaftVoidMat);
        pitWell.position.y = 0.022;
        gGroup.add(pitWell);

        for (let b = -2; b <= 2; b++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.045, 0.07), ductRibMat);
            slat.position.set(0, 0.015, b * 0.24);
            gGroup.add(slat);
        }

        const shaftCasing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.66, 0.66, shaftDepth, 12, 1, true),
            ductShellMat
        );
        shaftCasing.position.y = -shaftDepth * 0.5;
        gGroup.add(shaftCasing);

        for (let rungY = -0.35; rungY >= SUB_VENT_FLOOR_Y + 0.2; rungY -= 0.45) {
            const rung = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.035), grateFrameMat);
            rung.position.set(0, rungY, -0.35);
            gGroup.add(rung);
        }

        const glowRing = new THREE.Mesh(
            new THREE.RingGeometry(0.7, 0.8, 24).rotateX(-Math.PI / 2),
            grateGlowMat.clone()
        );
        glowRing.position.y = 0.026;
        gGroup.add(glowRing);

        const beaconMesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.14, 0),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
        );
        beaconMesh.position.set(0, 0.65, 0);
        gGroup.add(beaconMesh);

        levelGroup.add(gGroup);
        grate.grateMesh = gGroup;
        grate.glowRing = glowRing;
        grate.beaconMesh = beaconMesh;
    }

    const camBracketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.85 });
    const camBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.9 });
    const camLensMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const camConeMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    for (let vcIdx = 0; vcIdx < VENT_NETWORK.ventCams.length; vcIdx++) {
        const vc = VENT_NETWORK.ventCams[vcIdx];
        const vcRoot = new THREE.Group();
        vcRoot.position.copy(vc.worldPos);

        const mount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), camBracketMat);
        mount.position.y = 0.06;

        const pivot = new THREE.Group();
        pivot.position.y = -0.02;

        const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), camBodyMat);
        body.position.z = 0.08;

        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.12), camBracketMat);
        hood.position.set(0, 0.075, 0.18);

        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), camLensMat.clone());
        lens.position.set(0, 0, 0.22);

        const statusLed = new THREE.Mesh(
            new THREE.SphereGeometry(0.018, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        statusLed.position.set(0.06, 0.045, 0.21);
        pivot.add(hood, statusLed);

        const coneLen = 4.6;
        const coneGeo = new THREE.ConeGeometry(1.15, coneLen, 14, 1, true);
        coneGeo.translate(0, -coneLen / 2, 0);
        coneGeo.rotateX(-Math.PI / 2);
        const cone = new THREE.Mesh(coneGeo, camConeMat.clone());
        cone.position.set(0, -0.04, 0.22);

        pivot.add(body, lens, cone);
        vcRoot.add(mount, pivot);
        levelGroup.add(vcRoot);

        vc.pivot = pivot;
        vc.lens = lens;
        vc.cone = cone;
    }
}

function findVentDuctForGrate(grateId) {
    const grate = VENT_NETWORK.grates.find(g => g.id === grateId);
    if (!grate) return null;
    const duct = VENT_NETWORK.ducts.find(d => d.pairId === grate.pairId);
    if (!duct) return null;
    const firstPt = duct.points[0];
    const lastPt = duct.points[duct.points.length - 1];
    const distToStart = Math.hypot(grate.worldPos.x - firstPt.x, grate.worldPos.z - firstPt.z);
    const distToEnd = Math.hypot(grate.worldPos.x - lastPt.x, grate.worldPos.z - lastPt.z);
    return {
        duct,
        startAtEnd: distToEnd < distToStart
    };
}

function getPointAlongVentDuct(duct, tClamped) {
    const pts = duct.points;
    if (!pts || pts.length < 2) return new THREE.Vector3();
    const totalSegs = pts.length - 1;
    const scaled = Math.max(0, Math.min(1, tClamped)) * totalSegs;
    const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
    const localT = scaled - segIdx;
    return new THREE.Vector3().lerpVectors(pts[segIdx], pts[segIdx + 1], localT);
}

function enterVentFromGrate(grate) {
    if (!grate || gameState.inVent || gameState.activeLocker !== null || gameState.beingTakenDown || gameState.surrendered || lockpickState.active) return;
    const info = findVentDuctForGrate(grate.id);
    if (!info) return;

    gameState.inVent = true;
    gameState.activeVentGrateId = grate.id;
    gameState.activeVentDuctId = info.duct.id;
    gameState.ventDuctT = info.startAtEnd ? 1.0 : 0.0;
    gameState.ventTravelDir = info.startAtEnd ? -1 : 1;
    gameState.ventTransitionMode = 'ENTERING';
    gameState.ventTransitionTimer = gameState.ventTransitionDuration;
    gameState.isCrouching = true;
    gameState.isSprinting = false;

    const startPt = getPointAlongVentDuct(info.duct, gameState.ventDuctT);
    const nextPt = getPointAlongVentDuct(info.duct, Math.max(0, Math.min(1, gameState.ventDuctT + gameState.ventTravelDir * 0.15)));
    const dx = nextPt.x - startPt.x;
    const dz = nextPt.z - startPt.z;
    if (Math.hypot(dx, dz) > 0.01) {
        gameState.yaw = Math.atan2(-dx, -dz);
    }

    sound.playVentHatchClimb(true);
    showPickupToast(`DROPPING INTO ${grate.code}`, `Sub-level duct (-2.25m) — [WASD] to crawl, watch Vent Cams!`);
}

function exitVentAtNearestGrate(grate) {
    if (!grate || !gameState.inVent) return;
    const startedAtId = gameState.activeVentGrateId;
    gameState.inVent = false;
    gameState.activeVentGrateId = null;
    gameState.activeVentDuctId = null;
    gameState.ventTransitionMode = null;
    gameState.activeVentCamAlert = null;
    gameState.ventMovingFast = false;
    gameState.ventCondition = 'STILL AIR';
    gameState.isCrouching = false;
    gameState.cameraHeight = 1.72;

    const exitWorld = grate.worldPos.clone();
    resolveMovementCollision(exitWorld, 0, 0, 0.35);
    camera.position.set(exitWorld.x, 1.72, exitWorld.z);

    if (startedAtId && grate.id !== startedAtId) {
        advanceOptionalObjective('sub_vent_recon', 1);
    }

    sound.playVentHatchClimb(false);
    showPickupToast(`CLIMBED OUT AT ${grate.code}`, 'Returned to main level — guards cannot enter sub-floor ducts');
}

function updatePlayerInVent(dt) {
    const duct = VENT_NETWORK.ducts.find(d => d.id === gameState.activeVentDuctId);
    if (!duct) {
        gameState.inVent = false;
        return;
    }

    if (gameState.ventTransitionMode === 'ENTERING') {
        gameState.ventTransitionTimer = Math.max(0, gameState.ventTransitionTimer - dt);
        const p = 1 - (gameState.ventTransitionTimer / gameState.ventTransitionDuration);
        const smoothP = p * p * (3 - 2 * p);
        const pt = getPointAlongVentDuct(duct, gameState.ventDuctT);
        camera.position.x = pt.x;
        camera.position.z = pt.z;
        camera.position.y = 1.72 + (SUB_VENT_EYE_HEIGHT - 1.72) * smoothP;
        camera.rotation.set(gameState.pitch, gameState.yaw, 0);
        if (gameState.ventTransitionTimer <= 0) {
            gameState.ventTransitionMode = null;
        }
        return;
    }

    let throttle = gameState.touchMoveForward ? 1 : 0;
    if (keys['KeyW'] || keys['ArrowUp']) throttle += 1;
    if (keys['KeyS'] || keys['ArrowDown']) throttle -= 1;

    let steer = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steer += 1;
    if (keys['KeyD'] || keys['ArrowRight']) steer -= 1;
    if (steer !== 0) {
        gameState.yaw += steer * 1.45 * dt;
    }

    const totalLen = duct.points.reduce((acc, p, idx) => {
        if (idx === 0) return 0;
        return acc + p.distanceTo(duct.points[idx - 1]);
    }, 0);

    const ductSpeedMult = levelObjectivesState.perks.ductOverclock ? 1.35 : 1.0;
    const baseCrawl = (keys['ShiftLeft'] || keys['ShiftRight']) && !gameState.staminaExhausted ? 5.0 : 3.4;
    gameState.ventMovingFast = baseCrawl > 4;
    const airflow = duct.airflow || { direction: 1, strength: 0, phase: 0 };
    const airflowPulse = Math.sin(performance.now() * 0.00075 + airflow.phase);
    const flowAlignment = Math.sign(throttle || gameState.ventTravelDir) * airflow.direction * airflowPulse;
    const crawlSpeed = baseCrawl * ductSpeedMult * (1 + flowAlignment * airflow.strength);
    gameState.ventCondition = Math.abs(airflowPulse) < 0.24 ? 'CALM AIR'
        : flowAlignment > 0.18 ? 'FLOW AT YOUR BACK'
        : flowAlignment < -0.18 ? 'HEADWIND' : 'CROSSWIND';
    if (keys['ShiftLeft'] || keys['ShiftRight']) {
        gameState.stamina = Math.max(0, gameState.stamina - 14.0 * dt);
    } else {
        gameState.stamina = Math.min(gameState.maxStamina, gameState.stamina + 20.0 * dt);
    }

    if (throttle !== 0 && totalLen > 0.1) {
        const deltaT = (throttle * crawlSpeed * dt) / totalLen;
        gameState.ventDuctT = Math.max(0, Math.min(1, gameState.ventDuctT + deltaT));

        const traversedFar = (gameState.ventTravelDir === 1 && gameState.ventDuctT >= 0.85) ||
                             (gameState.ventTravelDir === -1 && gameState.ventDuctT <= 0.15);
        if (traversedFar) {
            advanceOptionalObjective('sub_vent_recon', 1);
        }

        gameState.stepTimer += dt * (crawlSpeed * 0.55);
        if (gameState.stepTimer >= 0.85) {
            gameState.stepTimer = 0;
            sound.playFootstep('crouch', false, true);
        }
        const noiseScale = levelObjectivesState.perks.shadowStride ? 0.75 : 1.0;
        const rushNoise = baseCrawl > 4 ? 1.35 : 1.0;
        gameState.noiseLevel = Math.min(16, gameState.noiseLevel + dt * (24 + Math.max(0, flowAlignment) * 7) * noiseScale * rushNoise);
    } else {
        gameState.noiseLevel = Math.max(0, gameState.noiseLevel - dt * 35);
    }

    const currPt = getPointAlongVentDuct(duct, gameState.ventDuctT);
    const lookAheadT = Math.max(0, Math.min(1, gameState.ventDuctT + (throttle >= 0 ? 0.04 : -0.04)));
    const nextPt = getPointAlongVentDuct(duct, lookAheadT);
    const segDx = nextPt.x - currPt.x;
    const segDz = nextPt.z - currPt.z;
    if (Math.hypot(segDx, segDz) > 0.005 && steer === 0) {
        const desiredYaw = Math.atan2(-segDx, -segDz);
        gameState.yaw = lerpAngle(gameState.yaw, desiredYaw, dt * 6.5);
    }

    const bob = throttle !== 0 ? Math.sin(performance.now() * 0.012) * 0.022 : 0;
    camera.position.set(currPt.x, SUB_VENT_EYE_HEIGHT + bob, currPt.z);
    camera.rotation.set(gameState.pitch, gameState.yaw, 0);

    let nearGrate = null;
    for (let i = 0; i < VENT_NETWORK.grates.length; i++) {
        const g = VENT_NETWORK.grates[i];
        if (g.pairId !== duct.pairId) continue;
        if (Math.hypot(camera.position.x - g.worldPos.x, camera.position.z - g.worldPos.z) <= 1.85) {
            nearGrate = g;
            break;
        }
    }
    gameState.nearestVentGrate = nearGrate;
}

function updateVentSecurityCameras(dt) {
    const nowSec = performance.now() * 0.001;
    let highestVentDet = 0;
    let activeAlertCam = null;
    const camRateMult = levelObjectivesState.perks.ductOverclock ? 0.5 : 1.0;

    for (let i = 0; i < VENT_NETWORK.ventCams.length; i++) {
        const vc = VENT_NETWORK.ventCams[i];
        const sweep = Math.sin(nowSec * 1.45 + vc.phase) * 0.85;
        if (vc.pivot) {
            vc.pivot.rotation.y = sweep;
        }

        const worldCamYaw = vc.baseYaw + sweep;
        const camForward = new THREE.Vector3(Math.sin(worldCamYaw), 0, Math.cos(worldCamYaw)).normalize();
        const toPlayer = new THREE.Vector3(
            camera.position.x - vc.worldPos.x,
            0,
            camera.position.z - vc.worldPos.z
        );
        const dist = toPlayer.length();
        const angle = dist > 0.01 ? camForward.angleTo(toPlayer.clone().normalize()) : Math.PI;

        const seenByVentCam = gameState.inVent &&
                              gameState.cloakTimer <= 0 &&
                              dist <= (gameState.ventMovingFast ? 6.0 : 5.2) &&
                              angle <= 0.56;

        if (seenByVentCam) {
            vc.alertCharge = Math.min(100, vc.alertCharge + dt * 115 * camRateMult * (gameState.ventMovingFast ? 1.35 : 1));
            activeAlertCam = vc;

            if (vc.lens) vc.lens.material.color.setHex(0xef4444);
            if (vc.cone) {
                vc.cone.material.color.setHex(0xef4444);
                vc.cone.material.opacity = 0.28;
            }

            if (vc.alertCharge >= 100 || gameState.raidActive) {
                const nearestGuard = guards.reduce((best, g) => {
                    if (g.knockdownTimer > 0 || g.stunTimer > 0 || g.state === 'DETAINING') return best;
                    if (!best) return g;
                    return g.mesh.group.position.distanceTo(vc.worldPos) < best.mesh.group.position.distanceTo(vc.worldPos) ? g : best;
                }, null);
                if (nearestGuard) {
                    nearestGuard.lastKnownPlayerPos = camera.position.clone();
                    triggerRaidState(nearestGuard);
                    setGuardThought(nearestGuard, 'COMBAT', `"${vc.code} spotted fugitive in sub-vent! Raid alert!"`);
                }
            }
        } else {
            vc.alertCharge = Math.max(0, vc.alertCharge - dt * 32);
            if (vc.lens) vc.lens.material.color.setHex(vc.alertCharge > 20 ? 0xf59e0b : 0x22d3ee);
            if (vc.cone) {
                vc.cone.material.color.setHex(vc.alertCharge > 20 ? 0xf59e0b : 0x22d3ee);
                vc.cone.material.opacity = vc.alertCharge > 20 ? 0.22 : 0.15;
            }
        }
        highestVentDet = Math.max(highestVentDet, vc.alertCharge);
    }

    gameState.activeVentCamAlert = activeAlertCam;
    if (highestVentDet > gameState.maxDetection) {
        gameState.maxDetection = highestVentDet;
    }
}

function buildWatchtowersAndOutdoorDetail() {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.82 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.75 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.65 });
    const lampLensMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    WATCHTOWER_PLACEMENTS.forEach((wp, idx) => {
        const pos = gridToWorld(wp.gx, wp.gz);
        const towerGroup = new THREE.Group();
        towerGroup.position.set(pos.x, 0, pos.z);

        const deckY = 4.6;
        const legOffsets = [
            [-0.95, -0.95], [0.95, -0.95],
            [-0.95, 0.95], [0.95, 0.95]
        ];
        for (const [lx, lz] of legOffsets) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, deckY, 8), legMat);
            leg.position.set(lx, deckY / 2, lz);
            towerGroup.add(leg);
        }

        const platform = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 2.5), deckMat);
        platform.position.set(0, deckY, 0);
        towerGroup.add(platform);

        const railN = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.08), railMat);
        railN.position.set(0, deckY + 0.85, -1.2);
        const railS = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.08), railMat);
        railS.position.set(0, deckY + 0.85, 1.2);
        const railW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.5), railMat);
        railW.position.set(-1.2, deckY + 0.85, 0);
        const railE = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.5), railMat);
        railE.position.set(1.2, deckY + 0.85, 0);
        towerGroup.add(railN, railS, railW, railE);

        const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.55, deckY, 0.12), legMat);
        ladder.position.set(0, deckY / 2, 1.15);
        towerGroup.add(ladder);

        const turretPivot = new THREE.Group();
        turretPivot.position.set(0, deckY + 1.1, 0);

        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.72), deckMat);
        housing.position.set(0, 0, 0.15);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 14), lampLensMat);
        lens.position.set(0, 0, 0.52);

        const beamLen = 15.0;
        const beamRadius = 3.8;
        const beamGeo = new THREE.ConeGeometry(beamRadius, beamLen, 20, 1, true);
        beamGeo.translate(0, -beamLen / 2, 0);
        beamGeo.rotateX(Math.PI / 2 - 0.24);
        const searchBeam = new THREE.Mesh(beamGeo, beamMat);
        searchBeam.position.set(0, -1.3, 4.2);

        turretPivot.add(housing, lens, searchBeam);
        towerGroup.add(turretPivot);
        levelGroup.add(towerGroup);

        addStaticCollider(pos.x - 1.15, pos.x + 1.15, pos.z - 1.15, pos.z + 1.15, deckY + 0.3);

        watchtowers.push({
            id: idx,
            worldPos: new THREE.Vector3(pos.x, deckY + 1.0, pos.z),
            groundPos: pos.clone(),
            turretPivot,
            lens,
            searchBeam,
            baseYaw: wp.baseYaw,
            phase: wp.phase,
            alertCharge: 0
        });
    });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.9, metalness: 0.05 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x143324, roughness: 0.85, metalness: 0.05 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x6b6248, roughness: 0.88, metalness: 0.08 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.8 });
    const genMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });
    const antennaTipMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    OUTDOOR_DECOR_PLACEMENTS.forEach((item) => {
        const pos = gridToWorld(item.gx, item.gz);
        const grp = new THREE.Group();
        grp.position.set(pos.x, 0, pos.z);
        grp.rotation.y = item.rotY;

        if (item.kind === 'TREE') {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.8, 8), trunkMat);
            trunk.position.y = 0.9;
            const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.2, 8), foliageMat);
            crown1.position.y = 2.4;
            const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.9, 8), foliageMat);
            crown2.position.y = 3.4;
            grp.add(trunk, crown1, crown2);
            addStaticCollider(pos.x - 0.35, pos.x + 0.35, pos.z - 0.35, pos.z + 0.35, 3.8);
        } else if (item.kind === 'SANDBAGS') {
            const bagA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.55), sandbagMat);
            bagA.position.set(0, 0.24, -0.35);
            const bagB = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.38, 0.5), sandbagMat);
            bagB.position.set(0, 0.64, -0.35);
            grp.add(bagA, bagB);
            addStaticCollider(pos.x - 0.8, pos.x + 0.8, pos.z - 0.65, pos.z - 0.05, 0.8);
        } else if (item.kind === 'ANTENNA') {
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), genMat);
            base.position.y = 0.225;
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.8, 8), poleMat);
            mast.position.y = 2.35;
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), antennaTipMat);
            beacon.position.y = 4.28;
            grp.add(base, mast, beacon);
            addStaticCollider(pos.x - 0.38, pos.x + 0.38, pos.z - 0.38, pos.z + 0.38, 2.2);
        } else if (item.kind === 'GENERATOR') {
            const casing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.1, 0.95), genMat);
            casing.position.y = 0.55;
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 0.98), railMat);
            stripe.position.y = 0.85;
            grp.add(casing, stripe);
            addStaticCollider(pos.x - 0.8, pos.x + 0.8, pos.z - 0.5, pos.z + 0.5, 1.15);
        } else {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), poleMat);
            pole.position.set(0, 1.8, 0);
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.25), poleMat);
            head.position.set(0, 3.65, 0);
            const glow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), lampLensMat);
            glow.position.set(0, 3.65, 0.13);
            grp.add(pole, head, glow);
            addStaticCollider(pos.x - 0.22, pos.x + 0.22, pos.z - 0.22, pos.z + 0.22, 3.6);
        }

        levelGroup.add(grp);
    });
}

function buildSewersArea() {
    if (!SEWER_DATA) return;
    const concrete = new THREE.MeshStandardMaterial({ color: 0x52636a, roughness: 0.94, metalness: 0.12 });
    const rustedMetal = new THREE.MeshStandardMaterial({ color: 0x754b36, roughness: 0.72, metalness: 0.68 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x38505a, roughness: 0.42, metalness: 0.86 });
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x2ec4c9, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
    const wetTiles = [];
    for (let gz = 0; gz < MAP_ROWS; gz++) for (let gx = 0; gx < MAP_COLS; gx++) {
        const tile = FACILITY_MAP[gz][gx];
        if (![0, 4, 9].includes(tile)) continue;
        const p = gridToWorld(gx, gz);
        if (!SEWER_DATA.airPocketKeys.has(`${gx},${gz}`)) wetTiles.push(new THREE.Matrix4().makeTranslation(p.x, 2.02, p.z));

        // Corroded pipe runs and junction collars follow the ceiling edges without narrowing the swim route.
        if ((gx + gz) % 3 === 0 && tile !== 4 && tile !== 9) {
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, CELL_SIZE * 0.86, 9), pipeMat);
            pipe.rotation.z = Math.PI / 2;
            pipe.position.set(p.x, WALL_HEIGHT - 0.42, p.z);
            levelGroup.add(pipe);
        }
        if ((gx * 5 + gz * 3) % 7 === 0) {
            const grate = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.08, 0.94), rustedMetal);
            grate.position.set(p.x + 1.25, 0.05, p.z - 1.2);
            levelGroup.add(grate);
        }
    }
    if (wetTiles.length) {
        const waterGeometry = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
        waterGeometry.rotateX(-Math.PI / 2);
        const water = new THREE.InstancedMesh(waterGeometry, waterMat, wetTiles.length);
        wetTiles.forEach((matrix, i) => water.setMatrixAt(i, matrix));
        water.instanceMatrix.needsUpdate = true;
        levelGroup.add(water);
    }

    const addStairs = (cell, direction, title) => {
        const p = gridToWorld(cell.gx, cell.gz);
        const stairwell = new THREE.Group();
        stairwell.position.set(p.x, 0, p.z);
        stairwell.rotation.y = Math.atan2(direction.dx, direction.dz);
        for (let i = 0; i < 5; i++) {
            const step = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 0.62), concrete);
            step.position.set(0, 0.12 + i * 0.3, -1.35 + i * 0.58);
            stairwell.add(step);
            for (const side of [-1, 1]) {
                const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 7), rustedMetal);
                rail.position.set(side * 1.42, 0.38 + i * 0.3, -1.14 + i * 0.58);
                stairwell.add(rail);
            }
        }
        const sign = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.32, 0.1), new THREE.MeshStandardMaterial({ color: 0x123844, emissive: 0x06252d, metalness: 0.6 }));
        sign.position.set(0, 2.35, -1.95);
        stairwell.add(sign);
        const signCanvas = document.createElement('canvas');
        signCanvas.width = 256; signCanvas.height = 64;
        const signCtx = signCanvas.getContext('2d');
        signCtx.fillStyle = '#083344'; signCtx.fillRect(0, 0, 256, 64);
        signCtx.strokeStyle = '#22d3ee'; signCtx.lineWidth = 4; signCtx.strokeRect(4, 4, 248, 56);
        signCtx.fillStyle = '#cffafe'; signCtx.font = 'bold 30px monospace'; signCtx.textAlign = 'center'; signCtx.textBaseline = 'middle'; signCtx.fillText(title, 128, 33);
        const signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.26), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas), side: THREE.DoubleSide }));
        signFace.position.set(0, 2.35, -1.89);
        stairwell.add(signFace);
        const lamp = new THREE.PointLight(0x67e8f9, 0.7, 8);
        lamp.position.set(0, 2.7, -1.5);
        stairwell.add(lamp);
        levelGroup.add(stairwell);
        return stairwell;
    };
    const findOpenNeighbor = cell => [{ dx: 0, dz: 1 }, { dx: 1, dz: 0 }, { dx: 0, dz: -1 }, { dx: -1, dz: 0 }]
        .find(d => [0, 9].includes(FACILITY_MAP[cell.gz + d.dz]?.[cell.gx + d.dx])) || { dx: 0, dz: 1 };
    addStairs(SEWER_DATA.startCell, findOpenNeighbor(SEWER_DATA.startCell), 'INTAKE');

    const exit = SEWER_DATA.exitCell;
    const prevDir = findOpenNeighbor(exit);
    const exitPos = gridToWorld(exit.gx, exit.gz);
    const gatePos = new THREE.Vector3(exitPos.x + prevDir.dx * CELL_SIZE * 0.5, 0, exitPos.z + prevDir.dz * CELL_SIZE * 0.5);
    const gate = new THREE.Group();
    gate.position.copy(gatePos);
    gate.rotation.y = Math.atan2(prevDir.dx, prevDir.dz);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.35, 2.95, 0.28), rustedMetal);
    panel.position.y = 1.48;
    gate.add(panel);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.38, 0.2, 0.31), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    stripe.position.set(0, 1.55, 0);
    gate.add(stripe);
    for (let x = -1.8; x <= 1.81; x += 0.6) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.34), pipeMat);
        rib.position.set(x, 1.48, 0.02);
        gate.add(rib);
    }
    const lockLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    lockLamp.position.set(1.78, 2.45, 0.22);
    gate.add(lockLamp);
    levelGroup.add(gate);
    const gateDoor = { gx: exit.gx, gz: exit.gz, dx: prevDir.dx, dz: prevDir.dz, gatePosition: gatePos, worldPos: gatePos, pivot: gate, panel, lockLamp, doorCollider: null };
    gateDoor.doorCollider = addDynamicDoorCollider(gateDoor, 2.2, 0.18);
    SEWER_DATA.exitGate = gateDoor;
    const outward = { dx: -prevDir.dx, dz: -prevDir.dz };
    SEWER_DATA.exitStairs = addStairs(exit, outward, 'OUTFALL');

    for (let i = 0; i < SEWER_DATA.airPocketCells.length; i++) {
        const cell = SEWER_DATA.airPocketCells[i];
        const p = gridToWorld(cell.gx, cell.gz);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 7, 22), bubbleMat);
        ring.position.set(p.x, 2.0, p.z);
        ring.rotation.x = Math.PI / 2;
        levelGroup.add(ring);
        for (let b = 0; b < 5; b++) {
            const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.045 + b * 0.007, 7, 7), bubbleMat);
            bubble.position.set(p.x + Math.sin(b * 4.1) * 0.38, 0.3 + b * 0.3, p.z + Math.cos(b * 4.1) * 0.38);
            levelGroup.add(bubble);
        }
        const ventHead = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.18, 10), pipeMat);
        ventHead.position.set(p.x, WALL_HEIGHT - 0.14, p.z);
        levelGroup.add(ventHead);
        const airLight = new THREE.PointLight(0x22d3ee, 0.85, 9);
        airLight.position.set(p.x, 2.65, p.z);
        levelGroup.add(airLight);
    }
}

function registerTableHideSpot(id, hidePosition, approachPosition, floor = 0) {
    const floorY = floor * FACILITY_FLOOR_HEIGHT;
    tableHideSpots.push({
        id,
        type: 'TABLE',
        worldPos: new THREE.Vector3(hidePosition.x, floorY, hidePosition.z),
        approachPos: new THREE.Vector3(approachPosition.x, floorY, approachPosition.z),
        floor,
        maxApproachOffset: 0.28,
        occupied: false,
        entryPos: null
    });
}

function buildThemedFacilityRoom(room, center, roomGroup, floor = 0) {
    const theme = FACILITY_THEME_CONFIGS[currentFacilityTheme];
    const shellMat = new THREE.MeshStandardMaterial({
        color: currentFacilityTheme === 'HOSPITAL' ? 0x64748b : 0x1e293b,
        roughness: 0.42,
        metalness: 0.72
    });
    const accentMat = new THREE.MeshBasicMaterial({ color: theme.accentHex });
    const glassMat = new THREE.MeshStandardMaterial({
        color: theme.accentHex,
        emissive: theme.accentHex,
        emissiveIntensity: 0.16,
        transparent: true,
        opacity: 0.38,
        roughness: 0.18,
        metalness: 0.2
    });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82 });

    const addBox = (width, height, depth, material, x, y, z, blocks = true) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        mesh.position.set(x, y, z);
        roomGroup.add(mesh);
        if (blocks) {
            addStaticCollider(
                center.x + x - width / 2, center.x + x + width / 2,
                center.z + z - depth / 2, center.z + z + depth / 2,
                height, floor
            );
        }
        return mesh;
    };
    const addCylinder = (radius, height, material, x, y, z, blocks = true) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 14), material);
        mesh.position.set(x, y, z);
        roomGroup.add(mesh);
        if (blocks) {
            addStaticCollider(
                center.x + x - radius, center.x + x + radius,
                center.z + z - radius, center.z + z + radius,
                height, floor
            );
        }
        return mesh;
    };
    const addRing = (radius, tube, x, y, z, color = theme.accentHex) => {
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(radius, tube, 8, 24),
            new THREE.MeshBasicMaterial({ color })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, y, z);
        roomGroup.add(ring);
        return ring;
    };

    switch (room.type) {
        case 'HOSPITAL_WARD':
            addBox(1.15, 0.48, 3.2, shellMat, -1.65, 0.42, -0.5);
            addBox(1.0, 0.16, 2.95, bedMat, -1.65, 0.74, -0.5, false);
            addBox(0.82, 0.24, 0.55, bedMat, -1.65, 0.91, -1.55, false);
            addBox(0.08, 0.72, 2.7, accentMat, -1.02, 0.78, -0.5, false);
            addCylinder(0.08, 1.65, shellMat, 1.8, 0.825, -1.7);
            addBox(0.62, 0.5, 0.1, accentMat, 1.8, 1.65, -1.7, false);
            break;
        case 'HOSPITAL_QUARANTINE':
            addCylinder(0.9, 0.22, shellMat, 0, 0.11, -0.45);
            addCylinder(0.72, 2.0, glassMat, 0, 1.22, -0.45, false);
            addCylinder(0.9, 0.22, shellMat, 0, 2.33, -0.45);
            addRing(0.94, 0.07, 0, 0.48, -0.45);
            addRing(0.94, 0.07, 0, 2.02, -0.45);
            break;
        case 'HOSPITAL_PHARMACY':
        case 'CRYO_SPECIMENS':
            [-1, 1].forEach(side => {
                addBox(0.72, 2.55, 3.5, shellMat, side * 2.45, 1.275, -0.7);
                [0.62, 1.25, 1.88, 2.48].forEach(y => {
                    addBox(0.76, 0.07, 3.45, accentMat, side * 2.45, y, -0.7, false);
                });
            });
            break;
        case 'HOSPITAL_TRIAGE':
        case 'SERVER_TERMINAL':
            addBox(2.8, 0.88, 0.92, shellMat, 0, 0.44, -1.45);
            addBox(1.35, 0.8, 0.08, accentMat, 0, 1.4, -1.82, false);
            addBox(0.42, 0.16, 0.32, bedMat, -0.82, 1.0, -1.4, false);
            break;
        case 'SERVER_BANK':
            [-1, 1].forEach(side => {
                addBox(1.0, 2.8, 1.55, shellMat, side * 1.25, 1.4, -0.9);
                [0.65, 1.25, 1.85, 2.45].forEach(y => {
                    addBox(0.08, 0.12, 0.08, accentMat, side * 1.25 - 0.3, y, -0.08, false);
                });
            });
            break;
        case 'SERVER_FIREWALL': {
            addCylinder(0.7, 2.7, shellMat, 0, 1.35, -0.5);
            const ring = addRing(1.0, 0.07, 0, 1.45, -0.5, 0x818cf8);
            addStaticCollider(center.x - 0.85, center.x + 0.85, center.z - 1.35, center.z + 0.35, 2.7, floor);
            ring.position.y = 1.55;
            break;
        }
        case 'SERVER_COOLING':
            [-1, 1].forEach(side => {
                addBox(1.25, 2.3, 1.25, shellMat, side * 1.65, 1.15, -0.75);
                addRing(0.38, 0.06, side * 1.65, 1.2, -0.08);
                addCylinder(0.28, 1.25, glassMat, side * 1.65, 1.15, -1.5, false);
            });
            break;
        case 'CRYO_PODS':
            [-1, 1].forEach(side => {
                addCylinder(0.76, 0.24, shellMat, side * 1.65, 0.12, -0.75);
                addCylinder(0.58, 1.85, glassMat, side * 1.65, 1.17, -0.75, false);
                addCylinder(0.76, 0.24, shellMat, side * 1.65, 2.22, -0.75);
                addRing(0.79, 0.055, side * 1.65, 0.55, -0.75);
                addRing(0.79, 0.055, side * 1.65, 1.85, -0.75);
            });
            break;
        case 'CRYO_VALVE': {
            addCylinder(0.2, 2.9, shellMat, 0, 1.45, -1.45);
            const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 20), accentMat);
            wheel.position.set(0, 1.2, -0.8);
            roomGroup.add(wheel);
            addStaticCollider(center.x - 0.4, center.x + 0.4, center.z - 1.75, center.z - 1.15, 2.9, floor);
            addBox(1.7, 0.28, 0.3, shellMat, 0, 2.65, -1.45);
            break;
        }
        case 'CRYO_DIFFUSER':
        case 'REACTOR_BREAKER':
            addBox(1.8, 2.35, 0.72, shellMat, 0, 1.175, -1.5);
            addBox(1.35, 0.72, 0.08, accentMat, 0, 1.62, -1.1, false);
            addBox(0.18, 0.18, 0.09, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 0.55, 1.62, -1.04, false);
            if (room.type === 'CRYO_DIFFUSER') {
                [-0.5, 0, 0.5].forEach(x => addBox(0.12, 1.35, 0.12, accentMat, x, 0.85, -0.72, false));
            }
            break;
        case 'REACTOR_TURBINE':
            addCylinder(0.92, 0.38, shellMat, 0, 0.19, -0.65);
            addCylinder(0.48, 2.1, accentMat, 0, 1.4, -0.65, false);
            addRing(0.82, 0.09, 0, 1.45, -0.65);
            addStaticCollider(center.x - 1.0, center.x + 1.0, center.z - 1.65, center.z + 0.35, 2.6, floor);
            break;
        case 'REACTOR_COOLANT':
            [-1, 1].forEach(side => {
                addCylinder(0.48, 2.1, shellMat, side * 1.1, 1.05, -0.9);
                addCylinder(0.28, 1.7, new THREE.MeshBasicMaterial({ color: 0x10b981 }), side * 1.1, 1.05, -0.9, false);
                addRing(0.52, 0.05, side * 1.1, 0.28, -0.9);
            });
            break;
        case 'REACTOR_TRANSFORMER':
            [-1, 1].forEach(side => {
                addBox(1.2, 1.9, 1.15, shellMat, side * 1.15, 0.95, -0.85);
                [-0.3, 0, 0.3].forEach(x => {
                    addBox(0.1, 1.5, 1.2, accentMat, side * 1.15 + x, 0.95, -0.85, false);
                });
            });
            break;
        default:
            return false;
    }

    roomGroup.userData.facilityRoomDressing = { type: room.type, layout: 'themed' };
    return true;
}

function buildFacilitySideRooms() {
    if (!FACILITY_SIDE_ROOMS || !FACILITY_SIDE_ROOMS.length) return;

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.82 });
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.65 });
    const cyanGlassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.58, roughness: 0.15 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const amberLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    for (const room of FACILITY_SIDE_ROOMS) {
        const center = gridToWorld(room.cx, room.cz);
        const rg = new THREE.Group();
        rg.position.set(center.x, 0, center.z);

        if (currentFacilityTheme !== 'FACILITY') {
            buildThemedFacilityRoom(room, center, rg);
            levelGroup.add(rg);
            continue;
        }

        // Overhead room accent light strip
        if (!isOutdoorLevel) {
            const strip = new THREE.Mesh(
                new THREE.BoxGeometry(2.6, 0.06, 0.22),
                room.type === 'LAB' ? screenMat : room.type === 'CAFETERIA' ? amberLedMat : greenLedMat
            );
            strip.position.set(0, WALL_HEIGHT - 0.05, 0);
            rg.add(strip);
        }

        if (room.type === 'CAFETERIA') {
            // Long dining table + benches
            const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.05), tableMat);
            table.position.set(0, 0.76, 0);
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.8), darkMat);
            legL.position.set(-1.05, 0.37, 0);
            const legR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.8), darkMat);
            legR.position.set(1.05, 0.37, 0);
            const bench1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.36), metalMat);
            bench1.position.set(0, 0.42, 0.88);
            const bench2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.36), metalMat);
            bench2.position.set(0, 0.42, -0.88);
            rg.add(table, legL, legR, bench1, bench2);
            addStaticCollider(center.x - 1.32, center.x + 1.32, center.z - 0.55, center.z + 0.55, 0.85);

            // Futuristic Vending Machine in corner
            const vx = -2.2, vz = -2.1;
            const vendBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, 0.75), darkMat);
            vendBody.position.set(vx, 1.025, vz);
            const vendDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.15, 0.04), cyanGlassMat);
            vendDisplay.position.set(vx, 1.25, vz + 0.38);
            rg.add(vendBody, vendDisplay);
            addStaticCollider(center.x + vx - 0.5, center.x + vx + 0.5, center.z + vz - 0.4, center.z + vz + 0.4, 2.05);
        } else if (room.type === 'LAB') {
            // Twin Cryo-Containment Tanks
            for (const tx of [-1.6, 1.6]) {
                const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.28, 16), darkMat);
                base.position.set(tx, 0.14, -1.6);
                const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.55, 0.24, 16), darkMat);
                cap.position.set(tx, 2.25, -1.6);
                const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.88, 16), cyanGlassMat);
                tank.position.set(tx, 1.21, -1.6);
                rg.add(base, cap, tank);
                addStaticCollider(center.x + tx - 0.58, center.x + tx + 0.58, center.z - 1.6 - 0.58, center.z - 1.6 + 0.58, 2.35);
            }
            // Central Lab Console Bench
            const labBench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.88, 0.85), metalMat);
            labBench.position.set(0, 0.44, 0.7);
            const holo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.48, 0.03), screenMat);
            holo.position.set(0, 1.18, 0.7);
            rg.add(labBench, holo);
            addStaticCollider(center.x - 1.08, center.x + 1.08, center.z + 0.7 - 0.45, center.z + 0.7 + 0.45, 1.0);
        } else {
            // SECURITY OFFICE: Executive Desk + Dual Monitors + Filing Cabinets
            const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.9), tableMat);
            desk.position.set(0, 0.78, 0);
            const deskBaseL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.74, 0.82), darkMat);
            deskBaseL.position.set(-0.74, 0.37, 0);
            const deskBaseR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.74, 0.82), darkMat);
            deskBaseR.position.set(0.74, 0.37, 0);
            const mon1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.04), screenMat);
            mon1.position.set(-0.36, 1.06, -0.18);
            mon1.rotation.y = 0.18;
            const mon2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.04), screenMat);
            mon2.position.set(0.36, 1.06, -0.18);
            mon2.rotation.y = -0.18;
            const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.52, 12), darkMat);
            chair.position.set(0, 0.26, 0.82);
            rg.add(desk, deskBaseL, deskBaseR, mon1, mon2, chair);
            addStaticCollider(center.x - 1.02, center.x + 1.02, center.z - 0.48, center.z + 0.48, 0.9);
            registerTableHideSpot(
                `office-table-${room.cx}-${room.cz}`,
                center,
                center.clone().add(new THREE.Vector3(0, 0, -1.15))
            );
        }

        rg.userData.facilityRoomDressing = { type: room.type, layout: 'major' };
        levelGroup.add(rg);
    }
}

function addBossCellPoster(cell, doorDirection) {
    const position = gridToWorld(cell.gx, cell.gz);
    const posterGroup = new THREE.Group();
    posterGroup.position.set(position.x, 0, position.z);
    posterGroup.rotation.y = Math.atan2(doorDirection.dx, doorDirection.dz);

    const frameZ = -CELL_SIZE * 0.5 + 0.18;
    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.28, 2.12, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.82 })
    );
    frame.position.set(0, 1.9, frameZ);
    const poster = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 1.86),
        new THREE.MeshBasicMaterial({
            map: bossTexture || sharedTextures.bossFallbackTex,
            side: THREE.DoubleSide
        })
    );
    poster.position.set(0, 1.9, frameZ + 0.055);
    posterGroup.add(frame, poster);
    levelGroup.add(posterGroup);
}

function buildPrisonCellblock() {
    if (!PRISON_CELL_DATA) return;

    const barMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.92 });
    const energyBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.88 });
    const bunkFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.88 });
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65, metalness: 0.15 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.08 });
    const steelFixtureMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.94 });
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.84 });
    const cellBulbMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const lockAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    const { cellInterior, doorCell, blockDoorCell } = PRISON_CELL_DATA;
    const cellPos = gridToWorld(cellInterior.gx, cellInterior.gz);
    const doorPos = gridToWorld(doorCell.gx, doorCell.gz);

    const cellFurnGroup = new THREE.Group();
    cellFurnGroup.position.set(cellPos.x, 0, cellPos.z);

    // 1. Futuristic Hover-Slab Bunk with cyan under-glow
    const bunkX = -1.25;
    const bunkZ = -1.25;
    const bedPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.62), frameMat);
    bedPedestal.position.set(bunkX, 0.12, bunkZ);
    const bedUnderGlow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.68), cyanGlowMat);
    bedUnderGlow.position.set(bunkX, 0.25, bunkZ);
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.12, 0.94), bunkFrameMat);
    bedBase.position.set(bunkX, 0.38, bunkZ);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.13, 0.82), mattressMat);
    mattress.position.set(bunkX, 0.505, bunkZ);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.58), pillowMat);
    pillow.position.set(bunkX - 0.72, 0.60, bunkZ);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.94), frameMat);
    headboard.position.set(bunkX - 1.0, 0.62, bunkZ);
    cellFurnGroup.add(bedPedestal, bedUnderGlow, bedBase, mattress, pillow, headboard);
    addStaticCollider(cellPos.x + bunkX - 1.0, cellPos.x + bunkX + 1.0, cellPos.z + bunkZ - 0.46, cellPos.z + bunkZ + 0.46, 0.65);

    // 2. Sleek Brushed-Chrome Sanit-Unit with sensor LED
    const toiletX = -1.55;
    const toiletZ = 1.45;
    const toiletBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 16), steelFixtureMat);
    toiletBase.position.set(toiletX, 0.21, toiletZ);
    const toiletSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), frameMat);
    toiletSeat.position.set(toiletX, 0.44, toiletZ);
    const toiletCistern = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.16), steelFixtureMat);
    toiletCistern.position.set(toiletX, 0.68, toiletZ + 0.22);
    const sensorLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), cyanGlowMat);
    sensorLed.position.set(toiletX, 0.84, toiletZ + 0.13);
    cellFurnGroup.add(toiletBase, toiletSeat, toiletCistern, sensorLed);
    addStaticCollider(cellPos.x + toiletX - 0.28, cellPos.x + toiletX + 0.28, cellPos.z + toiletZ - 0.28, cellPos.z + toiletZ + 0.32, 0.9);

    // 3. Futuristic Cyber-Desk & Holo-Slate Terminal
    const deskX = 1.45;
    const deskZ = 1.45;
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.64), deskMat);
    deskTop.position.set(deskX, 0.76, deskZ);
    const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.66), cyanGlowMat);
    deskTrim.position.set(deskX, 0.735, deskZ);
    const deskPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.48), frameMat);
    deskPedestal.position.set(deskX + 0.34, 0.36, deskZ);
    const holoScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.28, 0.02),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    );
    holoScreen.position.set(deskX - 0.08, 0.96, deskZ + 0.14);
    holoScreen.rotation.x = -0.18;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.44, 14), deskMat);
    stool.position.set(deskX - 0.15, 0.22, deskZ - 0.52);
    const stoolRing = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 14), cyanGlowMat);
    stoolRing.position.set(deskX - 0.15, 0.43, deskZ - 0.52);
    cellFurnGroup.add(deskTop, deskTrim, deskPedestal, holoScreen, stool, stoolRing);
    addStaticCollider(cellPos.x + deskX - 0.48, cellPos.x + deskX + 0.48, cellPos.z + deskZ - 0.32, cellPos.z + deskZ + 0.32, 0.8);

    // 4. Recessed LED Ceiling Panel
    if (!isOutdoorLevel) {
        const cellLampFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.86), frameMat);
        cellLampFrame.position.set(0, WALL_HEIGHT - 0.04, 0);
        const cellLampPanel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.72), cellBulbMat);
        cellLampPanel.position.set(0, WALL_HEIGHT - 0.07, 0);
        cellFurnGroup.add(cellLampFrame, cellLampPanel);
    }

    cellFurnGroup.userData.facilityRoomDressing = { type: 'DETENTION', layout: 'main-cell' };
    levelGroup.add(cellFurnGroup);
    addBossCellPoster(cellInterior, PRISON_CELL_DATA.dir);

    // 5. Futuristic Laser-Grid Containment Door
    const cellDoorPivot = new THREE.Group();
    cellDoorPivot.position.set(doorPos.x, 0, doorPos.z - CELL_SIZE * 0.44);
    const doorW = CELL_SIZE * 0.88;
    const doorH = 2.95;

    const topHeader = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.35, doorW), frameMat);
    topHeader.position.set(0, doorH - 0.175, doorW / 2);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.25, doorW), frameMat);
    botRail.position.set(0, 0.125, doorW / 2);
    cellDoorPivot.add(topHeader, botRail);

    const barCount = 7;
    for (let i = 0; i < barCount; i++) {
        const zOff = ((i + 0.5) / barCount) * doorW;
        const coreBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, doorH - 0.45, 8), energyBarMat);
        coreBar.position.set(0, doorH / 2, zOff);
        const topNode = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 8), barMat);
        topNode.position.set(0, doorH - 0.36, zOff);
        const botNode = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 8), barMat);
        botNode.position.set(0, 0.27, zOff);
        cellDoorPivot.add(coreBar, topNode, botNode);
    }

    const lockIndicator = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.16), lockAmberMat);
    lockIndicator.position.set(0, 1.35, doorW - 0.22);
    cellDoorPivot.add(lockIndicator);

    levelGroup.add(cellDoorPivot);

    const starterCellDoor = {
        gx: doorCell.gx,
        gz: doorCell.gz,
        dx: 1,
        dz: 0,
        worldPos: doorPos.clone(),
        gatePosition: doorPos.clone(),
        pivot: cellDoorPivot,
        lockIndicator,
        isOpen: false,
        openProgress: 0,
        isCellDoor: true
    };
    doors.push(starterCellDoor);
    addDynamicDoorCollider(starterCellDoor, doorW * 0.44, 0.16);

    if (blockDoorCell) {
        const bPos = gridToWorld(blockDoorCell.gx, blockDoorCell.gz);
        const bPivot = new THREE.Group();
        bPivot.position.set(bPos.x - CELL_SIZE * 0.42, 0, bPos.z);

        const bLeaf = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.84, 2.9, 0.22), frameMat);
        bLeaf.position.set(CELL_SIZE * 0.42, 1.45, 0);
        const bStrip = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.65, 0.08, 0.26), lockAmberMat);
        bStrip.position.set(CELL_SIZE * 0.42, 1.65, 0);
        bPivot.add(bLeaf, bStrip);
        levelGroup.add(bPivot);

        const wingGate = {
            gx: blockDoorCell.gx,
            gz: blockDoorCell.gz,
            dx: 0,
            dz: 1,
            worldPos: bPos.clone(),
            gatePosition: bPos.clone(),
            pivot: bPivot,
            lockIndicator: bStrip,
            isOpen: false,
            openProgress: 0,
            isCellDoor: false
        };
        doors.push(wingGate);
        addDynamicDoorCollider(wingGate, doorW * 0.44, 0.16);
    }

    buildAdditionalHoldingCells();
}

function buildAdditionalHoldingCells() {
    if (!PRISON_CELL_DATA?.extraCells?.length) return;
    const steel = new THREE.MeshStandardMaterial({ color: 0x718096, roughness: 0.38, metalness: 0.86 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x27364a, roughness: 0.48, metalness: 0.78 });
    const mattressMat = new THREE.MeshStandardMaterial({ color: 0x365b86, roughness: 0.88 });
    const white = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.42 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const addBox = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

    for (let index = 0; index < PRISON_CELL_DATA.extraCells.length; index++) {
        const cell = PRISON_CELL_DATA.extraCells[index];
        const p = gridToWorld(cell.interior.gx, cell.interior.gz);
        const inwardYaw = Math.atan2(-cell.dir.dx, -cell.dir.dz);
        addBossCellPoster(cell.interior, cell.dir);
        const furniture = new THREE.Group();
        furniture.position.set(p.x, 0, p.z); furniture.rotation.y = inwardYaw;

        // Each furnished holding cell has a bunk, bedding, pillow, writing desk, stool and wash fixture.
        addBox(furniture, new THREE.BoxGeometry(2.05, 0.14, 0.92), darkSteel, -1.25, 0.38, -1.25);
        for (const [x, z] of [[-2.19, -1.65], [-0.31, -1.65], [-2.19, -0.85], [-0.31, -0.85]]) {
            addBox(furniture, new THREE.BoxGeometry(0.08, 0.36, 0.08), steel, x, 0.18, z);
        }
        addBox(furniture, new THREE.BoxGeometry(1.94, 0.14, 0.82), mattressMat, -1.25, 0.51, -1.25);
        addBox(furniture, new THREE.BoxGeometry(0.36, 0.09, 0.56), white, -1.97, 0.61, -1.25);
        addBox(furniture, new THREE.BoxGeometry(0.95, 0.08, 0.62), darkSteel, 1.35, 0.76, 1.32);
        for (const [x, z] of [[0.95, 1.08], [1.75, 1.08], [0.95, 1.56], [1.75, 1.56]]) {
            addBox(furniture, new THREE.BoxGeometry(0.06, 0.72, 0.06), steel, x, 0.37, z);
        }
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.42, 8), darkSteel);
        stool.position.set(1.18, 0.22, 0.72); furniture.add(stool);
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 9), white);
        basin.position.set(1.62, 0.2, -1.48); furniture.add(basin);
        addBox(furniture, new THREE.BoxGeometry(0.5, 0.62, 0.24), white, 1.62, 0.65, -1.72);
        const overhead = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.34), darkSteel);
        overhead.position.set(0, WALL_HEIGHT - 0.08, 0); furniture.add(overhead);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.2), bulbMat);
        bulb.position.set(0, WALL_HEIGHT - 0.16, 0); furniture.add(bulb);
        furniture.userData.facilityRoomDressing = { type: 'DETENTION', layout: 'holding-cell' };
        levelGroup.add(furniture);

        // Barred doors and bolted labels face the shared court; these unused cells stay securely shut.
        const d = cell.dir;
        const gatePosition = new THREE.Vector3(p.x + d.dx * CELL_SIZE * 0.5, 0, p.z + d.dz * CELL_SIZE * 0.5);
        const gate = new THREE.Group();
        gate.position.copy(gatePosition);
        gate.rotation.y = Math.atan2(d.dx, d.dz);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.1, 0.12), steel);
        rail.position.y = 2.86; gate.add(rail);
        const lowerRail = rail.clone(); lowerRail.position.y = 0.1; gate.add(lowerRail);
        for (let bar = -3; bar <= 3; bar++) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.75, 6), steel);
            post.position.set(bar * 0.62, 1.45, 0); gate.add(post);
        }
        levelGroup.add(gate);
        if (Math.abs(d.dx) > 0) addStaticCollider(gatePosition.x - 0.15, gatePosition.x + 0.15, gatePosition.z - 2.2, gatePosition.z + 2.2, 2.9);
        else addStaticCollider(gatePosition.x - 2.2, gatePosition.x + 2.2, gatePosition.z - 0.15, gatePosition.z + 0.15, 2.9);

        // Collision keeps the bunk, desk and basin physical if a player slips inside a cell.
        addStaticCollider(p.x - 2.25, p.x - 0.25, p.z - 1.72, p.z - 0.78, 0.7);
        addStaticCollider(p.x + 0.85, p.x + 1.85, p.z + 1.0, p.z + 1.64, 0.82);
    }

    // Furnish the common block court with seating, a guard desk and overhead fixtures along the wall edges.
    const hall = gridToWorld(PRISON_CELL_DATA.cellBlockCenter.gx + 2, PRISON_CELL_DATA.cellBlockCenter.gz - 2);
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.56, metalness: 0.7 });
    for (const side of [-1, 1]) {
        const bench = new THREE.Group();
        bench.position.set(hall.x + 2.2, 0, hall.z + side * 1.78);
        addBox(bench, new THREE.BoxGeometry(1.9, 0.12, 0.5), benchMat, 0, 0.52, 0);
        for (const x of [-0.78, 0.78]) for (const z of [-0.17, 0.17]) addBox(bench, new THREE.BoxGeometry(0.08, 0.5, 0.08), steel, x, 0.26, z);
        levelGroup.add(bench);
    }
    const guardDesk = new THREE.Group();
    guardDesk.position.set(hall.x + 10, 0, hall.z);
    addBox(guardDesk, new THREE.BoxGeometry(1.25, 0.12, 0.72), darkSteel, 0, 0.82, 0);
    for (const x of [-0.52, 0.52]) for (const z of [-0.27, 0.27]) addBox(guardDesk, new THREE.BoxGeometry(0.1, 0.8, 0.1), steel, x, 0.4, z);
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.08), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    monitor.position.set(0, 1.05, -0.12); guardDesk.add(monitor);
    guardDesk.userData.facilityRoomDressing = { type: 'GUARD_DESK', layout: 'court' };
    levelGroup.add(guardDesk);
    addStaticCollider(hall.x + 9.25, hall.x + 10.75, hall.z - 0.42, hall.z + 0.42, 0.95);
}

function buildSolitaryCell() {
    const cell = SOLITARY_CELL_DATA;
    if (!cell) return;
    const p = gridToWorld(cell.gx, cell.gz);
    const d = { x: cell.dx, z: cell.dz };
    const gatePosition = new THREE.Vector3(p.x + d.x * CELL_SIZE * 0.5, 0, p.z + d.z * CELL_SIZE * 0.5);
    const gate = new THREE.Group();
    gate.position.copy(gatePosition);
    gate.rotation.y = Math.atan2(d.x, d.z);
    const steel = new THREE.MeshStandardMaterial({ color: 0x8291a6, roughness: 0.3, metalness: 0.92 });
    const frame = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.42, metalness: 0.82 });
    const amber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.16, 0.16), frame);
    top.position.y = 2.84; gate.add(top);
    const bottom = top.clone(); bottom.position.y = 0.12; gate.add(bottom);
    for (let i = -4; i <= 4; i++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6), steel);
        bar.position.set(i * 0.48, 1.43, 0); gate.add(bar);
    }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.12), amber);
    lock.position.set(1.95, 1.4, 0.08); gate.add(lock);
    levelGroup.add(gate);

    const door = {
        gx: cell.gx, gz: cell.gz, dx: d.x, dz: d.z,
        worldPos: gatePosition.clone(), gatePosition: gatePosition.clone(),
        pivot: gate, lockIndicator: lock, isCellDoor: true, isSolitaryCell: true,
        isOpen: false, openProgress: 0
    };
    doors.push(door);
    cell.door = door;
    addDynamicDoorCollider(door, 2.16, 0.17);

    // Furnished isolation room: narrow bunk, fixed desk, wash basin and a harsh ceiling light.
    const room = new THREE.Group();
    room.position.set(p.x, 0, p.z);
    room.rotation.y = Math.atan2(-d.x, -d.z);
    addBossCellPoster({ gx: cell.gx, gz: cell.gz }, { dx: d.x, dz: d.z });
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.76), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));
    mattress.position.set(-1.25, 0.5, -1.2); room.add(mattress);
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 0.9), frame);
    bunk.position.set(-1.25, 0.34, -1.2); room.add(bunk);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.48), frame);
    desk.position.set(1.5, 0.38, -1.55); room.add(desk);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.32, 0.42, 8), steel);
    basin.position.set(1.45, 0.22, 1.4); room.add(basin);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.32), frame);
    cage.position.set(0, WALL_HEIGHT - 0.08, 0); room.add(cage);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.18), new THREE.MeshBasicMaterial({ color: 0xfca5a5 }));
    bulb.position.set(0, WALL_HEIGHT - 0.16, 0); room.add(bulb);
    const cellLight = new THREE.PointLight(0xfca5a5, 0.65, 7, 1.8);
    cellLight.position.set(0, 2.8, 0); room.add(cellLight);
    levelGroup.add(room);
    addStaticCollider(p.x - 2.2, p.x - 0.25, p.z - 1.65, p.z - 0.72, 0.75);
    addStaticCollider(p.x + 1.0, p.x + 1.95, p.z - 1.85, p.z - 1.25, 0.78);
}

function buildSideRoomsAndProps() {
    const activeTheme = FACILITY_THEME_CONFIGS[currentFacilityTheme] || FACILITY_THEME_CONFIGS.FACILITY;
    const floorTintMat = new THREE.MeshStandardMaterial({
        color: currentFacilityTheme === 'FACILITY' ? 0x1e293b : activeTheme.floorTint,
        roughness: 0.65,
        metalness: 0.35,
        transparent: true,
        opacity: 0.42
    });
    const doorLeafMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.82 });
    const trimMat = new THREE.MeshBasicMaterial({ color: activeTheme.accentHex });
    const furnitureMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.62 });
    const darkFurnitureMat = new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.5, metalness: 0.78 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const warmLightMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const portraitFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.92 });
    const themeColors = {
        OFFICE: 0x38bdf8,
        CAFETERIA: 0xfbbf24,
        LAB: 0x22d3ee,
        SECURITY: 0xf87171,
        MEDBAY: 0x34d399,
        ARMORY: 0xf97316,
        COMMS: 0xa78bfa,
        ARCHIVE: 0x94a3b8,
        DIRECTOR_SUITE: 0xef4444
    };

    SIDE_ROOMS.forEach((room) => {
        const cPos = gridToWorld(room.cx, room.cz);
        const dPos = gridToWorld(room.doorX, room.doorZ);
        const floor = room.floor || 0;
        const roomGroup = new THREE.Group();
        roomGroup.position.y = floor * FACILITY_FLOOR_HEIGHT;
        levelGroup.add(roomGroup);
        const spanW = (room.halfW * 2 + 1) * CELL_SIZE - 0.1;
        const spanD = (room.halfD * 2 + 1) * CELL_SIZE - 0.1;

        const pad = new THREE.Mesh(new THREE.PlaneGeometry(spanW, spanD), floorTintMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(cPos.x, 0.015, cPos.z);
        roomGroup.add(pad);

        const sweepBeacon = new THREE.Mesh(
            new THREE.RingGeometry(0.65, 0.85, 24).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        sweepBeacon.position.set(cPos.x, 0.025, cPos.z);
        sweepBeacon.material.color.setHex(themeColors[room.theme] || activeTheme.accentHex);
        roomGroup.add(sweepBeacon);
        room.beaconMesh = sweepBeacon;

        if (room === SIDE_ROOMS[0] && !cctvAccessUnlocked) {
            const terminalX = cPos.x + 1.25;
            const terminalZ = cPos.z + 0.75;
            const terminalGroup = new THREE.Group();
            terminalGroup.position.set(terminalX, 0, terminalZ);
            const terminalBase = new THREE.Mesh(
                new THREE.BoxGeometry(0.48, 0.82, 0.42),
                new THREE.MeshStandardMaterial({ color: 0x172033, metalness: 0.78, roughness: 0.34 })
            );
            terminalBase.position.y = 0.41;
            const terminalScreenMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
            const terminalScreen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.045), terminalScreenMat);
            terminalScreen.position.set(0, 0.94, 0.23);
            const terminalStatus = new THREE.Mesh(
                new THREE.BoxGeometry(0.2, 0.035, 0.035),
                new THREE.MeshBasicMaterial({ color: 0xa5f3fc })
            );
            terminalStatus.position.set(0, 0.68, 0.235);
            const terminalRing = new THREE.Mesh(
                new THREE.RingGeometry(0.42, 0.52, 20).rotateX(-Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
            );
            terminalRing.position.y = 0.035;
            const terminalBeacon = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.18, 0),
                new THREE.MeshBasicMaterial({ color: 0x67e8f9, wireframe: true })
            );
            terminalBeacon.position.y = 1.55;
            terminalGroup.add(terminalBase, terminalScreen, terminalStatus, terminalRing, terminalBeacon);
            roomGroup.add(terminalGroup);
            CCTV_TERMINALS.push({
                id: 'security-uplink',
                code: 'SECURITY UPLINK',
                worldPos: new THREE.Vector3(terminalX, floor * FACILITY_FLOOR_HEIGHT, terminalZ),
                floor,
                used: false,
                group: terminalGroup,
                screen: terminalScreen,
                ring: terminalRing,
                beacon: terminalBeacon
            });
        }

        const isHorizDoor = room.doorZ === room.cz - room.halfD - 1 || room.doorZ === room.cz + room.halfD + 1;
        const doorPivot = new THREE.Group();
        if (isHorizDoor) {
            doorPivot.position.set(dPos.x - CELL_SIZE * 0.42, 0, dPos.z);
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.84, 2.8, 0.2), doorLeafMat);
            leaf.position.set(CELL_SIZE * 0.42, 1.4, 0);
            const strip = new THREE.Mesh(new THREE.BoxGeometry(CELL_SIZE * 0.55, 0.08, 0.24), trimMat);
            strip.position.set(CELL_SIZE * 0.42, 1.55, 0);
            doorPivot.add(leaf, strip);
        } else {
            doorPivot.position.set(dPos.x, 0, dPos.z - CELL_SIZE * 0.42);
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.8, CELL_SIZE * 0.84), doorLeafMat);
            leaf.position.set(0, 1.4, CELL_SIZE * 0.42);
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, CELL_SIZE * 0.55), trimMat);
            strip.position.set(0, 1.55, CELL_SIZE * 0.42);
            doorPivot.add(leaf, strip);
        }
        roomGroup.add(doorPivot);

        doors.push({
            gx: room.doorX,
            gz: room.doorZ,
            worldPos: gridToWorld(room.doorX, room.doorZ, floor),
            floor,
            pivot: doorPivot,
            isOpen: false,
            openProgress: 0,
            isCellDoor: false
        });

        const doorDx = Math.sign(room.doorX - room.cx);
        const doorDz = Math.sign(room.doorZ - room.cz);
        const furnishings = new THREE.Group();
        furnishings.position.set(cPos.x, 0, cPos.z);
        if (currentFacilityTheme === 'FACILITY') {
            furnishings.rotation.y = Math.atan2(doorDx, doorDz);
        }
        roomGroup.add(furnishings);
        furnishings.updateMatrixWorld(true);

        const addRoomBox = (width, height, depth, material, x, y, z, blocks = true) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
            mesh.position.set(x, y, z);
            furnishings.add(mesh);
            if (blocks) {
                const corners = [
                    [-width / 2, -depth / 2], [width / 2, -depth / 2],
                    [-width / 2, depth / 2], [width / 2, depth / 2]
                ].map(([localX, localZ]) => furnishings.localToWorld(new THREE.Vector3(x + localX, 0, z + localZ)));
                const xs = corners.map((corner) => corner.x);
                const zs = corners.map((corner) => corner.z);
                addStaticCollider(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), height, floor);
            }
            return mesh;
        };
        const addDesk = (z, length = 2.8) => {
            addRoomBox(length, 0.1, 1.15, furnitureMat, 0, 0.78, z);
            addRoomBox(0.18, 0.74, 0.95, darkFurnitureMat, -length * 0.34, 0.37, z);
            addRoomBox(0.18, 0.74, 0.95, darkFurnitureMat, length * 0.34, 0.37, z);
            addRoomBox(0.78, 0.48, 0.06, screenMat, 0, 1.08, z - 0.38, false);
            addRoomBox(0.68, 0.5, 0.62, darkFurnitureMat, 0, 0.28, z + 1.05);
            const hidePosition = furnishings.localToWorld(new THREE.Vector3(0, 0, z));
            const approachPosition = furnishings.localToWorld(new THREE.Vector3(0, 0, z - 1.0));
            registerTableHideSpot(
                `side-room-desk-${room.cx}-${room.cz}-${z}`,
                hidePosition,
                approachPosition,
                floor
            );
        };

        if (currentFacilityTheme !== 'FACILITY') {
            // Optional rooms use "theme", while the major-room furniture
            // builder expects "type". Place the set beyond the room centre
            // opposite its doorway so the pickup and approach remain clear.
            const isZEntry = room.doorZ === room.cz - room.halfD - 1 || room.doorZ === room.cz + room.halfD + 1;
            const awayX = isZEntry ? 0 : -Math.sign(room.doorX - room.cx);
            const awayZ = isZEntry ? -Math.sign(room.doorZ - room.cz) : 0;
            const themedCenter = cPos.clone().add(new THREE.Vector3(awayX * 4.0, 0, awayZ * 4.0));
            const themedFurnishings = new THREE.Group();
            themedFurnishings.position.set(themedCenter.x, 0, themedCenter.z);
            roomGroup.add(themedFurnishings);
            buildThemedFacilityRoom({ ...room, type: room.theme }, themedCenter, themedFurnishings, floor);
        } else if (room.theme === 'CAFETERIA') {
            addRoomBox(3.2, 0.1, 1.3, furnitureMat, 0, 0.76, -0.65);
            addRoomBox(0.12, 0.72, 0.9, darkFurnitureMat, -1.12, 0.36, -0.65);
            addRoomBox(0.12, 0.72, 0.9, darkFurnitureMat, 1.12, 0.36, -0.65);
            addRoomBox(2.6, 0.08, 0.38, darkFurnitureMat, 0, 0.43, 0.65);
            addRoomBox(2.6, 0.08, 0.38, darkFurnitureMat, 0, 0.43, -1.95);
            addRoomBox(0.9, 2.1, 0.72, darkFurnitureMat, -room.halfW * CELL_SIZE + 0.65, 1.05, -2.0);
            addRoomBox(0.68, 1.18, 0.04, warmLightMat, -room.halfW * CELL_SIZE + 0.65, 1.28, -1.62, false);
        } else if (room.theme === 'LAB') {
            addRoomBox(2.8, 0.82, 0.9, furnitureMat, 0, 0.41, -1.25);
            addRoomBox(1.0, 0.62, 0.08, screenMat, 0, 1.18, -1.62, false);
            [-1, 1].forEach((side) => {
                const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.75, 12), new THREE.MeshStandardMaterial({
                    color: 0x38bdf8,
                    emissive: 0x075985,
                    emissiveIntensity: 0.35,
                    transparent: true,
                    opacity: 0.55,
                    metalness: 0.25,
                    roughness: 0.18
                }));
                tank.position.set(side * 2.15, 1.0, 1.25);
                furnishings.add(tank);
            });
        } else if (room.theme === 'OFFICE' || room.theme === 'SECURITY') {
            addDesk(-1.0, room.theme === 'SECURITY' ? 3.2 : 2.8);
            if (room.theme === 'SECURITY') {
                addRoomBox(1.0, 2.15, 0.72, darkFurnitureMat, room.halfW * CELL_SIZE - 0.7, 1.075, -1.6);
                addRoomBox(0.75, 0.46, 0.05, warmLightMat, room.halfW * CELL_SIZE - 0.7, 1.7, -1.2, false);
            } else {
                addRoomBox(0.9, 1.45, 0.62, darkFurnitureMat, -room.halfW * CELL_SIZE + 0.55, 0.725, -1.8);
            }
        } else if (room.theme === 'MEDBAY') {
            addRoomBox(1.1, 0.24, 3.1, furnitureMat, -1.55, 0.48, -0.75);
            addRoomBox(0.98, 0.12, 2.85, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 }), -1.55, 0.66, -0.75, false);
            addRoomBox(0.7, 1.75, 0.65, darkFurnitureMat, 2.4, 0.875, -1.8);
            addRoomBox(0.52, 0.38, 0.05, screenMat, 2.4, 1.8, -1.42, false);
        } else if (room.theme === 'ARMORY') {
            [-1, 1].forEach((side) => {
                addRoomBox(0.8, 2.55, 1.2, darkFurnitureMat, side * (room.halfW * CELL_SIZE - 0.55), 1.275, -1.4);
                addRoomBox(0.84, 0.08, 1.24, warmLightMat, side * (room.halfW * CELL_SIZE - 0.55), 2.4, -1.4, false);
            });
            addRoomBox(2.2, 0.12, 0.75, furnitureMat, 0, 0.88, -2.3);
        } else if (room.theme === 'COMMS') {
            addDesk(-1.2, 3.0);
            [-1, 0, 1].forEach((side) => {
                addRoomBox(0.66, 0.85, 0.08, screenMat, side * 0.8, 2.15, -room.halfD * CELL_SIZE + 0.5, false);
            });
        } else if (room.theme === 'ARCHIVE') {
            [-1, 1].forEach((side) => {
                addRoomBox(0.72, 2.55, 3.6, darkFurnitureMat, side * (room.halfW * CELL_SIZE - 0.5), 1.275, -0.9);
                for (const shelfY of [0.65, 1.25, 1.85, 2.4]) {
                    addRoomBox(0.76, 0.055, 3.55, furnitureMat, side * (room.halfW * CELL_SIZE - 0.5), shelfY, -0.9, false);
                }
            });
        } else if (room.theme === 'DIRECTOR_SUITE') {
            const portraitY = 1.8;
            const portraitZ = -room.halfD * CELL_SIZE + 0.16;
            addRoomBox(2.45, 3.35, 0.16, portraitFrameMat, 0, portraitY, portraitZ, false);
            const portrait = new THREE.Mesh(
                new THREE.PlaneGeometry(1.82, 3.15),
                new THREE.MeshBasicMaterial({ map: bossTexture || sharedTextures.bossFallbackTex, side: THREE.DoubleSide })
            );
            portrait.position.set(0, portraitY, portraitZ + 0.1);
            furnishings.add(portrait);
            addDesk(portraitZ + 2.55, 3.4);
            addRoomBox(1.0, 0.12, 0.08, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 0, 3.45, room.halfD * CELL_SIZE - 0.08, false);
            room.isRare = true;
        }

        if (currentFacilityTheme === 'FACILITY') {
            furnishings.userData.facilityRoomDressing = {
                type: room.theme, layout: 'side', halfW: room.halfW,
                deskZ: -room.halfD * CELL_SIZE + 2.71
            };
        }

        const itemColor = room.itemType === 'MEDKIT' ? 0x10b981
            : room.itemType === 'DECOY_PACK' ? 0xf59e0b
            : room.itemType === 'STEALTH_CLOAK' ? 0xa855f7
            : 0x38bdf8;

        const orb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.32, 1),
            new THREE.MeshBasicMaterial({ color: itemColor, wireframe: false })
        );
        orb.position.set(cPos.x, 1.05, cPos.z);

        const halo = new THREE.Mesh(
            new THREE.RingGeometry(0.42, 0.52, 20),
            new THREE.MeshBasicMaterial({ color: itemColor, side: THREE.DoubleSide })
        );
        halo.position.set(cPos.x, 1.05, cPos.z);
        roomGroup.add(orb, halo);

        pickups.push({
            id: `room-pickup-${room.cx}-${room.cz}`,
            type: room.itemType,
            roomRef: room,
            worldPos: new THREE.Vector3(cPos.x, floor * FACILITY_FLOOR_HEIGHT + 1.05, cPos.z),
            mesh: orb,
            halo,
            floor,
            collected: false
        });
    });
}

function buildLockers() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.42, metalness: 0.78 });
    const ventMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.85 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

    LOCKER_PLACEMENTS.forEach((lp, idx) => {
        const pos = gridToWorld(lp.gx, lp.gz);
        const floor = lp.floor || 0;
        const grp = new THREE.Group();
        grp.position.set(pos.x, floor * FACILITY_FLOOR_HEIGHT, pos.z);
        grp.rotation.y = Math.atan2(lp.openDir.dx, lp.openDir.dz);

        const cabW = 1.25;
        const cabH = 2.45;
        const cabD = 0.95;

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, 0.08), bodyMat);
        backWall.position.set(0, cabH / 2, -cabD / 2 + 0.04);

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabH, cabD), bodyMat);
        leftWall.position.set(-cabW / 2 + 0.04, cabH / 2, 0);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabH, cabD), bodyMat);
        rightWall.position.set(cabW / 2 - 0.04, cabH / 2, 0);

        const topCap = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.08, cabD), bodyMat);
        topCap.position.set(0, cabH - 0.04, 0);

        const bottomBase = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.1, cabD), ventMat);
        bottomBase.position.set(0, 0.05, 0);

        const doorPivot = new THREE.Group();
        doorPivot.position.set(-cabW * 0.46, 0, cabD / 2 - 0.03);

        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.92, cabH - 0.16, 0.06), bodyMat);
        doorPanel.position.set(cabW * 0.46, cabH / 2, 0);

        const louver = new THREE.Mesh(new THREE.BoxGeometry(cabW * 0.55, 0.36, 0.08), ventMat);
        louver.position.set(cabW * 0.46, 1.65, 0.01);

        const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), ledMat);
        statusLed.position.set(cabW * 0.78, 1.22, 0.02);

        doorPivot.add(doorPanel, louver, statusLed);
        grp.add(backWall, leftWall, rightWall, topCap, bottomBase, doorPivot);
        levelGroup.add(grp);

        addStaticCollider(pos.x - 0.65, pos.x + 0.65, pos.z - 0.52, pos.z + 0.52, cabH, floor);

        lockers.push({
            id: idx,
            gx: lp.gx,
            gz: lp.gz,
            worldPos: gridToWorld(lp.gx, lp.gz, floor),
            floor,
            openDir: lp.openDir,
            doorPivot,
            doorOpenAmount: 0,
            occupied: false
        });
    });
}

function buildWallPaintings() {
    facilityPosterMaterials = [];
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.85 });
    const artPalette = [0x0284c7, 0x0d9488, 0xd97706, 0x4f46e5, 0xbe123c];

    PAINTING_PLACEMENTS.forEach((p, idx) => {
        const pGroup = new THREE.Group();
        pGroup.position.set(p.x, (p.floor || 0) * FACILITY_FLOOR_HEIGHT + 1.85, p.z);
        pGroup.rotation.y = p.rotY;

        const border = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 0.06), frameMat);
        const tile = idx % 6;
        const canvasMat = new THREE.MeshBasicMaterial({
            map: posterTileTextures[tile] || null,
            color: posterTileTextures.length ? 0xffffff : artPalette[idx % artPalette.length],
            side: THREE.DoubleSide
        });
        facilityPosterMaterials.push({ material: canvasMat, tile });
        const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), canvasMat);
        canvasMesh.position.z = 0.035;
        pGroup.add(border, canvasMesh);
        levelGroup.add(pGroup);
    });
}

function buildSecurityCameras() {
    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.85 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.9 });
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const coneMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    CAMERA_PLACEMENTS.forEach((cp, idx) => {
        const floor = cp.floor || 0;
        const camRoot = new THREE.Group();
        camRoot.position.set(cp.x, floor * FACILITY_FLOOR_HEIGHT + WALL_HEIGHT - 0.55, cp.z);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.35), bracketMat);
        const pivot = new THREE.Group();
        pivot.position.set(0, -0.1, 0.18);

        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.42), bodyMat);
        housing.position.z = 0.15;

        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), lensMat.clone());
        lens.position.set(0, 0, 0.36);

        const coneLen = 7.5;
        const coneGeo = new THREE.ConeGeometry(2.1, coneLen, 16, 1, true);
        coneGeo.translate(0, -coneLen / 2, 0);
        coneGeo.rotateX(-Math.PI / 2 + 0.18);
        const cone = new THREE.Mesh(coneGeo, coneMat.clone());
        cone.position.set(0, -0.15, 0.35);

        pivot.add(housing, lens, cone);
        camRoot.add(arm, pivot);
        levelGroup.add(camRoot);

        securityCameras.push({
            id: idx,
            worldPos: new THREE.Vector3(cp.x, floor * FACILITY_FLOOR_HEIGHT + WALL_HEIGHT - 0.65, cp.z),
            floor,
            pivot,
            lens,
            cone,
            baseYaw: cp.baseYaw,
            phase: cp.phase,
            alertCharge: 0
        });
    });
}

function buildExtractionZone(pos) {
    const cfg = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const isLevel10MainGate = Boolean(cfg.isStory) && currentFloorLevel === 10;

    if (isLevel10MainGate) {
        // Level 10 Campaign Finale: Imposing Aegis Main Extraction Gate
        exitLiftPlatform = new THREE.Group();
        exitLiftPlatform.position.set(pos.x, 0.02, pos.z);

        const gatePillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.88 });
        const gateTrimMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const gateDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.92 });

        // Reinforced threshold pad
        const pad = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 2.4), gatePillarMat);
        pad.position.y = 0.04;
        exitLiftPlatform.add(pad);

        exitRimMesh = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.72, 24), gateTrimMat);
        exitRimMesh.rotation.x = -Math.PI / 2;
        exitRimMesh.position.y = 0.12;
        exitLiftPlatform.add(exitRimMesh);

        // Twin armored gate pillars + overhead gantry arch
        for (const px of [-1.75, 1.75]) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.8, 0.75), gatePillarMat);
            pillar.position.set(px, 1.9, 0);
            const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), gateTrimMat);
            beacon.position.set(px, 3.92, 0);
            exitLiftPlatform.add(pillar, beacon);
        }
        const arch = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.55, 0.82), gatePillarMat);
        arch.position.set(0, 3.55, 0);
        const archStrip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.86), gateTrimMat);
        archStrip.position.set(0, 3.35, 0);
        exitLiftPlatform.add(arch, archStrip);

        // Twin sliding blast doors
        exitDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.1, 0.22), gateDoorMat);
        exitDoorLeft.position.set(-0.76, 1.6, 0);
        exitDoorRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.1, 0.22), gateDoorMat);
        exitDoorRight.position.set(0.76, 1.6, 0);
        exitLiftPlatform.add(exitDoorLeft, exitDoorRight);

        levelGroup.add(exitLiftPlatform);
        return;
    }

    exitShaftWell = new THREE.Mesh(
        new THREE.CylinderGeometry(1.78, 1.78, WALL_HEIGHT, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x030712, side: THREE.DoubleSide })
    );
    exitShaftWell.position.set(pos.x, WALL_HEIGHT / 2, pos.z);
    levelGroup.add(exitShaftWell);

    exitLiftPlatform = new THREE.Group();
    exitLiftPlatform.position.set(pos.x, 0.04, pos.z);

    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.85 });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const cabWallMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.8 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.9 });

    const platMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.76, 0.14, 24), deckMat);
    platMesh.position.y = 0.03;
    exitLiftPlatform.add(platMesh);

    exitRimMesh = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.68, 24), trimMat);
    exitRimMesh.rotation.x = -Math.PI / 2;
    exitRimMesh.position.y = 0.11;
    exitLiftPlatform.add(exitRimMesh);

    const backArc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.68, 1.68, 2.85, 20, 1, true, Math.PI * 0.22, Math.PI * 1.56),
        cabWallMat
    );
    backArc.material.side = THREE.DoubleSide;
    backArc.position.y = 1.45;
    exitLiftPlatform.add(backArc);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), trimMat);
    lightBar.position.set(0, 2.65, -1.52);
    exitLiftPlatform.add(lightBar);

    exitLiftDoorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.75, 0.1), doorMat);
    exitLiftDoorLeft.position.set(-0.43, 1.42, 1.58);

    exitLiftDoorRight = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.75, 0.1), doorMat);
    exitLiftDoorRight.position.set(0.43, 1.42, 1.58);

    exitLiftPlatform.add(exitLiftDoorLeft, exitLiftDoorRight);
    levelGroup.add(exitLiftPlatform);

    exitRingMesh = new THREE.Mesh(
        new THREE.RingGeometry(1.85, 2.12, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    exitRingMesh.rotation.x = -Math.PI / 2;
    exitRingMesh.position.set(pos.x, 0.04, pos.z);
    levelGroup.add(exitRingMesh);

    exitBeaconLight = new THREE.PointLight(0xef4444, 1.8, 14);
    exitBeaconLight.position.set(pos.x, 2.2, pos.z);
    levelGroup.add(exitBeaconLight);
}
