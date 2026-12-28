// ============================================================================
// 3. PROCEDURAL FACILITY & OUTDOOR PBR TEXTURES (CANVAS2D)
// ============================================================================
let bossTexture = null;
let posterSheetTexture = null;
let posterTileTextures = [];
let facilityPosterMaterials = [];

function makePosterTileTextures(texture) {
    posterTileTextures = Array.from({ length: 6 }, (_, index) => {
        const tileTexture = texture.clone();
        const column = index % 3;
        const row = Math.floor(index / 3);
        tileTexture.repeat.set(1 / 3, 1 / 2);
        tileTexture.offset.set(column / 3, (1 - row) / 2);
        tileTexture.needsUpdate = true;
        return tileTexture;
    });
    facilityPosterMaterials.forEach(({ material, tile }) => {
        material.map = posterTileTextures[tile];
        material.color.setHex(0xffffff);
        material.needsUpdate = true;
    });
}

function createFacilityThemeTextures() {
    const palettes = {
        HOSPITAL: {
            floor: ['#132232', '#172a3e', '#122131', '#08101a'],
            wall: ['#cbd5e1', '#1e293b', '#0d9488', '#22d3ee']
        },
        SERVER: {
            floor: ['#070d1a', '#0c162b', '#091122', '#020617'],
            wall: ['#0f172a', '#020617', '#0284c7', '#38bdf8']
        },
        CRYO: {
            floor: ['#0c1f30', '#122b42', '#0e2438', '#06121e'],
            wall: ['#bae6fd', '#0c4a6e', '#0ea5e9', '#e0f2fe']
        },
        REACTOR: {
            floor: ['#1c1917', '#292524', '#201d1b', '#0c0a09'],
            wall: ['#44403c', '#1c1917', '#d97706', '#fbbf24']
        }
    };
    const textures = {};

    Object.keys(palettes).forEach((key) => {
        const palette = palettes[key];
        const floorCanvas = document.createElement('canvas');
        floorCanvas.width = 512;
        floorCanvas.height = 512;
        const floorCtx = floorCanvas.getContext('2d');
        floorCtx.fillStyle = palette.floor[0];
        floorCtx.fillRect(0, 0, 512, 512);

        const tileSize = 128;
        for (let y = 0; y < 512; y += tileSize) {
            for (let x = 0; x < 512; x += tileSize) {
                floorCtx.fillStyle = ((x + y) / tileSize) % 2 === 0 ? palette.floor[1] : palette.floor[2];
                floorCtx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
                if (key === 'SERVER') {
                    floorCtx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
                    floorCtx.lineWidth = 3;
                    floorCtx.strokeRect(x + 18, y + 18, tileSize - 36, tileSize - 36);
                } else if (key === 'REACTOR') {
                    floorCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                    for (let gy = 20; gy < tileSize - 16; gy += 18) {
                        floorCtx.fillRect(x + 22, y + gy, tileSize - 44, 5);
                    }
                } else if (key === 'CRYO') {
                    floorCtx.fillStyle = 'rgba(125, 211, 252, 0.16)';
                    floorCtx.beginPath();
                    floorCtx.moveTo(x + 20, y + 30);
                    floorCtx.lineTo(x + 88, y + 22);
                    floorCtx.lineTo(x + 64, y + 96);
                    floorCtx.closePath();
                    floorCtx.fill();
                } else {
                    floorCtx.fillStyle = 'rgba(148, 163, 184, 0.045)';
                    floorCtx.fillRect(x + 14, y + 14, tileSize - 28, tileSize - 28);
                }
            }
        }
        floorCtx.strokeStyle = palette.floor[3];
        floorCtx.lineWidth = 3;
        for (let i = 0; i <= 512; i += tileSize) {
            floorCtx.beginPath();
            floorCtx.moveTo(i, 0);
            floorCtx.lineTo(i, 512);
            floorCtx.moveTo(0, i);
            floorCtx.lineTo(512, i);
            floorCtx.stroke();
        }

        const wallCanvas = document.createElement('canvas');
        wallCanvas.width = 512;
        wallCanvas.height = 512;
        const wallCtx = wallCanvas.getContext('2d');
        wallCtx.fillStyle = palette.wall[0];
        wallCtx.fillRect(0, 0, 512, 305);
        wallCtx.fillStyle = palette.wall[1];
        wallCtx.fillRect(0, 305, 512, 207);
        wallCtx.fillStyle = palette.wall[2];
        wallCtx.fillRect(0, 290, 512, 22);
        wallCtx.fillStyle = palette.wall[3];
        wallCtx.fillRect(0, 290, 512, 4);

        if (key === 'SERVER') {
            wallCtx.fillStyle = 'rgba(34, 211, 238, 0.35)';
            for (let x = 56; x < 512; x += 128) {
                wallCtx.fillRect(x, 24, 6, 245);
                wallCtx.fillRect(x + 14, 24, 2, 245);
            }
        } else if (key === 'REACTOR') {
            wallCtx.fillStyle = '#0f172a';
            for (let x = -32; x < 540; x += 48) {
                wallCtx.beginPath();
                wallCtx.moveTo(x, 290);
                wallCtx.lineTo(x + 22, 290);
                wallCtx.lineTo(x + 10, 312);
                wallCtx.lineTo(x - 12, 312);
                wallCtx.closePath();
                wallCtx.fill();
            }
        } else if (key === 'CRYO') {
            wallCtx.fillStyle = 'rgba(240, 249, 255, 0.45)';
            wallCtx.fillRect(0, 0, 512, 22);
        } else {
            wallCtx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
            wallCtx.lineWidth = 3;
            for (let x = 0; x <= 512; x += 128) {
                wallCtx.beginPath();
                wallCtx.moveTo(x, 0);
                wallCtx.lineTo(x, 512);
                wallCtx.stroke();
            }
        }

        const floorTex = new THREE.CanvasTexture(floorCanvas);
        const wallTex = new THREE.CanvasTexture(wallCanvas);
        [floorTex, wallTex].forEach((texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
        });
        textures[key] = { floorTex, wallTex };
    });

    return textures;
}

function createFacilityTextures() {
    const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 512;
    wallCanvas.height = 512;
    const wCtx = wallCanvas.getContext('2d');

    const wallGrad = wCtx.createLinearGradient(0, 0, 0, 512);
    wallGrad.addColorStop(0, '#141c29');
    wallGrad.addColorStop(0.5, '#1b2638');
    wallGrad.addColorStop(1, '#101722');
    wCtx.fillStyle = wallGrad;
    wCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3600; i++) {
        wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.07)';
        wCtx.fillRect(Math.random() * 512, Math.random() * 512, 22, 1);
    }

    wCtx.strokeStyle = '#090e17';
    wCtx.lineWidth = 6;
    wCtx.strokeRect(16, 16, 224, 390);
    wCtx.strokeRect(272, 16, 224, 390);

    wCtx.strokeStyle = '#334155';
    wCtx.lineWidth = 2;
    wCtx.strokeRect(22, 22, 212, 378);
    wCtx.strokeRect(278, 22, 212, 378);

    // Panel rivets
    wCtx.fillStyle = '#475569';
    for (const rx of [28, 228, 284, 484]) {
        for (const ry of [28, 200, 394]) {
            wCtx.beginPath();
            wCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
            wCtx.fill();
        }
    }

    wCtx.fillStyle = '#0ea5e9';
    wCtx.fillRect(0, 210, 512, 5);

    wCtx.fillStyle = '#eab308';
    wCtx.fillRect(0, 444, 512, 46);
    wCtx.fillStyle = '#0f172a';
    for (let x = -64; x < 576; x += 48) {
        wCtx.beginPath();
        wCtx.moveTo(x, 490);
        wCtx.lineTo(x + 24, 490);
        wCtx.lineTo(x + 48, 444);
        wCtx.lineTo(x + 24, 444);
        wCtx.closePath();
        wCtx.fill();
    }

    const wallTex = new THREE.CanvasTexture(wallCanvas);
    wallTex.wrapS = THREE.RepeatWrapping;
    wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.anisotropy = maxAniso;

    // Wall bump map
    const wallBumpCanvas = document.createElement('canvas');
    wallBumpCanvas.width = 512;
    wallBumpCanvas.height = 512;
    const wbCtx = wallBumpCanvas.getContext('2d');
    wbCtx.fillStyle = '#808080';
    wbCtx.fillRect(0, 0, 512, 512);
    wbCtx.strokeStyle = '#303030';
    wbCtx.lineWidth = 6;
    wbCtx.strokeRect(16, 16, 224, 390);
    wbCtx.strokeRect(272, 16, 224, 390);
    wbCtx.fillStyle = '#d0d0d0';
    for (const rx of [28, 228, 284, 484]) {
        for (const ry of [28, 200, 394]) {
            wbCtx.beginPath();
            wbCtx.arc(rx, ry, 2.5, 0, Math.PI * 2);
            wbCtx.fill();
        }
    }
    const wallBumpTex = new THREE.CanvasTexture(wallBumpCanvas);
    wallBumpTex.wrapS = THREE.RepeatWrapping;
    wallBumpTex.wrapT = THREE.RepeatWrapping;
    wallBumpTex.anisotropy = maxAniso;

    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const fCtx = floorCanvas.getContext('2d');

    fCtx.fillStyle = '#111827';
    fCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1400; i++) {
        fCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        fCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    fCtx.strokeStyle = '#1e293b';
    fCtx.lineWidth = 4;
    fCtx.strokeRect(2, 2, 252, 252);
    fCtx.strokeStyle = '#090d16';
    fCtx.lineWidth = 2;
    fCtx.beginPath();
    fCtx.moveTo(128, 0);
    fCtx.lineTo(128, 256);
    fCtx.moveTo(0, 128);
    fCtx.lineTo(256, 128);
    fCtx.stroke();

    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;

    const outGroundCanvas = document.createElement('canvas');
    outGroundCanvas.width = 256;
    outGroundCanvas.height = 256;
    const ogCtx = outGroundCanvas.getContext('2d');
    ogCtx.fillStyle = '#0e1916';
    ogCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
        const r = Math.random();
        if (r < 0.45) ogCtx.fillStyle = 'rgba(22, 42, 33, 0.45)';
        else if (r < 0.8) ogCtx.fillStyle = 'rgba(30, 36, 44, 0.35)';
        else ogCtx.fillStyle = 'rgba(6, 10, 12, 0.45)';
        ogCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
    ogCtx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
    ogCtx.lineWidth = 2;
    ogCtx.strokeRect(1, 1, 254, 254);

    const outdoorGroundTex = new THREE.CanvasTexture(outGroundCanvas);
    outdoorGroundTex.wrapS = THREE.RepeatWrapping;
    outdoorGroundTex.wrapT = THREE.RepeatWrapping;

    const outWallCanvas = document.createElement('canvas');
    outWallCanvas.width = 256;
    outWallCanvas.height = 256;
    const owCtx = outWallCanvas.getContext('2d');
    owCtx.fillStyle = '#1e2631';
    owCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
        owCtx.fillStyle = Math.random() > 0.5 ? 'rgba(148, 163, 184, 0.04)' : 'rgba(2, 6, 12, 0.12)';
        owCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
    }
    owCtx.strokeStyle = '#0f172a';
    owCtx.lineWidth = 4;
    for (let y = 0; y <= 256; y += 64) {
        owCtx.beginPath();
        owCtx.moveTo(0, y);
        owCtx.lineTo(256, y);
        owCtx.stroke();
    }
    owCtx.fillStyle = '#f59e0b';
    owCtx.fillRect(0, 226, 256, 12);

    const outdoorWallTex = new THREE.CanvasTexture(outWallCanvas);
    outdoorWallTex.wrapS = THREE.RepeatWrapping;
    outdoorWallTex.wrapT = THREE.RepeatWrapping;

    const crateCanvas = document.createElement('canvas');
    crateCanvas.width = 256;
    crateCanvas.height = 256;
    const cCtx = crateCanvas.getContext('2d');

    const crateGrad = cCtx.createLinearGradient(0, 0, 256, 256);
    crateGrad.addColorStop(0, '#334155');
    crateGrad.addColorStop(0.5, '#253144');
    crateGrad.addColorStop(1, '#1e293b');
    cCtx.fillStyle = crateGrad;
    cCtx.fillRect(0, 0, 256, 256);
    cCtx.strokeStyle = '#0f172a';
    cCtx.lineWidth = 14;
    cCtx.strokeRect(7, 7, 242, 242);

    cCtx.beginPath();
    cCtx.moveTo(14, 14);
    cCtx.lineTo(242, 242);
    cCtx.moveTo(242, 14);
    cCtx.lineTo(14, 242);
    cCtx.stroke();

    // Corner reinforcement bolts
    cCtx.fillStyle = '#64748b';
    for (const bx of [22, 234]) {
        for (const by of [22, 234]) {
            cCtx.beginPath();
            cCtx.arc(bx, by, 4, 0, Math.PI * 2);
            cCtx.fill();
        }
    }

    cCtx.fillStyle = '#f59e0b';
    cCtx.fillRect(92, 108, 72, 40);
    cCtx.fillStyle = '#0f172a';
    cCtx.font = 'bold 16px monospace';
    cCtx.fillText('SEC-04', 100, 134);

    const crateTex = new THREE.CanvasTexture(crateCanvas);
    crateTex.anisotropy = maxAniso;

    const crateBumpCanvas = document.createElement('canvas');
    crateBumpCanvas.width = 256;
    crateBumpCanvas.height = 256;
    const cbCtx = crateBumpCanvas.getContext('2d');
    cbCtx.fillStyle = '#808080';
    cbCtx.fillRect(0, 0, 256, 256);
    cbCtx.strokeStyle = '#404040';
    cbCtx.lineWidth = 14;
    cbCtx.strokeRect(7, 7, 242, 242);
    cbCtx.beginPath();
    cbCtx.moveTo(14, 14);
    cbCtx.lineTo(242, 242);
    cbCtx.moveTo(242, 14);
    cbCtx.lineTo(14, 242);
    cbCtx.stroke();
    cbCtx.fillStyle = '#d4d4d4';
    for (const bx of [22, 234]) {
        for (const by of [22, 234]) {
            cbCtx.beginPath();
            cbCtx.arc(bx, by, 4, 0, Math.PI * 2);
            cbCtx.fill();
        }
    }
    const crateBumpTex = new THREE.CanvasTexture(crateBumpCanvas);
    crateBumpTex.anisotropy = maxAniso;

    // Sewer Brick & Mossy Grime Wall Texture + Bump Map
    const swCanvas = document.createElement('canvas');
    swCanvas.width = 512;
    swCanvas.height = 512;
    const swCtx = swCanvas.getContext('2d');
    swCtx.fillStyle = '#14201d';
    swCtx.fillRect(0, 0, 512, 512);

    const swBumpCanvas = document.createElement('canvas');
    swBumpCanvas.width = 512;
    swBumpCanvas.height = 512;
    const swbCtx = swBumpCanvas.getContext('2d');
    swbCtx.fillStyle = '#505050';
    swbCtx.fillRect(0, 0, 512, 512);

    const brickH = 32;
    const brickW = 64;
    for (let row = 0; row < 512 / brickH; row++) {
        const offset = (row % 2) * (brickW / 2);
        for (let col = -1; col < 512 / brickW + 1; col++) {
            const bx = col * brickW + offset;
            const by = row * brickH;
            const shade = 24 + Math.floor(Math.random() * 18);
            const green = shade + 10 + Math.floor(Math.random() * 10);
            swCtx.fillStyle = `rgb(${shade}, ${green}, ${shade + 4})`;
            swCtx.fillRect(bx + 2, by + 2, brickW - 4, brickH - 4);
            swbCtx.fillStyle = '#b8b8b8';
            swbCtx.fillRect(bx + 2, by + 2, brickW - 4, brickH - 4);
        }
    }
    // Waterline moss & damp grime at bottom of sewer walls
    const mossGrad = swCtx.createLinearGradient(0, 320, 0, 512);
    mossGrad.addColorStop(0, 'rgba(16, 48, 32, 0)');
    mossGrad.addColorStop(0.6, 'rgba(18, 62, 38, 0.55)');
    mossGrad.addColorStop(1, 'rgba(8, 28, 20, 0.85)');
    swCtx.fillStyle = mossGrad;
    swCtx.fillRect(0, 320, 512, 192);

    const sewerWallTex = new THREE.CanvasTexture(swCanvas);
    sewerWallTex.wrapS = THREE.RepeatWrapping;
    sewerWallTex.wrapT = THREE.RepeatWrapping;
    sewerWallTex.anisotropy = maxAniso;

    const sewerWallBumpTex = new THREE.CanvasTexture(swBumpCanvas);
    sewerWallBumpTex.wrapS = THREE.RepeatWrapping;
    sewerWallBumpTex.wrapT = THREE.RepeatWrapping;
    sewerWallBumpTex.anisotropy = maxAniso;

    // Wet Sewer Floor Texture
    const sfCanvas = document.createElement('canvas');
    sfCanvas.width = 256;
    sfCanvas.height = 256;
    const sfCtx = sfCanvas.getContext('2d');
    sfCtx.fillStyle = '#0a1c1d';
    sfCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
        sfCtx.fillStyle = Math.random() > 0.5 ? 'rgba(20, 80, 75, 0.16)' : 'rgba(2, 10, 12, 0.25)';
        sfCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
    }
    sfCtx.strokeStyle = '#061214';
    sfCtx.lineWidth = 4;
    sfCtx.strokeRect(2, 2, 252, 252);
    const sewerFloorTex = new THREE.CanvasTexture(sfCanvas);
    sewerFloorTex.wrapS = THREE.RepeatWrapping;
    sewerFloorTex.wrapT = THREE.RepeatWrapping;
    sewerFloorTex.anisotropy = maxAniso;

    const bossFallbackCanvas = document.createElement('canvas');
    bossFallbackCanvas.width = 256;
    bossFallbackCanvas.height = 256;
    const bCtx = bossFallbackCanvas.getContext('2d');
    bCtx.fillStyle = '#18181b';
    bCtx.fillRect(0, 0, 256, 256);
    bCtx.strokeStyle = '#dc2626';
    bCtx.lineWidth = 10;
    bCtx.strokeRect(10, 10, 236, 236);
    bCtx.fillStyle = '#e4e4e7';
    bCtx.beginPath();
    bCtx.ellipse(128, 128, 56, 74, 0, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.fillStyle = '#dc2626';
    bCtx.beginPath();
    bCtx.arc(106, 114, 11, 0, Math.PI * 2);
    bCtx.arc(150, 114, 11, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.strokeStyle = '#991b1b';
    bCtx.lineWidth = 6;
    bCtx.beginPath();
    bCtx.moveTo(98, 156);
    bCtx.lineTo(158, 156);
    bCtx.stroke();
    const bossFallbackTex = new THREE.CanvasTexture(bossFallbackCanvas);

    if (!bossTexture) {
        bossTexture = bossFallbackTex;
        try {
            const loader = new THREE.TextureLoader();
            loader.load(
                './Decals_Music/boss.png',
                (loadedTex) => {
                    loadedTex.encoding = THREE.sRGBEncoding;
                    bossTexture = loadedTex;
                    if (levelGroup) {
                        levelGroup.traverse((object) => {
                            if (!object.isMesh) return;
                            const materials = Array.isArray(object.material) ? object.material : [object.material];
                            materials.forEach((material) => {
                                if (material?.map === bossFallbackTex) {
                                    material.map = loadedTex;
                                    material.needsUpdate = true;
                                }
                            });
                        });
                    }
                },
                undefined,
                (error) => console.error('Failed to load Shadow Protocol portrait:', error)
            );
        } catch (err) {
            console.error('Failed to load Shadow Protocol portrait:', err);
        }
    }

    try {
        const loader = new THREE.TextureLoader();
        loader.load(
            './Decals_Music/Poster_sheet.jpg',
            (loadedTex) => {
                loadedTex.encoding = THREE.sRGBEncoding;
                posterSheetTexture = loadedTex;
                makePosterTileTextures(loadedTex);
            },
            undefined,
            (error) => console.error('Failed to load Shadow Protocol poster sheet:', error)
        );
    } catch (err) {
        console.error('Failed to load Shadow Protocol poster sheet:', err);
    }

    return {
        wallTex, wallBumpTex, floorTex, outdoorGroundTex, outdoorWallTex,
        crateTex, crateBumpTex, sewerWallTex, sewerWallBumpTex, sewerFloorTex,
        facilityThemeTextures: createFacilityThemeTextures(),
        bossFallbackTex
    };
}

function disposeLevelGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
        if (obj.userData?.environmentDressingTexture) obj.userData.environmentDressingTexture.dispose();
        if (obj.geometry) {
            obj.geometry.dispose();
        }
        if (obj.material) {
            if (Array.isArray(obj.material)) {
                obj.material.forEach(m => m && m.dispose && m.dispose());
            } else if (obj.material.dispose) {
                obj.material.dispose();
            }
        }
    });
}
