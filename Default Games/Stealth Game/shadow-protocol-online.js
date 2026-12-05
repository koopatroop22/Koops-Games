import { signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { get, onDisconnect, onValue, ref, runTransaction, set, update } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { auth, firebaseReady, realtimeDb } from '../../firebase.js';

const ROOM_PATH = 'shadowProtocolRooms';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let activeCode = null;
let activeUid = null;
let stopRoomListener = null;

function emit(name, detail = {}) {
    window.dispatchEvent(new CustomEvent(`shadowprotocol:${name}`, { detail }));
}

function roomRef(code = activeCode) {
    if (!realtimeDb || !code) throw new Error('Join a co-op room first.');
    return ref(realtimeDb, `${ROOM_PATH}/${code}`);
}

function cleanName(value) {
    const name = String(value || '').trim().replace(/[<>]/g, '').slice(0, 20);
    return name || 'Operative';
}

function cleanConfig(config) {
    const modes = ['STORY_10', 'STANDARD', 'LIGHTS_OUT', 'ONE_HIT', 'PERM_RAID', 'NIGHTMARE', 'BOSS_173', 'TIME_TRIAL', 'SEWERS'];
    const weapons = ['PISTOL', 'ASSAULT_RIFLE', 'MINIGUN'];
    const size = Number(config?.size);
    const seed = String(config?.seed || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'SP-4821';
    const mode = modes.includes(config?.mode) ? config.mode : 'STANDARD';
    const weapon = weapons.includes(config?.weapon) ? config.weapon : 'PISTOL';
    if (![11, 17, 23, 29].includes(size)) throw new Error('Choose a valid facility size.');
    return { size, seed, mode, weapon };
}

async function ensureSignedIn() {
    if (!firebaseReady || !auth || !realtimeDb) {
        throw new Error('Firebase is not configured. Check firebase-config.js.');
    }
    if (!auth.currentUser) await signInAnonymously(auth);
    if (!auth.currentUser) throw new Error('Anonymous sign-in did not complete.');
    activeUid = auth.currentUser.uid;
    return auth.currentUser;
}

function makeCode() {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return [...bytes].map((byte) => CODE_CHARS[byte % CODE_CHARS.length]).join('');
}

function initialPlayer(uid, name) {
    return {
        uid,
        name: cleanName(name),
        x: 0,
        y: 1.72,
        z: 0,
        yaw: 0,
        pitch: 0,
        hp: 100,
        state: 'active',
        connected: true,
        updatedAt: Date.now()
    };
}

async function attachRoom(code) {
    if (stopRoomListener) stopRoomListener();
    activeCode = code;
    const roomReference = roomRef(code);
    stopRoomListener = onValue(roomReference, (snapshot) => {
        if (!snapshot.exists()) {
            if (activeCode === code) {
                if (stopRoomListener) stopRoomListener();
                stopRoomListener = null;
                activeCode = null;
            }
            emit('room', { room: null, uid: activeUid, code });
            return;
        }
        const room = snapshot.val();
        emit('room', { room, uid: activeUid, code });
        if (room.hostUid === activeUid && room.status === 'playing') {
            const players = Object.values(room.players || {});
            if (players.length === 2 && players.every((player) => player.state === 'escaped')) {
                void runTransaction(ref(realtimeDb, `${ROOM_PATH}/${code}/status`), (status) => status === 'playing' ? 'completed' : undefined, { applyLocally: false })
                    .catch((error) => emit('error', { message: error.message }));
            }
        }
    }, (error) => emit('error', { message: error.message }));

    const connectedRef = ref(realtimeDb, `${ROOM_PATH}/${code}/players/${activeUid}/connected`);
    await onDisconnect(connectedRef).set(false);
    await set(connectedRef, true);
}

async function createRoom(config, name) {
    const user = await ensureSignedIn();
    const chosenConfig = cleanConfig(config);
    const displayName = cleanName(name);
    let code = null;
    for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = makeCode();
        const room = {
            version: 1,
            code: candidate,
            status: 'lobby',
            hostUid: user.uid,
            config: chosenConfig,
            players: { [user.uid]: initialPlayer(user.uid, displayName) },
            world: { objectives: {} },
            createdAt: Date.now()
        };
        const result = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${candidate}`), (current) => current === null ? room : undefined, { applyLocally: false });
        if (result.committed) {
            code = candidate;
            break;
        }
    }
    if (!code) throw new Error('Could not reserve a unique room code. Try again.');
    await attachRoom(code);
    return code;
}

async function joinRoom(codeValue, name) {
    const user = await ensureSignedIn();
    const code = String(codeValue || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)) throw new Error('Enter a valid six-character room code.');

    const roomReference = ref(realtimeDb, `${ROOM_PATH}/${code}`);
    const snapshot = await get(roomReference);
    const room = snapshot.val();
    if (!room || room.status !== 'lobby') throw new Error('Room not found or the host has already started.');
    if (room.hostUid === user.uid) {
        if (room.players?.[user.uid]?.connected !== false) {
            throw new Error('This browser is already signed in as the host. Join from a different browser profile or device as the second operative.');
        }
    } else {
        const claim = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${code}/guestUid`), (current) => {
            if (current === null || current === user.uid) return user.uid;
            return undefined;
        }, { applyLocally: false });
        if (!claim.committed) throw new Error('This room already has two operatives.');
        const playerRef = ref(realtimeDb, `${ROOM_PATH}/${code}/players/${user.uid}`);
        const playerSnapshot = await get(playerRef);
        if (playerSnapshot.exists()) {
            await update(playerRef, { name: cleanName(name), connected: true });
        } else {
            await set(playerRef, initialPlayer(user.uid, name));
        }
    }
    await attachRoom(code);
    return code;
}

async function updateConfig(config) {
    const user = await ensureSignedIn();
    const room = (await get(roomRef())).val();
    if (!room || room.status !== 'lobby' || room.hostUid !== user.uid) {
        throw new Error('Only the host can change settings while the lobby is waiting.');
    }
    await set(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/config`), cleanConfig(config));
}

async function startGame() {
    const user = await ensureSignedIn();
    const room = (await get(roomRef())).val();
    if (!room || room.hostUid !== user.uid) throw new Error('Only the host can start the co-op mission.');
    if (room.status !== 'lobby' || !room.guestUid || room.players?.[room.guestUid]?.connected !== true) {
        throw new Error('Wait for a second operative to join before starting.');
    }
    const result = await runTransaction(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/status`), (status) => status === 'lobby' ? 'playing' : undefined, { applyLocally: false });
    if (!result.committed) throw new Error('The lobby changed before the mission could start.');
}

async function publishState(state) {
    if (!activeCode || !activeUid || !realtimeDb) return;
    const numberOr = (value, fallback, min, max) => {
        const num = Number(value);
        return Number.isFinite(num) ? Math.min(max, Math.max(min, num)) : fallback;
    };
    const updateData = {
        x: numberOr(state.x, 0, -200, 200),
        y: numberOr(state.y, 1.72, -10, 50),
        z: numberOr(state.z, 0, -200, 200),
        yaw: numberOr(state.yaw, 0, -7, 7),
        pitch: numberOr(state.pitch, 0, -2, 2),
        hp: numberOr(state.hp, 0, 0, 250),
        state: ['active', 'downed', 'escaped'].includes(state.state) ? state.state : 'active',
        updatedAt: Date.now()
    };
    await update(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/players/${activeUid}`), updateData);
}

async function setPlayerState(state, hp) {
    if (!activeCode || !activeUid || !realtimeDb) return;
    if (!['active', 'downed', 'escaped'].includes(state)) throw new Error('Invalid operative state.');
    await update(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/players/${activeUid}`), {
        state,
        hp: Math.max(0, Math.min(250, Number(hp) || 0)),
        updatedAt: Date.now()
    });
}

async function completeObjective(index) {
    if (!activeCode || !activeUid || !realtimeDb) return;
    if (!Number.isInteger(index) || index < 0 || index > 20) throw new Error('Invalid objective index.');
    await set(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/world/objectives/${index}`), true);
}

async function requestRevive(targetUid) {
    if (!activeCode || !activeUid || !realtimeDb || !targetUid) throw new Error('Cannot reach the downed operative.');
    await set(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/requests/${activeUid}`), {
        targetUid,
        createdAt: Date.now()
    });
}

async function clearReviveRequest() {
    if (!activeCode || !activeUid || !realtimeDb) return;
    await set(ref(realtimeDb, `${ROOM_PATH}/${activeCode}/requests/${activeUid}`), null);
}

async function failRoom() {
    if (!activeCode || !activeUid || !realtimeDb) return;
    const statusRef = ref(realtimeDb, `${ROOM_PATH}/${activeCode}/status`);
    await runTransaction(statusRef, (status) => status === 'playing' ? 'failed' : undefined, { applyLocally: false });
}

async function leaveRoom() {
    if (!activeCode || !activeUid || !realtimeDb) return;
    const code = activeCode;
    const room = (await get(roomRef(code))).val();
    const playerRef = ref(realtimeDb, `${ROOM_PATH}/${code}/players/${activeUid}`);
    if (room?.status === 'lobby' || room?.status === 'playing') {
        await update(playerRef, { connected: false });
    }
    if (room && room.hostUid === activeUid && ['lobby', 'failed', 'completed'].includes(room.status)) {
        await set(ref(realtimeDb, `${ROOM_PATH}/${code}`), null);
    } else if (room?.status === 'lobby') {
        await set(playerRef, null);
        await set(ref(realtimeDb, `${ROOM_PATH}/${code}/guestUid`), null);
    }
    if (stopRoomListener) stopRoomListener();
    stopRoomListener = null;
    activeCode = null;
    emit('room', { room: null, uid: activeUid, code });
}

window.ShadowProtocolOnline = {
    available: firebaseReady,
    createRoom,
    joinRoom,
    updateConfig,
    startGame,
    publishState,
    setPlayerState,
    completeObjective,
    requestRevive,
    clearReviveRequest,
    failRoom,
    leaveRoom
};

window.dispatchEvent(new CustomEvent('shadowprotocol:online-ready'));
