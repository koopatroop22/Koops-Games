// ============================================================================
// 8A. PROCEDURAL ENVIRONMENT ART
// Geometry-only dressing: walls, ceiling edges and existing furniture surfaces.
// Does not add colliders, cover, light sources, objectives or gameplay RNG calls.
// ============================================================================
function buildFacilityEnvironmentalDetail(size, seedStr) {
    if (!levelGroup || !FACILITY_MAP.length || gameState.phase === 'EDITOR_3D') return;

    const theme = isSewersLevel ? 'SEWER' : isOutdoorLevel ? 'OUTDOOR' : currentFacilityTheme;
    const palettes = {
        FACILITY: { metal: 0x526478, panel: 0x27384a, trim: 0x344558, pipe: 0x71818c, accent: 0x589aa7, paint: 0xb79948 },
        HOSPITAL: { metal: 0x9aaeb6, panel: 0x62747c, trim: 0x48636b, pipe: 0x8a9ba1, accent: 0x419c8d, paint: 0xb29d59 },
        SERVER: { metal: 0x48576c, panel: 0x16263d, trim: 0x2f405a, pipe: 0x677b93, accent: 0x428fa9, paint: 0xb29a53 },
        CRYO: { metal: 0x7892a7, panel: 0x395770, trim: 0x42657d, pipe: 0x81a0b5, accent: 0x5fa9bf, paint: 0xa6b7bd },
        REACTOR: { metal: 0x756c5c, panel: 0x3c3932, trim: 0x584e3a, pipe: 0x969184, accent: 0xb9873f, paint: 0xc1a24c },
        SEWER: { metal: 0x566e66, panel: 0x3a4b45, trim: 0x344b43, pipe: 0x889783, accent: 0x73925f, paint: 0xa19458 },
        OUTDOOR: { metal: 0x69716d, panel: 0x424e47, trim: 0x4b5148, pipe: 0x88918a, accent: 0x8b9a79, paint: 0xb3a46d }
    };
    const p = palettes[theme] || palettes.FACILITY;
    const darkMode = Boolean((GAMEMODE_CONFIGS[selectedGamemode] || {}).lightsOut) || isRunModifierActive('TOTAL_BLACKOUT');
    const detail = new THREE.Group();
    detail.name = 'SP // Environmental set dressing';
    detail.userData.environmentDressing = true;
    const materials = {};
    const geometries = {};
    const batches = new Map();
    const dummy = new THREE.Object3D();
    const rootInverse = new THREE.Matrix4();
    levelGroup.updateMatrixWorld(true);
    rootInverse.copy(levelGroup.matrixWorld).invert();

    const standard = (color, roughness = 0.65, metalness = 0.43) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.metal = standard(p.metal, 0.46, 0.62);
    materials.panel = standard(p.panel, 0.67, 0.48);
    materials.trim = standard(p.trim, 0.57, 0.56);
    materials.pipe = standard(p.pipe, 0.4, 0.68);
    materials.shadow = standard(0x131b24, 0.75, 0.32);
    materials.rubber = standard(0x20242a, 0.92, 0.02);
    materials.paint = standard(p.paint, 0.95, 0.03);
    materials.accent = standard(p.accent, 0.55, 0.27);
    materials.red = standard(0x914c42, 0.62, 0.22);
    materials.paper = standard(0xb0b6aa, 0.98, 0.02);
    materials.blue = standard(0x435e72, 0.85, 0.06);
    materials.green = standard(0x476e62, 0.8, 0.08);
    materials.screen = new THREE.MeshStandardMaterial({
        color: 0x16323f,
        roughness: 0.42,
        metalness: 0.18,
        emissive: darkMode ? 0x000000 : 0x154653,
        emissiveIntensity: darkMode ? 0 : 0.18
    });
    materials.led = new THREE.MeshStandardMaterial({
        color: p.accent,
        roughness: 0.48,
        metalness: 0.15,
        emissive: darkMode ? 0x000000 : p.accent,
        emissiveIntensity: darkMode ? 0 : 0.28
    });
    materials.status = new THREE.MeshStandardMaterial({
        color: 0xb07c4b, roughness: 0.54, metalness: 0.12,
        emissive: darkMode ? 0x000000 : 0x9a5024, emissiveIntensity: darkMode ? 0 : 0.18
    });
    geometries.box = new THREE.BoxGeometry(1, 1, 1);
    geometries.cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
    geometries.ring = new THREE.TorusGeometry(1, 0.12, 6, 16);

    // One material and one instanced draw call per primitive/material combination.
    const insert = (shape, mat, x, y, z, sx, sy, sz, yaw = 0, roll = 0, pitch = 0, parentMatrix = null) => {
        if (![x,y,z,sx,sy,sz,yaw,roll,pitch].every(Number.isFinite) || Math.min(sx,sy,sz) <= 0) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(pitch, yaw, roll, 'YXZ');
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        const matrix = dummy.matrix.clone();
        if (parentMatrix) matrix.premultiply(parentMatrix);
        const key = shape + ':' + mat;
        if (!batches.has(key)) batches.set(key, { shape, mat, matrices: [] });
        batches.get(key).matrices.push(matrix);
    };

    const plaques = [
        'SERVICE ACCESS','STAFF ONLY','MAINTENANCE','CCTV MONITORED','ELECTRICAL','DANGER // HV','VENTILATION',
        'SECURITY WING','DETENTION','CAFETERIA','RESEARCH LAB','ADMIN OFFICE','MEDICAL BAY','SUPPLY STORAGE',
        'COMMS CONTROL','RECORDS ARCHIVE','DIRECTOR SUITE','PATIENT WARD','QUARANTINE','PHARMACY','TRIAGE',
        'SERVER BANK','NETWORK CORE','COOLING PLANT','DATA TERMINAL','CRYO PODS','VALVE CONTROL','SPECIMENS',
        'CRYO DIFFUSER','TURBINE HALL','BREAKER ROOM','COOLANT LOOP','TRANSFORMER','DRAINAGE','PUMP STATION',
        'EXTERIOR ACCESS','LOADING YARD','NO STORAGE'
    ];
    const atlasWidth = 2048, atlasHeight = 1024, tileW = 256, tileH = 128, cols = atlasWidth / tileW;
    const canvas = document.createElement('canvas');
    canvas.width = atlasWidth; canvas.height = atlasHeight;
    const ctx = canvas.getContext('2d');
    const signUV = {};
    let plaqueTexture = null;
    if (ctx) {
        ctx.fillStyle = '#17232b'; ctx.fillRect(0, 0, atlasWidth, atlasHeight);
        plaques.forEach((label, index) => {
            const col = index % cols, row = Math.floor(index / cols);
            const x = col * tileW, y = row * tileH;
            const warning = /DANGER|ELECTRICAL|QUARANTINE|NO STORAGE|DETENTION/.test(label);
            const accent = warning ? '#c4a454' : '#659aa4';
            ctx.fillStyle = '#16242e'; ctx.fillRect(x+3,y+3,250,122);
            ctx.fillStyle = '#263944'; ctx.fillRect(x+8,y+8,240,112);
            ctx.fillStyle = accent; ctx.fillRect(x+8,y+8,240,13);
            ctx.strokeStyle = '#6b797c'; ctx.lineWidth = 2; ctx.strokeRect(x+10,y+10,236,108);
            ctx.fillStyle = '#a4b2b1';
            ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left';
            ctx.fillText('SHADOW PROTOCOL  /  FACILITY SERVICES',x+18,y+38);
            ctx.fillStyle = '#dce4dd';
            let font = 26;
            do { ctx.font = 'bold ' + font + 'px monospace'; if (ctx.measureText(label).width <= 215 || font <= 16) break; font--; } while (true);
            ctx.fillText(label,x+18,y+72);
            ctx.fillStyle = accent; ctx.fillRect(x+18,y+82,220,2);
            ctx.font = '10px monospace'; ctx.fillStyle = '#9baaaa';
            ctx.fillText('SP-' + String(index+101).padStart(3,'0') + ' / INTERNAL USE',x+18,y+101);
            ctx.fillStyle = '#101820';
            for (const bx of [14,242]) for (const by of [13,115]) {
                ctx.beginPath(); ctx.arc(x+bx,y+by,2.7,0,Math.PI*2); ctx.fill();
            }
            if (warning) {
                ctx.save(); ctx.beginPath(); ctx.rect(x+184,y+110,54,6); ctx.clip();
                ctx.fillStyle='#c4a454';ctx.fillRect(x+184,y+110,54,6);
                ctx.strokeStyle='#192126';ctx.lineWidth=5;
                for(let k=-10;k<65;k+=12){ctx.beginPath();ctx.moveTo(x+184+k,y+118);ctx.lineTo(x+194+k,y+108);ctx.stroke();}
                ctx.restore();
            }
            signUV[label] = {x, y};
        });
        plaqueTexture = new THREE.CanvasTexture(canvas);
        plaqueTexture.minFilter = THREE.LinearMipmapLinearFilter;
        plaqueTexture.magFilter = THREE.LinearFilter;
        plaqueTexture.anisotropy = 4;
        plaqueTexture.encoding = THREE.sRGBEncoding;
        materials.sign = new THREE.MeshStandardMaterial({ map: plaqueTexture, roughness: 0.86, metalness: 0.08 });
        detail.userData.environmentDressingTexture = plaqueTexture;
    }
    const plaqueShape = (label) => {
        const uv = signUV[label];
        if (!uv) return null;
        const id = 'plaque-' + label;
        if (!geometries[id]) {
            const geo = new THREE.PlaneGeometry(1,1);
            const attr = geo.attributes.uv;
            for (let i=0;i<attr.count;i++) {
                const u = (uv.x + 4 + attr.getX(i) * (tileW-8)) / atlasWidth;
                const v = 1 - (uv.y + 4 + (1-attr.getY(i)) * (tileH-8)) / atlasHeight;
                attr.setXY(i,u,v);
            }
            attr.needsUpdate = true;
            geometries[id] = geo;
        }
        return id;
    };

    const roomLabel = {
        OFFICE:'ADMIN OFFICE', CAFETERIA:'CAFETERIA', LAB:'RESEARCH LAB', SECURITY:'SECURITY WING',
        MEDBAY:'MEDICAL BAY', ARMORY:'SUPPLY STORAGE', COMMS:'COMMS CONTROL', ARCHIVE:'RECORDS ARCHIVE',
        DIRECTOR_SUITE:'DIRECTOR SUITE', HOSPITAL_WARD:'PATIENT WARD', HOSPITAL_QUARANTINE:'QUARANTINE',
        HOSPITAL_PHARMACY:'PHARMACY', HOSPITAL_TRIAGE:'TRIAGE', SERVER_BANK:'SERVER BANK',
        SERVER_FIREWALL:'NETWORK CORE', SERVER_COOLING:'COOLING PLANT', SERVER_TERMINAL:'DATA TERMINAL',
        CRYO_PODS:'CRYO PODS', CRYO_VALVE:'VALVE CONTROL', CRYO_SPECIMENS:'SPECIMENS',
        CRYO_DIFFUSER:'CRYO DIFFUSER', REACTOR_TURBINE:'TURBINE HALL', REACTOR_BREAKER:'BREAKER ROOM',
        REACTOR_COOLANT:'COOLANT LOOP', REACTOR_TRANSFORMER:'TRANSFORMER', DETENTION:'DETENTION'
    };
    const roomCells = new Map();
    const key = (gx,gz,floor) => floor + ':' + gx + ':' + gz;
    const placeRoom = (room, floor, halfW, halfD, kind) => {
        for(let z=room.cz-halfD;z<=room.cz+halfD;z++) for(let x=room.cx-halfW;x<=room.cx+halfW;x++) {
            if (FACILITY_MAP[z]?.[x] === 0 || FACILITY_MAP[z]?.[x] === 4) {
                roomCells.set(key(x,z,floor), { id: key(room.cx,room.cz,floor), kind });
            }
        }
    };
    if (!isSewersLevel) {
        for (const r of FACILITY_SIDE_ROOMS || []) {
            placeRoom(r,0,1,1,r.type);
            if (hasUpperFacilityFloor) placeRoom(r,1,1,1,r.type);
        }
        for (const r of SIDE_ROOMS || []) placeRoom(r,r.floor || 0,r.halfW || 0,r.halfD || 0,r.theme);
        for (const c of [PRISON_CELL_DATA?.cellInterior, ...(PRISON_CELL_DATA?.extraCells || []).map(r=>r.interior)]) {
            if (c) roomCells.set(key(c.gx,c.gz,0), { id: key(c.gx,c.gz,0), kind:'DETENTION' });
        }
    }

    // Preserve interfaces and traversable spaces. Stairs are excluded on both
    // floors, and existing props/vent/paintings/doors retain their original space.
    const excluded = new Set(), stairs = new Set(), reserved = new Set();
    for(const stair of FACILITY_STAIRCASES || []) for (const cell of stair.cells || []) {
        stairs.add(key(cell.gx,cell.gz,0)); stairs.add(key(cell.gx,cell.gz,1));
    }
    for(const c of MAIN_OBJECTIVE_NODES || []) excluded.add(key(c.gx,c.gz,c.floor || 0));
    for(const c of VENT_NETWORK?.grates || []) excluded.add(key(c.gx,c.gz,c.floor || 0));
    for(const c of LOCKER_PLACEMENTS || []) reserved.add(key(c.gx,c.gz,c.floor || 0));
    for(const c of OUTDOOR_DECOR_PLACEMENTS || []) reserved.add(key(c.gx,c.gz,0));
    for(const c of CAMERA_PLACEMENTS || []) {
        if (Number.isFinite(c.x) && Number.isFinite(c.z)) reserved.add(key(Math.round(c.x/CELL_SIZE),Math.round(c.z/CELL_SIZE),c.floor || 0));
        else if (Number.isInteger(c.gx) && Number.isInteger(c.gz)) reserved.add(key(c.gx,c.gz,c.floor || 0));
    }
    for(const c of PAINTING_PLACEMENTS || []) {
        if (Number.isFinite(c.x) && Number.isFinite(c.z)) reserved.add(key(Math.round(c.x/CELL_SIZE),Math.round(c.z/CELL_SIZE),c.floor || 0));
    }
    const signsPlaced = new Set();
    const directions = [[0,-1],[1,0],[0,1],[-1,0]];
    const isWall = (x,z) => FACILITY_MAP[z]?.[x] === 1;
    const wallRng = (gx,gz,floor,dx,dz) => createSeededRandom('SP:SET-DRESS:' + seedStr + ':' + size + ':' + currentFloorLevel + ':' + floor + ':' + gx + ':' + gz + ':' + dx + ':' + dz);
    const floorCount = hasUpperFacilityFloor ? 2 : 1;
    const compactDensity = MAP_ROWS * MAP_COLS * floorCount > 2400;
    const half = CELL_SIZE * 0.5;
    const stats = { wallFaces: 0, equipmentBays: 0, signage: 0, furnitureSets: 0, floorCount };
    const genericLabels = theme === 'SEWER' ? ['DRAINAGE','PUMP STATION','MAINTENANCE'] :
        theme === 'OUTDOOR' ? ['EXTERIOR ACCESS','LOADING YARD','STAFF ONLY'] :
        theme === 'REACTOR' ? ['DANGER // HV','ELECTRICAL','VALVE CONTROL','SERVICE ACCESS'] :
        ['SERVICE ACCESS','STAFF ONLY','MAINTENANCE','CCTV MONITORED','ELECTRICAL','VENTILATION','NO STORAGE'];

    for (let floor=0;floor<floorCount;floor++) for (let gz=0;gz<MAP_ROWS;gz++) for (let gx=0;gx<MAP_COLS;gx++) {
        const cell = FACILITY_MAP[gz]?.[gx], cellKey = key(gx,gz,floor);
        if ((cell !== 0 && cell !== 4) || stairs.has(cellKey) || excluded.has(cellKey)) continue;
        const y0 = floor * FACILITY_FLOOR_HEIGHT;
        const room = roomCells.get(cellKey);
        for (const [dx,dz] of directions) {
            if (!isWall(gx+dx,gz+dz)) continue;
            const rng = wallRng(gx,gz,floor,dx,dz);
            const yaw = Math.atan2(-dx,-dz);
            const nx=-dx,nz=-dz,tx=nz,tz=-nx;
            const wx=gx*CELL_SIZE+dx*half, wz=gz*CELL_SIZE+dz*half;
            // World-facing wall frame. Maximum projection is 0.30m, below the
            // player's existing 0.42m wall clearance. No collider is needed.
            const put=(shape,mat,t,y,d,w,h,dep,roll=0,pitch=0) =>
                insert(shape,mat,wx+tx*t+nx*d,y0+y,wz+tz*t+nz*d,w,h,dep,yaw,roll,pitch);
            const box=(mat,t,y,d,w,h,dep,roll=0)=>put('box',mat,t,y,d,w,h,dep,roll);
            const screw=(t,y,d=0.165)=>box('metal',t,y,d,0.067,0.067,0.035);
            const panel=(t,y,w,h)=>{
                box('shadow',t,y,0.045,w+0.13,h+0.13,0.09);
                box('panel',t,y,0.105,w,h,0.11);
                box('trim',t,y+h*0.48,0.165,w,0.055,0.035);
                for(const sx of [-1,1]) for(const sy of [-1,1]) {
                    if(!compactDensity || sx===sy) screw(t+sx*(w*0.5-0.085),y+sy*(h*0.5-0.085));
                }
            };
            const plaque=(label,t,y,width=1.36)=>{
                const shape=plaqueShape(label);
                if (!shape) return;
                const h=width*0.5;
                box('shadow',t,y,0.06,width+0.12,h+0.1,0.12);
                put(shape,'sign',t,y,0.127,width,h,1);
                stats.signage++;
            };
            const vents=(t,y,w=1.5,h=0.74)=>{
                panel(t,y,w,h);
                box('shadow',t,y,0.178,w-0.23,h-0.22,0.04);
                for(let i=0;i<5;i++) box('metal',t,y-h*0.3+i*h*0.15,0.212,w-0.30,0.044,0.05);
            };
            const controls=(t,y,large=false)=>{
                const w=large ? 1.48 : 0.92, h=large ? 1.38 : 0.98;
                panel(t,y,w,h);
                box('shadow',t,y+h*0.20,0.182,w*0.78,h*0.31,0.05);
                box('screen',t,y+h*0.20,0.213,w*0.70,h*0.25,0.032);
                for(let i=0;i<4;i++) {
                    box(i<2?'led':'status',t-w*.29+i*w*.19,y-h*.11,0.213,0.085,0.07,0.035);
                    box('metal',t-w*.29+i*w*.19,y-h*.28,0.215,0.10,0.12,0.06);
                }
                box('trim',t,y-h*.40,0.195,w*0.58,0.055,0.06);
            };
            const utilityPipe=(t,y)=>{
                panel(t,y,0.90,1.36);
                put('cylinder','pipe',t-0.22,y,0.14,0.095,1.18,0.095);
                put('cylinder','pipe',t+0.22,y,0.14,0.095,1.18,0.095);
                for(const sy of [-1,1]) box('metal',t,y+sy*0.42,0.19,0.6,0.10,0.11);
                put('ring','red',t,y+0.07,0.21,0.20,0.20,0.18);
                box('metal',t,y+0.07,0.235,0.10,0.10,0.08);
            };
            const tallBay=(t,kind)=>{
                const w=1.65,y=1.47,h=2.65;
                panel(t,y,w,h);
                box('shadow',t,y+0.45,0.18,w-0.25,0.95,0.05);
                box('screen',t,y+0.45,0.212,w-0.38,0.78,0.035);
                for(let i=0;i<5;i++) {
                    box('metal',t,y-0.24-i*0.175,0.212,w-0.45,0.055,0.055);
                    box(i%3?'led':'status',t+w*0.35,y-0.24-i*0.175,0.24,0.06,0.055,0.035);
                }
                box('trim',t,y+1.20,0.19,w-0.18,0.12,0.065);
                box('paint',t,y-1.18,0.195,w-0.30,0.11,0.045);
            };
            const shelfFace=(t,y,medical=false)=>{
                panel(t,y,1.52,1.72);
                box('shadow',t,y,0.183,1.24,1.45,0.038);
                for(let j=0;j<3;j++){
                    box('metal',t,y-0.52+j*0.48,0.210,1.30,0.06,0.10);
                    for(let k=0;k<(compactDensity?2:3);k++) {
                        const color=medical && k===1?'paper':(j+k)%3===0?'blue':(j+k)%3===1?'green':'trim';
                        box(color,t-0.40+k*0.40,y-0.36+j*0.48,0.207,0.28,0.25,0.09);
                        box('paper',t-0.40+k*0.40,y-0.35+j*0.48,0.259,0.15,0.055,0.018);
                    }
                }
            };
            // Continuous structure: industrial crash rails, skirting and
            // dark vertical joints. Floor edge paint stays outside routes.
            stats.wallFaces++;
            box('trim',0,0.14,0.055,4.76,0.20,0.11);
            box('metal',0,0.39,0.065,4.55,0.075,0.13);
            if (!isOutdoorLevel) box('trim',0,WALL_HEIGHT-0.19,0.075,4.76,0.18,0.15);
            if (rng()<0.42) {
                box('trim',2.18,1.85,0.055,0.15,3.45,0.11);
                box('metal',2.18,1.85,0.115,0.055,3.45,0.04);
            }
            if ((cell===0 || (room && room.kind!=='DETENTION')) && !isSewersLevel && rng()<0.68 && !isRunModifierActive('RISING_FLOOD')) {
                box('paint',0,0.035,0.29,3.76,0.012,0.095);
                if(rng()<0.28) for (let i=0;i<5;i++) box('rubber',-1.6+i*0.8,0.039,0.29,0.16,0.014,0.105);
            }
            if (reserved.has(cellKey) || (cell===4 && !room) || room?.kind==='DETENTION') {
                if (room?.kind==='DETENTION' && !signsPlaced.has(room.id)) {
                    plaque('DETENTION',-1.25,2.22,1.22); signsPlaced.add(room.id);
                }
                if (room?.kind==='DETENTION' && !reserved.has(cellKey) && rng()<0.45) vents(1.26,1.05,1.25,0.48);
                continue;
            }
            // Wall panel and placard are offset from the legacy centre pipes
            // and from the main route. A bay always varies by its seeded cell.
            let kind=room?.kind || theme;
            let r=rng();
            let t=rng()<0.5?-0.90:0.90;
            if (room && roomLabel[room.kind] && !signsPlaced.has(room.id)) {
                plaque(roomLabel[room.kind],-t,2.14,1.52); signsPlaced.add(room.id);
            } else if (rng()<0.20) {
                plaque(genericLabels[Math.floor(rng()*genericLabels.length)],-t,2.12,1.36);
            }
            if (rng() < (room ? (compactDensity?0.82:0.97) : (compactDensity?0.54:0.72))) {
                stats.equipmentBays++;
                if (room && r<0.36 && /SERVER|REACTOR|CRYO|COMMS|SECURITY|LAB/.test(kind)) tallBay(t,kind);
                else if (/HOSPITAL|MEDBAY|PHARMACY|ARCHIVE|SPECIMENS|ARMORY|SUPPLY/.test(kind)) shelfFace(t,1.47,/MED|HOSPITAL|PHARMACY/.test(kind));
                else if (/SERVER|COMMS|SECURITY|TERMINAL|DIRECTOR|FIREWALL/.test(kind)) controls(t,1.47,true);
                else if (/CRYO|REACTOR|SEWER|COOLANT|TURBINE/.test(kind)) {
                    if(r<0.52) utilityPipe(t,1.51); else controls(t,1.43);
                } else if (r<0.28) vents(t,1.42);
                else if(r<0.60) controls(t,1.42);
                else if(r<0.79) utilityPipe(t,1.46);
                else shelfFace(t,1.39,false);
            }
            // Ceiling-edge cable trays hang well above eye level and are
            // mounted against walls. Exterior maps deliberately have no trays.
            if (!isOutdoorLevel && rng()<0.48) {
                box('shadow',0,WALL_HEIGHT-0.43,0.145,4.55,0.13,0.27);
                for(let i=0;i<5;i++) box('pipe',-1.8+i*0.9,WALL_HEIGHT-0.46,0.235,0.08,0.10,0.10);
                put('cylinder','pipe',0,WALL_HEIGHT-0.35,0.13,0.045,4.5,0.045,Math.PI/2);
            }
        }
    }

    // Room identifiers over actual doorways, above the door swing and sightline.
    if (!isOutdoorLevel && !isSewersLevel) {
        const header=(gx,gz,floor,dx,dz,label)=>{
            const shape=plaqueShape(label);
            if(!shape || stairs.has(key(gx,gz,floor)) || excluded.has(key(gx,gz,floor))) return;
            const yaw=Math.atan2(dx,dz), x=gx*CELL_SIZE, z=gz*CELL_SIZE, y=floor*FACILITY_FLOOR_HEIGHT+3.37;
            insert('box','shadow',x,y,z,2.3,0.69,0.18,yaw);
            insert('box','trim',x,y+0.36,z,2.48,0.10,0.23,yaw);
            for(const side of [-1,1]) insert('box','metal',x+dz*side*1.04,y+0.57,z-dx*side*1.04,0.075,0.46,0.075,yaw);
            insert(shape,'sign',x+dx*0.103,y,z+dz*0.103,1.31,0.655,1,yaw);
            stats.signage++;
        };
        for (const room of SIDE_ROOMS || []) {
            const horizontal=room.doorZ===room.cz-room.halfD-1 || room.doorZ===room.cz+room.halfD+1;
            const dx=horizontal?0:Math.sign(room.doorX-room.cx), dz=horizontal?Math.sign(room.doorZ-room.cz):0;
            if (dx||dz) header(room.doorX,room.doorZ,room.floor||0,dx,dz,roomLabel[room.theme] || 'SERVICE ACCESS');
        }
        for(const room of FACILITY_SIDE_ROOMS || []) if(room.door) header(room.door.gx,room.door.gz,0,room.door.dx,room.door.dz,roomLabel[room.type] || 'SERVICE ACCESS');
    }

    // Small, recognisable objects sit on existing desks, vending machines,
    // lab benches, server faces and beds. They never add a new obstacle.
    const dressFurniture = (obj, meta) => {
        const matrix = new THREE.Matrix4().multiplyMatrices(rootInverse,obj.matrixWorld);
        const B=(m,x,y,z,w,h,d,roll=0,yaw=0)=>insert('box',m,x,y,z,w,h,d,yaw,roll,0,matrix);
        const C=(m,x,y,z,r,h)=>insert('cylinder',m,x,y,z,r,h,r,0,0,0,matrix);
        const keyboard=(x,y,z,w=0.62)=>{
            B('shadow',x,y+0.035,z,w,0.07,0.24);
            for(let row=0;row<3;row++)for(let col=0;col<7;col++)
                B('metal',x-w*0.38+col*w*0.125,y+0.077,z-0.072+row*0.073,w*0.088,0.019,0.05);
        };
        const folder=(x,y,z)=>{B('blue',x,y+0.017,z,0.32,0.035,0.23,0,0.10);B('paper',x,y+0.04,z,0.26,0.013,0.19,0,0.10);};
        const cup=(x,y,z)=>{C('paper',x,y+0.076,z,0.058,0.15);C('shadow',x,y+0.155,z,0.046,0.012);};
        const tray=(x,y,z)=>{B('metal',x,y+0.025,z,0.43,0.045,0.29);B('green',x-0.08,y+0.07,z,0.17,0.055,0.16);cup(x+0.11,y+0.045,z+0.035);};
        const kind=meta.type, layout=meta.layout;
        if (kind==='DETENTION') {
            B('blue',-0.98,0.61,-1.25,1.25,0.055,0.76);
            B('trim',-0.44,0.65,-1.25,0.12,0.065,0.76);
            const x=layout==='main-cell'?1.45:1.35, z=layout==='main-cell'?1.45:1.32;
            folder(x+0.20,0.81,z-0.10);
            B('paper',x-0.13,0.82,z+0.08,0.16,0.025,0.13);
            cup(x-0.32,0.80,z-0.13);
        } else if (kind==='GUARD_DESK') {
            keyboard(0,0.90,0.20,0.48);folder(-0.43,0.89,-0.10);cup(0.43,0.89,0.10);
        } else if (layout==='major' && kind==='CAFETERIA') {
            for(const x of [-0.84,0,0.83]) tray(x,0.81,x===0?0.12:-0.17);
            B('shadow',-2.2,0.68,-1.716,0.62,0.32,0.035);
            B('metal',-2.2,0.71,-1.69,0.50,0.06,0.025);
        } else if (layout==='side' && kind==='CAFETERIA') {
            for(const x of [-0.85,0,0.84]) tray(x,0.82,-0.65);
        } else if (kind==='LAB') {
            const y=layout==='major'?0.89:0.83, z=layout==='major'?0.70:-1.25;
            B('metal',0.67,y+0.04,z,0.55,0.08,0.32);
            for(let i=0;i<4;i++){ C(i%2?'green':'blue',0.48+i*0.12,y+0.15,z,0.047,0.20); C('metal',0.48+i*0.12,y+0.265,z,0.05,0.035); }
            keyboard(-0.48,y,z+0.20,0.60);
        } else if (kind==='OFFICE'||kind==='SECURITY'||kind==='COMMS'||kind==='DIRECTOR_SUITE') {
            const z=layout==='major'?0:kind==='DIRECTOR_SUITE'?(meta.deskZ || 0):kind==='COMMS'?-1.2:-1.0;
            const y=0.84;
            keyboard(0,y,z+0.26);
            folder(-0.79,y,z+0.02);
            cup(0.84,y,z+0.16); B('shadow',0.54,y+0.035,z+0.22,0.11,0.055,0.14);
        } else if (kind==='MEDBAY' || kind==='HOSPITAL_WARD') {
            const x=kind==='MEDBAY'?-1.55:-1.65, z=kind==='MEDBAY'?-0.75:-0.5;
            const y=kind==='MEDBAY'?0.73:0.83;
            B('blue',x,y+0.035,z+0.72,0.91,0.075,0.89);
            B('paper',x,y+0.08,z+1.08,0.82,0.06,0.19);
        } else if (kind==='HOSPITAL_TRIAGE'||kind==='SERVER_TERMINAL') {
            keyboard(0,0.89,-1.17,0.70);
            folder(0.85,0.89,-1.42);
        } else if (kind==='SERVER_BANK') {
            for(const side of [-1,1])for(let i=0;i<7;i++) {
                B('shadow',side*1.25,0.36+i*0.32,-0.105,0.78,0.23,0.035);
                B('led',side*1.25-0.28,0.38+i*0.32,-0.08,0.035,0.04,0.02);
                B('metal',side*1.25+0.15,0.34+i*0.32,-0.075,0.28,0.028,0.02);
            }
        } else if (kind==='HOSPITAL_PHARMACY'||kind==='CRYO_SPECIMENS') {
            for(const side of [-1,1]) for(let j=0;j<3;j++) for(let k=0;k<4;k++) {
                C(k%2?'green':'paper',side*2.45,0.78+j*0.63,-2.0+k*0.62,0.088,0.22);
                C('metal',side*2.45,0.90+j*0.63,-2.0+k*0.62,0.09,0.045);
            }
        } else if (kind==='ARCHIVE') {
            const hx=(meta.halfW||1)*CELL_SIZE-0.5;
            for(const side of [-1,1])for(let j=0;j<3;j++)for(let k=0;k<5;k++) {
                B(k%2?'blue':'paper',side*hx,0.85+j*0.60,-2.25+k*0.62,0.55,0.34,0.38);
                B('shadow',side*hx-side*0.285,0.88+j*0.60,-2.25+k*0.62,0.021,0.10,0.20);
            }
        } else if (kind==='ARMORY') {
            // Sealed generic supply boxes only; no extra usable weapon pickups.
            for (let i=0;i<3;i++){
                B('green',-0.65+i*0.65,1.06,-2.3,0.50,0.22,0.52);
                B('paper',-0.65+i*0.65,1.10,-2.025,0.26,0.075,0.022);
                B('metal',-0.65+i*0.65,1.025,-2.025,0.14,0.065,0.025);
            }
        } else if (kind==='CRYO_PODS'||kind==='REACTOR_COOLANT') {
            const offset=kind==='CRYO_PODS'?1.65:1.1, z=kind==='CRYO_PODS'?-0.75:-0.9;
            for(const side of [-1,1]){
                B('panel',side*offset,1.03,z+0.57,0.40,0.34,0.11);
                B('screen',side*offset,1.09,z+0.634,0.30,0.16,0.025);
                B('led',side*offset+0.11,0.93,z+0.635,0.055,0.04,0.025);
            }
        } else if (kind==='REACTOR_BREAKER'||kind==='CRYO_DIFFUSER') {
            for(let i=0;i<5;i++){
                B('shadow',-0.58+i*0.29,0.88,-1.105,0.19,0.25,0.07);
                B(i%2?'status':'led',-0.58+i*0.29,0.96,-1.06,0.065,0.055,0.025);
            }
        } else if (kind==='SERVER_COOLING'||kind==='REACTOR_TRANSFORMER') {
            const offset=kind==='SERVER_COOLING'?1.65:1.15, z=kind==='SERVER_COOLING'?-0.11:-0.265;
            for(const side of [-1,1])for(let i=0;i<5;i++)
                B('metal',side*offset,0.45+i*0.27,z,0.85,0.045,0.07);
        } else if(kind==='HOSPITAL_QUARANTINE'||kind==='REACTOR_TURBINE'){
            const z=kind==='HOSPITAL_QUARANTINE'?-0.45:-0.65;
            // Decorative base markers sit on the existing machine bases.
            for(let i=0;i<8;i++){
                const a=i*Math.PI/4; const x=Math.cos(a)*0.64, zz=z+Math.sin(a)*0.64;
                B('metal',x,kind==='HOSPITAL_QUARANTINE'?0.235:0.395,zz,0.10,0.035,0.10);
            }
        }
        stats.furnitureSets++;
    };
    levelGroup.traverse(obj=>{
        if (obj.userData.facilityRoomDressing) dressFurniture(obj,obj.userData.facilityRoomDressing);
    });

    // Add only populated meshes. No dynamic updating or per-frame asset work.
    let instances=0;
    for(const batch of batches.values()){
        const geo=geometries[batch.shape], mat=materials[batch.mat];
        if(!geo || !mat || !batch.matrices.length) continue;
        const mesh=new THREE.InstancedMesh(geo,mat,batch.matrices.length);
        mesh.name='SP detail // '+batch.shape+' / '+batch.mat;
        mesh.userData.environmentDressing=true;
        mesh.castShadow=false; mesh.receiveShadow=false;
        for(let i=0;i<batch.matrices.length;i++) mesh.setMatrixAt(i,batch.matrices[i]);
        mesh.instanceMatrix.needsUpdate=true;
        mesh.frustumCulled=false;
        instances+=batch.matrices.length;
        detail.add(mesh);
    }
    // Dispose unused temporary materials/geometries immediately.
    const usedGeo=new Set(), usedMat=new Set();
    detail.children.forEach(m=>{usedGeo.add(m.geometry);usedMat.add(m.material);});
    Object.values(geometries).forEach(g=>{if(!usedGeo.has(g))g.dispose();});
    Object.values(materials).forEach(m=>{if(!usedMat.has(m))m.dispose();});
    detail.userData.stats={...stats,instances,batches:detail.children.length,theme};
    levelGroup.add(detail);
}
